<?php
namespace App\Services;

use App\Models\User;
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
            $remaining=$total-$paidCents;
            DB::table('purchase_records')->insert(['id'=>$id,'supplier_id'=>$supplierId,'supplier_name'=>$supplier->name,'items'=>json_encode($items,JSON_THROW_ON_ERROR),
                'total_amount'=>$total/100,'paid_amount'=>$paidCents/100,'remaining_amount'=>$remaining/100,'timestamp'=>now()->getTimestampMs(),
                'created_by'=>$actor->id,'branch_id'=>$actor->branch_id,'notes'=>$notes,'supplier_reference'=>$reference,
                'payment_status'=>$remaining===0?'cash':($paidCents===0?'credit':'partial')]);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_supplied'=>(Ledger::cents($supplier->total_supplied)+$total)/100,
                'total_paid'=>(Ledger::cents($supplier->total_paid)+$paidCents)/100,'total_debt'=>(Ledger::cents($supplier->total_debt)+$remaining)/100]);
            if($paidCents>0){
                DB::table('supplier_payments')->insert(['id'=>(string)Str::uuid(),'supplier_id'=>$supplierId,'purchase_id'=>$id,'amount'=>$paidCents/100,
                    'notes'=>'دفعة وقت التوريد','timestamp'=>now()->getTimestampMs()]);
                $this->ledger->cash($actor,'purchase_payment',$id,-$paidCents);
            }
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
            DB::table('supplier_payments')->insert(['id'=>$id,'supplier_id'=>$supplierId,'purchase_id'=>$purchaseId,'amount'=>$cents/100,'notes'=>$notes,'timestamp'=>now()->getTimestampMs()]);
            DB::table('purchase_records')->where('id',$purchaseId)->update(['paid_amount'=>(Ledger::cents($purchase->paid_amount)+$cents)/100,
                'remaining_amount'=>($remaining-$cents)/100,'payment_status'=>$cents===$remaining?'cash':'partial']);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_paid'=>(Ledger::cents($supplier->total_paid)+$cents)/100,
                'total_debt'=>(Ledger::cents($supplier->total_debt)-$cents)/100]);
            $this->ledger->cash($actor,'supplier_payment',$id,-$cents);
            return $id;
        });
    }
}
