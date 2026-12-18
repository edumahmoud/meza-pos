<?php
namespace App\Http\Controllers;

use App\Services\Sales;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PosController extends Controller
{
    public function __construct(private Scope $scope, private Sales $sales) {}

    private function settings(): array
    {
        $s=DB::table('system_settings')->where('id',1)->first();
        return ['appName'=>$s->app_name, 'logoUrl'=>$s->logo_url??'', 'currency'=>$s->currency, 'allowInvoiceSuspension'=>(bool)$s->allow_invoice_suspension,
            'globalSystemLock'=>(bool)$s->global_system_lock, 'roleHiddenSections'=>json_decode($s->role_hidden_sections??'{}')];
    }

    private function purchaseAccess(Request $request): bool {return $request->user()->hasAnyRole(['admin','general_manager','branch_manager','supervisor','storekeeper']);}

    private function invoice(object $row, bool $canCost): array
    {
        $items=json_decode($row->items,true,512,JSON_THROW_ON_ERROR);
        if (!$canCost) $items=array_map(fn($item)=>array_merge($item,['wholesalePriceAtSale'=>0,'costCents'=>0]),$items);
        return ['id'=>$row->id,'docNo'=>(int)($row->doc_no??0),'items'=>$items,'totalBeforeDiscount'=>(float)$row->total_before_discount,'discountValue'=>(float)$row->discount_value,
            'discountType'=>$row->discount_type,'netTotal'=>(float)$row->net_total,'customerName'=>$row->customer_name,'customerPhone'=>$row->customer_phone,
            'notes'=>$row->notes,'status'=>$row->status,'createdBy'=>$row->created_by,'creatorUsername'=>$row->creator_username,'branchId'=>$row->branch_id,
            'timestamp'=>(int)$row->timestamp,'isDeleted'=>(bool)$row->is_deleted];
    }

    private function refundRow(object $row, bool $canCost): array
    {
        $items=json_decode($row->items,true,512,JSON_THROW_ON_ERROR);
        if (!$canCost) $items=array_map(fn($item)=>array_merge($item,['wholesalePriceAtSale'=>0,'costCents'=>0]),$items);
        return ['id'=>$row->id,'docNo'=>(int)($row->doc_no??0),'invoiceId'=>$row->invoice_id,'invoiceDocNo'=>(int)($row->invoice_doc_no??0),'items'=>$items,'totalRefund'=>(float)$row->total_refund,
            'createdBy'=>$row->created_by,'branchId'=>$row->branch_id,'timestamp'=>(int)$row->timestamp,'isDeleted'=>(bool)$row->is_deleted];
    }

    private function allowed(Request $request, string $action, array $roles): bool
    {
        try { $this->scope->action($request->user(),$action,$roles); return true; }
        catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) { if ($e->getStatusCode()!==403) throw $e; return false; }
    }

    public function bootstrap(Request $request): array
    {
        $u=$request->user(); abort_if($u->is_deleted || $u->password_reset_required,403);
        $role=$u->getRoleNames()->first(); abort_unless($role,403);
        $saleRole=$u->hasAnyRole(Sales::SELLERS);
        $canCost=$this->purchaseAccess($request);
        $branchAccess=$u->hasAnyRole(['admin','general_manager']) || $this->scope->validBranch($u);
        $products=[]; $invoices=[]; $returns=[];
        $settings=$this->settings();
        if ($branchAccess && ($saleRole || $canCost)) {
            $stock=DB::table('branch_stocks')->where('branch_id',$u->branch_id)->get()->keyBy('product_id');
            $products=DB::table('products')->where('is_deleted',false)->orderBy('name')->limit(1000)->get()->map(fn($p)=>[
                'id'=>$p->id,'code'=>$p->code,'barcode'=>$p->barcode,'category'=>$p->category,'name'=>$p->name,'description'=>$p->description,'wholesalePrice'=>$canCost&&($stock->get($p->id)?->quantity??0)>0?round($stock->get($p->id)->value_cents/$stock->get($p->id)->quantity/100,4):0,
                'retailPrice'=>(float)$p->retail_price,'stock'=>(float)($stock->get($p->id)?->quantity??0),'lowStockThreshold'=>(int)$p->low_stock_threshold,
            ]);
        }
        if ($branchAccess && $saleRole) {
            $invoiceQuery=$this->scope->forBranch(DB::table('sales_invoices'),$u)->where('is_deleted',false);
            if ($role==='cashier') $invoiceQuery->where('created_by',$u->id);
            $invoices=$invoiceQuery->orderByDesc('timestamp')->limit(500)->get()->map(fn($r)=>$this->invoice($r,$canCost));
        }
        if ($branchAccess && $u->hasAnyRole(Sales::RETURNS)) {
            $returns=$this->scope->forBranch(DB::table('returns')->where('returns.is_deleted',false),$u,'returns.branch_id')
                ->leftJoin('sales_invoices as inv','inv.id','=','returns.invoice_id')
                ->select('returns.*','inv.doc_no as invoice_doc_no')->orderByDesc('returns.timestamp')->limit(500)->get()->map(fn($r)=>$this->refundRow($r,$canCost));
        }
        $views=['userProfile'];
        if ($u->hasAnyRole(['admin','general_manager','branch_manager','supervisor']) && $branchAccess) $views[]='dashboard';
        if ($saleRole && $branchAccess) $views[]='sales';
        if ($u->hasAnyRole(Sales::RETURNS) && $branchAccess) $views[]='returns';
        if ($canCost && $branchAccess) { $views[]='inventory'; $views[]='purchases'; }
        if ($u->hasAnyRole(MovementController::FINANCE) && $this->scope->validBranch($u)) $views[]='treasury';
        if ($u->hasAnyRole(StaffController::MANAGERS) && $this->scope->validBranch($u)) $views[]='staff';
        if ($u->hasAnyRole(ReportController::VIEWERS) && $this->scope->validBranch($u)) $views[]='reports';
        if ($u->hasAnyRole(['admin','general_manager'])) $views[]='archive';
        if ($u->hasAnyRole(MessageController::USERS) && $this->scope->validBranch($u)) $views[]='messages';
        if ($u->hasAnyRole(LeaveController::USERS) && $this->scope->validBranch($u)) $views[]='leaves';
        if ($u->hasRole('admin')) $views[]='settings';
        $hidden=(array)$settings['roleHiddenSections'];
        if (!$u->hasAnyRole(['admin','general_manager'])) $views=array_values(array_diff($views,$hidden[$role]??[]));
        return ['products'=>$products,'invoices'=>$invoices,'returns'=>$returns,'settings'=>$settings,'views'=>$views,
            'canSell'=>$this->allowed($request,'sell',Sales::SELLERS),'canReturn'=>$this->allowed($request,'return',Sales::RETURNS)];
    }

    public function checkout(Request $request): array
    {
        $input=$request->validate(['items'=>'required|array|min:1|max:100','items.*.productId'=>'required|uuid|distinct','items.*.quantity'=>'required|integer|min:1|max:10000',
            'request_key'=>'required|uuid','draft_id'=>'nullable|string|max:120','status'=>'required|in:open,completed','discountType'=>'required|in:fixed,percentage',
            'discountValue'=>'required|numeric|min:0|max:10000000','customerName'=>'nullable|string|max:120','customerPhone'=>'nullable|string|max:40','notes'=>'nullable|string|max:2000']);
        return ['invoice'=>$this->invoice($this->sales->checkout($request->user(),$input),$this->purchaseAccess($request))];
    }

    public function refund(Request $request): array
    {
        $data=$request->validate(['invoiceId'=>'required|string|max:120','request_key'=>'required|uuid','items'=>'required|array|min:1|max:100',
            'items.*.productId'=>'required|uuid|distinct','items.*.quantity'=>'required|integer|min:1|max:10000']);
        return ['return'=>$this->refundRow($this->sales->refund($request->user(),$data['invoiceId'],$data['items'],$data['request_key']),$this->purchaseAccess($request))];
    }

    public function updateSettings(Request $request): array
    {
        $this->scope->active($request->user(),['admin']);
        $changes=$request->validate(['app_name'=>'sometimes|required|string|max:120','currency'=>'sometimes|required|string|max:24',
            'allow_invoice_suspension'=>'sometimes|required|boolean','global_system_lock'=>'sometimes|required|boolean']);
        if ($changes) DB::table('system_settings')->where('id',1)->update($changes);
        return ['settings'=>$this->settings()];
    }
}
