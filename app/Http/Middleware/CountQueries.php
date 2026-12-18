<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/** Dev-only diagnostics: counts queries and DB time for the response. */
class CountQueries
{
    public function handle(Request $request, Closure $next): Response
    {
        $count = 0; $ms = 0.0; $slow = [];
        DB::listen(function ($q) use (&$count, &$ms, &$slow) {
            $count++; $ms += $q->time;
            if ($q->time > 20) { $slow[] = round($q->time, 1).'ms '.substr(preg_replace('/\s+/', ' ', $q->sql), 0, 90); }
        });
        $response = $next($request);
        if (app()->environment('local')) {
            $response->headers->set('X-Query-Count', (string) $count);
            $response->headers->set('X-Db-Ms', (string) round($ms, 1));
            $response->headers->set('X-Slow-Queries', substr(implode(' | ', array_slice($slow, 0, 6)), 0, 900));
        }
        return $response;
    }
}
