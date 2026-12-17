<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
return new class extends Migration {
    public function up(): void {
        if (!Schema::hasColumn('branch_stocks','value_cents')) Schema::table('branch_stocks',fn(Blueprint $t)=>$t->unsignedBigInteger('value_cents')->default(0));
        if (!Schema::hasTable('stock_movements')) Schema::create('stock_movements',function(Blueprint $t){
            $t->char('id',36)->primary();$t->char('branch_id',36);$t->char('product_id',36);$t->char('actor_id',36)->nullable();
            $t->string('kind',32);$t->string('document_id',120);$t->decimal('quantity_delta',18,4);$t->bigInteger('value_delta_cents');
            $t->decimal('quantity_after',18,4);$t->unsignedBigInteger('value_after_cents');$t->bigInteger('occurred_at');
            $t->unique(['branch_id','product_id','kind','document_id'],'stock_move_source_uq');$t->index(['branch_id','occurred_at']);
            $t->foreign('branch_id')->references('id')->on('branches');$t->foreign('product_id')->references('id')->on('products');$t->foreign('actor_id')->references('id')->on('users');
        });
        if (!Schema::hasTable('cash_movements')) Schema::create('cash_movements',function(Blueprint $t){
            $t->char('id',36)->primary();$t->char('branch_id',36);$t->char('actor_id',36)->nullable();$t->string('kind',32);$t->string('document_id',120);
            $t->bigInteger('delta_cents');$t->bigInteger('occurred_at');$t->unique(['branch_id','kind','document_id'],'cash_move_source_uq');$t->index(['branch_id','occurred_at']);
            $t->foreign('branch_id')->references('id')->on('branches');$t->foreign('actor_id')->references('id')->on('users');
        });
        foreach(DB::table('branch_stocks')->join('products','products.id','=','branch_stocks.product_id')
            ->select('branch_stocks.branch_id','branch_stocks.product_id','branch_stocks.quantity','products.wholesale_price')->orderBy('branch_stocks.branch_id')->orderBy('branch_stocks.product_id')->cursor() as $row){
            if ((float)$row->quantity===0.0) continue;
            $value=(int) round(max(0,(float)$row->wholesale_price) * (float)$row->quantity * 100);
            $key=['branch_id'=>$row->branch_id,'product_id'=>$row->product_id];
            DB::transaction(function() use($row,$value,$key){
                $opening=$key+['kind'=>'opening','document_id'=>'phase-1-balance'];
                if (DB::table('stock_movements')->where($opening)->exists()) return;
                DB::table('branch_stocks')->where($key)->update(['value_cents'=>$value]);
                DB::table('stock_movements')->insert($opening+['id'=>(string)Str::uuid(),'quantity_delta'=>$row->quantity,'value_delta_cents'=>$value,
                    'quantity_after'=>$row->quantity,'value_after_cents'=>$value,'occurred_at'=>now()->getTimestampMs()]);
            });
        }
    }
    public function down(): void {
        Schema::dropIfExists('cash_movements'); Schema::dropIfExists('stock_movements');
        Schema::table('branch_stocks',fn(Blueprint $t)=>$t->dropColumn('value_cents'));
    }
};
