<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        if (!Schema::hasColumn('purchase_records','supplier_reference')) Schema::table('purchase_records',function(Blueprint $t){
            $t->string('supplier_reference',120)->nullable();$t->decimal('returned_amount',18,4)->default(0);$t->index(['branch_id','timestamp']);
        });
        if (!Schema::hasTable('procurement_requests')) Schema::create('procurement_requests',function(Blueprint $t){
            $t->char('actor_id',36);$t->char('request_key',36);$t->string('kind',30);$t->char('input_hash',64);$t->string('document_id',120);
            $t->primary(['actor_id','request_key']);$t->foreign('actor_id')->references('id')->on('users');
        });
    }
    public function down(): void {
        Schema::dropIfExists('procurement_requests');
        Schema::table('purchase_records',function(Blueprint $t){$t->dropIndex(['branch_id','timestamp']);$t->dropColumn(['supplier_reference','returned_amount']);});
    }
};
