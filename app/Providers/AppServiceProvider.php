<?php
namespace App\Providers;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}
    public function boot(): void
    {
        RateLimiter::for('login',function(Request $request):array {
            $user=hash('sha256',mb_strtolower((string)$request->input('username')));
            return [Limit::perMinute(5)->by($user.'|'.$request->ip()), Limit::perMinute(25)->by('ip|'.$request->ip())];
        });
    }
}
