<?php

namespace App;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PatientPortal
{
    public function __construct(private ClinicSettings $settings, private AppointmentWorkflow $workflow) {}

    public function appointments(): Builder
    {
        return DB::table('clinic_appointments')->leftJoin('users', 'users.id', '=', 'clinic_appointments.doctor_id')
            ->select('clinic_appointments.*', 'users.name as doctor_name');
    }

    public function appointmentDates(int $patient, string $date): array
    {
        $month = CarbonImmutable::parse($date)->startOfMonth();

        return DB::table('clinic_appointments')->where('patient_id', $patient)
            ->whereBetween('appointment_date', [$month->toDateString(), $month->endOfMonth()->toDateString()])
            ->distinct()->orderBy('appointment_date')->pluck('appointment_date')->all();
    }

    public function upcoming(int $patient): Builder
    {
        $now = $this->settings->now();

        return $this->appointments()->where('clinic_appointments.patient_id', $patient)
            ->whereIn('clinic_appointments.status', ['confirmed', 'pending'])
            ->where(function (Builder $query) use ($now) {
                $query->where('appointment_date', '>', $now->toDateString())
                    ->orWhere(function (Builder $today) use ($now) {
                        $today->where('appointment_date', $now->toDateString())
                            ->where('end_time', '>', $now->toTimeString());
                    });
            })
            ->orderBy('appointment_date')->orderBy('start_time')->orderBy('clinic_appointments.id');
    }

    public function history(int $patient): Builder
    {
        return DB::table('clinic_treatments as treatment')
            ->join('clinic_services as service', 'service.id', '=', 'treatment.service_id')
            ->join('users as doctor', 'doctor.id', '=', 'treatment.doctor_id')
            ->where('treatment.patient_id', $patient)->where('treatment.status', 'active')
            ->select('treatment.id', 'treatment.performed_on', 'service.name as service', 'doctor.name as doctor_name')
            ->orderByDesc('treatment.performed_on')->orderByDesc('treatment.id');
    }

    public function invoices(int $patient): Builder
    {
        return ClinicOperations::withInvoiceBalances(DB::table('clinic_invoices'), $patient)
            ->where('clinic_invoices.patient_id', $patient)->where('clinic_invoices.status', 'active');
    }

    public function duration(array $slot): int
    {
        $duration = DB::table('clinic_services')->where('id', $slot['service_id'])->where('status', 'active')->value('duration_minutes');
        if (! $duration || ! DB::table('users')->where('id', $slot['doctor_id'])->where('role', 'dentist')->where('status', 'active')->exists()) {
            throw ValidationException::withMessages(['service_id' => __('patient.slot_unavailable')]);
        }

        return (int) $duration;
    }

    public function book(array $slot, int $patient): int
    {
        return DB::transaction(function () use ($slot, $patient): int {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            DB::table('users')->where('id', $slot['doctor_id'])->lockForUpdate()->first();
            $start = CarbonImmutable::parse($slot['appointment_date'].' '.$slot['start_time'], $this->settings->timezone());
            $end = $start->addMinutes($this->duration($slot));
            if (! $start->isSameDay($end) || $this->occupied($slot)->whereRaw('SUBSTR(start_time, 1, 5) < ? AND SUBSTR(end_time, 1, 5) > ?', [$end->format('H:i'), $start->format('H:i')])->exists()) {
                throw ValidationException::withMessages(['start_time' => __('patient.slot_unavailable')]);
            }

            return $this->workflow->create([...$slot, 'start_time' => $start->format('H:i'), 'end_time' => $end->format('H:i'), 'patient_id' => $patient, 'source' => 'telegram']);
        }, 3);
    }

    public function availability(array $slot): array
    {
        if (! $this->workflow->eligible($slot['service_id'], $slot['doctor_id'])) {
            return [];
        }
        $duration = $this->duration($slot);
        $day = CarbonImmutable::parse($slot['appointment_date'], $this->settings->timezone())->startOfDay();
        $now = $this->settings->now();
        $rules = $this->settings->get('booking-rules');
        $earliest = $now->copy()->addHours((int) ($rules['minimum_notice_hours'] ?? 0));
        $latest = $now->copy()->addDays((int) ($rules['advance_days'] ?? 90));
        $hours = DB::table('clinic_working_hours')->where('doctor_id', $slot['doctor_id']);
        $shifts = ($rules['require_working_hours'] ?? false) || (clone $hours)->exists()
            ? $hours->where('weekday', $day->dayOfWeek)->where('status', 'active')->get(['start_time', 'end_time'])
            : collect([(object) ['start_time' => '00:00', 'end_time' => '23:59']]);
        $busy = $this->occupied($slot)->when(isset($slot['appointment_id']), fn (Builder $query) => $query->where('id', '!=', $slot['appointment_id']))->get(['start_time', 'end_time']);

        $busy = $busy->concat($this->workflow->closures($slot['doctor_id'], $slot['appointment_date'])->get(['start_time', 'end_time']));
        $slots = [];
        foreach ($shifts as $shift) {
            $start = CarbonImmutable::parse($slot['appointment_date'].' '.$shift->start_time, $this->settings->timezone());
            $close = CarbonImmutable::parse($slot['appointment_date'].' '.$shift->end_time, $this->settings->timezone());
            for (; $start->addMinutes($duration)->lte($close); $start = $start->addMinutes(15)) {
                $end = $start->addMinutes($duration);
                $from = $start->format('H:i');
                $to = $end->format('H:i');
                if ($start->lte($now) || $start->lt($earliest) || $start->gt($latest) ||
                    $busy->contains(fn (object $row): bool => substr($row->start_time, 0, 5) < $to && substr($row->end_time, 0, 5) > $from)) {
                    continue;
                }
                $slots[$from] = ['start_time' => $start->format('H:i'), 'end_time' => $end->format('H:i')];
            }
        }
        ksort($slots);

        return array_values($slots);
    }

    private function occupied(array $slot): Builder
    {
        return DB::table('clinic_appointments')->where('doctor_id', $slot['doctor_id'])
            ->where('appointment_date', $slot['appointment_date'])->whereIn('status', ['pending', 'confirmed']);
    }
}
