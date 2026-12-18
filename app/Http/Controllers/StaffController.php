<?php
namespace App\Http\Controllers;

use App\Models\User;
use App\Services\DocumentNumbers;
use App\Services\Ledger;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StaffController extends Controller
{
    public const MANAGERS=['admin','general_manager','branch_manager'];
    public const TYPES=['راتب'=>'salary','حافز'=>'bonus','سلفة'=>'loan','خصم'=>'deduction'];
    public function __construct(private Scope $scope,private Ledger $ledger) {}

    private function manage(Request $request): User
    {
        $actor=$request->user(); $this->scope->action($actor,'edit',self::MANAGERS); return $actor;
    }
    private function seniorityOf(string $role): int
    {
        return (int)DB::table('app_roles')->where('role_key',$role)->value('seniority');
    }
    private function guardRole(User $actor,string $role,?string $branchId=null): void
    {
        $target=$this->seniorityOf($role);
        abort_if($target>=$this->seniorityOf($actor->getRoleNames()->first()??'employee') && !$actor->hasRole('admin'),403,'لا يمكن إدارة دور أعلى من دورك.');
        if(!$actor->hasAnyRole(['admin','general_manager'])) abort_if($branchId!==$actor->branch_id,403,'خارج فرعك.');
    }

    public function index(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::MANAGERS);
        $query=DB::table('users')->where('users.is_deleted',false)->where('users.id','<>',$actor->id)
            ->select('users.id','users.full_name','users.username','users.phone_number','users.role','users.branch_id','users.salary',
                'users.days_worked_accumulated','users.total_days_worked','users.has_performance_tracking');
        if(!$actor->hasAnyRole(['admin','general_manager'])) $query->where('users.branch_id',$actor->branch_id);
        $staff=$query->orderBy('users.full_name')->get();
        $payments=DB::table('staff_payments')->whereIn('staff_id',$staff->pluck('id'))->orderByDesc('payment_date')->limit(300)->get();
        $branches=DB::table('branches')->where('is_deleted',false)->when(!$actor->hasAnyRole(['admin','general_manager']),fn($q)=>$q->where('id',$actor->branch_id))->get(['id','name']);
        return ['staff'=>$staff,'payments'=>$payments,'branches'=>$branches,'types'=>self::TYPES,
            'canManageBranches'=>$actor->hasAnyRole(['admin','general_manager'])];
    }

    public function store(Request $request): array
    {
        $actor=$this->manage($request);
        $data=$request->validate(['full_name'=>'required|string|max:160','phone_number'=>'nullable|string|max:40',
            'role'=>['required','string',Rule::exists('app_roles','role_key')],'branch_id'=>'required|uuid','salary'=>'required|numeric|min:0|max:10000000|decimal:0,2',
            'employee_number'=>'nullable|string|max:40','email'=>'nullable|email|max:160','address'=>'nullable|string|max:255',
            'hiring_date'=>'nullable|date','notes'=>'nullable|string|max:500','is_active'=>'sometimes|boolean']);
        $this->guardRole($actor,$data['role'],$data['branch_id']);
        abort_unless(DB::table('branches')->where(['id'=>$data['branch_id'],'is_deleted'=>false])->exists(),422,'الفرع غير موجود.');
        $temporary=Str::password(14,true,true,false,false);
        $username='u-'.Str::lower(Str::random(8));
        $id=(string)Str::uuid();
        DB::table('users')->insert(['id'=>$id,'username'=>$username,'full_name'=>$data['full_name'],'phone_number'=>$data['phone_number']??null,
            'password'=>bcrypt($temporary),'password_reset_required'=>true,'role'=>$data['role'],'branch_id'=>$data['branch_id'],'salary'=>$data['salary'],
            'employee_number'=>$data['employee_number']??null,'email'=>$data['email']??null,'address'=>$data['address']??null,
            'hiring_date'=>$data['hiring_date']??now()->toDateString(),'notes'=>$data['notes']??null,'is_active'=>$data['is_active']??true]);
        DB::table('model_has_roles')->insert(['role_id'=>DB::table('roles')->where('name',$data['role'])->value('id'),'model_type'=>User::class,'model_id'=>$id]);
        // The temporary password is returned once, for the manager to hand over; the user must change it at first sign-in.
        return ['id'=>$id,'username'=>$username,'temporary_password'=>$temporary];
    }

    public function update(Request $request,string $id): array
    {
        $actor=$this->manage($request);
        $staff=DB::table('users')->where(['id'=>$id,'is_deleted'=>false])->first(); abort_unless($staff,404);
        if(!$actor->hasAnyRole(['admin','general_manager'])) abort_unless($staff->branch_id===$actor->branch_id,403);
        $data=$request->validate(['full_name'=>'sometimes|required|string|max:160','phone_number'=>'nullable|string|max:40',
            'salary'=>'sometimes|required|numeric|min:0|max:10000000|decimal:0,2','role'=>['sometimes','required','string',Rule::exists('app_roles','role_key')],
            'branch_id'=>'sometimes|required|uuid']);
        if(isset($data['role'])) $this->guardRole($actor,$data['role'],$staff->branch_id);
        if(isset($data['branch_id'])) { $this->guardRole($actor,$data['role']??$staff->role,$data['branch_id']);
            abort_unless(DB::table('branches')->where(['id'=>$data['branch_id'],'is_deleted'=>false])->exists(),422,'الفرع غير موجود.'); }
        DB::transaction(function() use($id,$data,$staff){
            $role=$data['role']??null; unset($data['role']);
            if($data) DB::table('users')->where('id',$id)->update($data);
            if($role && $role!==$staff->role){
                DB::table('users')->where('id',$id)->update(['role'=>$role]);
                DB::table('model_has_roles')->where(['model_type'=>User::class,'model_id'=>$id])->delete();
                DB::table('model_has_roles')->insert(['role_id'=>DB::table('roles')->where('name',$role)->value('id'),'model_type'=>User::class,'model_id'=>$id]);
            }
        },3);
        return ['id'=>$id];
    }

    public function destroy(Request $request,string $id): array
    {
        $actor=$this->manage($request);
        $reason=$request->validate(['reason'=>'required|string|max:500'])['reason'];
        abort_if($id===$actor->id,422,'لا يمكن تعطيل حسابك.');
        DB::transaction(function() use($actor,$id,$reason){
            $staff=DB::table('users')->where(['id'=>$id,'is_deleted'=>false])->lockForUpdate()->first(); abort_unless($staff,404);
            if(!$actor->hasAnyRole(['admin','general_manager'])) abort_unless($staff->branch_id===$actor->branch_id,403);
            if($staff->role==='admin') throw ValidationException::withMessages(['reason'=>'لا يمكن تعطيل حساب مدير عام من هنا.']);
            DB::table('unified_archive')->insert(['id'=>(string)Str::uuid(),'item_type'=>'staff','item_id'=>$id,'original_data'=>json_encode($staff,JSON_THROW_ON_ERROR),
                'deleted_by'=>$actor->id,'deleter_name'=>$actor->full_name,'reason'=>$reason,'timestamp'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('archive')]);
            DB::table('users')->where('id',$id)->update(['is_deleted'=>true,'deletion_reason'=>$reason,'deletion_timestamp'=>now()->toDateTimeString()]);
            DB::table('sessions')->where('user_id',$id)->delete();
        },3);
        return ['deactivated'=>true];
    }

    public function pay(Request $request,string $id): array
    {
        $actor=$this->manage($request);
        $data=$request->validate(['amount'=>'required|numeric|min:0.01|max:10000000|decimal:0,2','payment_type'=>'required|string|in:راتب,حافز,سلفة,خصم',
            'notes'=>'nullable|string|max:1500','request_key'=>'required|uuid']);
        $staff=DB::table('users')->where(['id'=>$id,'is_deleted'=>false])->first(); abort_unless($staff,404);
        if(!$actor->hasAnyRole(['admin','general_manager'])) abort_unless($staff->branch_id===$actor->branch_id,403);
        $cents=Ledger::cents($data['amount']);
        $paymentId=DB::transaction(function() use($actor,$staff,$data,$cents,$id){
            DB::table('users')->where('id',$actor->id)->lockForUpdate()->first();
            $hash=hash('sha256',json_encode([$id,$data['amount'],$data['payment_type'],$data['notes']??null],JSON_THROW_ON_ERROR));
            $existing=DB::table('procurement_requests')->where(['actor_id'=>$actor->id,'request_key'=>$data['request_key']])->first();
            if($existing){ if($existing->kind!=='staff_payment'||!hash_equals($existing->input_hash,$hash)) throw ValidationException::withMessages(['request_key'=>'مفتاح الطلب مستخدم لعملية أخرى.']); return $existing->document_id; }
            $paymentId=(string)Str::uuid();
            DB::table('staff_payments')->insert(['id'=>$paymentId,'staff_id'=>$id,'amount'=>$cents/100,'payment_type'=>$data['payment_type'],
                'payment_date'=>now('Africa/Cairo')->toDateString(),'notes'=>$data['notes']??null,'created_by'=>$actor->id,'doc_no'=>DocumentNumbers::next('staff_payment')]);
            if($data['payment_type']==='راتب') DB::table('users')->where('id',$id)->update(['days_worked_accumulated'=>0]);
            if($data['payment_type']==='خصم') DB::table('users')->where('id',$id)->increment('discounts_accumulated',$cents/100);
            if($data['payment_type']!=='خصم') $this->ledger->cash($actor,'staff_payment',$paymentId,-$cents);
            DB::table('procurement_requests')->insert(['actor_id'=>$actor->id,'request_key'=>$data['request_key'],'kind'=>'staff_payment','input_hash'=>$hash,'document_id'=>$paymentId]);
            return $paymentId;
        },3);
        return ['id'=>$paymentId];
    }
}
