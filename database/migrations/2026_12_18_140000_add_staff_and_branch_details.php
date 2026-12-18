<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'employee_number')) $table->string('employee_number', 40)->nullable();
            if (!Schema::hasColumn('users', 'email')) $table->string('email', 160)->nullable();
            if (!Schema::hasColumn('users', 'address')) $table->string('address', 255)->nullable();
            if (!Schema::hasColumn('users', 'notes')) $table->string('notes', 500)->nullable();
            if (!Schema::hasColumn('users', 'is_active')) $table->boolean('is_active')->default(true);
        });
        Schema::table('branches', function (Blueprint $table) {
            if (!Schema::hasColumn('branches', 'manager_name')) $table->string('manager_name', 160)->nullable();
            if (!Schema::hasColumn('branches', 'address')) $table->string('address', 255)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['employee_number', 'email', 'address', 'notes', 'is_active']);
        });
        Schema::table('branches', function (Blueprint $table) {
            $table->dropColumn(['manager_name', 'address']);
        });
    }
};
