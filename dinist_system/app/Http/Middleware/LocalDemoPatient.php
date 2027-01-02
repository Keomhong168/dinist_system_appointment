<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class LocalDemoPatient
{
    public static function enabled(Request $request): bool
    {
        return app()->environment('local')
            && config('services.telegram.local_demo')
            && in_array($request->getHost(), ['localhost', '127.0.0.1', 'dinist-docker.localhost'], true)
            && is_file('/demo/patient.sqlite');
    }

    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(self::enabled($request), 404);
        abort_unless($request->session()->get('clinic_demo') === true, 403);

        $original = DB::getDefaultConnection();
        DB::setDefaultConnection('clinic_demo');
        try {
            // The isolated preview keeps one fixed patient even when contact details change.
            $patient = DB::table('clinic_patients')->where('id', 1)
                ->where('status', 'active')->first();
            abort_unless($patient, 503);
            $request->attributes->set('patient', $patient);
            $response = $next($request);
            $response->headers->set('Cache-Control', 'no-store, private');

            return $response;
        } finally {
            DB::setDefaultConnection($original);
        }
    }
}
