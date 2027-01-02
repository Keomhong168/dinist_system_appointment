<?php

namespace App\Http\Requests;

use App\EmployeeRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EmployeeRequest extends FormRequest
{
    // ClinicAccess checks the staff grant before form validation.
    public function authorize(): bool
    {
        return $this->user()?->status === 'active';
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'khmer_name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($this->route('employee'))],
            'specialization' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'joined_at' => ['nullable', 'date'],
            'role' => ['required', Rule::enum(EmployeeRole::class)],
            'status' => ['required', Rule::in(['active', 'inactive', 'archived'])],
            'password' => [$this->isMethod('post') ? 'required' : 'nullable', 'string', 'min:8', 'confirmed'],
        ];
    }

    // Stable messages are localized by the bilingual account form.
    public function messages(): array
    {
        return ['required' => 'This field is required.', 'email' => 'Please enter a valid email address.', 'unique' => 'This value is already in use.', 'confirmed' => 'The passwords do not match.', 'min' => 'Use at least 8 characters.', 'max' => 'The value is too long.', 'date' => 'Please enter a valid date.', 'enum' => 'Please select a valid option.', 'in' => 'Please select a valid option.', 'string' => 'Please enter a valid text value.'];
    }
}
