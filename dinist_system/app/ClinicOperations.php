<?php

namespace App;

use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ClinicOperations
{
    public function __construct(public ClinicCatalog $catalog, public ClinicSettings $settings) {}

    // Use integer cents for money and thousandths for stock arithmetic.
    public function scaled(string|int|float $value, int $scale = 100): int
    {
        $parts = explode('.', (string) $value, 2);
        $digits = strlen((string) $scale) - 1;

        return ((int) $parts[0] * $scale) + (int) str_pad(substr($parts[1] ?? '', 0, $digits), $digits, '0');
    }

    public function present(array|object $row): array
    {
        $data = (array) $row;
        unset($data['photo_data'], $data['code_hash']);
        foreach ($data as $key => $value) {
            if (str_ends_with($key, '_cents') || $key === 'commission_bps') {
                $data[$key] = number_format((int) $value / 100, 2, '.', '');
            }
            if (in_array($key, ['start_time', 'end_time'], true)) {
                $data[$key] = substr((string) $value, 0, 5);
            }
        }
        foreach (['quantity', 'minimum_stock'] as $key) {
            if (isset($data[$key])) {
                $data[$key] = number_format((float) $data[$key], 3, '.', '');
            }
        }

        return $data;
    }

    public static function withInvoiceBalances(Builder $query, ?int $patient = null): Builder
    {
        $paid = DB::table('clinic_payments')->where('status', 'posted')->select('invoice_id')->selectRaw('SUM(amount_cents) as paid_cents')->groupBy('invoice_id');
        if ($patient !== null) {
            $paid->whereIn('invoice_id', DB::table('clinic_invoices')->where('patient_id', $patient)->select('id'));
        }

        return $query->leftJoinSub($paid, 'p', 'p.invoice_id', '=', 'clinic_invoices.id')->select('clinic_invoices.*')->selectRaw('COALESCE(p.paid_cents, 0) as paid_cents, (amount_cents - discount_cents - COALESCE(p.paid_cents, 0)) as balance_cents');
    }

    public function rows(string $module, Request $request): array
    {
        $definition = $this->catalog->definition($module);
        if ($definition['mode'] === 'settings') {
            $value = $this->settings->get($module);
            $value['token_configured'] = $module === 'telegram-bot' && (bool) $this->settings->token();
            unset($value['bot_token']);

            return ['data' => [['id' => 1, ...$value]], 'last_page' => 1, 'total' => 1];
        }
        if ($definition['mode'] === 'report') {
            return ['data' => $this->report($module, $request), 'last_page' => 1];
        }
        $query = DB::table($definition['table']);
        if ($module === 'patients') {
            $query->select(array_merge(['id', 'status', 'telegram_user_id', 'created_at', 'updated_at'], array_column(array_filter($definition['fields'], fn ($f) => $f['type'] !== 'photo'), 'key')))->selectRaw('photo_data IS NOT NULL as has_photo');
        }
        if ($module === 'outstanding-balances') {
            self::withInvoiceBalances($query);
        }
        if ($module === 'access-codes') {
            $query->select('id', 'patient_id', 'expires_at', 'used_at', 'revoked_at', 'created_at');
        }
        if ($module === 'audit-logs') {
            $query->leftJoin('users', 'users.id', '=', 'clinic_audit_logs.user_id')->select('clinic_audit_logs.*', 'users.name as user_name');
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $search = mb_substr($search, 0, 100);
            $fields = array_filter($definition['fields'], fn ($field) => in_array($field['type'], ['text', 'textarea', 'tel', 'email'], true));
            $references = array_filter($definition['fields'], fn ($field) => (bool) $field['lookup']);
            $query->where(function (Builder $q) use ($fields, $references, $search, $definition, $module): void {
                $q->whereRaw('1 = 0');
                foreach ($fields as $field) {
                    $q->orWhere($definition['table'].'.'.$field['key'], 'like', '%'.$search.'%');
                }
                foreach ($references as $field) {
                    $lookup = match ($field['lookup']) {
                        'patients' => ['clinic_patients', 'first_name', 'last_name'], 'doctors' => ['users', 'name'], 'services' => ['clinic_services', 'name'], 'categories' => ['clinic_service_categories', 'name'], 'materials' => ['clinic_materials', 'name'], 'appointments' => ['clinic_appointments', 'patient_name'], 'invoices' => ['clinic_invoices', 'description'], default => null
                    };
                    if (! $lookup) {
                        continue;
                    }
                    $sub = DB::table($lookup[0])->select('id')->where(function (Builder $s) use ($lookup, $search): void {
                        foreach (array_slice($lookup, 1) as $column) {
                            $s->orWhere($column, 'like', '%'.$search.'%');
                        }
                    });
                    $q->orWhereIn($definition['table'].'.'.$field['key'], $sub);
                }
                if ($module === 'audit-logs') {
                    foreach (['users.name', 'clinic_audit_logs.module', 'clinic_audit_logs.action', 'clinic_audit_logs.ip_address'] as $column) {
                        $q->orWhere($column, 'like', '%'.$search.'%');
                    }
                }
                if (ctype_digit($search)) {
                    $q->orWhere($definition['table'].'.id', (int) $search);
                }
            });
        }
        if ($status = $request->query('status')) {
            if (! in_array($module, ['audit-logs', 'roles', 'staff-permissions', 'access-codes'], true)) {
                $query->where($definition['table'].'.status', $status);
            }
        }
        $page = $query->orderByDesc($definition['table'].'.id')->paginate(min(100, max(1, (int) $request->query('per_page', 15))));
        $data = $page->through(function ($row) use ($module): array {
            $item = $this->present($row);
            if ($module === 'access-codes') {
                $item['status'] = $row->used_at ? 'used' : ($row->revoked_at ? 'revoked' : ($row->expires_at <= now()->toDateTimeString() ? 'expired' : 'active'));
            }
            if ($module === 'outstanding-balances') {
                $item['payment_status'] = $row->status === 'void' ? 'void' : ((int) $row->balance_cents === 0 ? 'paid' : ((int) $row->paid_cents > 0 ? 'partial' : 'unpaid'));
            }
            if ($module === 'material-stock') {
                $item['stock_status'] = (float) $row->quantity <= (float) $row->minimum_stock ? 'low_stock' : 'in_stock';
            }

            return $item;
        })->toArray();

        return $data;
    }

    public function save(string $module, array $input, ?int $id = null): array
    {
        $definition = $this->catalog->definition($module);
        abort_if(in_array($definition['mode'], ['readonly', 'report'], true), 405);
        abort_if($id && in_array($definition['mode'], ['ledger', 'code'], true), 405, 'Reverse or revoke this record instead of editing it.');
        abort_if(! $id && ($definition['mode'] === 'fixed' || ($definition['mode'] === 'permission' && $module !== 'staff-permissions')), 405);
        if ($definition['mode'] === 'permission') {
            abort_unless(auth()->user()?->role === EmployeeRole::SuperAdmin, 403, 'Only Super Admin can change permissions.');
        }
        $rules = [];
        foreach ($definition['fields'] as $field) {
            $rules[$field['key']] = $field['rules'];
        }
        if (in_array($module, ['services', 'service-categories', 'material-stock'], true)) {
            $rules['name'][] = Rule::unique($definition['table'], 'name')->ignore($id);
        }
        if ($module === 'payments') {
            $rules['reference'][] = Rule::unique('clinic_payments', 'reference');
        }
        $data = Validator::make($input, $rules)->validate();
        foreach ($definition['fields'] as $field) {
            if ($field['scale'] !== 1 && isset($data[$field['key']])) {
                $data[$field['key']] = $this->scaled($data[$field['key']], $field['scale']);
            }
        }

        return DB::transaction(function () use ($module, $definition, $data, $id): array {
            // A shared local write lock keeps stock, invoice and referenced edits consistent.
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $existing = $id ? DB::table($definition['table'])->where('id', $id)->lockForUpdate()->first() : null;
            if ($id) {
                abort_unless($existing, 404);
            }
            $this->validateReferences($data);
            if ($definition['mode'] === 'settings') {
                return $this->saveSettings($module, $data);
            }
            if ($definition['mode'] === 'fixed') {
                $this->failIf($data['event'] !== $existing->event, 'event', 'The event name cannot be changed.');
                if ($module === 'notification-templates') {
                    preg_match_all('/\{([^}]+)\}/', $data['message'], $matches);
                    $this->failIf((bool) array_diff($matches[1], ['patient', 'service', 'date', 'time', 'timezone', 'clinic', 'status', 'doctor']), 'message', 'Unknown template placeholder.');
                }
            }
            if ($definition['mode'] === 'permission') {
                if ($module === 'roles') {
                    $this->failIf($existing->role !== $data['role'] || $existing->module !== $data['module'], 'role', 'Role and module cannot change.');
                } else {
                    $target = DB::table('users')->find($data['user_id']);
                    $this->failIf(! $target || ! in_array($target->role, ['dentist', 'receptionist'], true), 'user_id', 'Select a dentist or receptionist. Super Admin always has full access.');
                    $duplicate = DB::table('clinic_staff_permissions')->where('user_id', $data['user_id'])->where('module', $data['module'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists();
                    $this->failIf($duplicate, 'module', 'This staff member already has an override for this module. Edit it instead.');
                }
                $this->failIf((int) $data['can_write'] > (int) $data['can_read'], 'can_write', 'Write access also requires read access.');
            }
            if ($module === 'patients' && array_key_exists('photo_data', $data)) {
                if ($data['photo_data']) {
                    $this->failIf(! preg_match('#^data:image/(jpeg|png|webp);base64,#', $data['photo_data']), 'photo_data', 'Use a JPG, PNG, or WebP photo.');
                    $bytes = base64_decode(explode(',', $data['photo_data'], 2)[1] ?? '', true);
                    $image = $bytes ? @getimagesizefromstring($bytes) : false;
                    $this->failIf(! $image || ! in_array($image[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true) || strlen($bytes) > 2097152 || $image[0] > 8000 || $image[1] > 8000, 'photo_data', 'Use a valid image up to 2 MB and 8000 pixels.');
                }
            }
            if ($module === 'working-hours') {
                $overlap = DB::table('clinic_working_hours')->where('doctor_id', $data['doctor_id'])->where('weekday', $data['weekday'])->where('status', 'active')->when($id, fn ($q) => $q->where('id', '!=', $id))->where('start_time', '<', $data['end_time'])->where('end_time', '>', $data['start_time'])->exists();
                $this->failIf($data['status'] === 'active' && $overlap, 'start_time', 'Working hours overlap another shift.');
            }
            if ($module === 'outstanding-balances') {
                $this->failIf($data['discount_cents'] > $data['amount_cents'], 'discount_cents', 'Discount cannot exceed the invoice amount.');
                $this->failIf($data['due_on'] < $data['issued_on'], 'due_on', 'Due date must be on or after invoice date.');
                if ($id) {
                    $this->failIf($existing->status !== 'active', 'invoice_id', 'A void invoice cannot be edited.');
                    $this->failIf(DB::table('clinic_payments')->where('invoice_id', $id)->exists(), 'amount_cents', 'An invoice with payments is immutable. Reverse payments and void it if needed.');
                }
                $service = DB::table('clinic_services')->find($data['service_id']);
                $data += ['commission_bps' => $service->commission_bps, 'currency' => 'USD', 'status' => 'active'];
                $this->uniqueAppointment('clinic_invoices', $data, $id);
            }
            if ($module === 'patient-history') {
                $this->uniqueAppointment('clinic_treatments', $data, $id);
            }
            if ($module === 'payments') {
                $invoice = DB::table('clinic_invoices')->where('id', $data['invoice_id'])->lockForUpdate()->first();
                $this->failIf($invoice->status !== 'active', 'invoice_id', 'This invoice is void.');
                $paid = (int) DB::table('clinic_payments')->where('invoice_id', $invoice->id)->where('status', 'posted')->sum('amount_cents');
                $this->failIf($data['amount_cents'] > $invoice->amount_cents - $invoice->discount_cents - $paid, 'amount_cents', 'Payment exceeds the outstanding balance.');
                $data += ['status' => 'posted', 'created_by' => auth()->id()];
            }
            if ($module === 'material-usage') {
                $material = DB::table('clinic_materials')->where('id', $data['material_id'])->lockForUpdate()->first();
                $stock = $this->scaled($material->quantity, 1000);
                $quantity = $this->scaled($data['quantity'], 1000);
                $next = $stock + ($data['type'] === 'receipt' ? $quantity : -$quantity);
                $this->failIf($next < 0, 'quantity', 'Insufficient material stock.');
                DB::table('clinic_materials')->where('id', $material->id)->update(['quantity' => number_format($next / 1000, 3, '.', ''), 'updated_at' => now()]);
                $data += ['unit_cost_cents' => $material->unit_cost_cents, 'cost_cents' => (int) round($quantity * $material->unit_cost_cents / 1000), 'status' => 'posted', 'created_by' => auth()->id()];
            }
            if ($module === 'expenses') {
                $data += ['status' => 'posted', 'created_by' => auth()->id()];
            }
            $code = null;
            if ($module === 'access-codes') {
                DB::table('clinic_access_codes')->where('patient_id', $data['patient_id'])->whereNull('used_at')->whereNull('revoked_at')->update(['revoked_at' => now(), 'updated_at' => now()]);
                do {
                    $code = (string) random_int(100000, 999999);
                    $hash = hash_hmac('sha256', $code, config('app.key'));
                } while (DB::table('clinic_access_codes')->where('code_hash', $hash)->exists());
                $data = ['patient_id' => $data['patient_id'], 'code_hash' => $hash, 'expires_at' => now()->addHours((int) $data['expires_hours']), 'created_by' => auth()->id()];
            }
            $data['updated_at'] = now();
            if ($id) {
                DB::table($definition['table'])->where('id', $id)->update($data);
            } else {
                $id = DB::table($definition['table'])->insertGetId([...$data, 'created_at' => now()]);
            }
            $result = $this->present(DB::table($definition['table'])->find($id));
            if ($code) {
                $result['activation_code'] = $code;
            }

            return $result;
        }, 3);
    }

    private function validateReferences(array $data): void
    {
        foreach (['patient_id' => 'clinic_patients', 'service_id' => 'clinic_services', 'category_id' => 'clinic_service_categories', 'material_id' => 'clinic_materials'] as $field => $table) {
            if (! empty($data[$field])) {
                $this->failIf(DB::table($table)->where('id', $data[$field])->value('status') !== 'active', $field, 'Select an active record.');
            }
        }
        if (! empty($data['doctor_id'])) {
            $doctor = DB::table('users')->find($data['doctor_id']);
            $this->failIf(! $doctor || $doctor->role !== 'dentist' || $doctor->status !== 'active', 'doctor_id', 'Select an active dentist.');
        }
        if (! empty($data['appointment_id'])) {
            $appointment = DB::table('clinic_appointments')->find($data['appointment_id']);
            $this->failIf(! $appointment || ! in_array($appointment->status, ['confirmed', 'completed'], true), 'appointment_id', 'Select a confirmed or completed appointment.');
            foreach (['patient_id', 'doctor_id', 'service_id'] as $field) {
                if (! empty($data[$field])) {
                    $this->failIf((int) $appointment->{$field} !== (int) $data[$field], $field, 'This value does not match the selected appointment.');
                }
            }
        }
    }

    private function uniqueAppointment(string $table, array $data, ?int $id): void
    {
        if (! empty($data['appointment_id'])) {
            $this->failIf(DB::table($table)->where('appointment_id', $data['appointment_id'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists(), 'appointment_id', 'This appointment already has a record.');
        }
    }

    private function saveSettings(string $section, array $data): array
    {
        $previous = $this->settings->get($section);
        if ($section === 'telegram-bot') {
            $data['bot_token'] = empty($data['bot_token']) ? ($previous['bot_token'] ?? null) : Crypt::encryptString($data['bot_token']);
        }
        DB::table('clinic_settings')->where('section', $section)->update(['value' => json_encode($data), 'updated_at' => now()]);
        unset($data['bot_token']);

        return ['id' => 1, ...$data];
    }

    // Financial and movement entries remain traceable through explicit reversals.
    public function action(string $module, int $id, string $action, string $reason): array
    {
        $definition = $this->catalog->definition($module);

        if ($module === 'staff-permissions') {
            abort_unless(auth()->user()?->role === EmployeeRole::SuperAdmin, 403);
        }

        return DB::transaction(function () use ($module, $id, $action, $reason, $definition): array {
            DB::table('clinic_settings')->where('section', 'booking-rules')->lockForUpdate()->first();
            $row = DB::table($definition['table'])->where('id', $id)->lockForUpdate()->first();
            abort_unless($row, 404);
            if ($module === 'staff-permissions') {
                abort_unless($action === 'inherit', 422);
                DB::table('clinic_staff_permissions')->where('id', $id)->delete();

                return ['id' => $id, 'inherited' => true];
            }
            $changes = ['updated_at' => now()];
            if (in_array($module, ['payments', 'expenses', 'material-usage'], true)) {
                abort_unless($action === 'reverse' && $row->status === 'posted', 409);
                $this->failIf(trim($reason) === '', 'reason', 'Enter a reversal reason.');
                $changes['status'] = 'reversed';
                if ($module === 'material-usage') {
                    $material = DB::table('clinic_materials')->where('id', $row->material_id)->lockForUpdate()->first();
                    $next = $this->scaled($material->quantity, 1000) + ($row->type === 'usage' ? 1 : -1) * $this->scaled($row->quantity, 1000);
                    $this->failIf($next < 0, 'quantity', 'Cannot reverse a receipt whose stock has already been consumed.');
                    DB::table('clinic_materials')->where('id', $row->material_id)->update(['quantity' => number_format($next / 1000, 3, '.', ''), 'updated_at' => now()]);
                    $changes['notes'] = trim(($row->notes ?? '').' Reversed: '.$reason);
                } else {
                    $changes['reversal_reason'] = $reason;
                }
            } elseif ($module === 'access-codes') {
                abort_unless($action === 'revoke' && ! $row->used_at && ! $row->revoked_at, 409);
                $changes['revoked_at'] = now();
            } elseif ($module === 'outstanding-balances') {
                abort_unless($action === 'void' && $row->status === 'active', 409);
                $this->failIf(DB::table('clinic_payments')->where('invoice_id', $id)->where('status', 'posted')->exists(), 'invoice_id', 'Reverse posted payments before voiding the invoice.');
                $changes['status'] = 'void';
            } elseif ($module === 'patients' && $action === 'unlink') {
                $changes['telegram_user_id'] = null;
                DB::table('clinic_access_codes')->where('patient_id', $id)->whereNull('used_at')->whereNull('revoked_at')->update(['revoked_at' => now(), 'updated_at' => now()]);
            } elseif ($definition['mode'] === 'crud') {
                abort_unless(in_array($action, ['archive', 'restore'], true), 422);
                $changes['status'] = $action === 'archive' ? 'archived' : 'active';
            } else {
                abort(405);
            }
            DB::table($definition['table'])->where('id', $id)->update($changes);

            return $this->present(DB::table($definition['table'])->find($id));
        }, 3);
    }

    public function lookups(): array
    {
        $select = fn (string $table, string $label, bool $active = true) => DB::table($table)->orderBy('id')->limit(5000)->get(['id', $label, 'status'])->map(fn ($r) => ['value' => (string) $r->id, 'label' => $r->{$label}, 'active' => $r->status === 'active'])->all();

        return [
            'staff' => DB::table('users')->whereIn('role', ['dentist', 'receptionist'])->get(['id', 'name', 'role', 'status'])->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name.' · '.$s->role, 'active' => $s->status === 'active'])->all(),
            'patients' => DB::table('clinic_patients')->limit(5000)->get(['id', 'first_name', 'last_name', 'status'])->map(fn ($p) => ['value' => (string) $p->id, 'label' => 'PAT-'.str_pad((string) $p->id, 3, '0', STR_PAD_LEFT).' · '.$p->first_name.' '.$p->last_name, 'active' => $p->status === 'active'])->all(),
            'doctors' => DB::table('users')->where('role', 'dentist')->get(['id', 'name', 'status'])->map(fn ($d) => ['value' => (string) $d->id, 'label' => $d->name, 'active' => $d->status === 'active'])->all(),
            'services' => DB::table('clinic_services')->orderBy('id')->limit(5000)->get(['id', 'name', 'status', 'price_cents', 'duration_minutes'])->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name, 'active' => $s->status === 'active', 'price' => number_format($s->price_cents / 100, 2, '.', ''), 'duration' => $s->duration_minutes])->all(), 'categories' => $select('clinic_service_categories', 'name'),
            'materials' => $select('clinic_materials', 'name'),
            'appointments' => DB::table('clinic_appointments')->whereIn('status', ['confirmed', 'completed'])->orderByDesc('id')->limit(5000)->get(['id', 'patient_name', 'appointment_date'])->map(fn ($a) => ['value' => (string) $a->id, 'label' => '#'.$a->id.' · '.$a->patient_name.' · '.$a->appointment_date])->all(),
            'invoices' => DB::table('clinic_invoices')->where('status', 'active')->limit(5000)->get(['id', 'description'])->map(fn ($i) => ['value' => (string) $i->id, 'label' => 'INV-'.str_pad((string) $i->id, 4, '0', STR_PAD_LEFT).' · '.$i->description])->all(),
        ];
    }

    public function range(Request $request): array
    {
        $data = Validator::make($request->only('from', 'to'), ['from' => ['nullable', 'date_format:Y-m-d'], 'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from']])->validate();

        return [$data['from'] ?? $this->settings->now()->startOfMonth()->toDateString(), $data['to'] ?? $this->settings->now()->toDateString()];
    }

    public function report(string $module, Request $request): array
    {
        [$from,$to] = $this->range($request);
        if ($module === 'cost-summary') {
            $cost = (int) DB::table('clinic_material_movements')->where('status', 'posted')->where('type', 'usage')->whereBetween('occurred_on', [$from, $to])->sum('cost_cents');
            $expenses = (int) DB::table('clinic_expenses')->where('status', 'posted')->whereBetween('spent_on', [$from, $to])->sum('amount_cents');

            return [$this->present(['period' => $from.' — '.$to, 'material_cost_cents' => $cost, 'expenses_cents' => $expenses, 'total_cents' => $cost + $expenses])];
        }
        $query = DB::table('clinic_payments as p')->join('clinic_invoices as i', 'i.id', '=', 'p.invoice_id')->join('users as u', 'u.id', '=', 'i.doctor_id')->where('p.status', 'posted')->whereBetween('p.paid_on', [$from, $to]);
        if ($module === 'commission-reports') {
            return $query->select('i.doctor_id', 'u.name as doctor')->selectRaw('SUM(p.amount_cents) as payments_cents, SUM(ROUND(p.amount_cents * i.commission_bps / 10000.0)) as commission_cents')->groupBy('i.doctor_id', 'u.name')->get()->map(fn ($r) => $this->present($r))->all();
        }

        return $query->select('p.id', 'i.doctor_id', 'u.name as doctor', 'p.invoice_id', 'p.paid_on', 'p.amount_cents', 'i.commission_bps')->selectRaw('ROUND(p.amount_cents * i.commission_bps / 10000.0) as commission_cents')->orderByDesc('p.id')->get()->map(fn ($r) => $this->present($r))->all();
    }

    public function summary(Request $request): array
    {
        [$from,$to] = $this->range($request);
        $today = $this->settings->now()->toDateString();
        $appointments = DB::table('clinic_appointments');

        return [
            'patients' => DB::table('clinic_patients')->where('status', '!=', 'archived')->count(), 'active_patients' => DB::table('clinic_patients')->where('status', 'active')->count(),
            'doctors' => DB::table('users')->where('role', 'dentist')->where('status', 'active')->count(), 'staff' => DB::table('users')->where('role', '!=', 'dentist')->where('status', 'active')->count(),
            'appointments' => (clone $appointments)->whereBetween('appointment_date', [$from, $to])->count(), 'pending' => (clone $appointments)->where('status', 'pending')->count(),
            'completed' => (clone $appointments)->where('status', 'completed')->whereBetween('appointment_date', [$from, $to])->count(),
            'payments' => number_format(DB::table('clinic_payments')->where('status', 'posted')->whereBetween('paid_on', [$from, $to])->sum('amount_cents') / 100, 2, '.', ''),
            'today' => (clone $appointments)->where('appointment_date', $today)->whereIn('status', ['pending', 'confirmed'])->count(),
            'recent' => (clone $appointments)->orderByDesc('appointment_date')->limit(5)->get()->all(),
            'low_stock' => DB::table('clinic_materials')->where('status', 'active')->whereColumn('quantity', '<=', 'minimum_stock')->count(),
        ];
    }

    private function failIf(bool $condition, string $field, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }
}
