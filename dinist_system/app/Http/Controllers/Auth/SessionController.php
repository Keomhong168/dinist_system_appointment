<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class SessionController extends Controller
{
    public function create(): View
    {
        return view('auth.login');
    }

    // Use Laravel sessions and rate-limit credentials by both email and IP.
    public function store(Request $request): JsonResponse|RedirectResponse
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']], ['required' => 'This field is required.', 'email' => 'Please enter a valid email address.']);
        $key = 'employee-login:'.hash('sha256', Str::lower($credentials['email']).'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'Too many login attempts. Please try again later.']);
        }
        if (! Auth::attempt([...$credentials, 'status' => 'active'])) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'The email or password is incorrect.']);
        }
        // Audit successful sign-ins without storing submitted credentials.
        DB::table('clinic_audit_logs')->insert(['user_id' => Auth::id(), 'action' => 'LOGIN', 'module' => 'authentication', 'ip_address' => $request->ip(), 'created_at' => now()]);
        RateLimiter::clear($key);
        $request->session()->regenerate();

        return $request->expectsJson() ? response()->json(['csrf_token' => csrf_token(), 'redirect' => route('admin')]) : redirect()->intended(route('admin'));
    }

    public function destroy(Request $request): Response|RedirectResponse
    {
        // Retain the actor before invalidating the authenticated session.
        DB::table('clinic_audit_logs')->insert(['user_id' => Auth::id(), 'action' => 'LOGOUT', 'module' => 'authentication', 'ip_address' => $request->ip(), 'created_at' => now()]);
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $request->expectsJson() ? response()->noContent() : redirect()->route('login');
    }
}
