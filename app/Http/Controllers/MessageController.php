<?php
namespace App\Http\Controllers;

use App\Services\DocumentNumbers;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MessageController extends Controller
{
    public const USERS=['admin','general_manager','branch_manager','supervisor','cashier','storekeeper','employee','worker','cleaner'];
    public function __construct(private Scope $scope) {}

    public function index(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::USERS,true);
        $inbox=DB::table('staff_messages as m')->join('users as s','s.id','=','m.sender_id')
            ->where(function($q) use($actor){ $q->where('m.recipient_id',$actor->id)
                ->orWhere(fn($b)=>$b->where('m.is_broadcast',true)->where('m.branch_id',$actor->branch_id)); })
            ->where('m.sender_id','<>',$actor->id)
            ->select('m.id','m.body','m.created_at_ms','m.read_at_ms','m.is_broadcast','s.full_name as sender_name','s.id as sender_id')
            ->orderByDesc('m.created_at_ms')->limit(100)->get();
        $inbox=$inbox->map(function($m){$m->is_broadcast=(bool)$m->is_broadcast;return $m;});
        $sent=DB::table('staff_messages as m')->leftJoin('users as r','r.id','=','m.recipient_id')
            ->where('m.sender_id',$actor->id)->select('m.id','m.body','m.created_at_ms','m.read_at_ms','m.is_broadcast','r.full_name as recipient_name')
            ->orderByDesc('m.created_at_ms')->limit(50)->get();
        $sent=$sent->map(function($m){$m->is_broadcast=(bool)$m->is_broadcast;return $m;});
        $colleagues=DB::table('users')->where('is_deleted',false)->where('id','<>',$actor->id)
            ->when(!$actor->hasAnyRole(['admin','general_manager']),fn($q)=>$q->where('branch_id',$actor->branch_id))
            ->orderBy('full_name')->get(['id','full_name','role','branch_id']);
        return ['inbox'=>$inbox,'sent'=>$sent,'colleagues'=>$colleagues,
            'unread'=>$inbox->whereNull('read_at_ms')->count(),
            'canBroadcast'=>$actor->hasAnyRole(['admin','general_manager','branch_manager'])];
    }

    public function store(Request $request): array
    {
        $actor=$request->user(); $this->scope->action($actor,'add',self::USERS);
        $data=$request->validate(['body'=>'required|string|max:2000','recipient_id'=>'nullable|uuid','broadcast'=>'nullable|boolean','request_key'=>'required|uuid']);
        $broadcast=(bool)($data['broadcast']??false);
        if(!$broadcast && empty($data['recipient_id'])) throw ValidationException::withMessages(['recipient_id'=>'اختار مستلمًا أو أرسل للفرع.']);
        if($broadcast){
            abort_unless($actor->hasAnyRole(['admin','general_manager','branch_manager']),403,'الإرسال للفرع لمدير الفرع أو الإدارة.');
            $recipient=null;
        } else {
            $recipient=DB::table('users')->where(['id'=>$data['recipient_id'],'is_deleted'=>false])->first();
            abort_unless($recipient,422,'المستلم غير موجود.');
            abort_if($recipient->id===$actor->id,422,'لا يمكن إرسال رسالة لنفسك.');
            if(!$actor->hasAnyRole(['admin','general_manager'])) abort_unless($recipient->branch_id===$actor->branch_id,403,'المستلم خارج فرعك.');
        }
        $existing=DB::table('procurement_requests')->where(['actor_id'=>$actor->id,'request_key'=>$data['request_key']])->first();
        if($existing) return ['id'=>$existing->document_id];
        $id=(string)Str::uuid();
        DB::table('staff_messages')->insert(['id'=>$id,'branch_id'=>$broadcast?$actor->branch_id:$recipient->branch_id,'sender_id'=>$actor->id,
            'recipient_id'=>$broadcast?null:$recipient->id,'body'=>$data['body'],'created_at_ms'=>now()->getTimestampMs(),'is_broadcast'=>$broadcast,'doc_no'=>DocumentNumbers::next('message')]);
        DB::table('procurement_requests')->insert(['actor_id'=>$actor->id,'request_key'=>$data['request_key'],'kind'=>'message',
            'input_hash'=>hash('sha256',$data['body']),'document_id'=>$id]);
        return ['id'=>$id];
    }

    public function read(Request $request,string $id): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::USERS,true);
        $message=DB::table('staff_messages')->where('id',$id)->first(); abort_unless($message,404);
        $isRecipient=$message->recipient_id===$actor->id
            || ($message->is_broadcast && $message->branch_id===$actor->branch_id);
        abort_unless($isRecipient,403);
        if(!$message->read_at_ms) DB::table('staff_messages')->where('id',$id)->update(['read_at_ms'=>now()->getTimestampMs()]);
        return ['read'=>true];
    }
}
