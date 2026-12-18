<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class FullCycleTest extends TestCase
{
    use RefreshDatabase;
    private string $branch;
    private string $sku;
    private const TEST_PASSWORD='Local_Test_Only_9841';

    protected function setUp(): void
    {
        parent::setUp(); $this->seed();
        $this->branch=(string)Str::uuid(); $this->sku=(string)Str::uuid();
        DB::table('branches')->insert(['id'=>$this->branch,'name'=>'Cycle branch']);
        DB::table('products')->insert(['id'=>$this->sku,'code'=>'CYCLE-SKU','name'=>'Cycle product','retail_price'=>30,'wholesale_price'=>0]);
    }
    private function user(string $role): User
    {
        $u=User::create(['username'=>'cycle-'.Str::lower(Str::random(10)),'full_name'=>'Synthetic cycle user','password'=>self::TEST_PASSWORD]);
        $u->forceFill(['branch_id'=>$this->branch,'role'=>$role])->save(); $u->assignRole($role); return $u;
    }
    private function stock(): array
    {
        $row=DB::table('branch_stocks')->where(['branch_id'=>$this->branch,'product_id'=>$this->sku])->first();
        return [(float)($row->quantity??0),(int)($row->value_cents??0)];
    }
    public function test_supply_sale_sale_return_and_supplier_return_reconcile_in_one_branch(): void
    {
        $admin=$this->user('admin'); $cashier=$this->user('cashier'); $supervisor=$this->user('supervisor');
        $this->actingAs($admin);
        $supplier=$this->postJson('/api/suppliers',['name'=>'Cycle supplier','phone'=>'01000000000'])->assertOk()->json('supplier.id');
        $receipt=$this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>10,'costPrice'=>20]],
            'paid'=>100,'supplier_reference'=>'INV-9001','request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        $this->assertSame([10.0,20000],$this->stock());
        $this->assertEquals(100,DB::table('purchase_records')->where('id',$receipt)->value('remaining_amount'));

        $this->actingAs($cashier);
        $sale=$this->postJson('/api/sales',['items'=>[['productId'=>$this->sku,'quantity'=>3,'unitPrice'=>0]],'request_key'=>(string)Str::uuid(),
            'status'=>'completed','discountType'=>'percentage','discountValue'=>0])->assertOk()->json('invoice.id');
        $this->assertSame([7.0,14000],$this->stock());
        $this->assertEquals(90,DB::table('sales_invoices')->where('id',$sale)->value('net_total'));

        $this->actingAs($supervisor);
        $this->postJson('/api/returns',['invoiceId'=>$sale,'request_key'=>(string)Str::uuid(),'items'=>[['productId'=>$this->sku,'quantity'=>1]]])
            ->assertOk()->assertJsonPath('return.totalRefund',30);
        $this->assertSame([8.0,16000],$this->stock());

        $this->actingAs($admin);
        $note=$this->postJson('/api/purchases/'.$receipt.'/returns',['items'=>[['productId'=>$this->sku,'quantity'=>4]],'notes'=>'Synthetic supplier return',
            'request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        $this->assertSame([4.0,8000],$this->stock());
        $return=DB::table('purchase_returns')->where('id',$note)->first();
        $this->assertEquals(80,$return->credit_amount);$this->assertEquals(80,$return->applied_to_payable);
        $this->assertEquals(0,$return->credit_carried);$this->assertEquals(0,$return->variance_cents);
        $this->assertEquals(20,DB::table('purchase_records')->where('id',$receipt)->value('remaining_amount'));
        $supplierRow=DB::table('suppliers')->where('id',$supplier)->first();
        $this->assertEquals(120,$supplierRow->total_supplied);$this->assertEquals(100,$supplierRow->total_paid);
        $this->assertEquals(20,$supplierRow->total_debt);$this->assertEquals(0,$supplierRow->credit_balance);
        $cash=DB::table('cash_movements')->where('branch_id',$this->branch)->orderBy('occurred_at')->orderBy('id')->pluck('delta_cents','kind');
        $this->assertEquals(-10000,$cash['purchase_payment']);$this->assertEquals(9000,$cash['sale']);$this->assertEquals(-3000,$cash['sale_return']);
        $this->assertArrayNotHasKey('purchase_return',$cash);
        $this->assertEquals(-4000,DB::table('cash_movements')->where('branch_id',$this->branch)->sum('delta_cents'));

        $ledger=$this->getJson('/api/ledger')->assertOk();
        $this->assertEquals(-4000,$ledger->json('cashCents'));$this->assertEquals(8000,$ledger->json('stockValueCents'));
        $this->postJson('/api/purchases/'.$receipt.'/returns',['items'=>[['productId'=>$this->sku,'quantity'=>7]],'request_key'=>(string)Str::uuid()])
            ->assertUnprocessable();
        $this->assertSame([4.0,8000],$this->stock());
    }
    public function test_supplier_credit_offsets_the_next_delivery_and_refund_is_separate_cash(): void
    {
        $admin=$this->user('admin'); $this->actingAs($admin);
        $supplier=$this->postJson('/api/suppliers',['name'=>'Credit supplier'])->assertOk()->json('supplier.id');
        $first=$this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>5,'costPrice'=>10]],
            'paid'=>50,'request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        // Invoice fully paid, so the whole return value becomes supplier credit and no cash moves.
        $this->postJson('/api/purchases/'.$first.'/returns',['items'=>[['productId'=>$this->sku,'quantity'=>5]],'request_key'=>(string)Str::uuid()])->assertOk();
        $this->assertEquals(50,DB::table('suppliers')->where('id',$supplier)->value('credit_balance'));
        $this->assertEquals(0,DB::table('suppliers')->where('id',$supplier)->value('total_debt'));
        $second=$this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>2,'costPrice'=>10]],
            'paid'=>0,'request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        $this->assertEquals(20,DB::table('purchase_records')->where('id',$second)->value('credit_applied'));
        $this->assertEquals(0,DB::table('purchase_records')->where('id',$second)->value('remaining_amount'));
        $this->assertEquals(30,DB::table('suppliers')->where('id',$supplier)->value('credit_balance'));
        $this->postJson('/api/suppliers/'.$supplier.'/refunds',['amount'=>10,'request_key'=>(string)Str::uuid()])->assertOk();
        $this->assertEquals(20,DB::table('suppliers')->where('id',$supplier)->value('credit_balance'));
        $this->assertEquals(1000,DB::table('cash_movements')->where('kind','supplier_refund')->sum('delta_cents'));
        $this->postJson('/api/suppliers/'.$supplier.'/refunds',['amount'=>999,'request_key'=>(string)Str::uuid()])->assertUnprocessable();
    }

    public function test_every_document_gets_a_sequential_number_for_the_interface(): void
    {
        $admin=$this->user('admin'); $cashier=$this->user('cashier');
        $this->actingAs($admin);
        $supplier=$this->postJson('/api/suppliers',['name'=>'Numbered supplier'])->assertOk()->json('supplier.id');
        $first=$this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>4,'costPrice'=>25]],
            'paid'=>50,'request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        $second=$this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>2,'costPrice'=>25]],
            'paid'=>0,'request_key'=>(string)Str::uuid()])->assertOk()->json('id');
        $this->assertEquals(1,DB::table('purchase_records')->where('id',$first)->value('doc_no'));
        $this->assertEquals(2,DB::table('purchase_records')->where('id',$second)->value('doc_no'));
        $this->actingAs($cashier);
        $sale=$this->postJson('/api/sales',['items'=>[['productId'=>$this->sku,'quantity'=>1,'unitPrice'=>0]],'request_key'=>(string)Str::uuid(),
            'status'=>'completed','discountType'=>'percentage','discountValue'=>0])->assertOk()->json('invoice.id');
        $this->assertEquals(1,DB::table('sales_invoices')->where('id',$sale)->value('doc_no'));
        $this->actingAs($admin);
        $note=$this->postJson('/api/purchases/'.$first.'/returns',['items'=>[['productId'=>$this->sku,'quantity'=>1]],'request_key'=>(string)Str::uuid()])
            ->assertOk()->json('id');
        $this->assertEquals(1,DB::table('purchase_returns')->where('id',$note)->value('doc_no'));
        $ledger=$this->getJson('/api/ledger')->assertOk();
        $rows=collect($ledger->json('movements'));
        $this->assertEquals(1,$rows->firstWhere('document_id',$first)['document_no']);
        $this->assertEquals(2,$rows->firstWhere('document_id',$second)['document_no']);
        $this->assertEquals(1,$rows->firstWhere('document_id',$sale)['document_no']);
        $this->assertEquals(1,$rows->firstWhere('document_id',$note)['document_no']);
    }
}
