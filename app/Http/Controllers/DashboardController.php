<?php
namespace App\Http\Controllers;

use App\Services\Scope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __construct(private Scope $scope) {}

    /** Headline numbers, a sales series for the chosen period, top products and the latest movements. */
    public function show(Request $request): array
    {
        $actor = $request->user();
        $this->scope->active($actor, ['admin','general_manager','branch_manager','supervisor']);
        $period = $request->validate(['period' => 'nullable|in:day,week,month,year'])['period'] ?? 'month';
        $branchIds = $actor->hasAnyRole(['admin','general_manager'])
            ? DB::table('branches')->where('is_deleted', false)->pluck('id')->all()
            : [$actor->branch_id];

        [$start, $end, $buckets] = $this->window($period);
        $prevStart = $start - ($end - $start);

        $salesIn = fn ($from, $to) => (int) round((float) DB::table('sales_invoices')
            ->whereIn('branch_id', $branchIds)->where('is_deleted', false)->where('status', 'completed')
            ->whereBetween('timestamp', [$from, $to])->sum('net_total') * 100);
        $countIn = fn ($from, $to) => (int) DB::table('sales_invoices')
            ->whereIn('branch_id', $branchIds)->where('is_deleted', false)->where('status', 'completed')
            ->whereBetween('timestamp', [$from, $to])->count();

        $sales = $salesIn($start, $end);
        $prevSales = $salesIn($prevStart, $start - 1);
        $invoices = $countIn($start, $end);
        $prevInvoices = $countIn($prevStart, $start - 1);
        $expenses = (int) round((float) DB::table('expenses')->whereIn('branch_id', $branchIds)
            ->whereBetween('timestamp', [$start, $end])->sum('amount') * 100);
        $returns = (int) round((float) DB::table('returns')->whereIn('branch_id', $branchIds)
            ->where('is_deleted', false)->whereBetween('timestamp', [$start, $end])->sum('total_refund') * 100);
        $cash = (int) DB::table('cash_movements')->whereIn('branch_id', $branchIds)
            ->whereBetween('occurred_at', [$start, $end])->sum('delta_cents');
        $stockValue = (int) DB::table('branch_stocks')->whereIn('branch_id', $branchIds)->sum('value_cents');

        $series = collect($buckets)->map(function ($b) use ($branchIds) {
            $s = (int) round((float) DB::table('sales_invoices')->whereIn('branch_id', $branchIds)
                ->where('is_deleted', false)->where('status', 'completed')
                ->whereBetween('timestamp', [$b['from'], $b['to']])->sum('net_total') * 100);
            $r = (int) round((float) DB::table('returns')->whereIn('branch_id', $branchIds)
                ->where('is_deleted', false)->whereBetween('timestamp', [$b['from'], $b['to']])->sum('total_refund') * 100);
            return ['label' => $b['label'], 'salesCents' => $s, 'returnsCents' => $r];
        })->values();

        $top = DB::table('sales_invoices')->whereIn('branch_id', $branchIds)->where('is_deleted', false)
            ->where('status', 'completed')->whereBetween('timestamp', [$start, $end])
            ->orderByDesc('net_total')->limit(5)->get(['id', 'doc_no', 'net_total', 'timestamp'])
            ->map(fn ($r) => ['docNo' => $r->doc_no, 'totalCents' => (int) round((float) $r->net_total * 100), 'at' => (int) $r->timestamp]);

        $recent = DB::table('cash_movements')->whereIn('branch_id', $branchIds)
            ->orderByDesc('occurred_at')->limit(6)->get(['id', 'kind', 'delta_cents', 'occurred_at', 'document_id'])
            ->map(fn ($r) => ['id' => $r->id, 'kind' => $r->kind, 'deltaCents' => (int) $r->delta_cents, 'at' => (int) $r->occurred_at]);

        return [
            'period' => $period,
            'salesCents' => $sales, 'prevSalesCents' => $prevSales,
            'invoices' => $invoices, 'prevInvoices' => $prevInvoices,
            'expensesCents' => $expenses, 'returnsCents' => $returns, 'netCashCents' => $cash, 'stockValueCents' => $stockValue,
            'series' => $series, 'topSales' => $top, 'recent' => $recent,
        ];
    }

    /** [startMs, endMs, buckets] for the requested period, in the app's timezone. */
    private function window(string $period): array
    {
        $tz = new \DateTimeZone(config('app.timezone', 'Africa/Cairo'));
        $now = new \DateTimeImmutable('now', $tz);
        $startOfDay = $now->setTime(0, 0, 0);
        if ($period === 'day') {
            $start = $startOfDay; $end = $now;
            $buckets = [];
            for ($h = 0; $h < 24; $h += 3) {
                $buckets[] = ['label' => sprintf('%02d', $h), 'from' => $start->setTime($h, 0)->getTimestamp() * 1000,
                    'to' => $start->setTime(min(23, $h + 3), 59)->getTimestamp() * 1000];
            }
        } elseif ($period === 'week') {
            $start = $startOfDay->modify('-6 days'); $end = $now;
            $buckets = [];
            for ($d = 0; $d < 7; $d++) {
                $day = $start->modify("+$d days");
                $buckets[] = ['label' => $day->format('d/m'), 'from' => $day->getTimestamp() * 1000, 'to' => $day->setTime(23, 59, 59)->getTimestamp() * 1000];
            }
        } elseif ($period === 'year') {
            $start = $startOfDay->modify('first day of january'); $end = $now;
            $buckets = [];
            for ($m = 1; $m <= 12; $m++) {
                $first = $start->setDate((int) $start->format('Y'), $m, 1);
                $buckets[] = ['label' => $first->format('m'), 'from' => $first->getTimestamp() * 1000,
                    'to' => $first->modify('last day of this month')->setTime(23, 59, 59)->getTimestamp() * 1000];
            }
        } else {
            $start = $startOfDay->modify('first day of this month'); $end = $now;
            $buckets = [];
            for ($d = 1; $d <= (int) $now->format('j'); $d++) {
                $day = $start->setDate((int) $start->format('Y'), (int) $start->format('n'), $d);
                $buckets[] = ['label' => $day->format('d'), 'from' => $day->getTimestamp() * 1000, 'to' => $day->setTime(23, 59, 59)->getTimestamp() * 1000];
            }
        }
        return [$start->getTimestamp() * 1000, $end->getTimestamp() * 1000, $buckets];
    }
}
