<?php

namespace App\Http\Controllers\Auth;

use App\ClinicSettings;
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
    public function create(Request $request): View
    {
        // Remember explicit selections beyond logout on this browser.
        $language = $request->query('lang');
        if (in_array($language, ['km', 'en'], true)) {
            cookie()->queue('staff_language', $language, 525600, '/', null, $request->isSecure(), false);
        } else {
            $language = $request->cookie('staff_language', $request->session()->get('employee_login_language', app(ClinicSettings::class)->get('clinic-settings')['language'] ?? 'km'));
        }
        $language = $language === 'en' ? 'en' : 'km';
        $request->session()->put('employee_login_language', $language);
        app()->setLocale($language);

        return view('auth.login');
    }

    // Use Laravel sessions and rate-limit credentials by both email and IP.
    public function store(Request $request): JsonResponse|RedirectResponse
    {
        // The login switcher can change language without a new GET request.
        $language = $request->cookie('staff_language', $request->session()->get('employee_login_language', app(ClinicSettings::class)->get('clinic-settings')['language'] ?? 'km'));
        app()->setLocale($request->expectsJson() || $language === 'en' ? 'en' : 'km');
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'required' => __('employee_login.required'),
            'email' => __('employee_login.email_invalid'),
        ]);
        $key = 'employee-login:'.hash('sha256', Str::lower($credentials['email']).'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => __('employee_login.rate_limited')]);
        }
        if (! Auth::attempt([...$credentials, 'status' => 'active'])) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => __('employee_login.invalid_credentials')]);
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
