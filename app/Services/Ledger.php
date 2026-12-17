<?php
namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Ledger
{
    public static function cents(float|int|string|null $value): int {return (int)round((float)$value*100);}

    /** Caller owns transaction and locks the product row before any stock action. */
    public function stock(User $actor,string $productId,string $kind,string $documentId,int $quantity,?int $specificValueCents=null): int
    {
        throw_if(DB::transactionLevel()<1,\LogicException::class,'Stock requires a transaction.');
        $key=['branch_id'=>$actor->branch_id,'product_id'=>$productId];
        $row=DB::table('branch_stocks')->where($key)->lockForUpdate()->first();
        $startQty=(float)($row?->quantity??0);$startVal=(int)($row?->value_cents??0);
        if ($quantity<0 && $startQty<abs($quantity)) throw ValidationException::withMessages(['items'=>'لا يوجد رصيد كافٍ في الفرع.']);
        if ($quantity>0 && ($specificValueCents===null || $specificValueCents<0)) throw new \LogicException('Incoming stock requires a non-negative value.');
        $endQty=$startQty+$quantity;
        $delta=$quantity<0? -($endQty==0.0 ? $startVal : (int)round($startVal*abs($quantity)/$startQty)) : $specificValueCents;
        $endVal=$startVal+$delta;
        if ($row) DB::table('branch_stocks')->where($key)->update(['quantity'=>$endQty,'value_cents'=>$endVal]);
        else DB::table('branch_stocks')->insert($key+['quantity'=>$endQty,'value_cents'=>$endVal]);
        DB::table('stock_movements')->insert($key+['id'=>(string)Str::uuid(),'actor_id'=>$actor->id,'kind'=>$kind,'document_id'=>$documentId,
            'quantity_delta'=>$quantity,'value_delta_cents'=>$delta,'quantity_after'=>$endQty,'value_after_cents'=>$endVal,'occurred_at'=>now()->getTimestampMs()]);
        return abs($delta);
    }

    public function cash(User $actor,string $kind,string $documentId,int $centDelta): void
    {
        throw_if(DB::transactionLevel()<1,\LogicException::class,'Cash entries require a transaction.');
        if (!$centDelta) return;
        DB::table('cash_movements')->insert(['id'=>(string)Str::uuid(),'branch_id'=>$actor->branch_id,'actor_id'=>$actor->id,'kind'=>$kind,
            'document_id'=>$documentId,'delta_cents'=>$centDelta,'occurred_at'=>now()->getTimestampMs()]);
    }
}
