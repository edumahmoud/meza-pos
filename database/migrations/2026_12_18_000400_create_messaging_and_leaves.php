<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        if (!Schema::hasTable('staff_messages')) Schema::create('staff_messages',function(Blueprint $t){
            $t->char('id',36)->primary();$t->char('branch_id',36)->nullable();$t->char('sender_id',36);$t->char('recipient_id',36)->nullable();
            $t->text('body');$t->bigInteger('created_at_ms');$t->bigInteger('read_at_ms')->nullable();$t->boolean('is_broadcast')->default(false);
            $t->index(['recipient_id','created_at_ms']);$t->index(['branch_id','created_at_ms']);
            $t->foreign('branch_id')->references('id')->on('branches');$t->foreign('sender_id')->references('id')->on('users');
            $t->foreign('recipient_id')->references('id')->on('users');
        });
        if (!Schema::hasTable('leave_requests')) Schema::create('leave_requests',function(Blueprint $t){
            $t->char('id',36)->primary();$t->char('staff_id',36);$t->char('branch_id',36);$t->string('leave_type',40);
            $t->date('from_date');$t->date('to_date');$t->unsignedInteger('days');$t->text('reason')->nullable();$t->string('status',20)->default('pending');
            $t->char('decided_by',36)->nullable();$t->bigInteger('decided_at_ms')->nullable();$t->text('decision_note')->nullable();$t->bigInteger('created_at_ms');
            $t->index(['branch_id','status']);$t->index(['staff_id','status']);
            $t->foreign('staff_id')->references('id')->on('users');$t->foreign('branch_id')->references('id')->on('branches');
            $t->foreign('decided_by')->references('id')->on('users');
        });
    }
    public function down(): void { Schema::dropIfExists('leave_requests'); Schema::dropIfExists('staff_messages'); }
};
