<?php

namespace App\Http\Controllers;

use App\AppointmentWorkflow;
use App\ClinicSettings;
use App\TelegramIdentity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TelegramPatientController extends Controller
{
    // Consume a hashed, expiring activation code in the same transaction as binding.
    public function activate(Request $request, TelegramIdentity $identity): JsonResponse
    {
        $telegram = $identity->user($request);
        $data = $request->validate(['code' => ['required', 'regex:/^[0-9]{6}$/']]);
        $patient = DB::transaction(function () use ($telegram, $data): object {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $code = DB::table('clinic_access_codes')->where('code_hash', hash_hmac('sha256', $data['code'], config('app.key')))->lockForUpdate()->first();
            if (! $code || $code->used_at || $code->revoked_at || $code->expires_at <= now()->toDateTimeString()) {
                throw ValidationException::withMessages(['code' => 'The activation code is invalid, expired, or already used.']);
            }
            $patient = DB::table('clinic_patients')->where('id', $code->patient_id)->lockForUpdate()->first();
            abort_unless($patient && $patient->status === 'active', 403);
            $bound = DB::table('clinic_patients')->where('telegram_user_id', $telegram)->where('id', '!=', $patient->id)->exists();
            if ($bound || ($patient->telegram_user_id && $patient->telegram_user_id !== $telegram)) {
                throw ValidationException::withMessages(['code' => 'This account is already linked. Ask clinic staff to unlink it first.']);
            }
            DB::table('clinic_patients')->where('id', $patient->id)->update(['telegram_user_id' => $telegram, 'updated_at' => now()]);
            DB::table('clinic_appointments')->where('patient_id', $patient->id)->whereIn('status', ['pending', 'confirmed'])->update(['telegram_chat_id' => $telegram, 'updated_at' => now()]);
            DB::table('clinic_access_codes')->where('id', $code->id)->update(['used_at' => now(), 'updated_at' => now()]);
            DB::table('clinic_audit_logs')->insert(['action' => 'ACTIVATE', 'module' => 'telegram-patient', 'record_id' => $patient->id, 'created_at' => now()]);

            return $patient;
        }, 3);

        return response()->json(['data' => ['patient_id' => $patient->id, 'name' => $patient->first_name.' '.$patient->last_name]]);
    }

    public function index(Request $request, TelegramIdentity $identity): JsonResponse
    {
        $patient = $identity->patient($request);

        return response()->json(DB::table('clinic_appointments')->where('patient_id', $patient->id)->orderByDesc('appointment_date')->paginate(20));
    }

    public function options(Request $request, TelegramIdentity $identity): JsonResponse
    {
        $identity->patient($request);

        return response()->json(['services' => DB::table('clinic_services')->where('status', 'active')->get(['id', 'name', 'price_cents', 'duration_minutes']), 'doctors' => DB::table('users')->where('role', 'dentist')->where('status', 'active')->get(['id', 'name']), 'working_hours' => DB::table('clinic_working_hours')->where('status', 'active')->get(['doctor_id', 'weekday', 'start_time', 'end_time']), 'timezone' => app(ClinicSettings::class)->timezone(), 'today' => app(ClinicSettings::class)->now()->toDateString()]);
    }

    public function store(Request $request, TelegramIdentity $identity, AppointmentWorkflow $workflow): JsonResponse
    {
        $patient = $identity->patient($request);
        $data = $request->validate(['doctor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', 'dentist')->where('status', 'active')], 'service_id' => ['required', 'integer', Rule::exists('clinic_services', 'id')->where('status', 'active')], 'appointment_date' => ['required', 'date_format:Y-m-d'], 'start_time' => ['required', 'date_format:H:i'], 'end_time' => ['required', 'date_format:H:i', 'after:start_time']]);
        $id = $workflow->create([...$data, 'patient_id' => $patient->id, 'source' => 'telegram']);

        return response()->json(['data' => DB::table('clinic_appointments')->find($id)], 201);
    }

    public function requestChange(Request $request, int $appointment, TelegramIdentity $identity, AppointmentController $controller): JsonResponse
    {
        $patient = $identity->patient($request);
        abort_unless(DB::table('clinic_appointments')->where('id', $appointment)->where('patient_id', $patient->id)->exists(), 404);
        $response = $controller->requestChange($request, $appointment);
        DB::table('clinic_audit_logs')->insert(['action' => 'REQUEST', 'module' => 'telegram-patient', 'record_id' => $appointment, 'created_at' => now()]);

        return $response;
    }
}
