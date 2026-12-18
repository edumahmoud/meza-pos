<?php
namespace App\Services;

use App\Models\User;
use App\Services\DocumentNumbers;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Purchases
{
    public const RECEIVERS=['admin','general_manager','branch_manager','supervisor','storekeeper'];
    public const PAYERS=['admin','general_manager','branch_manager'];
    public function __construct(private Scope $scope,private Ledger $ledger) {}
    private function invalid(string $field,string $message): never {throw ValidationException::withMessages([$field=>$message]);}

    private function once(User $actor,string $kind,?string $key,array $inputs,callable $action): string
    {
        return DB::transaction(function () use($actor,$kind,$key,$inputs,$action) {
            DB::table('users')->where('id',$actor->id)->lockForUpdate()->first();
            $hash=hash('sha256',json_encode($inputs,JSON_THROW_ON_ERROR));
            $existing=$key ? DB::table('procurement_requests')->where(['actor_id'=>$actor->id,'request_key'=>$key])->first() : null;
            if ($existing) {
                if($existing->kind!==$kind || !hash_equals($existing->input_hash,$hash)) $this->invalid('request_key','مفتاح الطلب مستخدم في عملية مختلفة.');
                return $existing->document_id;
            }
            $id=$action();
            if($key) DB::table('procurement_requests')->insert(['actor_id'=>$actor->id,'request_key'=>$key,'kind'=>$kind,'input_hash'=>$hash,'document_id'=>$id]);
            return $id;
        },3);
    }

    public function receive(User $actor,string $supplierId,array $lines,int $paidCents,?string $notes=null,?string $reference=null,?string $key=null): string
    {
        $this->scope->action($actor,'add',self::RECEIVERS);
        return $this->once($actor,'receipt',$key,[$supplierId,$lines,$paidCents,$notes,$reference],function () use($actor,$supplierId,$lines,$paidCents,$notes,$reference) {
            $supplier=DB::table('suppliers')->where('id',$supplierId)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($supplier,404);
            $cart=collect($lines)->keyBy('productId')->sortKeys();
            if ($cart->isEmpty() || $cart->count()!==count($lines)) $this->invalid('items','كل صنف لازم يظهر مرة واحدة.');
            if ($paidCents>0) $this->scope->action($actor,'add',self::PAYERS);
            $id='PUR-'.Str::ulid(); $items=[]; $total=0;
            foreach($cart as $productId=>$line) {
                $p=DB::table('products')->where('id',$productId)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($p,404);
                $qty=(int)$line['quantity']; $cost=Ledger::cents($line['costPrice']);
                if($qty<1 || $cost<0) $this->invalid('items','راجع الكمية والسعر.');
                $this->ledger->stock($actor,$productId,'purchase',$id,$qty,$qty*$cost);
                $total+=$cost*$qty;
                $items[]=['productId'=>$productId,'name'=>$p->name,'quantity'=>$qty,'costPrice'=>$cost/100,'costCents'=>$cost*$qty];
            }
            if($paidCents<0 || $paidCents>$total) $this->invalid('paid','الدفعة لا تتجاوز قيمة الفاتورة.');
            $creditAvailable=Ledger::cents($supplier->credit_balance);
            $creditApplied=min($creditAvailable,max(0,$total-$paidCents));
            $remaining=$total-$paidCents-$creditApplied;
            DB::table('purchase_records')->insert(['id'=>$id,'supplier_id'=>$supplierId,'supplier_name'=>$supplier->name,'items'=>json_encode($items,JSON_THROW_ON_ERROR),
                'total_amount'=>$total/100,'paid_amount'=>$paidCents/100,'remaining_amount'=>$remaining/100,'credit_applied'=>$creditApplied/100,
                'timestamp'=>now()->getTimestampMs(),'created_by'=>$actor->id,'branch_id'=>$actor->branch_id,'notes'=>$notes,'supplier_reference'=>$reference,
                'payment_status'=>$remaining===0?'settled':($paidCents===0?'credit':'partial'),'doc_no'=>DocumentNumbers::next('purchase')]);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_supplied'=>(Ledger::cents($supplier->total_supplied)+$total)/100,
                'total_paid'=>(Ledger::cents($supplier->total_paid)+$paidCents)/100,'total_debt'=>(Ledger::cents($supplier->total_debt)+$remaining)/100,
                'credit_balance'=>($creditAvailable-$creditApplied)/100]);
            if($paidCents>0){
                DB::table('supplier_payments')->insert(['id'=>(string)Str::uuid(),'supplier_id'=>$supplierId,'purchase_id'=>$id,'amount'=>$paidCents/100,
                    'notes'=>'دفعة وقت التوريد','timestamp'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('supplier_payment')]);
                $this->ledger->cash($actor,'purchase_payment',$id,-$paidCents);
            }
            return $id;
        });
    }

    /**
     * Supplier return: a credit note. Stock and the branch carrying value go down, the supplier payable goes down
     * first, and any excess is kept as supplier credit to offset that supplier's next deliveries.
     * No cash leaves or enters the treasury here; a cash refund is a separate, explicit movement.
     */
    public function returnToSupplier(User $actor,string $purchaseId,array $lines,?string $notes=null,?string $key=null): string
    {
        $this->scope->action($actor,'add',self::RECEIVERS);
        return $this->once($actor,'purchase_return',$key,[$purchaseId,$lines,$notes],function () use($actor,$purchaseId,$lines,$notes) {
            $purchase=DB::table('purchase_records')->where(['id'=>$purchaseId,'branch_id'=>$actor->branch_id,'is_deleted'=>false])->lockForUpdate()->first();
            abort_unless($purchase,404);
            $supplier=DB::table('suppliers')->where('id',$purchase->supplier_id)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($supplier,404);
            $original=collect(json_decode($purchase->items,true,512,JSON_THROW_ON_ERROR))->keyBy('productId');
            $returned=DB::table('purchase_returns')->where('purchase_id',$purchaseId)->get()
                ->flatMap(fn($r)=>json_decode($r->items,true,512,JSON_THROW_ON_ERROR))->groupBy('productId')->map(fn($g)=>$g->sum('quantity'));
            $cart=collect($lines)->keyBy('productId')->sortKeys();
            if ($cart->isEmpty() || $cart->count()!==count($lines)) $this->invalid('items','كل صنف لازم يظهر مرة واحدة.');
            $id=(string)Str::uuid(); $items=[]; $credit=0; $carrying=0;
            foreach($cart as $productId=>$line) {
                $qty=(int)($line['quantity']??0);
                if($qty<1) $this->invalid('items','راجع الكميات.');
                $source=$original->get($productId);
                if(!$source) $this->invalid('items','الصنف غير موجود في فاتورة التوريد.');
                $remaining=(int)$source['quantity']-(int)($returned->get($productId)??0);
                if($qty>$remaining) $this->invalid('items','الكمية ترجع أكبر من المتبقي في الفاتورة.');
                $product=DB::table('products')->where('id',$productId)->lockForUpdate()->first(); abort_unless($product,404);
                $onHand=(float)DB::table('branch_stocks')->where(['branch_id'=>$actor->branch_id,'product_id'=>$productId])->value('quantity');
                if($qty>$onHand) $this->invalid('items','الكمية ترجع أكبر من المخزون المتاح في الفرع.');
                $unitCost=Ledger::cents($source['costPrice']??0);
                $carrying+=$this->ledger->stock($actor,$productId,'purchase_return',$id,-$qty);
                $credit+=$unitCost*$qty;
                $items[]=['productId'=>$productId,'name'=>$source['name']??$product->name,'quantity'=>$qty,'costPrice'=>$unitCost/100,'creditCents'=>$unitCost*$qty];
            }
            $remainingCents=Ledger::cents($purchase->remaining_amount);
            $applied=min($remainingCents,$credit); $carried=$credit-$applied;
            DB::table('purchase_returns')->insert(['id'=>$id,'purchase_id'=>$purchaseId,'supplier_id'=>$supplier->id,'branch_id'=>$actor->branch_id,
                'items'=>json_encode($items,JSON_THROW_ON_ERROR),'credit_amount'=>$credit/100,'applied_to_payable'=>$applied/100,'credit_carried'=>$carried/100,
                'carrying_value_cents'=>$carrying,'variance_cents'=>$credit-$carrying,'created_by'=>$actor->id,'timestamp'=>now()->getTimestampMs(),'notes'=>$notes,'doc_no'=>DocumentNumbers::next('purchase_return')]);
            DB::table('purchase_records')->where('id',$purchaseId)->update(['remaining_amount'=>($remainingCents-$applied)/100,
                'returned_amount'=>(Ledger::cents($purchase->returned_amount)+$credit)/100,
                'payment_status'=>$remainingCents-$applied===0?'settled':($purchase->paid_amount>0?'partial':'credit')]);
            DB::table('suppliers')->where('id',$supplier->id)->update(['total_supplied'=>max(0,(Ledger::cents($supplier->total_supplied)-$credit)/100),
                'total_debt'=>(Ledger::cents($supplier->total_debt)-$applied)/100,'credit_balance'=>(Ledger::cents($supplier->credit_balance)+$carried)/100]);
            return $id;
        });
    }

    /** Convert part of a supplier credit balance into cash received. Separate from the return itself. */
    public function refundCredit(User $actor,string $supplierId,int $cents,?string $notes=null,?string $key=null): string
    {
        $this->scope->action($actor,'add',self::PAYERS);
        return $this->once($actor,'supplier_refund',$key,[$supplierId,$cents,$notes],function () use($actor,$supplierId,$cents,$notes) {
            $supplier=DB::table('suppliers')->where('id',$supplierId)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($supplier,404);
            if($cents<1 || $cents>Ledger::cents($supplier->credit_balance)) $this->invalid('amount','المبلغ أكبر من رصيد المورد الدائن.');
            $id=(string)Str::uuid();
            DB::table('supplier_refunds')->insert(['id'=>$id,'supplier_id'=>$supplierId,'branch_id'=>$actor->branch_id,'amount'=>$cents/100,
                'created_by'=>$actor->id,'timestamp'=>now()->getTimestampMs(),'notes'=>$notes,'doc_no'=>DocumentNumbers::next('supplier_refund')]);
            DB::table('suppliers')->where('id',$supplierId)->update(['credit_balance'=>(Ledger::cents($supplier->credit_balance)-$cents)/100]);
            $this->ledger->cash($actor,'supplier_refund',$id,$cents);
            return $id;
        });
    }

    public function pay(User $actor,string $supplierId,string $purchaseId,int $cents,?string $notes=null,?string $key=null): string
    {
        $this->scope->action($actor,'add',self::PAYERS);
        return $this->once($actor,'supplier_payment',$key,[$supplierId,$purchaseId,$cents,$notes],function () use($actor,$supplierId,$purchaseId,$cents,$notes) {
            $supplier=DB::table('suppliers')->where('id',$supplierId)->where('is_deleted',false)->lockForUpdate()->first();
            $purchase=DB::table('purchase_records')->where(['id'=>$purchaseId,'supplier_id'=>$supplierId,'branch_id'=>$actor->branch_id,'is_deleted'=>false])->lockForUpdate()->first();
            abort_unless($supplier && $purchase,404);
            $remaining=Ledger::cents($purchase->remaining_amount);
            if($cents<1 || $cents>$remaining) $this->invalid('amount','الدفعة تتجاوز المتبقي.');
            $id=(string)Str::uuid();
            DB::table('supplier_payments')->insert(['id'=>$id,'supplier_id'=>$supplierId,'purchase_id'=>$purchaseId,'amount'=>$cents/100,'notes'=>$notes,'timestamp'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('supplier_payment')]);
            DB::table('purchase_records')->where('id',$purchaseId)->update(['paid_amount'=>(Ledger::cents($purchase->paid_amount)+$cents)/100,
                'remaining_amount'=>($remaining-$cents)/100,'payment_status'=>$cents===$remaining?'cash':'partial']);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_paid'=>(Ledger::cents($supplier->total_paid)+$cents)/100,
                'total_debt'=>(Ledger::cents($supplier->total_debt)-$cents)/100]);
            $this->ledger->cash($actor,'supplier_payment',$id,-$cents);
            return $id;
        });
    }
}
