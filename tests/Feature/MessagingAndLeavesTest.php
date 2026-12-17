<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class MessagingAndLeavesTest extends TestCase
{
    use RefreshDatabase;
    private string $a;
    private string $b;
    private const TEST_PASSWORD='Local_Test_Only_9841';

    protected function setUp(): void
    {
        parent::setUp(); $this->seed();
        $this->a=(string)Str::uuid(); $this->b=(string)Str::uuid();
        DB::table('branches')->insert([['id'=>$this->a,'name'=>'Branch A'],['id'=>$this->b,'name'=>'Branch B']]);
    }
    private function user(string $role,string $branch): User
    {
        $u=User::create(['username'=>'msg-'.Str::lower(Str::random(9)),'full_name'=>'Synthetic '.$role,'password'=>self::TEST_PASSWORD]);
        $u->forceFill(['branch_id'=>$branch,'role'=>$role])->save(); $u->assignRole($role); return $u;
    }
    public function test_direct_messages_stay_in_branch_and_broadcasts_reach_the_branch_only(): void
    {
        $manager=$this->user('branch_manager',$this->a); $clerk=$this->user('cashier',$this->a);
        $outsider=$this->user('cashier',$this->b);
        $this->actingAs($clerk)->postJson('/api/messages',['body'=>'مرحبا','recipient_id'=>$outsider->id,'request_key'=>(string)Str::uuid()])->assertForbidden();
        $this->actingAs($clerk)->postJson('/api/messages',['body'=>'بث','broadcast'=>true,'request_key'=>(string)Str::uuid()])->assertForbidden();
        $key=(string)Str::uuid();
        $id=$this->actingAs($clerk)->postJson('/api/messages',['body'=>'رسالة للمدير','recipient_id'=>$manager->id,'request_key'=>$key])->assertOk()->json('id');
        $this->actingAs($clerk)->postJson('/api/messages',['body'=>'رسالة للمدير','recipient_id'=>$manager->id,'request_key'=>$key])->assertOk()->assertJsonPath('id',$id);
        $this->assertDatabaseCount('staff_messages',1);
        $inbox=$this->actingAs($manager)->getJson('/api/messages')->assertOk()->assertJsonPath('unread',1);
        $this->assertSame('رسالة للمدير',$inbox->json('inbox.0.body'));
        $this->actingAs($manager)->postJson('/api/messages/'.$id.'/read')->assertOk();
        $this->actingAs($manager)->getJson('/api/messages')->assertOk()->assertJsonPath('unread',0);
        $this->actingAs($clerk)->postJson('/api/messages/'.$id.'/read')->assertForbidden();
        $this->actingAs($manager)->postJson('/api/messages',['body'=>'تنبيه للفرع','broadcast'=>true,'request_key'=>(string)Str::uuid()])->assertOk();
        $this->actingAs($clerk)->getJson('/api/messages')->assertOk()->assertJsonPath('inbox.0.is_broadcast',true);
        $this->actingAs($outsider)->getJson('/api/messages')->assertOk()->assertJsonCount(0,'inbox');
    }
    public function test_leave_request_flow_blocks_overlap_and_self_decision(): void
    {
        $manager=$this->user('branch_manager',$this->a); $staff=$this->user('employee',$this->a); $other=$this->user('employee',$this->a);
        $from=Carbon::tomorrow()->toDateString(); $to=Carbon::tomorrow()->addDays(2)->toDateString();
        $this->actingAs($staff);
        $id=$this->postJson('/api/leaves',['leave_type'=>'annual','from_date'=>$from,'to_date'=>$to,'reason'=>'ظرف عائلي','request_key'=>(string)Str::uuid()])
            ->assertOk()->assertJsonPath('days',3)->json('id');
        $this->postJson('/api/leaves',['leave_type'=>'sick','from_date'=>$from,'to_date'=>$from,'request_key'=>(string)Str::uuid()])->assertUnprocessable();
        $this->postJson('/api/leaves/'.$id.'/decision',['decision'=>'approved'])->assertForbidden();
        $this->actingAs($other)->postJson('/api/leaves/'.$id.'/decision',['decision'=>'approved'])->assertForbidden();
        $this->actingAs($manager)->getJson('/api/leaves')->assertOk()->assertJsonCount(1,'queue')->assertJsonPath('canDecide',true);
        $this->actingAs($manager)->postJson('/api/leaves/'.$id.'/decision',['decision'=>'approved','note'=>'تمت الموافقة'])->assertOk();
        $this->actingAs($manager)->postJson('/api/leaves/'.$id.'/decision',['decision'=>'rejected'])->assertUnprocessable();
        $this->actingAs($staff)->getJson('/api/leaves')->assertOk()->assertJsonPath('annualUsed',3)->assertJsonPath('annualRemaining',18)
            ->assertJsonPath('mine.0.status','approved');
    }
}
