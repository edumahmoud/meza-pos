<?php
namespace App\Http\Controllers;

use App\Services\DocumentNumbers;
use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BranchController extends Controller
{
    public const MANAGERS=['admin','general_manager'];
    public function __construct(private Scope $scope) {}

    public function index(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::MANAGERS);
        $rows=DB::table('branches')->where('is_deleted',false)->orderBy('name')->get()->map(function($b){
            $b->staff_count=DB::table('users')->where('branch_id',$b->id)->where('is_deleted',false)->count();
            $b->stock_value_cents=(int)DB::table('branch_stocks')->where('branch_id',$b->id)->sum('value_cents');
            $b->open_invoices=DB::table('sales_invoices')->where('branch_id',$b->id)->where('is_deleted',false)->count();
            return $b;
        });
        return ['branches'=>$rows];
    }

    public function store(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::MANAGERS);
        $data=$request->validate(['name'=>'required|string|max:160','location'=>'nullable|string|max:255','phone'=>'nullable|string|max:40',
            'operational_number'=>'nullable|string|max:120|unique:branches,operational_number',
            'manager_name'=>'nullable|string|max:160','address'=>'nullable|string|max:255']);
        $id=(string)Str::uuid(); DB::table('branches')->insert(['id'=>$id]+$data);
        return ['id'=>$id];
    }

    public function update(Request $request,string $id): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::MANAGERS);
        $data=$request->validate(['name'=>'sometimes|required|string|max:160','location'=>'nullable|string|max:255','phone'=>'nullable|string|max:40',
            'manager_name'=>'nullable|string|max:160','address'=>'nullable|string|max:255',
            'operational_number'=>['nullable','string','max:120',Rule::unique('branches','operational_number')->ignore($id)]]);
        abort_unless(DB::table('branches')->where(['id'=>$id,'is_deleted'=>false])->exists(),404);
        if ($data) DB::table('branches')->where('id',$id)->update($data);
        return ['id'=>$id];
    }

    public function destroy(Request $request,string $id): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::MANAGERS);
        $reason=$request->validate(['reason'=>'required|string|max:500'])['reason'];
        DB::transaction(function() use($actor,$id,$reason){
            $branch=DB::table('branches')->where(['id'=>$id,'is_deleted'=>false])->lockForUpdate()->first(); abort_unless($branch,404);
            if (DB::table('users')->where('branch_id',$id)->where('is_deleted',false)->exists()) throw ValidationException::withMessages(['reason'=>'الفرع فيه موظفين نشطين.']);
            if (DB::table('branch_stocks')->where('branch_id',$id)->where('quantity','<>',0)->exists()) throw ValidationException::withMessages(['reason'=>'الفرع فيه مخزون.']);
            foreach (['sales_invoices','returns','purchase_records','expenses','cash_movements'] as $table)
                if (DB::table($table)->where('branch_id',$id)->exists()) throw ValidationException::withMessages(['reason'=>'الفرع عليه حركات مالية أو مستندات.']);
            DB::table('unified_archive')->insert(['id'=>(string)Str::uuid(),'item_type'=>'branch','item_id'=>$id,'original_data'=>json_encode($branch,JSON_THROW_ON_ERROR),
                'deleted_by'=>$actor->id,'deleter_name'=>$actor->full_name,'reason'=>$reason,'timestamp'=>now()->getTimestampMs(),'doc_no'=>DocumentNumbers::next('archive')]);
            DB::table('branches')->where('id',$id)->update(['is_deleted'=>true,'deletion_reason'=>$reason]);
        },3);
        return ['archived'=>true];
    }
}
