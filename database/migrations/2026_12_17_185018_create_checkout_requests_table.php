<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('checkout_requests',function(Blueprint $table):void {
            $table->char('user_id',36);
            $table->char('request_key',36);
            $table->string('invoice_id',120);
            $table->json('result');
            $table->primary(['user_id','request_key']);
            $table->foreign('user_id')->references('id')->on('users');
            $table->foreign('invoice_id')->references('id')->on('sales_invoices');
        });
    }
    public function down(): void { Schema::dropIfExists('checkout_requests'); }
};
