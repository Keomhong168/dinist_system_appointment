<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PatientSlotRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'doctor_id' => ['required', 'integer', 'min:1'],
            'service_id' => ['required', 'integer', 'min:1'],
            'appointment_date' => ['required', 'date_format:Y-m-d'],
            'appointment_id' => [$this->isMethod('POST') ? 'prohibited' : 'sometimes', 'integer', 'min:1'],
            'start_time' => [$this->isMethod('POST') ? 'required' : 'prohibited', 'date_format:H:i'],
        ];
    }
}
