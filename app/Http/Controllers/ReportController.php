<?php
namespace App\Http\Controllers;

use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public const VIEWERS=['admin','general_manager','branch_manager'];
    public function __construct(private Scope $scope) {}

    public function summary(Request $request): array
    {
        $actor=$request->user(); $this->scope->active($actor,self::VIEWERS);
        $range=$request->validate(['from'=>'nullable|date','to'=>'nullable|date|after_or_equal:from']);
        $from=isset($range['from'])?strtotime($range['from'].' 00:00:00')*1000:null;
        $to=isset($range['to'])?(strtotime($range['to'].' 23:59:59')*1000):null;
        $branches=DB::table('branches')->where('is_deleted',false)->when(!$actor->hasAnyRole(['admin','general_manager']),fn($q)=>$q->where('id',$actor->branch_id))->get(['id','name']);
        $report=$branches->map(function($branch) use($from,$to){
            $between=function($q) use($from,$to,$branch){ return $q->where('branch_id',$branch->id)
                ->when($from,fn($x)=>$x->where('timestamp','>=',$from))->when($to,fn($x)=>$x->where('timestamp','<=',$to)); };
            $sales=$between(DB::table('sales_invoices')->where('is_deleted',false)->where('status','completed'));
            $net=(int)round((float)(clone $sales)->sum('net_total')*100);
            $cost=(int)collect((clone $sales)->pluck('items'))->sum(fn($items)=>collect(json_decode($items,true,512,JSON_THROW_ON_ERROR))->sum(fn($i)=>$i['costCents']??0));
            $refundRows=$between(DB::table('returns')->where('is_deleted',false));
            $refunds=(int)round((float)(clone $refundRows)->sum('total_refund')*100);
            $returnedCost=(int)collect((clone $refundRows)->pluck('items'))->sum(fn($items)=>collect(json_decode($items,true,512,JSON_THROW_ON_ERROR))->sum(fn($i)=>$i['costCents']??0));
            $expenses=(int)round((float)$between(DB::table('expenses'))->sum('amount')*100);
            $supplierReturns=(int)round((float)$between(DB::table('purchase_returns'))->sum('credit_amount')*100);
            $cash=(int)$between(DB::table('cash_movements'))->sum('delta_cents');
            return ['branchId'=>$branch->id,'branchName'=>$branch->name,'netSalesCents'=>$net,'saleReturnsCents'=>$refunds,
                'costOfGoodsCents'=>$cost-$returnedCost,'grossProfitCents'=>$net-$refunds-($cost-$returnedCost),
                'expensesCents'=>$expenses,'supplierReturnsCents'=>$supplierReturns,'netCashCents'=>$cash,
                'stockValueCents'=>(int)DB::table('branch_stocks')->where('branch_id',$branch->id)->sum('value_cents')];
        });
        return ['from'=>$range['from']??null,'to'=>$range['to']??null,'branches'=>$report,
            'totals'=>['netSalesCents'=>$report->sum('netSalesCents'),'grossProfitCents'=>$report->sum('grossProfitCents'),
                'expensesCents'=>$report->sum('expensesCents'),'netCashCents'=>$report->sum('netCashCents'),
                'stockValueCents'=>$report->sum('stockValueCents')]];
    }
}
