<?php

namespace App;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use stdClass;

class AppointmentWorkflow
{
    // Lock the doctor row to serialize overlapping approvals for the same doctor.
    public function assertSlot(array $data, ?int $except = null): void
    {
        $doctor = DB::table('users')->where('id', $data['doctor_id'])->lockForUpdate()->first();
        if (! $doctor || $doctor->role !== 'dentist' || $doctor->status !== 'active') {
            throw ValidationException::withMessages(['doctor_id' => 'Select an active dentist.']);
        }
        // Booking rules use the clinic timezone and optional configured doctor shifts.
        $settings = app(ClinicSettings::class);
        $rules = $settings->get('booking-rules');
        $start = CarbonImmutable::parse($data['appointment_date'].' '.$data['start_time'], $settings->timezone());
        $end = CarbonImmutable::parse($data['appointment_date'].' '.$data['end_time'], $settings->timezone());
        if ($start->lessThanOrEqualTo($settings->now()) || $start->lessThan($settings->now()->addHours((int) ($rules['minimum_notice_hours'] ?? 0))) || $start->greaterThan($settings->now()->addDays((int) ($rules['advance_days'] ?? 90)))) {
            throw ValidationException::withMessages(['appointment_date' => 'Choose a future slot within the clinic booking window.']);
        }
        if ($end->lessThanOrEqualTo($start)) {
            throw ValidationException::withMessages(['end_time' => 'The end time must be after the start time.']);
        }
        $hours = DB::table('clinic_working_hours')->where('doctor_id', $data['doctor_id']);
        if (($rules['require_working_hours'] ?? false) || (clone $hours)->exists()) {
            $available = (clone $hours)->where('weekday', $start->dayOfWeek)->where('status', 'active')->where('start_time', '<=', $data['start_time'])->where('end_time', '>=', $data['end_time'])->exists();
            if (! $available) {
                throw ValidationException::withMessages(['start_time' => 'This time is outside the doctor working hours.']);
            }
        }
        if (! empty($data['service_id'])) {
            $service = DB::table('clinic_services')->find($data['service_id']);
            if (! $service || $service->status !== 'active' || $start->diffInMinutes($end) < $service->duration_minutes) {
                throw ValidationException::withMessages(['service_id' => 'Select an active service and a slot long enough for the treatment.']);
            }
        }
        if (! empty($data['patient_id']) && DB::table('clinic_patients')->where('id', $data['patient_id'])->value('status') !== 'active') {
            throw ValidationException::withMessages(['patient_id' => 'Select an active patient.']);
        }
        $busy = DB::table('clinic_appointments')->where('doctor_id', $data['doctor_id'])
            ->where('appointment_date', $data['appointment_date'])->where('status', 'confirmed')
            ->when($except, fn ($query) => $query->where('id', '!=', $except))
            ->where('start_time', '<', $data['end_time'])->where('end_time', '>', $data['start_time'])->exists();
        if ($busy) {
            throw ValidationException::withMessages(['start_time' => 'This doctor is already booked for this time.']);
        }
    }

    public function create(array $data): int
    {
        return DB::transaction(function () use ($data): int {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            if (! empty($data['patient_id'])) {
                $patient = DB::table('clinic_patients')->find($data['patient_id']);
                if (! $patient || $patient->status !== 'active') {
                    throw ValidationException::withMessages(['patient_id' => 'Select an active patient.']);
                }
                $data['patient_name'] = $patient->first_name.' '.$patient->last_name;
                $data['telegram_chat_id'] = $patient->telegram_user_id;
            }
            if (! empty($data['service_id'])) {
                $service = DB::table('clinic_services')->find($data['service_id']);
                if (! $service || $service->status !== 'active') {
                    throw ValidationException::withMessages(['service_id' => 'Select an active service.']);
                }
                $data['service'] = $service->name;
                $minutes = CarbonImmutable::parse($data['start_time'])->diffInMinutes(CarbonImmutable::parse($data['end_time']));
                if ($minutes < $service->duration_minutes) {
                    throw ValidationException::withMessages(['end_time' => 'The selected slot is shorter than the service duration.']);
                }
            }
            $this->assertSlot($data);
            $id = DB::table('clinic_appointments')->insertGetId([...$data, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);
            $appointment = DB::table('clinic_appointments')->find($id);
            $this->notification($appointment, 'booking_received');
            foreach (array_filter(explode(',', $this->settingsAdminChats())) as $chat) {
                $admin = clone $appointment;
                $admin->telegram_chat_id = $chat;
                $admin->revision = 'admin-'.$chat;
                $this->notification($admin, 'admin_booking');
            }

            return $id;
        }, 3);
    }

    private function settingsAdminChats(): string
    {
        return app(ClinicSettings::class)->get('telegram-bot')['admin_chat_ids'] ?? '';
    }

    // Save an outbox record inside the appointment transaction, before sending.
    public function notification(stdClass $appointment, string $event): int
    {
        $key = $appointment->id.':'.$appointment->revision.':'.$event;
        $settings = app(ClinicSettings::class);
        $template = DB::table('clinic_notification_templates')->where('event', $event)->first();
        $rule = DB::table('clinic_notification_rules')->where('event', $event)->first();
        $enabled = ($settings->get('telegram-bot')['enabled'] ?? true) && $template?->status === 'active' && $rule?->status === 'active';
        $variables = ['{patient}' => $appointment->patient_name, '{service}' => $appointment->service, '{date}' => $appointment->appointment_date, '{time}' => substr($appointment->start_time, 0, 5), '{timezone}' => $settings->timezone(), '{clinic}' => $settings->get('clinic-settings')['clinic_name'] ?? 'Clinic', '{status}' => $appointment->status, '{doctor}' => DB::table('users')->where('id', $appointment->doctor_id)->value('name') ?? ''];
        $message = strtr(str_replace('\\n', "\n", $template?->message ?? 'Appointment update: {service} {date} {time}'), $variables);
        DB::table('clinic_notification_logs')->insertOrIgnore([
            'appointment_id' => $appointment->id, 'event' => $event, 'event_key' => $key,
            'recipient' => $appointment->telegram_chat_id, 'status' => $enabled ? 'pending' : 'skipped',
            'error' => $enabled ? null : 'This Telegram event is disabled by clinic settings.',
            'message' => $message,
            'created_at' => now(), 'updated_at' => now(),
        ]);

        return (int) DB::table('clinic_notification_logs')->where('event_key', $key)->value('id');
    }
}
