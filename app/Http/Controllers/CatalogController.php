<?php
namespace App\Http\Controllers;

use App\Models\User;
use App\Services\DocumentNumbers;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CatalogController extends Controller
{
    const MANAGERS=['admin','general_manager'];
    const READERS=['admin','general_manager','branch_manager','supervisor','storekeeper'];
    public function __construct(private Scope $scope, private \App\Services\Ledger $ledger) {}

    private function manage(User $actor): void
    {
        $this->scope->active($actor,self::MANAGERS);
        abort_if(DB::table('system_settings')->where('id',1)->value('global_system_lock')&&!$actor->hasRole('admin'),403);
    }

    private function archive(User $actor,string $type,object $row,string $reason): void
    {
        DB::table('unified_archive')->insert(['id'=>(string)Str::uuid(),'item_type'=>$type,'item_id'=>$row->id,
            'original_data'=>json_encode($row,JSON_THROW_ON_ERROR),'deleted_by'=>$actor->id,'deleter_name'=>$actor->full_name,
            'reason'=>$reason,'timestamp'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('archive')]);
    }

    public function suppliers(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::READERS);
        $query=DB::table('suppliers')->where('suppliers.is_deleted',false)->select('id','name','phone','tax_number');
        if ($actor->hasAnyRole(self::MANAGERS)) {
            $query->addSelect('total_supplied','total_paid','total_debt','credit_balance');
        } else {
            // Directory is shared. A branch role sees balances for its own purchase invoices only.
            foreach (['total_supplied'=>'total_amount','total_paid'=>'paid_amount','total_debt'=>'remaining_amount','credit_balance'=>'credit_applied'] as $alias=>$column) {
                $query->addSelect([$alias=>DB::table('purchase_records')->whereColumn('supplier_id','suppliers.id')->where('branch_id',$actor->branch_id)
                    ->where('is_deleted',false)->selectRaw("COALESCE(SUM($column), 0)")]);
            }
        }
        $page=$query->orderBy('name')->orderBy('id')->paginate(100);
        return ['suppliers'=>$page->items(),'page'=>$page->currentPage(),'lastPage'=>$page->lastPage(),'canManage'=>$actor->hasAnyRole(self::MANAGERS)];
    }

    public function createSupplier(Request $request): array
    {
        $this->manage($request->user());
        $data=$request->validate(['name'=>'required|string|max:160','phone'=>'nullable|string|max:40','tax_number'=>'nullable|string|max:80']);
        $id=(string)Str::uuid(); DB::table('suppliers')->insert(['id'=>$id]+$data);
        return ['supplier'=>DB::table('suppliers')->where('id',$id)->first()];
    }

    public function changeSupplier(Request $request,string $id): array
    {
        $this->manage($request->user());
        $data=$request->validate(['name'=>'sometimes|required|string|max:160','phone'=>'nullable|string|max:40','tax_number'=>'nullable|string|max:80']);
        return DB::transaction(function() use($id,$data){
            $row=DB::table('suppliers')->where('id',$id)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($row,404);
            if ($data) DB::table('suppliers')->where('id',$id)->update($data);
            return ['supplier'=>DB::table('suppliers')->where('id',$id)->first()];
        },3);
    }

    public function archiveSupplier(Request $request,string $id): array
    {
        $actor=$request->user(); $this->manage($actor);
        $reason=$request->validate(['reason'=>'required|string|max:500'])['reason'];
        DB::transaction(function() use($actor,$id,$reason){
            $row=DB::table('suppliers')->where('id',$id)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($row,404);
            if ((float)$row->total_debt!==0.0 || DB::table('purchase_records')->where('supplier_id',$id)->where('is_deleted',false)->where('remaining_amount','<>',0)->exists())
                throw ValidationException::withMessages(['reason'=>'لا يمكن أرشفة المورد قبل تسوية الرصيد.']);
            $this->archive($actor,'supplier',$row,$reason); DB::table('suppliers')->where('id',$id)->update(['is_deleted'=>true]);
        },3);
        return ['archived'=>true];
    }

    public function createProduct(Request $request): array
    {
        $this->manage($request->user());
        $data=$request->validate(['code'=>['nullable','string','max:80','regex:/^[A-Za-z0-9._ -]+$/',Rule::unique('products','code')],
            'barcode'=>'nullable|string|max:40|unique:products,barcode','category'=>'nullable|string|max:80',
            'name'=>'required|string|max:160','description'=>'nullable|string|max:1500','retail_price'=>'required|numeric|min:0|max:10000000|decimal:0,2',
            'low_stock_threshold'=>'sometimes|required|integer|min:0|max:100000',
            'opening_stock'=>'sometimes|integer|min:0|max:1000000',
            'cost_price'=>'sometimes|numeric|min:0|max:10000000|decimal:0,2']);
        // Auto code: <CATEGORY PREFIX>-<sequence> and a unique numeric barcode, so every product is scannable on creation.
        $category=trim((string)($data['category']??''));
        $prefix=$category!=='' ? strtoupper(substr(preg_replace('/[^A-Za-z0-9]/','',$category)!=='' ? preg_replace('/[^A-Za-z0-9]/','',$category) : 'GEN',0,3)) : 'GEN';
        if (empty($data['code'])) {
            $seq=(int) DB::table('products')->where('code','like',$prefix.'-%')->count()+1;
            do { $candidate=sprintf('%s-%04d',$prefix,$seq); $seq++; }
            while (DB::table('products')->where('code',$candidate)->exists());
            $data['code']=$candidate;
        }
        if (empty($data['barcode'])) {
            do { $barcode=(string) random_int(2000000000000, 2999999999999); }
            while (DB::table('products')->where('barcode',$barcode)->exists());
            $data['barcode']=$barcode;
        }
        $opening=(int)($data['opening_stock']??0);
        $cost=(float)($data['cost_price']??0);
        unset($data['opening_stock'],$data['cost_price']);
        $id=(string)Str::uuid();
        DB::transaction(function () use ($request,$data,$id,$opening,$cost) {
            DB::table('products')->insert(['id'=>$id,'wholesale_price'=>$cost,'stock'=>$opening]+$data);
            if ($opening > 0) {
                $this->ledger->stock($request->user(),$id,'opening',$id,$opening,(int) round($cost*100*$opening));
            }
        },3);
        return ['id'=>$id];
    }

    public function changeProduct(Request $request,string $id): array
    {
        $this->manage($request->user());
        $data=$request->validate(['name'=>'sometimes|required|string|max:160','description'=>'nullable|string|max:1500',
            'retail_price'=>'sometimes|required|numeric|min:0|max:10000000|decimal:0,2','low_stock_threshold'=>'sometimes|required|integer|min:0|max:100000']);
        // Never set stock or landed cost through a product edit. Those require a stock movement.
        abort_if(array_intersect(array_keys($request->all()),['stock','wholesale_price','quantity','branch_id']),422,'Use a stock movement.');
        DB::transaction(function() use($id,$data){
            $row=DB::table('products')->where('id',$id)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($row,404);
            if ($data) DB::table('products')->where('id',$id)->update($data);
        },3);
        return ['id'=>$id];
    }

    public function archiveProduct(Request $request,string $id): array
    {
        $actor=$request->user(); $this->manage($actor);
        $reason=$request->validate(['reason'=>'required|string|max:500'])['reason'];
        DB::transaction(function() use($actor,$id,$reason){
            $row=DB::table('products')->where('id',$id)->where('is_deleted',false)->lockForUpdate()->first(); abort_unless($row,404);
            if (DB::table('branch_stocks')->where('product_id',$id)->where('quantity','<>',0)->exists())
                throw ValidationException::withMessages(['reason'=>'لا يمكن أرشفة صنف له رصيد في أي فرع.']);
            $this->archive($actor,'product',$row,$reason);
            DB::table('products')->where('id',$id)->update(['is_deleted'=>true,'deletion_reason'=>$reason,'deletion_timestamp'=>now()->getTimestampMs(),'deleted_by'=>$actor->id]);
        },3);
        return ['archived'=>true];
    }
}
