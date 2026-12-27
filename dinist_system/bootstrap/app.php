<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // The staff switcher writes only this public language preference.
        $middleware->encryptCookies(except: ['staff_language']);

        // Signed Telegram initData authenticates these endpoints independently of browser sessions.
        $middleware->validateCsrfTokens(except: ['clinic/telegram/activate', 'clinic/telegram/profile', 'clinic/telegram/appointments', 'clinic/telegram/appointments/*/requests']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*', 'clinic/telegram/*') || $request->expectsJson(),
        );
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request): Response {
            if ($request->is('clinic/telegram/*') && $response->getStatusCode() >= 500) {
                return response()->json(['message' => __('patient.telegram_unavailable')], $response->getStatusCode(), [
                    'Cache-Control' => 'no-store, private',
                ]);
            }

            return $response;
        });
    })->create();
