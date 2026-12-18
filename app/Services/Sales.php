<?php
namespace App\Services;

use App\Models\User;
use App\Services\DocumentNumbers;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Sales
{
    public const SELLERS=['admin','general_manager','branch_manager','supervisor','cashier'];
    public const RETURNS=['admin','general_manager','branch_manager','supervisor'];
    public function __construct(private Scope $scope, private Ledger $ledger) {}

    private function cents(mixed $value): int {return (int) round((float)$value * 100);}
    private function invalid(string $field, string $message): never {throw ValidationException::withMessages([$field=>$message]);}

    public function checkout(User $user, array $input): object
    {
        $this->scope->action($user,'sell',self::SELLERS);
        return DB::transaction(function () use ($user,$input) {
            // Serialize submissions from this cashier, then lock product rows in stable order.
            DB::table('users')->where('id',$user->id)->lockForUpdate()->first();
            $old = DB::table('checkout_requests')->where(['user_id'=>$user->id,'request_key'=>$input['request_key']])->value('result');
            if ($old) return json_decode($old,false,512,JSON_THROW_ON_ERROR);
            $isDraft = $input['status'] === 'open';
            if ($isDraft) abort_unless(DB::table('system_settings')->where('id',1)->value('allow_invoice_suspension'),403);
            $draft = null;
            if (!empty($input['draft_id'])) {
                $draft=$this->scope->forBranch(DB::table('sales_invoices'),$user)->where('branch_id',$user->branch_id)->where('created_by',$user->id)->where('id',$input['draft_id'])->where('status','open')->where('is_deleted',false)->lockForUpdate()->first();
                abort_unless($draft,404);
            }
            $cart = collect($input['items'])->keyBy('productId')->sortKeys();
            if ($cart->count() !== count($input['items'])) $this->invalid('items','Duplicate product.');
            $products=DB::table('products')->whereIn('id',$cart->keys())->where('is_deleted',false)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $stock=DB::table('branch_stocks')->where('branch_id',$user->branch_id)->whereIn('product_id',$cart->keys())->orderBy('product_id')->lockForUpdate()->get()->keyBy('product_id');
            $invoiceId=$draft?->id ?? 'INV-'.Str::ulid();
            $items=[]; $subtotal=0;
            foreach ($cart as $id=>$item) {
                $product=$products->get($id); $qty=(int)$item['quantity'];
                if (!$product || (!$isDraft && ($stock->get($id)->quantity ?? 0) < $qty)) $this->invalid('items','الصنف غير متاح بالكمية المطلوبة.');
                $unit=$this->cents($product->retail_price);
                if ($unit < 0) $this->invalid('items','Invalid product price.');
                $subtotal += $unit * $qty;
                $stockRow=$stock->get($id); $costCents=0;
                if (!$isDraft) $costCents=$this->ledger->stock($user,$id,'sale',$invoiceId,-$qty);
                elseif ($stockRow && $stockRow->quantity>0) $costCents=(int)round($stockRow->value_cents*$qty/$stockRow->quantity);
                $items[]=['productId'=>$id,'name'=>$product->name,'quantity'=>$qty,'unitPrice'=>$unit/100,
                    'wholesalePriceAtSale'=>round($costCents/$qty/100,4),'costCents'=>$costCents,'subtotal'=>$unit*$qty/100];
            }
            $discount=$this->cents($input['discountValue'] ?? 0);
            if ($input['discountType']==='percentage') {
                if ($discount>10000) $this->invalid('discountValue','Invalid discount percentage.');
                $discountCents=(int)round($subtotal*$discount/10000);
            } else { $discountCents=$discount; }
            if ($discountCents>$subtotal) $this->invalid('discountValue','Discount exceeds subtotal.');
            $id=$invoiceId;
            $values=['items'=>json_encode($items, JSON_THROW_ON_ERROR), 'total_before_discount'=>$subtotal/100,
                'discount_type'=>$input['discountType'],'discount_value'=>$discount/100,'net_total'=>($subtotal-$discountCents)/100,
                'customer_name'=>$input['customerName']??null,'customer_phone'=>$input['customerPhone']??null,'notes'=>$input['notes']??null,
                'status'=>$input['status'],'created_by'=>$user->id,'creator_username'=>$user->username,'branch_id'=>$user->branch_id,
                'timestamp'=>now()->getTimestampMs(),'request_key'=>$input['request_key']];
            if ($draft) DB::table('sales_invoices')->where('id',$id)->update($values);
            else DB::table('sales_invoices')->insert(['id'=>$id,'doc_no'=>DocumentNumbers::next('sale')]+$values);
            if (!$isDraft) $this->ledger->cash($user,'sale',$id,$subtotal-$discountCents);
            $saved=DB::table('sales_invoices')->where('id',$id)->first();
            DB::table('checkout_requests')->insert(['user_id'=>$user->id,'request_key'=>$input['request_key'],'invoice_id'=>$id,'result'=>json_encode($saved,JSON_THROW_ON_ERROR)]);
            return $saved;
        },3);
    }

    public function refund(User $user, string $invoiceId, array $cart, string $requestKey): object
    {
        $this->scope->action($user,'return',self::RETURNS);
        return DB::transaction(function () use($user,$invoiceId,$cart,$requestKey) {
            $invoice=$this->scope->forBranch(DB::table('sales_invoices'),$user)->where('branch_id',$user->branch_id)->where('id',$invoiceId)->where('status','completed')->where('is_deleted',false)->lockForUpdate()->first();
            abort_unless($invoice,404);
            $id='RET-'.$requestKey;
            $replay=DB::table('returns')->where(['id'=>$id,'invoice_id'=>$invoiceId,'created_by'=>$user->id])->first();
            if ($replay) return $replay;
            $sold=collect(json_decode($invoice->items,true,512,JSON_THROW_ON_ERROR))->keyBy('productId');
            $already=[];
            foreach (DB::table('returns')->where('invoice_id',$invoiceId)->where('is_deleted',false)->get() as $prior) {
                foreach (json_decode($prior->items,true,512,JSON_THROW_ON_ERROR) as $item) $already[$item['productId']]=($already[$item['productId']]??0)+$item['quantity'];
            }
            $remainingCents=$this->cents($invoice->net_total)-$this->cents(DB::table('returns')->where('invoice_id',$invoiceId)->where('is_deleted',false)->sum('total_refund'));
            $ratio=$invoice->total_before_discount>0 ? $invoice->net_total/$invoice->total_before_discount : 0;
            $selected=collect($cart)->keyBy('productId')->sortKeys();
            if ($selected->count()!==count($cart)) $this->invalid('items','Duplicate product.');
            $total=0; $items=[];
            foreach($selected as $productId=>$item){
                $line=$sold->get($productId); $qty=(int)$item['quantity']; $previous=$already[$productId]??0;
                if (!$line || $qty+$previous>$line['quantity']) $this->invalid('items','الكمية تتجاوز المتبقي من البيع.');
                $value=$this->cents($line['unitPrice'])*$ratio;
                $amount=min(max(0,$remainingCents-$total),(int)round(($previous+$qty)*$value)-(int)round($previous*$value));
                $total += $amount;
                $items[]=['productId'=>$productId,'name'=>$line['name'],'quantity'=>$qty,'refundAmount'=>$amount/100,'wholesalePriceAtSale'=>$line['wholesalePriceAtSale']??0];
                $product=DB::table('products')->where('id',$productId)->lockForUpdate()->first();
                if (!$product || $product->is_deleted) $this->invalid('items','يجب استعادة الصنف المؤرشف قبل إرجاعه.');
                $originalCost=(int)($line['costCents']??$this->cents($line['wholesalePriceAtSale']??0)*$line['quantity']);
                $restoredCost=(int)round($originalCost*($previous+$qty)/$line['quantity'])-(int)round($originalCost*$previous/$line['quantity']);
                $this->ledger->stock($user,$productId,'sale_return',$id,$qty,$restoredCost);
                $items[array_key_last($items)]['costCents']=$restoredCost;
            }
            DB::table('returns')->insert(['id'=>$id,'doc_no'=>DocumentNumbers::next('sale_return'),'invoice_id'=>$invoiceId,'items'=>json_encode($items,JSON_THROW_ON_ERROR),'total_refund'=>$total/100,
                'timestamp'=>now()->getTimestampMs(),'created_by'=>$user->id,'branch_id'=>$invoice->branch_id]);
            $this->ledger->cash($user,'sale_return',$id,-$total);
            return DB::table('returns')->where('id',$id)->first();
        },3);
    }
}
