<?php

namespace App\Http\Controllers;

use App\AppointmentWorkflow;
use App\ClinicSettings;
use App\Http\Requests\AppointmentRequest;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AppointmentController extends Controller
{
    // Return live appointments with doctor names for the shared dashboard.
    public function index(Request $request): JsonResponse
    {
        $query = DB::table('clinic_appointments as a')->join('users as u', 'u.id', '=', 'a.doctor_id')->select('a.*', 'u.name as doctor_name');
        if ($status = $request->query('status')) {
            $query->where('a.status', $status);
        }
        if ($type = $request->query('request_type')) {
            $query->where('a.request_type', $type);
        }
        $dates = $request->validate(['from' => ['nullable', 'date_format:Y-m-d'], 'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from']]);
        if (! empty($dates['from'])) {
            $query->where('a.appointment_date', '>=', $dates['from']);
        }
        if (! empty($dates['to'])) {
            $query->where('a.appointment_date', '<=', $dates['to']);
        }
        if ($search = mb_substr((string) $request->query('search', ''), 0, 100)) {
            $query->where(fn ($q) => $q->where('a.patient_name', 'like', '%'.$search.'%')->orWhere('u.name', 'like', '%'.$search.'%')->orWhere('a.service', 'like', '%'.$search.'%'));
        }
        $query->orderByDesc('a.appointment_date')->orderBy('a.start_time');

        return $request->has('per_page') ? response()->json($query->paginate(min(100, max(1, (int) $request->query('per_page'))))) : response()->json(['data' => $query->get()]);
    }

    public function store(AppointmentRequest $request, AppointmentWorkflow $workflow): JsonResponse
    {
        $id = $workflow->create($request->validated());

        return response()->json(['data' => DB::table('clinic_appointments')->find($id)], 201);
    }

    // Requests preserve a confirmed slot until staff approve a change.
    public function requestChange(Request $request, int $appointment): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['cancellation', 'reschedule'])],
            'requested_date' => ['required_if:type,reschedule', 'nullable', 'date_format:Y-m-d', 'after_or_equal:today'],
            'requested_start_time' => ['required_if:type,reschedule', 'nullable', 'date_format:H:i'],
            'requested_end_time' => ['required_if:type,reschedule', 'nullable', 'date_format:H:i', 'after:requested_start_time'],
        ]);
        DB::transaction(function () use ($data, $appointment): void {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $row = DB::table('clinic_appointments')->where('id', $appointment)->lockForUpdate()->first();
            abort_unless($row, 404);
            abort_unless($row->status === 'confirmed' && ! $row->request_type, 409, 'Only confirmed appointments without an open request can be changed.');
            $settings = app(ClinicSettings::class);
            $limit = (int) ($settings->get('booking-rules')['cancellation_notice_hours'] ?? 0);
            if (CarbonImmutable::parse($row->appointment_date.' '.$row->start_time, $settings->timezone())->lessThanOrEqualTo($settings->now()->addHours($limit))) {
                throw ValidationException::withMessages(['type' => 'The clinic change-request notice period has passed.']);
            }
            DB::table('clinic_appointments')->where('id', $appointment)->update(['request_type' => $data['type'], 'requested_date' => $data['type'] === 'reschedule' ? $data['requested_date'] : null, 'requested_start_time' => $data['type'] === 'reschedule' ? $data['requested_start_time'] : null, 'requested_end_time' => $data['type'] === 'reschedule' ? $data['requested_end_time'] : null, 'updated_at' => now()]);
        });

        return response()->json(['data' => DB::table('clinic_appointments')->find($appointment)]);
    }

    public function decide(Request $request, int $appointment, AppointmentWorkflow $workflow): JsonResponse
    {
        $data = $request->validate(['decision' => ['required', Rule::in(['approve', 'decline'])]]);
        DB::transaction(function () use ($data, $appointment, $workflow): void {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $row = DB::table('clinic_appointments')->where('id', $appointment)->lockForUpdate()->first();
            abort_unless($row, 404);
            abort_unless($row->status === 'pending' || ($row->status === 'confirmed' && $row->request_type), 409, 'This appointment has already been reviewed.');
            $changes = ['revision' => $row->revision + 1, 'updated_at' => now()];
            $event = 'declined';
            if ($row->request_type) {
                $event = 'request_declined';
                if ($data['decision'] === 'approve') {
                    if ($row->request_type === 'cancellation') {
                        $changes['status'] = 'cancelled';
                        $event = 'cancelled';
                    } else {
                        $changes += ['appointment_date' => $row->requested_date, 'start_time' => $row->requested_start_time, 'end_time' => $row->requested_end_time];
                        $event = 'rescheduled';
                    }
                }
                $changes += ['request_type' => null, 'requested_date' => null, 'requested_start_time' => null, 'requested_end_time' => null];
            } else {
                $changes['status'] = $data['decision'] === 'approve' ? 'confirmed' : 'declined';
                $event = $data['decision'] === 'approve' ? 'approved' : 'declined';
            }
            // Declining a change keeps the existing reminder identity.
            if ($event === 'request_declined') {
                $changes['revision'] = $row->revision;
            }
            if (in_array($event, ['approved', 'rescheduled'], true)) {
                $slot = array_replace((array) $row, $changes);
                $workflow->assertSlot($slot, $appointment);
            }
            DB::table('clinic_appointments')->where('id', $appointment)->update($changes);
            $workflow->notification(DB::table('clinic_appointments')->find($appointment), $event);
        });

        return response()->json(['data' => DB::table('clinic_appointments')->find($appointment)]);
    }

    // Completing a visit creates a treatment record and a priced invoice once.
    public function complete(Request $request, int $appointment): JsonResponse
    {
        $data = $request->validate(['notes' => ['nullable', 'string', 'max:10000']]);
        DB::transaction(function () use ($appointment, $data): void {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $row = DB::table('clinic_appointments')->where('id', $appointment)->lockForUpdate()->first();
            abort_unless($row, 404);
            abort_unless($row->status === 'confirmed' && ! $row->request_type, 409, 'Only a confirmed appointment without an open change request can be completed.');
            if (! $row->patient_id || ! $row->service_id) {
                throw ValidationException::withMessages(['appointment' => 'Link a patient and service before completing this legacy appointment.']);
            }
            $service = DB::table('clinic_services')->find($row->service_id);
            $today = app(ClinicSettings::class)->now()->toDateString();
            $values = ['patient_id' => $row->patient_id, 'doctor_id' => $row->doctor_id, 'service_id' => $row->service_id, 'appointment_id' => $row->id, 'created_at' => now(), 'updated_at' => now()];
            if (! DB::table('clinic_treatments')->where('appointment_id', $row->id)->exists()) {
                DB::table('clinic_treatments')->insert([...$values, 'notes' => $data['notes'] ?? null, 'performed_on' => $today, 'status' => 'active']);
            }
            if (! DB::table('clinic_invoices')->where('appointment_id', $row->id)->exists()) {
                DB::table('clinic_invoices')->insert([...$values, 'description' => $service->name, 'amount_cents' => $service->price_cents, 'discount_cents' => 0, 'commission_bps' => $service->commission_bps, 'issued_on' => $today, 'due_on' => $today, 'status' => 'active', 'currency' => 'USD']);
            }
            DB::table('clinic_appointments')->where('id', $row->id)->update(['status' => 'completed', 'revision' => $row->revision + 1, 'updated_at' => now()]);
        }, 3);

        return response()->json(['data' => DB::table('clinic_appointments')->find($appointment)]);
    }

    // Retrying an unconfirmed send is an explicit staff decision and is audited.
    public function retry(Request $request, int $notification): JsonResponse
    {
        $request->validate(['confirm_unconfirmed' => ['required', 'accepted']]);
        $updated = DB::table('clinic_notification_logs')->where('id', $notification)->where('status', 'failed')->update(['status' => 'pending', 'error' => null, 'updated_at' => now()]);
        abort_unless($updated, 409, 'Only failed deliveries can be retried.');

        return response()->json(['data' => DB::table('clinic_notification_logs')->find($notification)]);
    }

    public function attempts(int $notification): JsonResponse
    {
        abort_unless(DB::table('clinic_notification_logs')->where('id', $notification)->exists(), 404);

        return response()->json(['data' => DB::table('clinic_notification_attempts')->where('notification_id', $notification)->orderByDesc('id')->get()]);
    }

    public function logs(Request $request): JsonResponse
    {
        $query = DB::table('clinic_notification_logs')->orderByDesc('id');
        if ($search = mb_substr((string) $request->query('search', ''), 0, 100)) {
            $query->where(fn ($q) => $q->where('event', 'like', '%'.$search.'%')->orWhere('recipient', 'like', '%'.$search.'%')->orWhere('status', 'like', '%'.$search.'%')->orWhere('error', 'like', '%'.$search.'%'));
        }

        return $request->has('per_page') ? response()->json($query->paginate(min(100,max(1,(int) $request->query('per_page'))))) : response()->json(['data' => $query->limit(500)->get()]);
    }
}
