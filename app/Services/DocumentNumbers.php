<?php
namespace App\Services;

use Illuminate\Support\Facades\DB;

/** Sequential, stable, human-readable document numbers per document kind. */
class DocumentNumbers
{
    public static function next(string $kind): int
    {
        $allocate = function () use ($kind): int {
            DB::table('document_counters')->insertOrIgnore(['kind' => $kind, 'next_no' => 1]);
            $row = DB::table('document_counters')->where('kind', $kind)->lockForUpdate()->first();
            DB::table('document_counters')->where('kind', $kind)->update(['next_no' => $row->next_no + 1]);
            return (int) $row->next_no;
        };
        return DB::transactionLevel() > 0 ? $allocate() : DB::transaction($allocate, 3);
    }
}
