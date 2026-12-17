<?php
namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

// Server-side replacements for the legacy RPCs. Stage 2 will connect their UI.
class Purchases
{
    public function __construct(private Scope $scope) {}
    private function cents(mixed $n): int {return (int)round((float)$n*100);}
    private function invalid(string $field,string $message): never {throw ValidationException::withMessages([$field=>$message]);}

    public function receive(User $actor,string $supplierId,array $lines,int $paidCents,?string $notes=null): string
    {
        $this->scope->action($actor,'add',['admin','general_manager','branch_manager','supervisor','storekeeper']);
        return DB::transaction(function () use($actor,$supplierId,$lines,$paidCents,$notes) {
            $supplier=DB::table('suppliers')->where('id',$supplierId)->where('is_deleted',false)->lockForUpdate()->first();
            abort_unless($supplier,404);
            $cart=collect($lines)->keyBy('productId')->sortKeys();
            if ($cart->isEmpty() || $cart->count()!==count($lines)) $this->invalid('lines','Invalid or duplicate items.');
            $items=[]; $total=0;
            foreach($cart as $id=>$line) {
                $p=DB::table('products')->where('id',$id)->where('is_deleted',false)->lockForUpdate()->first();
                abort_unless($p,404);
                $qty=(int)$line['quantity']; $cost=$this->cents($line['costPrice']);
                if($qty<1 || $cost<0) $this->invalid('lines','Invalid supply amount.');
                $oldQty=(float)DB::table('branch_stocks')->where('product_id',$id)->sum('quantity');
                $branch=DB::table('branch_stocks')->where(['branch_id'=>$actor->branch_id,'product_id'=>$id])->lockForUpdate()->first();
                $weighted=($oldQty*$this->cents($p->wholesale_price)+$qty*$cost)/($oldQty+$qty);
                DB::table('products')->where('id',$id)->update(['wholesale_price'=>round($weighted)/100]);
                if($branch) DB::table('branch_stocks')->where(['branch_id'=>$actor->branch_id,'product_id'=>$id])->increment('quantity',$qty);
                else DB::table('branch_stocks')->insert(['branch_id'=>$actor->branch_id,'product_id'=>$id,'quantity'=>$qty]);
                $total+=$cost*$qty;
                $items[]=['productId'=>$id,'name'=>$p->name,'quantity'=>$qty,'costPrice'=>$cost/100];
            }
            if($paidCents<0 || $paidCents>$total) $this->invalid('paid','Payment must be within invoice total.');
            $id='PUR-'.Str::ulid(); $remaining=$total-$paidCents;
            DB::table('purchase_records')->insert(['id'=>$id,'supplier_id'=>$supplierId,'supplier_name'=>$supplier->name,'items'=>json_encode($items,JSON_THROW_ON_ERROR),
                'total_amount'=>$total/100,'paid_amount'=>$paidCents/100,'remaining_amount'=>$remaining/100,'timestamp'=>now()->getTimestampMs(),
                'created_by'=>$actor->id,'branch_id'=>$actor->branch_id,'notes'=>$notes,'payment_status'=>$remaining===0?'cash':($paidCents===0?'credit':'partial')]);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_supplied'=>($this->cents($supplier->total_supplied)+$total)/100,
                'total_paid'=>($this->cents($supplier->total_paid)+$paidCents)/100,'total_debt'=>($this->cents($supplier->total_debt)+$remaining)/100]);
            return $id;
        },3);
    }

    public function pay(User $actor,string $supplierId,string $purchaseId,int $cents,?string $notes=null): string
    {
        $this->scope->action($actor,'add',['admin','general_manager','branch_manager']);
        return DB::transaction(function () use($actor,$supplierId,$purchaseId,$cents,$notes) {
            $supplier=DB::table('suppliers')->where('id',$supplierId)->where('is_deleted',false)->lockForUpdate()->first();
            $purchase=DB::table('purchase_records')->where(['id'=>$purchaseId,'supplier_id'=>$supplierId,'branch_id'=>$actor->branch_id,'is_deleted'=>false])->lockForUpdate()->first();
            abort_unless($supplier && $purchase,404);
            $remaining=$this->cents($purchase->remaining_amount);
            if($cents<1 || $cents>$remaining) $this->invalid('amount','Payment exceeds purchase balance.');
            $id=(string)Str::uuid();
            DB::table('supplier_payments')->insert(['id'=>$id,'supplier_id'=>$supplierId,'purchase_id'=>$purchaseId,'amount'=>$cents/100,'notes'=>$notes,'timestamp'=>now()->getTimestampMs()]);
            DB::table('purchase_records')->where('id',$purchaseId)->update(['paid_amount'=>($this->cents($purchase->paid_amount)+$cents)/100,'remaining_amount'=>($remaining-$cents)/100,'payment_status'=>$cents===$remaining?'cash':'partial']);
            DB::table('suppliers')->where('id',$supplierId)->update(['total_paid'=>($this->cents($supplier->total_paid)+$cents)/100,'total_debt'=>($this->cents($supplier->total_debt)-$cents)/100]);
            return $id;
        },3);
    }
}
