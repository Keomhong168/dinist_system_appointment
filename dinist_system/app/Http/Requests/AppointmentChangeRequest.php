<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AppointmentChangeRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(['cancellation', 'reschedule'])],
            'requested_date' => ['required_if:type,reschedule', 'nullable', 'date_format:Y-m-d', 'after_or_equal:today'],
            'requested_start_time' => ['required_if:type,reschedule', 'nullable', 'date_format:H:i'],
            'requested_end_time' => ['required_if:type,reschedule', 'nullable', 'date_format:H:i', 'after:requested_start_time'],
        ];
    }
}
