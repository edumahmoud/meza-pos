<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class StaffAndReportsTest extends TestCase
{
    use RefreshDatabase;
    private string $branch;
    private string $sku;
    private const TEST_PASSWORD='Local_Test_Only_9841';

    protected function setUp(): void
    {
        parent::setUp(); $this->seed();
        $this->branch=(string)Str::uuid(); $this->sku=(string)Str::uuid();
        DB::table('branches')->insert(['id'=>$this->branch,'name'=>'Staff branch']);
        DB::table('products')->insert(['id'=>$this->sku,'code'=>'STAFF-SKU','name'=>'Staff product','retail_price'=>50]);
    }
    private function user(string $role,?string $branch=null): User
    {
        $u=User::create(['username'=>'staff-'.Str::lower(Str::random(9)),'full_name'=>'Synthetic staff user','password'=>self::TEST_PASSWORD]);
        $u->forceFill(['branch_id'=>$branch??$this->branch,'role'=>$role])->save(); $u->assignRole($role); return $u;
    }
    public function test_branches_staff_creation_and_role_ceiling(): void
    {
        $admin=$this->user('admin'); $manager=$this->user('branch_manager');
        $this->actingAs($manager)->postJson('/api/branches',['name'=>'Blocked branch'])->assertForbidden();
        $this->actingAs($admin);
        $newBranch=$this->postJson('/api/branches',['name'=>'Second branch','location'=>'Cairo'])->assertOk()->json('id');
        $created=$this->postJson('/api/staff',['full_name'=>'Synthetic cashier','role'=>'cashier','branch_id'=>$newBranch,'salary'=>4500])
            ->assertOk()->assertJsonStructure(['id','username','temporary_password']);
        $this->assertGreaterThanOrEqual(14,strlen($created['temporary_password']));
        $this->assertTrue((bool)DB::table('users')->where('id',$created['id'])->value('password_reset_required'));
        $this->actingAs($manager)->postJson('/api/staff',['full_name'=>'Too senior','role'=>'general_manager','branch_id'=>$this->branch,'salary'=>9000])
            ->assertForbidden();
        $this->actingAs($manager)->postJson('/api/staff',['full_name'=>'Out of branch','role'=>'cashier','branch_id'=>$newBranch,'salary'=>1000])
            ->assertForbidden();
        $this->actingAs($admin)->deleteJson('/api/branches/'.$newBranch,['reason'=>'Synthetic cleanup'])->assertUnprocessable();
        $this->actingAs($admin)->getJson('/api/branches')->assertOk()->assertJsonFragment(['name'=>'Second branch']);
    }
    public function test_new_staff_must_reset_password_before_use(): void
    {
        $admin=$this->user('admin');
        $created=$this->actingAs($admin)->postJson('/api/staff',['full_name'=>'Synthetic supervisor','role'=>'supervisor','branch_id'=>$this->branch,'salary'=>6000])
            ->assertOk()->json();
        $this->postJson('/api/session',['username'=>$created['username'],'password'=>$created['temporary_password']])->assertOk()->assertJsonPath('resetRequired',true);
        $this->getJson('/api/pos')->assertForbidden();
        $this->postJson('/api/session/reset',['password'=>'Chosen_By_Staff_7412'])->assertOk()->assertJsonPath('user.role','supervisor');
        $this->getJson('/api/pos')->assertOk();
    }
    public function test_payroll_moves_cash_once_and_resets_worked_days(): void
    {
        $admin=$this->user('admin'); $staff=$this->user('cashier');
        DB::table('users')->where('id',$staff->id)->update(['days_worked_accumulated'=>20,'salary'=>3000]);
        $key=(string)Str::uuid();
        $this->actingAs($admin);
        $first=$this->postJson('/api/staff/'.$staff->id.'/payments',['amount'=>2000,'payment_type'=>'راتب','request_key'=>$key])->assertOk()->json('id');
        $this->postJson('/api/staff/'.$staff->id.'/payments',['amount'=>2000,'payment_type'=>'راتب','request_key'=>$key])->assertOk()->assertJsonPath('id',$first);
        $this->assertDatabaseCount('staff_payments',1);
        $this->assertEquals(-200000,DB::table('cash_movements')->where('document_id',$first)->value('delta_cents'));
        $this->assertEquals(0,DB::table('users')->where('id',$staff->id)->value('days_worked_accumulated'));
        $this->postJson('/api/staff/'.$staff->id.'/payments',['amount'=>100,'payment_type'=>'خصم','request_key'=>(string)Str::uuid()])->assertOk();
        $this->assertEquals(1,DB::table('cash_movements')->where('kind','staff_payment')->count());
        $this->assertEquals(100,DB::table('users')->where('id',$staff->id)->value('discounts_accumulated'));
        $this->postJson('/api/staff/'.$staff->id.'/payments',['amount'=>50,'payment_type'=>'غير معروف','request_key'=>(string)Str::uuid()])->assertUnprocessable();
    }
    public function test_reports_use_stored_branch_cost_and_stay_inside_the_branch(): void
    {
        $admin=$this->user('admin'); $manager=$this->user('branch_manager');
        $this->actingAs($admin);
        $supplier=$this->postJson('/api/suppliers',['name'=>'Report supplier'])->assertOk()->json('supplier.id');
        $this->postJson('/api/purchases',['supplier_id'=>$supplier,'items'=>[['productId'=>$this->sku,'quantity'=>10,'costPrice'=>20]],'paid'=>200,
            'request_key'=>(string)Str::uuid()])->assertOk();
        $cashier=$this->user('cashier');
        $this->actingAs($cashier)->postJson('/api/sales',['items'=>[['productId'=>$this->sku,'quantity'=>2,'unitPrice'=>0]],'request_key'=>(string)Str::uuid(),
            'status'=>'completed','discountType'=>'percentage','discountValue'=>0])->assertOk();
        $this->actingAs($admin)->postJson('/api/expenses',['description'=>'Synthetic expense','amount'=>25,'request_key'=>(string)Str::uuid()])->assertOk();
        $report=$this->actingAs($admin)->getJson('/api/reports')->assertOk();
        $row=collect($report->json('branches'))->firstWhere('branchId',$this->branch);
        $this->assertSame(10000,$row['netSalesCents']);
        $this->assertSame(4000,$row['costOfGoodsCents']);
        $this->assertSame(6000,$row['grossProfitCents']);
        $this->assertSame(2500,$row['expensesCents']);
        $this->assertSame(16000,$row['stockValueCents']);
        $this->assertSame(-20000+10000-2500,$row['netCashCents']);
        $this->actingAs($manager)->getJson('/api/reports')->assertOk()->assertJsonCount(1,'branches');
        $this->actingAs($manager)->getJson('/api/archive')->assertForbidden();
        $this->actingAs($admin)->deleteJson('/api/staff/'.$cashier->id,['reason'=>'Synthetic deactivation'])->assertOk();
        $this->actingAs($admin)->getJson('/api/archive')->assertOk()->assertJsonFragment(['item_type'=>'staff']);
        $this->postJson('/api/session',['username'=>$cashier->username,'password'=>self::TEST_PASSWORD])->assertUnprocessable();
    }
}
