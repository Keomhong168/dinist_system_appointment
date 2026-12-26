<?php

namespace App\Http\Middleware;

use App\TelegramIdentity;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateTelegramPatient
{
    public function __construct(private TelegramIdentity $identity) {}

    public function handle(Request $request, Closure $next): Response
    {
        $request->attributes->set('patient', $this->identity->patient($request));

        $response = $next($request);
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }
}
