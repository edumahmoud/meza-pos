<?php
namespace App\Http\Controllers;

use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExportController extends Controller
{
    public function __construct(private Scope $scope) {}

    /** Full JSON backup of the branch data, safe to keep outside the system. */
    public function download(Request $request): \Illuminate\Http\JsonResponse
    {
        $actor = $request->user();
        $this->scope->active($actor, ['admin', 'general_manager']);

        $tables = ['branches', 'products', 'suppliers', 'purchase_records', 'sales_invoices', 'returns',
            'expenses', 'cash_movements', 'stock_movements', 'staff_payments', 'unified_archive'];

        $data = [];
        foreach ($tables as $table) {
            $data[$table] = DB::table($table)->get()->map(function ($row) {
                $row = (array) $row;
                unset($row['password'], $row['remember_token'], $row['two_factor_secret']);
                return $row;
            })->all();
        }
        $data['users'] = DB::table('users')->get(['id', 'username', 'full_name', 'role', 'branch_id', 'is_deleted'])->all();

        $payload = [
            'system' => 'Meeza POS',
            'exported_at' => now()->toIso8601String(),
            'exported_by' => $actor->username,
            'counts' => array_map(fn ($rows) => count($rows), $data),
            'data' => $data,
        ];

        $name = 'meeza-backup-'.now()->format('Y-m-d-His').'.json';
        return response()->json($payload, 200, [
            'Content-Disposition' => 'attachment; filename="'.$name.'"',
        ], JSON_UNESCAPED_UNICODE);
    }
}
