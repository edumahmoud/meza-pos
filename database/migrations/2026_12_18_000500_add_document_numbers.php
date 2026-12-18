<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /** Tables that show a human document number in the interface, with their counter kind. */
    private array $tables = [
        'sales_invoices' => 'sale',
        'returns' => 'sale_return',
        'purchase_records' => 'purchase',
        'purchase_returns' => 'purchase_return',
        'expenses' => 'expense',
        'supplier_payments' => 'supplier_payment',
        'supplier_refunds' => 'supplier_refund',
        'staff_payments' => 'staff_payment',
        'staff_messages' => 'message',
        'leave_requests' => 'leave',
        'unified_archive' => 'archive',
    ];

    public function up(): void
    {
        if (!Schema::hasTable('document_counters')) {
            Schema::create('document_counters', function (Blueprint $t): void {
                $t->string('kind', 40)->primary();
                $t->unsignedBigInteger('next_no')->default(1);
            });
        }
        foreach ($this->tables as $table => $kind) {
            if (!Schema::hasColumn($table, 'doc_no')) {
                Schema::table($table, function (Blueprint $t): void {
                    $t->unsignedBigInteger('doc_no')->nullable();
                });
            }
            $ordered = DB::table($table)->when(Schema::hasColumn($table, 'timestamp'), fn($q) => $q->orderBy('timestamp'))
                ->when(Schema::hasColumn($table, 'created_at_ms'), fn($q) => $q->orderBy('created_at_ms'))
                ->orderBy('id')->pluck('id');
            $no = 0;
            foreach ($ordered as $id) {
                $no++;
                DB::table($table)->where('id', $id)->update(['doc_no' => $no]);
            }
            DB::table('document_counters')->updateOrInsert(['kind' => $kind], ['next_no' => $no + 1]);
        }
    }

    public function down(): void
    {
        foreach (array_keys($this->tables) as $table) {
            if (Schema::hasColumn($table, 'doc_no')) {
                Schema::table($table, fn(Blueprint $t) => $t->dropColumn('doc_no'));
            }
        }
        Schema::dropIfExists('document_counters');
    }
};
