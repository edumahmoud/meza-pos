<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('branch_stocks',function(Blueprint $table):void {
            $table->char('branch_id',36);
            $table->char('product_id',36);
            $table->decimal('quantity',18,4)->default(0);
            $table->primary(['branch_id','product_id']);
            $table->foreign('branch_id')->references('id')->on('branches');
            $table->foreign('product_id')->references('id')->on('products');
        });
    }
    public function down(): void {Schema::dropIfExists('branch_stocks');}
};
