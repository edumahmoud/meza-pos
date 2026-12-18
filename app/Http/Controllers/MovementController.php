<?php
namespace App\Http\Controllers;
use App\Services\DocumentNumbers;
use App\Services\Ledger;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MovementController extends Controller
{
    public const FINANCE=['admin','general_manager','branch_manager'];
    public const EXPENSE=['admin','general_manager','branch_manager','supervisor'];
    public function __construct(private Scope $scope,private Ledger $ledger){}

    public function index(Request $request): array
    {
        $u=$request->user(); $this->scope->active($u,self::FINANCE,true);
        $cash=DB::table('cash_movements')->where('branch_id',$u->branch_id);
        $stock=DB::table('stock_movements')->where('stock_movements.branch_id',$u->branch_id);
        $totals=(clone $cash)->selectRaw('COALESCE(SUM(delta_cents),0) AS net, COALESCE(SUM(CASE WHEN delta_cents > 0 THEN delta_cents ELSE 0 END),0) AS inflow, COALESCE(-SUM(CASE WHEN delta_cents < 0 THEN delta_cents ELSE 0 END),0) AS outflow')->first();
        $stockValues=DB::table('branch_stocks')->where('branch_id',$u->branch_id)->selectRaw('COALESCE(SUM(quantity),0) as units, COALESCE(SUM(value_cents),0) as cost')->first();
        $cashRows=$cash->selectRaw("id, kind, document_id, occurred_at, delta_cents AS cash_cents, NULL AS quantity_delta, NULL AS stock_value_cents, NULL AS product_name, NULL AS quantity_after")
            ->orderByDesc('occurred_at')->orderByDesc('id')->limit(100)->get();
        $stockRows=$stock->join('products','product_id','=','products.id')->selectRaw('stock_movements.id, kind, document_id, occurred_at, NULL AS cash_cents, quantity_delta, value_delta_cents AS stock_value_cents, products.name AS product_name, quantity_after')
            ->orderByDesc('occurred_at')->orderByDesc('stock_movements.id')->limit(100)->get();
        $combined=$cashRows->concat($stockRows)->sortBy([['occurred_at','desc'],['id','desc']])->take(100)->values();
        $sources=['sale'=>'sales_invoices','sale_return'=>'returns','purchase'=>'purchase_records','purchase_payment'=>'purchase_records',
            'supplier_payment'=>'supplier_payments','purchase_return'=>'purchase_returns','expense'=>'expenses','staff_payment'=>'staff_payments',
            'supplier_refund'=>'supplier_refunds'];
        $numbers=[];
        foreach ($combined as $row) {
            $table=$sources[$row->kind]??null;
            $row->document_no=null;
            if ($table) {
                $cacheKey=$table.':'.$row->document_id;
                if (!array_key_exists($cacheKey,$numbers)) $numbers[$cacheKey]=DB::table($table)->where('id',$row->document_id)->value('doc_no');
                $row->document_no=$numbers[$cacheKey]!==null?(int)$numbers[$cacheKey]:null;
            }
        }
        return ['branch'=>DB::table('branches')->where('id',$u->branch_id)->value('name'),'cashCents'=> (int)$totals->net,'inflowCents'=>(int)$totals->inflow,
            'outflowCents'=>(int)$totals->outflow,'stockValueCents'=>(int)$stockValues->cost,'stockUnits'=>(float)$stockValues->units,'movements'=>$combined];
    }

    public function expense(Request $request): array
    {
        $u=$request->user();$this->scope->action($u,'add',self::EXPENSE);
        $data=$request->validate(['description'=>'required|string|max:500','amount'=>'required|numeric|min:0.01|max:10000000|decimal:0,2',
            'category'=>'nullable|string|max:120','request_key'=>'required|uuid','notes'=>'nullable|string|max:1500']);
        return DB::transaction(function() use($u,$data){
            DB::table('users')->where('id',$u->id)->lockForUpdate()->first();
            $key=['actor_id'=>$u->id,'request_key'=>$data['request_key']];$hash=hash('sha256',json_encode($data,JSON_THROW_ON_ERROR));
            $prev=DB::table('procurement_requests')->where($key)->first();
            if($prev){if($prev->kind!=='expense'||!hash_equals($prev->input_hash,$hash))throw ValidationException::withMessages(['request_key'=>'مفتاح العملية مستخدم لطلب آخر.']);return ['id'=>$prev->document_id];}
            $id=(string)Str::uuid();$amount=Ledger::cents($data['amount']);
            DB::table('expenses')->insert(['id'=>$id,'description'=>$data['description'],'amount'=>$amount/100,'category'=>$data['category']??'general',
                'timestamp'=>now()->getTimestampMs(),'created_by'=>$u->id,'branch_id'=>$u->branch_id,'notes'=>$data['notes']??null,'doc_no'=>DocumentNumbers::next('expense')]);
            $this->ledger->cash($u,'expense',$id,-$amount);
            DB::table('procurement_requests')->insert($key+['kind'=>'expense','input_hash'=>$hash,'document_id'=>$id]);return ['id'=>$id];
        },3);
    }
}
