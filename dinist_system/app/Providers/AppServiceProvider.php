<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Keep activation attempts separate from the general Telegram API quota.
        RateLimiter::for('telegram', fn (Request $request) => Limit::perMinute(30)->by('telegram:'.$request->ip()));
        RateLimiter::for('telegram-activation', fn (Request $request) => Limit::perMinute(5)->by('telegram-activation:'.$request->ip()));
    }
}
