<?php

namespace App;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use stdClass;

class AppointmentWorkflow
{
    // Lock the doctor row to serialize overlapping approvals for the same doctor.
    public function eligible(int $service, int $doctor): bool
    {
        $links = DB::table('clinic_service_dentists')->where('service_id', $service)->where('status', 'active');

        return ! (clone $links)->exists() || $links->where('doctor_id', $doctor)->exists();
    }

    public function closures(int $doctor, string $date): Builder
    {
        return DB::table('clinic_closures')->where('status', 'active')->where('closed_on', $date)
            ->where(fn ($q) => $q->whereNull('doctor_id')->orWhere('doctor_id', $doctor));
    }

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
        if ($this->closures($doctor->id, $data['appointment_date'])->whereRaw('SUBSTR(start_time,1,5) < ? AND SUBSTR(end_time,1,5) > ?', [$end->format('H:i'), $start->format('H:i')])->exists()) {
            throw ValidationException::withMessages(['start_time' => __('workflow.closed')]);
        }
        $hours = DB::table('clinic_working_hours')->where('doctor_id', $data['doctor_id']);
        if (($rules['require_working_hours'] ?? false) || (clone $hours)->exists()) {
            $available = (clone $hours)->where('weekday', $start->dayOfWeek)->where('status', 'active')->whereRaw('SUBSTR(start_time, 1, 5) <= ? AND SUBSTR(end_time, 1, 5) >= ?', [$start->format('H:i'), $end->format('H:i')])->exists();
            if (! $available) {
                throw ValidationException::withMessages(['start_time' => 'This time is outside the doctor working hours.']);
            }
        }
        if (! empty($data['service_id'])) {
            $service = DB::table('clinic_services')->find($data['service_id']);
            if (! $service || ! $this->eligible($service->id, $doctor->id) || $service->status !== 'active' || $start->diffInMinutes($end) < $service->duration_minutes) {
                throw ValidationException::withMessages(['service_id' => 'Select an active service and a slot long enough for the treatment.']);
            }
        }
        if (! empty($data['patient_id']) && DB::table('clinic_patients')->where('id', $data['patient_id'])->value('status') !== 'active') {
            throw ValidationException::withMessages(['patient_id' => 'Select an active patient.']);
        }
        $busy = DB::table('clinic_appointments')->where('doctor_id', $data['doctor_id'])
            ->where('appointment_date', $data['appointment_date'])->where('status', 'confirmed')
            ->when($except, fn ($query) => $query->where('id', '!=', $except))
            ->whereRaw('SUBSTR(start_time, 1, 5) < ? AND SUBSTR(end_time, 1, 5) > ?', [$end->format('H:i'), $start->format('H:i')])->exists();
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

    public function progress(int $id, bool $start): void
    {
        $now = app(ClinicSettings::class)->now();
        $visit = DB::table('clinic_appointments')->where('id', $id)->where('status', 'confirmed')->whereNull('request_type')->whereNull('started_at');
        if ($start) {
            $visit->whereNotNull('checked_in_at')->whereNotNull('patient_id')->whereNotNull('service_id');
            $changes = ['started_at' => now()];
        } else {
            $visit->whereNull('checked_in_at')->where(fn ($q) => $q->where('appointment_date', '<', $now->toDateString())
                ->orWhere(fn ($d) => $d->where('appointment_date', $now->toDateString())->whereRaw('SUBSTR(end_time,1,5) <= ?', [$now->format('H:i')])));
            $changes = ['status' => 'no_show', 'revision' => DB::raw('revision + 1')];
        }
        abort_unless($visit->update($changes + ['updated_at' => now()]), 409, __('workflow.visit'));
    }

    public function checkIn(int $appointment, Models\User $actor): void
    {
        $settings = app(ClinicSettings::class);
        $visit = DB::table('clinic_appointments')->where('id', $appointment);
        if ($actor->role === EmployeeRole::Dentist) {
            $visit->where('doctor_id', $actor->id);
        }
        abort_unless((clone $visit)->exists(), 404);
        $updated = $visit->where('appointment_date', $settings->now()->toDateString())
            ->where('status', 'confirmed')->whereNull('request_type')->whereNull('checked_in_at')
            ->update(['checked_in_at' => now(), 'updated_at' => now()]);
        abort_unless($updated, 409, __('dashboard.unavailable'));
    }

    public function requestChange(int $appointment, array $data, ?int $patient = null): void
    {
        DB::transaction(function () use ($data, $appointment, $patient): void {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $row = DB::table('clinic_appointments')->where('id', $appointment)->lockForUpdate()->first();
            abort_unless($row && ($patient === null || (int) $row->patient_id === $patient), 404);
            abort_unless($row->status === 'confirmed' && ! $row->request_type && ! $row->checked_in_at, 409, 'Only confirmed appointments without an open request can be changed.');
            $settings = app(ClinicSettings::class);
            $limit = (int) ($settings->get('booking-rules')['cancellation_notice_hours'] ?? 0);
            if (CarbonImmutable::parse($row->appointment_date.' '.$row->start_time, $settings->timezone())->lessThanOrEqualTo($settings->now()->addHours($limit))) {
                throw ValidationException::withMessages(['type' => 'The clinic change-request notice period has passed.']);
            }
            DB::table('clinic_appointments')->where('id', $appointment)->update(['request_type' => $data['type'], 'requested_date' => $data['type'] === 'reschedule' ? $data['requested_date'] : null, 'requested_start_time' => $data['type'] === 'reschedule' ? $data['requested_start_time'] : null, 'requested_end_time' => $data['type'] === 'reschedule' ? $data['requested_end_time'] : null, 'updated_at' => now()]);
            if ($patient !== null) {
                DB::table('clinic_audit_logs')->insert(['action' => 'REQUEST', 'module' => 'telegram-patient', 'record_id' => $appointment, 'created_at' => now()]);
            }
        });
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
        $localized = ($settings->get('clinic-settings')['language'] ?? 'km') === 'km' && ! empty($template->message_km) ? $template->message_km : $template?->message;
        $message = strtr(str_replace('\\n', "\n", $localized ?? 'Appointment update: {service} {date} {time}'), $variables);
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
