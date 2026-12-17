<?php
namespace App\Http\Controllers;

use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ArchiveController extends Controller
{
    public function index(Request $request): array
    {
        $actor=$request->user(); app(Scope::class)->active($actor,['admin','general_manager']);
        $filters=$request->validate(['type'=>'nullable|string|max:60','page'=>'nullable|integer|min:1']);
        $query=DB::table('unified_archive')->when(!empty($filters['type']),fn($q)=>$q->where('item_type',$filters['type']))
            ->orderByDesc('timestamp')->orderByDesc('id');
        $page=$query->paginate(50);
        return ['entries'=>$page->getCollection()->map(function($row){
            $row->original_data=json_decode($row->original_data,true,512,JSON_THROW_ON_ERROR); return $row;
        }),'page'=>$page->currentPage(),'lastPage'=>$page->lastPage(),
            'types'=>DB::table('unified_archive')->distinct()->orderBy('item_type')->pluck('item_type')];
    }
}
