<?php
namespace App\Http\Controllers;
use App\Services\Ledger;
use App\Services\Purchases;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProcurementController extends Controller
{
    public function __construct(private Purchases $purchases,private Scope $scope){}
    public function index(Request $request):array {
        $actor=$request->user();$this->scope->active($actor,Purchases::RECEIVERS);
        $query=$this->scope->forBranch(DB::table('purchase_records'),$actor)->where('is_deleted',false)->orderByDesc('timestamp')->orderByDesc('id');
        $filters=$request->validate(['supplier_id'=>'nullable|uuid','page'=>'nullable|integer|min:1']);
        if(!empty($filters['supplier_id']))$query->where('supplier_id',$filters['supplier_id']);
        $page=$query->paginate(50); $rows=$page->getCollection()->map(function($r){$r->items=json_decode($r->items,true,512,JSON_THROW_ON_ERROR);return $r;});
        $ids=$rows->pluck('id');
        $payments=DB::table('supplier_payments')->whereIn('purchase_id',$ids)->orderByDesc('timestamp')->limit(250)->get();
        $returns=DB::table('purchase_returns')->whereIn('purchase_id',$ids)->orderByDesc('timestamp')->get()
            ->map(function($r){$r->items=json_decode($r->items,true,512,JSON_THROW_ON_ERROR);return $r;});
        return ['purchases'=>$rows,'payments'=>$payments,'returns'=>$returns,'page'=>$page->currentPage(),'lastPage'=>$page->lastPage(),'canReceive'=>true,'canPay'=>$actor->hasAnyRole(Purchases::PAYERS)];
    }
    public function receive(Request $request): array {
        $data=$request->validate(['supplier_id'=>'required|uuid','items'=>'required|array|min:1|max:100','items.*.productId'=>'required|uuid|distinct',
            'items.*.quantity'=>'required|integer|min:1|max:10000','items.*.costPrice'=>'required|numeric|min:0|max:10000000|decimal:0,2',
            'paid'=>'required|numeric|min:0|max:100000000|decimal:0,2','notes'=>'nullable|string|max:1500','supplier_reference'=>'nullable|string|max:120','request_key'=>'required|uuid']);
        return ['id'=>$this->purchases->receive($request->user(),$data['supplier_id'],$data['items'],Ledger::cents($data['paid']),$data['notes']??null,$data['supplier_reference']??null,$data['request_key'])];
    }
    public function returns(Request $request,string $id): array {
        $data=$request->validate(['items'=>'required|array|min:1|max:100','items.*.productId'=>'required|uuid|distinct',
            'items.*.quantity'=>'required|integer|min:1|max:10000','notes'=>'nullable|string|max:1500','request_key'=>'required|uuid']);
        return ['id'=>$this->purchases->returnToSupplier($request->user(),$id,$data['items'],$data['notes']??null,$data['request_key'])];
    }
    public function refund(Request $request,string $supplierId): array {
        $data=$request->validate(['amount'=>'required|numeric|min:0.01|max:100000000|decimal:0,2','notes'=>'nullable|string|max:1500','request_key'=>'required|uuid']);
        return ['id'=>$this->purchases->refundCredit($request->user(),$supplierId,Ledger::cents($data['amount']),$data['notes']??null,$data['request_key'])];
    }
    public function pay(Request $request,string $id): array {
        $data=$request->validate(['supplier_id'=>'required|uuid','amount'=>'required|numeric|min:0.01|max:100000000|decimal:0,2','notes'=>'nullable|string|max:1500','request_key'=>'required|uuid']);
        return ['id'=>$this->purchases->pay($request->user(),$data['supplier_id'],$id,Ledger::cents($data['amount']),$data['notes']??null,$data['request_key'])];
    }
}
