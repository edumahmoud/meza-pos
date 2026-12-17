<?php
namespace Tests\Feature;

use App\Models\User;
use App\Services\Purchases;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class PhaseOneTest extends TestCase
{
    use RefreshDatabase;
    private string $a;
    private string $b;
    private string $sku;
    private const TEST_PASSWORD='Local_Test_Only_9841';

    protected function setUp(): void
    {
        parent::setUp(); $this->seed();
        $this->a=(string)Str::uuid();$this->b=(string)Str::uuid();$this->sku=(string)Str::uuid();
        DB::table('branches')->insert([['id'=>$this->a,'name'=>'Test branch A'],['id'=>$this->b,'name'=>'Test branch B']]);
        DB::table('products')->insert(['id'=>$this->sku,'code'=>'LOCAL-TEST-SKU','name'=>'Synthetic test product','retail_price'=>30,'wholesale_price'=>10]);
        DB::table('branch_stocks')->insert([['branch_id'=>$this->a,'product_id'=>$this->sku,'quantity'=>5,'value_cents'=>5000],['branch_id'=>$this->b,'product_id'=>$this->sku,'quantity'=>10,'value_cents'=>10000]]);
    }
    private function user(string $role,string $branch,bool $reset=false): User
    {
        $u=User::create(['username'=>'test-'.Str::lower(Str::random(10)),'full_name'=>'Synthetic test user','password'=>self::TEST_PASSWORD,'password_reset_required'=>$reset]);
        $u->forceFill(['branch_id'=>$branch,'role'=>$role])->save();$u->assignRole($role);return $u;
    }
    private function cart(int $quantity=2): array
    {
        return ['items'=>[['productId'=>$this->sku,'quantity'=>$quantity,'unitPrice'=>0]],'request_key'=>(string)Str::uuid(),
            'status'=>'completed','discountType'=>'percentage','discountValue'=>10,'created_by'=>(string)Str::uuid(),'branch_id'=>$this->b];
    }
    private function stock(string $branch): float
    {
        return (float)DB::table('branch_stocks')->where(['branch_id'=>$branch,'product_id'=>$this->sku])->value('quantity');
    }
    public function test_credentials_are_hashed_reset_path_is_required_and_profile_cannot_change_roles(): void
    {
        $u=$this->user('cashier',$this->a,true);
        $this->assertNotSame(self::TEST_PASSWORD,$u->getAuthPassword());
        $this->getJson('/api/pos')->assertUnauthorized();
        $this->postJson('/api/session',['username'=>$u->username,'password'=>'incorrect'])->assertUnprocessable();
        $this->postJson('/api/session',['username'=>$u->username,'password'=>self::TEST_PASSWORD])->assertOk()->assertJsonPath('resetRequired',true);
        $this->getJson('/api/pos')->assertForbidden();
        $new='Only_For_Tests_5831';
        $this->postJson('/api/session/reset',['password'=>$new])->assertOk()->assertJsonPath('user.role','cashier')->assertJsonMissingPath('user.password');
        $this->assertTrue(Hash::check($new,$u->fresh()->getAuthPassword()));
        $this->patchJson('/api/profile',['phone_number'=>null,'role'=>'admin','branch_id'=>$this->b])->assertOk()->assertJsonPath('user.role','cashier')->assertJsonPath('user.branchId',$this->a);
        $this->patchJson('/api/profile',['password'=>self::TEST_PASSWORD,'current_password'=>'incorrect'])->assertUnprocessable();
        $this->patchJson('/api/settings',['global_system_lock'=>true])->assertForbidden();
        $this->deleteJson('/api/session')->assertOk();
        $this->getJson('/api/pos')->assertUnauthorized();
    }
    public function test_cashier_sale_uses_server_price_and_branch_and_is_idempotent(): void
    {
        $u=$this->user('cashier',$this->a);$this->actingAs($u);$payload=$this->cart();
        $this->getJson('/api/pos')->assertOk()->assertJsonPath('products.0.stock',5)->assertJsonPath('products.0.wholesalePrice',0);
        $result=$this->postJson('/api/sales',$payload)->assertOk()->assertJsonPath('invoice.netTotal',54)->assertJsonPath('invoice.branchId',$this->a)->assertJsonPath('invoice.createdBy',$u->id)->json('invoice.id');
        $this->assertMatchesRegularExpression('/^INV-[0-9A-Z]{26}$/',$result);
        $this->postJson('/api/sales',$payload)->assertOk()->assertJsonPath('invoice.id',$result);
        $this->assertDatabaseCount('sales_invoices',1);$this->assertSame(3.0,$this->stock($this->a));$this->assertSame(10.0,$this->stock($this->b));
        $this->actingAs($this->user('supervisor',$this->b))->getJson('/api/pos')->assertOk()->assertJsonCount(0,'invoices');
    }
    public function test_insufficient_stock_rolls_back_and_draft_is_completed_in_place(): void
    {
        $this->actingAs($this->user('cashier',$this->a));
        $this->postJson('/api/sales',$this->cart(6))->assertUnprocessable();
        $this->assertDatabaseCount('sales_invoices',0);$this->assertSame(5.0,$this->stock($this->a));
        $draft=$this->cart();$draft['status']='open';
        $id=$this->postJson('/api/sales',$draft)->assertOk()->json('invoice.id');
        $this->assertSame(5.0,$this->stock($this->a));
        $complete=$this->cart()+['draft_id'=>$id];
        $this->postJson('/api/sales',$complete)->assertOk()->assertJsonPath('invoice.id',$id)->assertJsonPath('invoice.status','completed');
        $this->postJson('/api/sales',$draft)->assertOk()->assertJsonPath('invoice.id',$id);
        $this->assertSame(3.0,$this->stock($this->a));$this->assertDatabaseCount('sales_invoices',1);
    }
    public function test_return_restocks_once_accounts_for_discount_and_blocks_cross_branch(): void
    {
        $cashier=$this->user('cashier',$this->a);$this->actingAs($cashier);
        $id=$this->postJson('/api/sales',$this->cart())->assertOk()->json('invoice.id');
        $body=['invoiceId'=>$id,'request_key'=>(string)Str::uuid(),'items'=>[['productId'=>$this->sku,'quantity'=>2]]];
        $this->postJson('/api/returns',$body)->assertForbidden();
        $this->actingAs($this->user('supervisor',$this->b))->postJson('/api/returns',$body)->assertNotFound();
        $this->actingAs($this->user('supervisor',$this->a));
        $this->postJson('/api/returns',$body)->assertOk()->assertJsonPath('return.totalRefund',54);
        $this->postJson('/api/returns',$body)->assertOk();
        $body['request_key']=(string)Str::uuid();$this->postJson('/api/returns',$body)->assertUnprocessable();
        $this->assertDatabaseCount('returns',1);$this->assertSame(5.0,$this->stock($this->a));$this->assertSame(10.0,$this->stock($this->b));
    }
    public function test_procurement_services_update_inventory_and_balances_together(): void
    {
        $manager=$this->user('branch_manager',$this->a);
        $supplier=(string)Str::uuid();DB::table('suppliers')->insert(['id'=>$supplier,'name'=>'Synthetic supplier']);
        $service=app(Purchases::class);
        $id=$service->receive($manager,$supplier,[['productId'=>$this->sku,'quantity'=>5,'costPrice'=>20]],3000);
        $this->assertSame(10.0,$this->stock($this->a));
        $this->assertEquals(15000,DB::table('branch_stocks')->where(['product_id'=>$this->sku,'branch_id'=>$this->a])->value('value_cents'));
        $this->assertEquals(10000,DB::table('branch_stocks')->where(['product_id'=>$this->sku,'branch_id'=>$this->b])->value('value_cents'));
        $this->assertEquals(-3000,DB::table('cash_movements')->where('document_id',$id)->value('delta_cents'));
        $service->pay($manager,$supplier,$id,2000);
        $this->assertEquals(50,DB::table('suppliers')->where('id',$supplier)->value('total_debt'));
        $this->assertEquals(50,DB::table('purchase_records')->where('id',$id)->value('remaining_amount'));
    }
}
