<?php

namespace App\Http\Middleware;

use App\ClinicCatalog;
use App\ClinicSettings;
use App\EmployeeRole;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class ClinicAccess
{
    // Preserve the existing default access while enforcing saved role permissions.
    public function handle(Request $request, Closure $next): Response
    {
        app()->setLocale($request->getPreferredLanguage(['km', 'en']) ?? 'km');
        $module = (string) $request->route('module', '');
        // Only Super Admin may inspect or change account-specific permission overrides.
        if (in_array($module, ['roles', 'staff-permissions'], true)) {
            abort_unless($request->user()?->role === EmployeeRole::SuperAdmin, 403);
        }
        $group = $module ? app(ClinicCatalog::class)->definition($module)['group'] : match (true) {
            $request->is('admin/employees*') => 'staff',
            $request->is('admin/appointments*') => 'appointments',
            $request->is('admin/notification-logs*') => 'settings',
            $request->is('admin/clinic/patient-photo/*') => 'patients',
            $request->is('admin/clinic/summary') => 'dashboard',
            default => null,
        };
        $write = ! $request->isMethodSafe();
        if (in_array($module, ['working-hours', 'closures'], true) && ! $write) {
            abort_unless(app(ClinicSettings::class)->allowed('staff') || app(ClinicSettings::class)->allowed('appointments'), 403);
        } elseif ($group) {
            abort_unless(app(ClinicSettings::class)->allowed($group, $write), 403, 'Your role does not have access to this module.');
        }
        $settings = app(ClinicSettings::class);
        if ($request->is('admin/appointments/*/start', 'admin/appointments/*/complete') || ($module === 'patient-history' && $write)) {
            abort_unless($request->user()->role !== EmployeeRole::Receptionist && $settings->allowed('patients', true), 403);
        }
        if (in_array($module, ['payment-report', 'balance-report', 'doctor-commission', 'commission-reports', 'cost-summary'], true)) {
            abort_unless($request->user()->role === EmployeeRole::SuperAdmin || ($settings->allowed('finance') && $settings->allowed('financial-reports')), 403);
        }
        if ($doctor = $settings->dentistId()) {
            if ($visit = $request->route('appointment')) {
                abort_unless(DB::table('clinic_appointments')->where('id', $visit)->where('doctor_id', $doctor)->exists(), 404);
            }
            if ($request->is('admin/appointments*') || in_array($module, ['patient-history', 'working-hours', 'closures', 'material-usage'], true)) {
                if ($request->filled('doctor_id')) {
                    abort_unless($request->integer('doctor_id') === $doctor, 403);
                }
                if ($request->filled('appointment_id')) {
                    abort_unless(DB::table('clinic_appointments')->where('id', $request->integer('appointment_id'))->where('doctor_id', $doctor)->exists(), 404);
                }
            }
            if ($module === 'patients' && $write || $module === 'access-codes') {
                abort(403);
            }
            if ($record = $request->route('record')) {
                if (in_array($module, ['patient-history', 'working-hours', 'closures'], true)) {
                    abort_unless(DB::table(app(ClinicCatalog::class)->definition($module)['table'])->where('id', $record)->where('doctor_id', $doctor)->exists(), 404);
                }
                if ($module === 'patient-medical-history') {
                    abort_unless($settings->patients()->where('id', DB::table('clinic_medical_history')->where('id', $record)->value('patient_id'))->exists(), 404);
                }
            }
            if ($request->route('patient') || $request->filled('patient_id')) {
                abort_unless($settings->patients()->where('id', $request->route('patient') ?: $request->integer('patient_id'))->exists(), 404);
            }
            if ($module === 'closures' && $write && ($request->isMethod('PUT') || ! $request->route('record'))) {
                abort_unless($request->integer('doctor_id') === $doctor, 403);
            }
        }
        $response = $next($request);
        if ($write && $response->getStatusCode() >= 200 && $response->getStatusCode() < 300) {
            $body = $response instanceof JsonResponse ? $response->getData(true) : [];
            $record = $request->route('record') ?? $request->route('appointment') ?? $request->route('notification') ?? $request->route('employee')?->id ?? ($body['data']['id'] ?? null);
            $action = in_array($request->input('action'), ['archive', 'restore', 'reverse', 'revoke', 'void', 'unlink', 'inherit'], true) ? strtoupper($request->input('action')) : $request->method();
            DB::table('clinic_audit_logs')->insert(['user_id' => auth()->id(), 'action' => $action, 'module' => $module ?: ($group ?? 'clinic'), 'record_id' => $record, 'ip_address' => $request->ip(), 'created_at' => now()]);
        }

        return $response;
    }
}
