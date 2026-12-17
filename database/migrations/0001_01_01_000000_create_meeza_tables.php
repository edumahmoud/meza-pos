<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('app_roles', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->string('role_key', 120)->unique();
            $table->text('role_name');
            $table->integer('seniority')->default(10);
            $table->boolean('is_system')->default(false);
        });
        Schema::create('branches', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->text('name');
            $table->text('location')->nullable();
            $table->text('phone')->nullable();
            $table->string('operational_number', 120)->unique()->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->boolean('is_deleted')->default(false);
            $table->text('deletion_reason')->nullable();
        });
        Schema::create('users', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->string('username', 120)->unique();
            $table->string('password', 255)->nullable();
            $table->text('full_name');
            $table->text('phone_number')->nullable();
            $table->string('role', 120)->nullable();
            $table->decimal('salary', 18, 4)->default(0);
            $table->char('branch_id', 36)->nullable();
            $table->boolean('has_performance_tracking')->default(false);
            $table->timestamp('hiring_date')->useCurrent();
            $table->timestamp('created_at')->useCurrent();
            $table->integer('days_worked_accumulated')->default(0);
            $table->integer('total_days_worked')->default(0);
            $table->decimal('discounts_accumulated', 18, 4)->default(0);
            $table->text('last_login_date')->nullable();
            $table->boolean('is_deleted')->default(false);
            $table->text('deletion_reason')->nullable();
            $table->text('deletion_timestamp')->nullable();
            $table->text('tenure_at_deletion')->nullable();
            $table->boolean('password_reset_required')->default(false);
            $table->rememberToken();
            $table->index(['branch_id', 'is_deleted']);
            $table->foreign('role')->references('role_key')->on('app_roles');
            $table->foreign('branch_id')->references('id')->on('branches');
        });
        Schema::create('system_settings', function (Blueprint $table): void {
            $table->integer('id')->primary();
            $table->string('app_name', 120)->default('Meeza POS');
            $table->text('logo_url')->nullable();
            $table->string('currency', 120)->default('ج.م');
            $table->boolean('allow_invoice_suspension')->default(true);
            $table->boolean('global_system_lock')->default(false);
            $table->json('role_hidden_sections')->nullable();
        });
        Schema::create('permission_overrides', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->string('target_type', 120);
            $table->string('target_id', 120);
            $table->string('action', 120);
            $table->boolean('is_allowed')->default(false);
            $table->text('notes')->nullable();
        });
        Schema::create('products', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->string('code', 120)->unique();
            $table->text('name');
            $table->text('description')->nullable();
            $table->decimal('wholesale_price', 18, 4)->default(0);
            $table->decimal('retail_price', 18, 4)->default(0);
            $table->decimal('stock', 18, 4)->default(0);
            $table->integer('low_stock_threshold')->default(3);
            $table->boolean('is_deleted')->default(false);
            $table->text('deletion_reason')->nullable();
            $table->bigInteger('deletion_timestamp')->nullable();
            $table->char('deleted_by', 36)->nullable();
            $table->foreign('deleted_by')->references('id')->on('users');
        });
        Schema::create('suppliers', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->text('name');
            $table->text('phone')->nullable();
            $table->text('tax_number')->nullable();
            $table->decimal('total_debt', 18, 4)->default(0);
            $table->decimal('total_paid', 18, 4)->default(0);
            $table->decimal('total_supplied', 18, 4)->default(0);
            $table->boolean('is_deleted')->default(false);
        });
        Schema::create('purchase_records', function (Blueprint $table): void {
            $table->string('id', 120)->primary();
            $table->char('supplier_id', 36)->nullable();
            $table->text('supplier_name')->nullable();
            $table->json('items');
            $table->decimal('total_amount', 18, 4);
            $table->decimal('paid_amount', 18, 4)->default(0);
            $table->decimal('remaining_amount', 18, 4)->default(0);
            $table->text('payment_status')->nullable();
            $table->bigInteger('timestamp');
            $table->char('created_by', 36)->nullable();
            $table->char('branch_id', 36)->nullable();
            $table->boolean('is_deleted')->default(false);
            $table->text('notes')->nullable();
            $table->foreign('supplier_id')->references('id')->on('suppliers');
            $table->foreign('created_by')->references('id')->on('users');
            $table->foreign('branch_id')->references('id')->on('branches');
        });
        Schema::create('supplier_payments', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->char('supplier_id', 36)->nullable();
            $table->string('purchase_id', 120)->nullable();
            $table->decimal('amount', 18, 4);
            $table->text('notes')->nullable();
            $table->bigInteger('timestamp');
            $table->foreign('supplier_id')->references('id')->on('suppliers');
            $table->foreign('purchase_id')->references('id')->on('purchase_records');
        });
        Schema::create('sales_invoices', function (Blueprint $table): void {
            $table->string('id', 120)->primary();
            $table->json('items');
            $table->decimal('total_before_discount', 18, 4);
            $table->decimal('discount_value', 18, 4)->default(0);
            $table->string('discount_type', 120)->default('percentage');
            $table->decimal('net_total', 18, 4);
            $table->text('customer_name')->nullable();
            $table->text('customer_phone')->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 120)->default('completed');
            $table->char('created_by', 36)->nullable();
            $table->text('creator_username')->nullable();
            $table->char('branch_id', 36)->nullable();
            $table->bigInteger('timestamp');
            $table->boolean('is_deleted')->default(false);
            $table->text('deletion_reason')->nullable();
            $table->bigInteger('deletion_timestamp')->nullable();
            $table->char('deleted_by', 36)->nullable();
            $table->index('timestamp', 'idx_sales_timestamp');
            $table->index(['branch_id','timestamp']);
            $table->string('request_key', 36)->nullable();
            $table->unique(['created_by','request_key']);
            $table->foreign('created_by')->references('id')->on('users');
            $table->foreign('branch_id')->references('id')->on('branches');
            $table->foreign('deleted_by')->references('id')->on('users');
        });
        Schema::create('returns', function (Blueprint $table): void {
            $table->string('id', 120)->primary();
            $table->string('invoice_id', 120)->nullable();
            $table->json('items');
            $table->decimal('total_refund', 18, 4);
            $table->bigInteger('timestamp');
            $table->char('created_by', 36)->nullable();
            $table->char('branch_id', 36)->nullable();
            $table->boolean('is_deleted')->default(false);
            $table->text('deletion_reason')->nullable();
            $table->bigInteger('deletion_timestamp')->nullable();
            $table->char('deleted_by', 36)->nullable();
            $table->foreign('invoice_id')->references('id')->on('sales_invoices');
            $table->foreign('created_by')->references('id')->on('users');
            $table->foreign('branch_id')->references('id')->on('branches');
            $table->foreign('deleted_by')->references('id')->on('users');
        });
        Schema::create('expenses', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->text('description');
            $table->decimal('amount', 18, 4);
            $table->string('category', 120)->default('general');
            $table->bigInteger('timestamp');
            $table->char('created_by', 36)->nullable();
            $table->char('branch_id', 36)->nullable();
            $table->text('notes')->nullable();
            $table->foreign('created_by')->references('id')->on('users');
            $table->foreign('branch_id')->references('id')->on('branches');
        });
        Schema::create('staff_payments', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->char('staff_id', 36)->nullable();
            $table->decimal('amount', 18, 4);
            $table->text('payment_type');
            $table->text('payment_date');
            $table->text('notes')->nullable();
            $table->char('created_by', 36)->nullable();
            $table->foreign('staff_id')->references('id')->on('users');
            $table->foreign('created_by')->references('id')->on('users');
        });
        Schema::create('unified_archive', function (Blueprint $table): void {
            $table->char('id', 36)->primary();
            $table->text('item_type');
            $table->string('item_id', 120);
            $table->json('original_data');
            $table->char('deleted_by', 36)->nullable();
            $table->text('deleter_name')->nullable();
            $table->text('reason')->nullable();
            $table->bigInteger('timestamp');
            $table->index('item_id', 'idx_archive_item');
            $table->foreign('deleted_by')->references('id')->on('users');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('unified_archive');
        Schema::dropIfExists('staff_payments');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('returns');
        Schema::dropIfExists('sales_invoices');
        Schema::dropIfExists('supplier_payments');
        Schema::dropIfExists('purchase_records');
        Schema::dropIfExists('suppliers');
        Schema::dropIfExists('products');
        Schema::dropIfExists('permission_overrides');
        Schema::dropIfExists('system_settings');
        Schema::dropIfExists('users');
        Schema::dropIfExists('branches');
        Schema::dropIfExists('app_roles');
    }
};
