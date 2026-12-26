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
        $module = (string) $request->route('module', '');
        // Only Super Admin may inspect or change account-specific permission overrides.
        if ($module === 'staff-permissions') {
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
        if ($group) {
            abort_unless(app(ClinicSettings::class)->allowed($group, $write), 403, 'Your role does not have access to this module.');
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
