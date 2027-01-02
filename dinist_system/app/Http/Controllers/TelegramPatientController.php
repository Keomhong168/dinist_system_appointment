<?php

namespace App\Http\Controllers;

use App\AppointmentWorkflow;
use App\ClinicSettings;
use App\Http\Requests\AppointmentChangeRequest;
use App\Http\Requests\PatientAppointmentsRequest;
use App\Http\Requests\PatientProfileRequest;
use App\Http\Requests\PatientSlotRequest;
use App\Http\Resources\PatientAppointmentResource;
use App\PatientPortal;
use App\TelegramIdentity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class TelegramPatientController extends Controller
{
    // Consume a hashed, expiring activation code in the same transaction as binding.
    public function activate(Request $request, TelegramIdentity $identity): JsonResponse
    {
        $telegram = $identity->user($request);
        abort_unless(RateLimiter::attempt('activation-user:'.$telegram, 5, fn () => true, 60), 429);
        $data = $request->validate(['code' => ['required', 'regex:/^[0-9]{6}$/']]);
        $patient = DB::transaction(function () use ($telegram, $data): object {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $code = DB::table('clinic_access_codes')->where('code_hash', hash_hmac('sha256', $data['code'], config('app.key')))->lockForUpdate()->first();
            if (! $code || $code->used_at || $code->revoked_at || $code->expires_at <= now()->toDateTimeString()) {
                throw ValidationException::withMessages(['code' => __('patient.code_invalid')]);
            }
            $patient = DB::table('clinic_patients')->where('id', $code->patient_id)->lockForUpdate()->first();
            abort_unless($patient && $patient->status === 'active', 403);
            $bound = DB::table('clinic_patients')->where('telegram_user_id', $telegram)->where('id', '!=', $patient->id)->exists();
            if ($bound || ($patient->telegram_user_id && $patient->telegram_user_id !== $telegram)) {
                throw ValidationException::withMessages(['code' => __('patient.account_linked')]);
            }
            DB::table('clinic_patients')->where('id', $patient->id)->update(['telegram_user_id' => $telegram, 'updated_at' => now()]);
            DB::table('clinic_appointments')->where('patient_id', $patient->id)->whereIn('status', ['pending', 'confirmed'])->update(['telegram_chat_id' => $telegram, 'updated_at' => now()]);
            DB::table('clinic_access_codes')->where('id', $code->id)->update(['used_at' => now(), 'updated_at' => now()]);
            DB::table('clinic_audit_logs')->insert(['action' => 'ACTIVATE', 'module' => 'telegram-patient', 'record_id' => $patient->id, 'created_at' => now()]);

            return $patient;
        }, 3);

        return response()->json(['data' => ['patient_id' => $patient->id, 'name' => $patient->first_name.' '.$patient->last_name]]);
    }

    public function index(PatientAppointmentsRequest $request, PatientPortal $portal): JsonResponse
    {
        $patient = $request->attributes->get('patient')->id;
        if ($request->boolean('upcoming')) {
            return PatientAppointmentResource::collection($portal->upcoming($patient)->paginate(20))->response();
        }

        $query = $portal->appointments()->where('clinic_appointments.patient_id', $patient);
        $date = $request->validated('date');
        $extra = [];
        if ($request->boolean('calendar')) {
            $date ??= app(ClinicSettings::class)->now()->toDateString();
            $extra = ['selected' => $date, 'dates' => $portal->appointmentDates($patient, $date)];
        }
        if ($date) {
            $query->where('appointment_date', $date);
        }

        $page = $query->orderByDesc('appointment_date')->orderByDesc('clinic_appointments.id')->paginate(20);

        return PatientAppointmentResource::collection($page)->additional($extra)->response();
    }

    public function options(): JsonResponse
    {
        return response()->json(['services' => DB::table('clinic_services')->where('status', 'active')->get(['id', 'name', 'price_cents', 'duration_minutes']), 'doctors' => DB::table('users')->where('role', 'dentist')->where('status', 'active')->get(['id', 'name']), 'working_hours' => DB::table('clinic_working_hours')->where('status', 'active')->get(['doctor_id', 'weekday', 'start_time', 'end_time']), 'timezone' => app(ClinicSettings::class)->timezone(), 'today' => app(ClinicSettings::class)->now()->toDateString()]);
    }

    public function availability(PatientSlotRequest $request, PatientPortal $portal): JsonResponse
    {
        $slot = $request->validated();
        if (isset($slot['appointment_id'])) {
            $appointment = $portal->appointments()->where('clinic_appointments.id', $slot['appointment_id'])
                ->where('clinic_appointments.patient_id', $request->attributes->get('patient')->id)
                ->where('clinic_appointments.doctor_id', $slot['doctor_id'])->where('clinic_appointments.service_id', $slot['service_id'])
                ->where('clinic_appointments.status', 'confirmed')->whereNull('clinic_appointments.request_type')->first();
            abort_unless($appointment, 404);
        }

        return response()->json(['data' => $portal->availability($slot)]);
    }

    public function store(PatientSlotRequest $request, PatientPortal $portal): JsonResponse
    {
        $id = $portal->book($request->validated(), $request->attributes->get('patient')->id);
        $row = $portal->appointments()->where('clinic_appointments.id', $id)->first();

        return (new PatientAppointmentResource($row))->response()->setStatusCode(201);
    }

    public function history(Request $request, PatientPortal $portal): JsonResponse
    {
        return response()->json($portal->history($request->attributes->get('patient')->id)->paginate(20));
    }

    public function invoices(Request $request, PatientPortal $portal): JsonResponse
    {
        $query = DB::query()->fromSub($portal->invoices($request->attributes->get('patient')->id), 'patient_invoices');
        $balances = (clone $query)->groupBy('currency')->selectRaw('currency, SUM(balance_cents) as balance_cents')->get();
        $invoices = $query->select('id', 'description', 'amount_cents', 'discount_cents', 'paid_cents', 'balance_cents', 'issued_on', 'due_on', 'currency')
            ->orderByDesc('issued_on')->orderByDesc('id')->paginate(20);

        return response()->json([...$invoices->toArray(), 'balances' => $balances]);
    }

    public function profile(Request $request): JsonResponse
    {
        $patient = $request->attributes->get('patient');

        return response()->json(['data' => array_intersect_key((array) $patient, array_flip(['id', 'first_name', 'last_name', 'khmer_name', 'phone', 'email', 'address']))]);
    }

    public function updateProfile(PatientProfileRequest $request): JsonResponse
    {
        $patient = $request->attributes->get('patient');
        DB::table('clinic_patients')->where('id', $patient->id)->where('telegram_user_id', $patient->telegram_user_id)
            ->where('status', 'active')->update([...$request->validated(), 'updated_at' => now()]);
        $request->attributes->set('patient', (object) array_replace((array) $patient, $request->validated()));

        return $this->profile($request);
    }

    public function requestChange(AppointmentChangeRequest $request, int $appointment, AppointmentWorkflow $workflow, PatientPortal $portal): JsonResponse
    {
        $patient = $request->attributes->get('patient');
        $workflow->requestChange($appointment, $request->validated(), $patient->id);

        return (new PatientAppointmentResource($portal->appointments()->where('clinic_appointments.id', $appointment)->first()))->response();
    }
}
