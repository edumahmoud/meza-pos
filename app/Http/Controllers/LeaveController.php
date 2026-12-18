<?php
namespace App\Http\Controllers;

use App\Services\DocumentNumbers;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LeaveController extends Controller
{
    public const USERS=['admin','general_manager','branch_manager','supervisor','cashier','storekeeper','employee','worker','cleaner'];
    public const DECIDERS=['admin','general_manager','branch_manager'];
    public const ALLOWANCE=21;
    public function __construct(private Scope $scope) {}

    public function index(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::USERS,true);
        $mine=DB::table('leave_requests as l')->leftJoin('users as d','d.id','=','l.decided_by')
            ->where('l.staff_id',$actor->id)->select('l.*','d.full_name as decider_name')->orderByDesc('l.created_at_ms')->get();
        $queue=$actor->hasAnyRole(self::DECIDERS)
            ? DB::table('leave_requests as l')->join('users as s','s.id','=','l.staff_id')
                ->when(!$actor->hasAnyRole(['admin','general_manager']),fn($q)=>$q->where('l.branch_id',$actor->branch_id))
                ->where('l.staff_id','<>',$actor->id)->where('l.status','pending')
                ->select('l.*','s.full_name as staff_name')->orderBy('l.from_date')->get()
            : collect();
        $year=now('Africa/Cairo')->year;
        $used=(int)DB::table('leave_requests')->where('staff_id',$actor->id)->where('status','approved')->where('leave_type','annual')
            ->whereYear('from_date',$year)->sum('days');
        return ['mine'=>$mine,'queue'=>$queue,'canDecide'=>$actor->hasAnyRole(self::DECIDERS),
            'annualAllowance'=>self::ALLOWANCE,'annualUsed'=>$used,'annualRemaining'=>max(0,self::ALLOWANCE-$used),
            'types'=>['annual'=>'سنوية','sick'=>'مرضية','unpaid'=>'بدون راتب']];
    }

    public function store(Request $request): array
    {
        $actor=$request->user(); $this->scope->action($actor,'add',self::USERS);
        $data=$request->validate(['leave_type'=>['required',Rule::in(['annual','sick','unpaid'])],
            'from_date'=>'required|date|after_or_equal:today','to_date'=>'required|date|after_or_equal:from_date',
            'reason'=>'nullable|string|max:1000','request_key'=>'required|uuid']);
        $from=Carbon::parse($data['from_date']); $to=Carbon::parse($data['to_date']);
        $days=$from->diffInDays($to)+1;
        if($days>60) throw ValidationException::withMessages(['to_date'=>'مدة الطلب كبيرة.']);
        $existing=DB::table('procurement_requests')->where(['actor_id'=>$actor->id,'request_key'=>$data['request_key']])->first();
        if($existing) return ['id'=>$existing->document_id];
        $overlap=DB::table('leave_requests')->where('staff_id',$actor->id)->whereIn('status',['pending','approved'])
            ->where('from_date','<=',$to->toDateString())->where('to_date','>=',$from->toDateString())->exists();
        if($overlap) throw ValidationException::withMessages(['from_date'=>'فيه طلب إجازة متداخل مع التواريخ دي.']);
        $id=(string)Str::uuid();
        DB::table('leave_requests')->insert(['id'=>$id,'staff_id'=>$actor->id,'branch_id'=>$actor->branch_id,'leave_type'=>$data['leave_type'],
            'from_date'=>$from->toDateString(),'to_date'=>$to->toDateString(),'days'=>$days,'reason'=>$data['reason']??null,
            'status'=>'pending','created_at_ms'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('leave')]);
        DB::table('procurement_requests')->insert(['actor_id'=>$actor->id,'request_key'=>$data['request_key'],'kind'=>'leave',
            'input_hash'=>hash('sha256',json_encode($data,JSON_THROW_ON_ERROR)),'document_id'=>$id]);
        return ['id'=>$id,'days'=>$days];
    }

    public function decide(Request $request,string $id): array
    {
        $actor=$request->user(); $this->scope->action($actor,'approve',self::DECIDERS);
        $data=$request->validate(['decision'=>['required',Rule::in(['approved','rejected'])],'note'=>'nullable|string|max:500']);
        $leave=DB::table('leave_requests')->where('id',$id)->first(); abort_unless($leave,404);
        abort_if($leave->staff_id===$actor->id,403,'لا يمكنك البت في طلبك.');
        if(!$actor->hasAnyRole(['admin','general_manager'])) abort_unless($leave->branch_id===$actor->branch_id,403,'خارج فرعك.');
        if($leave->status!=='pending') throw ValidationException::withMessages(['decision'=>'الطلب محسوم بالفعل.']);
        DB::table('leave_requests')->where('id',$id)->where('status','pending')->update(['status'=>$data['decision'],
            'decided_by'=>$actor->id,'decided_at_ms'=>now()->getTimestampMs(),'decision_note'=>$data['note']??null]);
        return ['status'=>$data['decision']];
    }
}
