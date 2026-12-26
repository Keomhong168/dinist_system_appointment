<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientAppointmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'service_id' => $this->service_id,
            'doctor_id' => $this->doctor_id,
            'doctor_name' => $this->doctor_name ?? null,
            'service' => $this->service,
            'appointment_date' => $this->appointment_date,
            'start_time' => substr($this->start_time, 0, 5),
            'end_time' => substr($this->end_time, 0, 5),
            'status' => $this->status,
            'source' => $this->source,
            'request_type' => $this->request_type,
            'requested_date' => $this->requested_date,
            'requested_start_time' => $this->requested_start_time === null ? null : substr($this->requested_start_time, 0, 5),
            'requested_end_time' => $this->requested_end_time === null ? null : substr($this->requested_end_time, 0, 5),
        ];
    }
}
