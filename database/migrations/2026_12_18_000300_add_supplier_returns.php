<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        if (!Schema::hasColumn('suppliers','credit_balance')) Schema::table('suppliers',fn(Blueprint $t)=>$t->decimal('credit_balance',18,4)->default(0));
        if (!Schema::hasColumn('purchase_records','credit_applied')) Schema::table('purchase_records',fn(Blueprint $t)=>$t->decimal('credit_applied',18,4)->default(0));
        if (!Schema::hasTable('purchase_returns')) Schema::create('purchase_returns',function(Blueprint $t){
            $t->char('id',36)->primary();$t->string('purchase_id',120);$t->char('supplier_id',36);$t->char('branch_id',36);$t->json('items');
            $t->decimal('credit_amount',18,4);$t->decimal('applied_to_payable',18,4);$t->decimal('credit_carried',18,4);
            $t->bigInteger('carrying_value_cents');$t->bigInteger('variance_cents');$t->char('created_by',36)->nullable();$t->bigInteger('timestamp');$t->text('notes')->nullable();
            $t->index(['purchase_id','branch_id']);$t->foreign('purchase_id')->references('id')->on('purchase_records');
            $t->foreign('supplier_id')->references('id')->on('suppliers');$t->foreign('branch_id')->references('id')->on('branches');
            $t->foreign('created_by')->references('id')->on('users');
        });
        if (!Schema::hasTable('supplier_refunds')) Schema::create('supplier_refunds',function(Blueprint $t){
            $t->char('id',36)->primary();$t->char('supplier_id',36);$t->char('branch_id',36);$t->decimal('amount',18,4);
            $t->char('created_by',36)->nullable();$t->bigInteger('timestamp');$t->text('notes')->nullable();
            $t->foreign('supplier_id')->references('id')->on('suppliers');$t->foreign('branch_id')->references('id')->on('branches');
            $t->foreign('created_by')->references('id')->on('users');
        });
    }
    public function down(): void {
        Schema::dropIfExists('supplier_refunds');Schema::dropIfExists('purchase_returns');
        Schema::table('purchase_records',fn(Blueprint $t)=>$t->dropColumn('credit_applied'));
        Schema::table('suppliers',fn(Blueprint $t)=>$t->dropColumn('credit_balance'));
    }
};
