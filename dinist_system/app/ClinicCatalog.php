<?php

namespace App;

use Illuminate\Validation\Rule;

class ClinicCatalog
{
    // Share validated field metadata with the UI so forms and API stay aligned.
    public function definitions(): array
    {
        $text = fn (string $key, string $label, bool $required = true): array => $this->field($key, $label, 'text', [$required ? 'required' : 'nullable', 'string', 'max:255']);
        $area = fn (string $key, string $label): array => $this->field($key, $label, 'textarea', ['nullable', 'string', 'max:10000']);
        $date = fn (string $key, string $label): array => $this->field($key, $label, 'date', ['required', 'date_format:Y-m-d']);
        $money = fn (string $key, string $label, bool $positive = false): array => $this->field($key, $label, 'number', ['required', 'numeric', $positive ? 'gt:0' : 'min:0', 'max:999999999', 'regex:/^\d+(\.\d{1,2})?$/'], [], null, 100);
        $qty = fn (string $key, string $label, bool $positive = false): array => $this->field($key, $label, 'number', ['required', 'numeric', $positive ? 'gt:0' : 'min:0', 'max:999999999', 'regex:/^\d+(\.\d{1,3})?$/']);
        $select = fn (string $key, string $label, array $options): array => $this->field($key, $label, 'select', ['required', Rule::in($options)], $options);
        $ref = fn (string $key, string $label, string $lookup, string $table, bool $required = true): array => $this->field($key, $label, 'select', [$required ? 'required' : 'nullable', 'integer', Rule::exists($table, 'id')], [], $lookup);
        $status = $select('status', 'Status', ['active', 'inactive', 'archived']);
        $doctor = $ref('doctor_id', 'Doctor', 'doctors', 'users');
        $patient = $ref('patient_id', 'Patient', 'patients', 'clinic_patients');
        $service = $ref('service_id', 'Service', 'services', 'clinic_services');
        $appointment = $ref('appointment_id', 'Appointment', 'appointments', 'clinic_appointments', false);
        $rate = $this->field('commission_bps', 'Commission Rate (%)', 'number', ['required', 'numeric', 'between:0,100', 'regex:/^\d+(\.\d{1,2})?$/'], [], null, 100);
        $time = fn (string $key, string $label): array => $this->field($key, $label, 'time', ['required', 'date_format:H:i']);
        $definition = fn (string $table, string $group, array $fields, string $mode = 'crud'): array => compact('table', 'group', 'fields', 'mode');

        return [
            'patients' => $definition('clinic_patients', 'patients', [$text('first_name', 'First Name'), $text('last_name', 'Last Name'), $text('khmer_name', 'Full Name (Khmer)', false), $select('gender', 'Gender', ['Male', 'Female', 'Other']), $this->field('date_of_birth', 'Date of Birth', 'date', ['nullable', 'date_format:Y-m-d', 'before_or_equal:today']), $this->field('phone', 'Phone', 'tel', ['required', 'string', 'max:30']), $this->field('email', 'Email', 'email', ['nullable', 'email', 'max:255']), $area('address', 'Address'), $date('registered_on', 'Registration Date'), $text('emergency_name', 'Emergency Contact Name', false), $text('emergency_phone', 'Emergency Contact Phone', false), $this->field('photo_data', 'Profile Photo', 'photo', ['nullable', 'string', 'max:2800000']), $status]),
            'patient-medical-history' => $definition('clinic_medical_history', 'patients', [$patient, $select('blood_group', 'Blood Group', ['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']), $area('allergies', 'Allergies'), $area('conditions', 'Medical Conditions'), $area('medications', 'Current Medications'), $area('notes', 'Notes'), $date('recorded_on', 'Recorded Date'), $status]),
            'patient-history' => $definition('clinic_treatments', 'patients', [$patient, $doctor, $service, $appointment, $date('performed_on', 'Treatment Date'), $area('examination', 'Examination'), $area('diagnosis', 'Diagnosis'), $area('performed', 'Treatment performed'), $this->field('follow_up', 'Follow-up date', 'date', ['nullable', 'date_format:Y-m-d', 'after_or_equal:performed_on']), $area('notes', 'Notes'), $status]),
            'service-categories' => $definition('clinic_service_categories', 'services', [$text('name', 'Category'), $area('description', 'Description'), $status]),
            'services' => $definition('clinic_services', 'services', [$text('name', 'Service Name'), $area('description', 'Description'), $ref('category_id', 'Category', 'categories', 'clinic_service_categories'), $money('price_cents', 'Price'), $this->field('duration_minutes', 'Duration (minutes)', 'number', ['required', 'integer', 'between:5,1440']), $rate, $status]),
            'service-dentists' => $definition('clinic_service_dentists', 'services', [$service, $doctor, $status]),
            'closures' => $definition('clinic_closures', 'staff', [$ref('doctor_id', 'Doctor (blank for whole clinic)', 'doctors', 'users', false), $date('closed_on', 'Date'), $time('start_time', 'Start Time'), $this->field('end_time', 'End Time', 'time', ['required', 'date_format:H:i', 'after:start_time']), $text('reason', 'Reason'), $status]),
            'working-hours' => $definition('clinic_working_hours', 'staff', [$doctor, $select('weekday', 'Day of Week', [0, 1, 2, 3, 4, 5, 6]), $time('start_time', 'Start Time'), $this->field('end_time', 'End Time', 'time', ['required', 'date_format:H:i', 'after:start_time']), $status]),
            'outstanding-balances' => $definition('clinic_invoices', 'finance', [$patient, $doctor, $service, $appointment, $text('description', 'Description'), $this->field('quantity', 'Quantity', 'number', ['nullable', 'integer', 'between:1,1000']), $this->field('unit_price_cents', 'Unit price', 'number', ['nullable', 'numeric', 'min:0', 'max:999999999', 'regex:/^\d+(\.\d{1,2})?$/'], [], null, 100), $money('amount_cents', 'Amount'), $money('discount_cents', 'Discount'), $date('issued_on', 'Invoice Date'), $date('due_on', 'Due Date')], 'invoice'),
            'payments' => $definition('clinic_payments', 'finance', [$ref('invoice_id', 'Invoice', 'invoices', 'clinic_invoices'), $money('amount_cents', 'Amount', true), $select('method', 'Payment Method', ['cash', 'bank_transfer', 'card']), $text('reference', 'Reference', false), $date('paid_on', 'Payment Date')], 'ledger'),
            'material-stock' => $definition('clinic_materials', 'inventory', [$text('name', 'Material'), $text('category', 'Category'), $text('unit', 'Unit'), $qty('minimum_stock', 'Minimum Stock'), $money('unit_cost_cents', 'Unit Cost'), $status]),
            'material-usage' => $definition('clinic_material_movements', 'inventory', [$ref('material_id', 'Material', 'materials', 'clinic_materials'), $appointment, $select('type', 'Movement Type', ['receipt', 'usage']), $qty('quantity', 'Quantity', true), $date('occurred_on', 'Date'), $area('notes', 'Notes')], 'ledger'),
            'expenses' => $definition('clinic_expenses', 'inventory', [$text('description', 'Description'), $text('category', 'Category'), $money('amount_cents', 'Amount', true), $date('spent_on', 'Date')], 'ledger'),
            'access-codes' => $definition('clinic_access_codes', 'patients', [$patient, $this->field('expires_hours', 'Expires in hours', 'number', ['required', 'integer', 'between:1,168'])], 'code'),
            'notification-templates' => $definition('clinic_notification_templates', 'settings', [$text('event', 'Event'), $this->field('message', 'Message', 'textarea', ['required', 'string', 'max:3500']), $this->field('message_km', 'Khmer message', 'textarea', ['nullable', 'string', 'max:3500']), $status], 'fixed'),
            'notification-rules' => $definition('clinic_notification_rules', 'settings', [$text('event', 'Event'), $this->field('reminder_hours', 'Reminder Hours', 'number', ['required', 'integer', 'between:1,720']), $status], 'fixed'),
            'roles' => $definition('clinic_role_permissions', 'staff', [$select('role', 'Role', ['dentist', 'receptionist']), $select('module', 'Module', ['dashboard', 'appointments', 'patients', 'staff', 'services', 'finance', 'inventory', 'settings', 'financial-reports']), $select('can_read', 'Read Access', [0, 1]), $select('can_write', 'Write Access', [0, 1])], 'permission'),
            // Super Admin can grant or restrict one staff account without changing its whole role.
            'staff-permissions' => $definition('clinic_staff_permissions', 'staff', [$ref('user_id', 'Staff Member', 'staff', 'users'), $select('module', 'Module', ['dashboard', 'appointments', 'patients', 'staff', 'services', 'finance', 'inventory', 'settings', 'financial-reports']), $select('can_read', 'Read Access', [0, 1]), $select('can_write', 'Write Access', [0, 1])], 'permission'),
            'audit-logs' => $definition('clinic_audit_logs', 'settings', [], 'readonly'),
            'visit-report' => $definition('clinic_appointments', 'appointments', [], 'report'),
            'registration-report' => $definition('clinic_patients', 'patients', [], 'report'),
            'treatment-report' => $definition('clinic_treatments', 'patients', [], 'report'),
            'payment-report' => $definition('clinic_payments', 'finance', [], 'report'),
            'balance-report' => $definition('clinic_invoices', 'finance', [], 'report'),
            'stock-report' => $definition('clinic_material_movements', 'inventory', [], 'report'),
            'doctor-commission' => $definition('clinic_payments', 'finance', [], 'report'),
            'commission-reports' => $definition('clinic_payments', 'finance', [], 'report'),
            'cost-summary' => $definition('clinic_expenses', 'inventory', [], 'report'),
            'telegram-bot' => $definition('clinic_settings', 'settings', [$text('bot_username', 'Bot Username', false), $this->field('mini_app_url', 'Mini App URL', 'url', ['nullable', 'url', 'max:255', 'starts_with:https://,http://localhost,http://127.0.0.1']), $this->field('bot_token', 'Bot Token (blank keeps current)', 'password', ['nullable', 'string', 'max:200', 'regex:/^\d+:[A-Za-z0-9_-]+$/']), $this->field('admin_chat_ids', 'Admin Chat IDs (comma separated)', 'text', ['nullable', 'regex:/^(-?\d{1,20})(,-?\d{1,20})*$/', 'max:500']), $select('enabled', 'Enabled', [0, 1])], 'settings'),
            'booking-rules' => $definition('clinic_settings', 'settings', [$this->field('advance_days', 'Advance Booking Days', 'number', ['required', 'integer', 'between:1,730']), $this->field('minimum_notice_hours', 'Minimum Notice Hours', 'number', ['required', 'integer', 'between:0,720']), $this->field('cancellation_notice_hours', 'Cancellation Notice Hours', 'number', ['required', 'integer', 'between:0,720']), $select('require_working_hours', 'Require Doctor Working Hours', [0, 1])], 'settings'),
            'clinic-settings' => $definition('clinic_settings', 'settings', [$text('clinic_name', 'Clinic Name'), $area('address', 'Address'), $text('phone', 'Phone', false), $this->field('email', 'Email', 'email', ['nullable', 'email', 'max:255']), $this->field('language', 'Default language', 'select', ['nullable', Rule::in(['km', 'en'])], ['km', 'en']), $text('operating_hours', 'Operating hours', false), $this->field('logo', 'Clinic logo', 'photo', ['nullable', 'string', 'max:2800000']), $this->field('timezone', 'Timezone', 'select', ['required', Rule::in(\DateTimeZone::listIdentifiers())], \DateTimeZone::listIdentifiers()), $select('currency', 'Currency', ['USD'])], 'settings'),
        ];
    }

    public function definition(string $module): array
    {
        $definitions = $this->definitions();
        abort_unless(isset($definitions[$module]), 404);

        return $definitions[$module];
    }

    private function field(string $key, string $label, string $type, array $rules, array $options = [], ?string $lookup = null, int $scale = 1): array
    {
        return compact('key', 'label', 'type', 'rules', 'options', 'lookup', 'scale');
    }

    public function metadata(): array
    {
        return collect($this->definitions())->map(function (array $definition): array {
            unset($definition['table']);
            $definition['fields'] = array_map(function (array $field): array {
                $field['required'] = in_array('required', $field['rules'], true);
                unset($field['rules']);

                return $field;
            }, $definition['fields']);

            return $definition;
        })->all();
    }
}
