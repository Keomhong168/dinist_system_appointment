<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AppointmentRequest extends FormRequest
{
    // Keep clinic access consistent with the existing active-employee boundary.
    public function authorize(): bool
    {
        return $this->user()?->status === 'active';
    }

    public function rules(): array
    {
        return [
            'patient_id' => ['nullable', 'integer', Rule::exists('clinic_patients', 'id')->where('status', 'active')],
            'service_id' => ['nullable', 'integer', Rule::exists('clinic_services', 'id')->where('status', 'active')],
            'doctor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', 'dentist')->where('status', 'active')],
            'patient_name' => ['required', 'string', 'max:255'],
            'telegram_chat_id' => ['nullable', 'regex:/^-?[0-9]{1,20}$/'],
            'service' => ['required', 'string', 'max:255'],
            'appointment_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'source' => ['sometimes', Rule::in(['clinic', 'telegram'])],
        ];
    }
}
