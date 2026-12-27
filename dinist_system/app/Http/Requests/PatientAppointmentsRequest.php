<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PatientAppointmentsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'upcoming' => ['sometimes', 'boolean'],
            'calendar' => ['sometimes', 'boolean'],
            'date' => ['sometimes', 'date_format:Y-m-d'],
        ];
    }
}
