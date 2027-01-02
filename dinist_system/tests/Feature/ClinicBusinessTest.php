<?php

namespace Tests\Feature;

use App\ClinicSettings;
use App\Models\User;
use App\TelegramDelivery;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class ClinicBusinessTest extends TestCase
{
    use LazilyRefreshDatabase;

    // Build only the records required by each business scenario.
    private function actor(string $role = 'super_admin'): User
    {
        $actor = User::factory()->create(['role' => $role]);
        $this->actingAs($actor);

        return $actor;
    }

    private function createRecord(string $module, array $data): array
    {
        return $this->postJson('/admin/clinic/modules/'.$module, $data)->assertCreated()->json('data');
    }

    private function patient(): array
    {
        return $this->createRecord('patients', ['first_name' => 'Sok', 'last_name' => 'Dara', 'gender' => 'Male', 'phone' => '012345678', 'registered_on' => now()->toDateString(), 'status' => 'active']);
    }

    private function service(string $rate = '0'): array
    {
        $category = $this->createRecord('service-categories', ['name' => 'General', 'status' => 'active']);

        return $this->createRecord('services', ['name' => 'Dental cleaning', 'category_id' => $category['id'], 'price_cents' => '100.00', 'duration_minutes' => 30, 'commission_bps' => $rate, 'status' => 'active']);
    }

    private function invoice(string $rate = '10.00'): array
    {
        $patient = $this->patient();
        $service = $this->service($rate);
        $doctor = User::factory()->create(['role' => 'dentist']);

        return $this->createRecord('outstanding-balances', ['patient_id' => $patient['id'], 'service_id' => $service['id'], 'doctor_id' => $doctor->id, 'description' => 'Dental cleaning', 'amount_cents' => '100.00', 'discount_cents' => '10.00', 'issued_on' => now()->toDateString(), 'due_on' => now()->toDateString()]);
    }

    public function test_staff_availability_obeys_closures_and_eligible_dentists(): void
    {
        $this->actor();
        $dentist = User::factory()->create(['role' => 'dentist']);
        $other = User::factory()->create(['role' => 'dentist']);
        $service = $this->service();
        $date = app(ClinicSettings::class)->now()->addDays(2)->toDateString();
        $slot = ['doctor_id' => $dentist->id, 'service_id' => $service['id'], 'appointment_date' => $date];
        $this->createRecord('service-dentists', ['service_id' => $service['id'], 'doctor_id' => $dentist->id, 'status' => 'active']);
        $this->createRecord('closures', ['closed_on' => $date, 'start_time' => '09:00', 'end_time' => '10:00', 'reason' => 'Break', 'status' => 'active']);
        $this->getJson('/admin/appointments/availability?'.http_build_query($slot))->assertOk()
            ->assertJsonMissing(['start_time' => '08:45', 'end_time' => '09:15'])->assertJsonFragment(['start_time' => '10:00', 'end_time' => '10:30']);
        $this->getJson('/admin/appointments/availability?'.http_build_query([...$slot, 'doctor_id' => $other->id]))->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/admin/appointments', $slot + ['service' => 'Test', 'patient_name' => 'Test', 'start_time' => '09:00', 'end_time' => '09:30'])->assertUnprocessable()->assertJsonValidationErrors('start_time');
    }

    public function test_dentist_assignment_and_no_show_transitions(): void
    {
        $this->actor();
        $owner = User::factory()->create(['role' => 'dentist']);
        $other = User::factory()->create(['role' => 'dentist']);
        $patient = $this->patient();
        $id = DB::table('clinic_appointments')->insertGetId(['doctor_id' => $owner->id, 'patient_id' => $patient['id'], 'patient_name' => 'Demo', 'service' => 'Exam', 'appointment_date' => app(ClinicSettings::class)->now()->subDay()->toDateString(), 'start_time' => '08:00', 'end_time' => '09:00', 'status' => 'confirmed']);
        $this->actingAs($other)->getJson('/admin/appointments')->assertJsonCount(0, 'data');
        $this->getJson('/admin/clinic/modules/patients')->assertJsonCount(0, 'data');
        $this->getJson('/admin/clinic/bootstrap')->assertJsonCount(0, 'lookups.patients')->assertJsonCount(0, 'lookups.appointments');
        $this->postJson("/admin/appointments/$id/no-show")->assertNotFound();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertNotFound();
        $this->getJson('/admin/employees')->assertForbidden();
        $this->getJson('/admin/clinic/modules/payment-report')->assertForbidden();
        $this->actingAs($owner)->getJson('/admin/clinic/modules/patients')->assertJsonCount(1, 'data');
        $this->postJson("/admin/appointments/$id/no-show")->assertOk();
        $this->postJson("/admin/appointments/$id/no-show")->assertConflict();
        $this->assertDatabaseHas('clinic_appointments', ['id' => $id, 'status' => 'no_show']);
    }

    public function test_invoice_charges_are_validated_and_restored_in_decimal_units(): void
    {
        $this->actor();
        $invoice = $this->invoice();
        $url = '/admin/clinic/modules/outstanding-balances/'.$invoice['id'];
        $invoice['charges'] = [['description' => 'Exam', 'quantity' => 2, 'unit_price_cents' => '10.25']];
        $this->putJson($url, $invoice)->assertUnprocessable()->assertJsonValidationErrors('amount_cents');
        $invoice['amount_cents'] = '120.50';
        $this->putJson($url, $invoice)->assertOk()->assertJsonPath('data.charges.0.unit_price_cents', '10.25');
        $this->getJson('/admin/clinic/modules/outstanding-balances')->assertOk()->assertJsonPath('data.0.balance_cents', '110.50');
    }

    public function test_reports_count_posted_payments_and_remaining_balance(): void
    {
        $this->actor();
        $invoice = $this->invoice();
        $day = app(ClinicSettings::class)->now()->toDateString();
        $payment = $this->createRecord('payments', ['invoice_id' => $invoice['id'], 'amount_cents' => '10.40', 'paid_on' => $day, 'method' => 'cash']);
        $this->assertStringStartsWith('RCT-', $payment['receipt_number']);
        $base = '/admin/clinic/modules/';
        $range = '?period=month&from=2000-01-01&to=2099-12-31';
        foreach (['visit-report', 'registration-report', 'treatment-report', 'stock-report'] as $report) {
            $this->getJson($base.$report.$range)->assertOk();
        }
        $this->getJson($base.'payment-report'.$range)->assertOk()->assertJsonPath('data.0.total_cents', '10.40');
        $this->getJson($base.'balance-report'.$range)->assertOk()->assertJsonPath('data.0.balance_cents', '79.60');
        $this->getJson('/admin/clinic/summary')->assertOk()->assertJsonPath('data.outstanding', 79.6);
        $this->postJson($base.'payments/'.$payment['id'].'/actions', ['action' => 'reverse', 'reason' => 'Duplicate'])->assertOk();
        $this->getJson($base.'payment-report'.$range)->assertJsonCount(0, 'data');
        $this->getJson($base.'balance-report'.$range)->assertJsonPath('data.0.balance_cents', '90.00');
    }

    public function test_guests_cannot_access_business_data(): void
    {
        $this->getJson('/admin/clinic/bootstrap')->assertUnauthorized();
        $this->postJson('/admin/clinic/modules/payments', [])->assertUnauthorized();
    }

    #[TestWith(['patients'])]
    #[TestWith(['patient-medical-history'])]
    #[TestWith(['patient-history'])]
    #[TestWith(['service-categories'])]
    #[TestWith(['services'])]
    #[TestWith(['working-hours'])]
    #[TestWith(['outstanding-balances'])]
    #[TestWith(['payments'])]
    #[TestWith(['material-stock'])]
    #[TestWith(['material-usage'])]
    #[TestWith(['expenses'])]
    #[TestWith(['access-codes'])]
    #[TestWith(['notification-templates'])]
    #[TestWith(['notification-rules'])]
    #[TestWith(['roles'])]
    #[TestWith(['audit-logs'])]
    #[TestWith(['doctor-commission'])]
    #[TestWith(['commission-reports'])]
    #[TestWith(['cost-summary'])]
    #[TestWith(['clinic-settings'])]
    #[TestWith(['booking-rules'])]
    #[TestWith(['telegram-bot'])]
    public function test_every_clinic_module_has_a_live_read_endpoint(string $module): void
    {
        $this->actor();
        $this->getJson('/admin/clinic/modules/'.$module)->assertOk()->assertJsonStructure(['data']);
    }

    public function test_registration_warns_before_reusing_a_cambodian_phone_and_allows_shared_contacts(): void
    {
        $this->actor();
        $first = $this->patient();
        $url = '/admin/clinic/modules/patients';
        $second = ['first_name' => 'Chan', 'last_name' => 'Dara', 'phone' => '+855 12 345 678', 'gender' => 'Female', 'registered_on' => now()->toDateString(), 'status' => 'active'];
        $this->postJson($url, [...$second, 'check_duplicate' => true])->assertUnprocessable()->assertJsonValidationErrors('matching_patients');
        $this->assertDatabaseCount('clinic_patients', 1);
        $this->postJson($url, $second)->assertCreated();
        $this->getJson($url.'?search=012345678')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson($url.'?search=Dara%20Sok&gender=Male&telegram=unlinked')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $first['id']);
        $this->getJson($url.'?telegram=linked')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($url.'?search=PAT-00'.$first['id'])->assertOk()->assertJsonPath('data.0.id', $first['id']);
    }

    public function test_patient_list_uses_only_completed_visits_for_the_last_visit_date(): void
    {
        $this->actor();
        $patient = $this->patient();
        $doctor = User::factory()->create(['role' => 'dentist']);
        foreach (['cancelled', 'pending', 'completed'] as $days => $status) {
            DB::table('clinic_appointments')->insert(['patient_id' => $patient['id'], 'doctor_id' => $doctor->id, 'patient_name' => 'Sok Dara', 'service' => 'Cleaning', 'appointment_date' => now()->subDays($days)->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30', 'status' => $status]);
        }
        $this->getJson('/admin/clinic/modules/patients')->assertOk()->assertJsonPath('data.0.last_visit', now()->subDays(2)->toDateString());
    }

    public function test_patient_changes_persist_and_medical_records_reference_real_patients(): void
    {
        $this->actor();
        $patient = $this->patient();
        $this->putJson('/admin/clinic/modules/patients/'.$patient['id'], ['first_name' => 'Sok', 'last_name' => 'Dara', 'gender' => 'Male', 'phone' => '099222333', 'registered_on' => now()->toDateString(), 'status' => 'active'])->assertOk();
        $record = $this->createRecord('patient-medical-history', ['patient_id' => $patient['id'], 'blood_group' => 'A+', 'allergies' => 'Penicillin', 'recorded_on' => now()->toDateString(), 'status' => 'active']);
        $this->getJson('/admin/clinic/modules/patients')->assertOk()->assertJsonPath('data.0.phone', '099222333');
        $this->assertDatabaseHas('clinic_medical_history', ['id' => $record['id'], 'allergies' => 'Penicillin']);
        $this->postJson('/admin/clinic/modules/patient-medical-history', ['patient_id' => 99999, 'blood_group' => 'A+', 'recorded_on' => now()->toDateString(), 'status' => 'active'])->assertUnprocessable()->assertJsonValidationErrors('patient_id');
        $this->assertDatabaseHas('clinic_audit_logs', ['module' => 'patients', 'action' => 'PUT']);
    }

    public function test_payment_balance_commission_and_reversal_use_posted_entries_only(): void
    {
        $this->actor();
        $invoice = $this->invoice();
        $payment = $this->createRecord('payments', ['invoice_id' => $invoice['id'], 'amount_cents' => '40.00', 'method' => 'cash', 'paid_on' => now()->toDateString(), 'reference' => 'PAY-1']);
        $this->assertDatabaseHas('clinic_payments', ['id' => $payment['id'], 'amount_cents' => 4000]);
        $this->getJson('/admin/clinic/modules/outstanding-balances')->assertOk()->assertJsonPath('data.0.balance_cents', '50.00')->assertJsonPath('data.0.payment_status', 'partial');
        $this->getJson('/admin/clinic/modules/doctor-commission')->assertOk()->assertJsonPath('data.0.commission_cents', '4.00');
        $this->postJson('/admin/clinic/modules/payments', ['invoice_id' => $invoice['id'], 'amount_cents' => '50.01', 'method' => 'cash', 'paid_on' => now()->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('amount_cents');
        $this->postJson('/admin/clinic/modules/payments/'.$payment['id'].'/actions', ['action' => 'reverse', 'reason' => 'Incorrect payment'])->assertOk();
        $this->getJson('/admin/clinic/modules/outstanding-balances')->assertOk()->assertJsonPath('data.0.balance_cents', '90.00');
        $this->getJson('/admin/clinic/modules/commission-reports')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/admin/clinic/modules/payments/'.$payment['id'].'/actions', ['action' => 'reverse', 'reason' => 'Again'])->assertConflict();
    }

    public function test_payment_entries_cannot_be_edited_and_paid_invoices_cannot_be_voided(): void
    {
        $this->actor();
        $invoice = $this->invoice();
        $payment = $this->createRecord('payments', ['invoice_id' => $invoice['id'], 'amount_cents' => '90', 'method' => 'bank_transfer', 'paid_on' => now()->toDateString()]);
        $this->putJson('/admin/clinic/modules/payments/'.$payment['id'], [])->assertStatus(405);
        $this->postJson('/admin/clinic/modules/outstanding-balances/'.$invoice['id'].'/actions', ['action' => 'void'])->assertUnprocessable();
        $this->getJson('/admin/clinic/modules/outstanding-balances')->assertOk()->assertJsonPath('data.0.payment_status', 'paid');
    }

    public function test_invalid_money_precision_and_negative_amounts_are_rejected(): void
    {
        $this->actor();
        foreach (['-1', '1.001', 'NaN', '1e2'] as $value) {
            $this->postJson('/admin/clinic/modules/expenses', ['description' => 'Rent', 'category' => 'Operating', 'amount_cents' => $value, 'spent_on' => now()->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('amount_cents');
        }
        $this->assertDatabaseCount('clinic_expenses', 0);
    }

    public function test_stock_movements_prevent_negative_inventory_and_reverse_once(): void
    {
        $this->actor();
        $material = $this->createRecord('material-stock', ['name' => 'Gloves', 'category' => 'Supplies', 'unit' => 'box', 'minimum_stock' => '2', 'unit_cost_cents' => '3.50', 'status' => 'active']);
        $receipt = $this->createRecord('material-usage', ['material_id' => $material['id'], 'type' => 'receipt', 'quantity' => '10', 'occurred_on' => now()->toDateString()]);
        $usage = $this->createRecord('material-usage', ['material_id' => $material['id'], 'type' => 'usage', 'quantity' => '2.500', 'occurred_on' => now()->toDateString()]);
        $this->assertDatabaseHas('clinic_materials', ['id' => $material['id'], 'quantity' => 7.5]);
        $this->postJson('/admin/clinic/modules/material-usage', ['material_id' => $material['id'], 'type' => 'usage', 'quantity' => '8', 'occurred_on' => now()->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('quantity');
        $this->getJson('/admin/clinic/modules/cost-summary')->assertOk()->assertJsonPath('data.0.material_cost_cents', '8.75');
        $this->postJson('/admin/clinic/modules/material-usage/'.$receipt['id'].'/actions', ['action' => 'reverse', 'reason' => 'Wrong receipt'])->assertUnprocessable();
        $this->postJson('/admin/clinic/modules/material-usage/'.$usage['id'].'/actions', ['action' => 'reverse', 'reason' => 'Unused supplies'])->assertOk();
        $this->postJson('/admin/clinic/modules/material-usage/'.$usage['id'].'/actions', ['action' => 'reverse', 'reason' => 'Again'])->assertConflict();
        $this->getJson('/admin/clinic/modules/material-stock')->assertOk()->assertJsonPath('data.0.quantity', '10.000');
    }

    public function test_dashboard_limits_access_and_checks_in_only_once(): void
    {
        $actor = $this->actor('dentist');
        $other = User::factory()->create(['role' => 'dentist']);
        DB::table('clinic_staff_permissions')->insert(['user_id' => $actor->id, 'module' => 'finance', 'can_read' => false, 'can_write' => false]);
        $visit = ['patient_name' => 'Demo', 'service' => 'Exam', 'appointment_date' => app(ClinicSettings::class)->now()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30', 'status' => 'confirmed'];
        $own = DB::table('clinic_appointments')->insertGetId($visit + ['doctor_id' => $actor->id]);
        $foreign = DB::table('clinic_appointments')->insertGetId($visit + ['doctor_id' => $other->id]);
        $this->getJson('/admin/clinic/summary')->assertOk()->assertJsonMissingPath('data.payments')
            ->assertJsonMissingPath('data.payment_days')->assertJsonCount(1, 'data.schedule')
            ->assertJsonPath('data.schedule.0.id', $own)->assertJsonPath('data.visit_days.0.total', 1);
        $this->postJson("/admin/appointments/$foreign/check-in")->assertNotFound();
        $this->postJson("/admin/appointments/$own/check-in")->assertOk();
        $this->postJson("/admin/appointments/$own/check-in")->assertConflict();
        $this->assertDatabaseHas('clinic_appointments', ['id' => $own, 'status' => 'confirmed']);
    }

    public function test_expense_reversal_updates_cost_summary_and_dashboard_is_live(): void
    {
        $this->actor();
        $this->patient();
        $expense = $this->createRecord('expenses', ['description' => 'Clinic rent', 'category' => 'Operating', 'amount_cents' => '250.25', 'spent_on' => now()->toDateString()]);
        $this->getJson('/admin/clinic/modules/cost-summary')->assertOk()->assertJsonPath('data.0.total_cents', '250.25');
        $this->postJson('/admin/clinic/modules/expenses/'.$expense['id'].'/actions', ['action' => 'reverse', 'reason' => 'Duplicate'])->assertOk();
        $this->getJson('/admin/clinic/modules/cost-summary')->assertOk()->assertJsonPath('data.0.total_cents', '0.00');
        $this->getJson('/admin/clinic/summary')->assertOk()->assertJsonPath('data.patients', 1)->assertJsonPath('data.payments', '0.00');
    }

    public function test_bot_secret_is_encrypted_and_never_returned_by_settings(): void
    {
        $this->actor();
        $this->putJson('/admin/clinic/modules/telegram-bot/1', ['bot_username' => 'ClinicBot', 'bot_token' => '12345:secret_token', 'mini_app_url' => 'http://localhost:8000', 'enabled' => 1, 'admin_chat_ids' => '123,456'])->assertOk()->assertJsonMissingPath('data.bot_token');
        $this->assertStringNotContainsString('secret_token', DB::table('clinic_settings')->where('section', 'telegram-bot')->value('value'));
        $this->getJson('/admin/clinic/modules/telegram-bot')->assertOk()->assertJsonMissingPath('data.0.bot_token')->assertJsonPath('data.0.token_configured', true);
        $this->assertSame('12345:secret_token', app(ClinicSettings::class)->token());
        $this->putJson('/admin/clinic/modules/telegram-bot/1', ['bot_username' => 'ClinicBot', 'bot_token' => '', 'enabled' => 0])->assertOk();
        $this->assertSame('12345:secret_token', app(ClinicSettings::class)->token());
    }

    public function test_saved_templates_and_disabled_rules_control_real_events(): void
    {
        $this->actor();
        $patient = $this->patient();
        $service = $this->service();
        $doctor = User::factory()->create(['role' => 'dentist']);
        $template = DB::table('clinic_notification_templates')->where('event', 'booking_received')->value('id');
        $this->putJson('/admin/clinic/modules/notification-templates/'.$template, ['event' => 'booking_received', 'message' => 'Hello {patient}, {service} on {date}.', 'status' => 'active'])->assertOk();
        $rule = DB::table('clinic_notification_rules')->where('event', 'approved')->value('id');
        $this->putJson('/admin/clinic/modules/notification-rules/'.$rule, ['event' => 'approved', 'reminder_hours' => 24, 'status' => 'inactive'])->assertOk();
        $id = $this->postJson('/admin/appointments', ['patient_id' => $patient['id'], 'patient_name' => 'Ignore client name', 'service_id' => $service['id'], 'service' => 'Ignore client service', 'doctor_id' => $doctor->id, 'appointment_date' => now()->addDay()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30'])->assertCreated()->json('data.id');
        $this->assertStringContainsString('Hello Sok Dara, Dental cleaning', DB::table('clinic_notification_logs')->where('appointment_id', $id)->where('event', 'booking_received')->value('message'));
        $this->postJson('/admin/appointments/'.$id.'/decision', ['decision' => 'approve'])->assertOk();
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $id, 'event' => 'approved', 'status' => 'skipped']);
    }

    public function test_working_hours_and_booking_rules_reject_unavailable_slots(): void
    {
        $this->actor();
        $doctor = User::factory()->create(['role' => 'dentist']);
        $date = now()->addDay();
        $this->createRecord('working-hours', ['doctor_id' => $doctor->id, 'weekday' => $date->dayOfWeek, 'start_time' => '09:00', 'end_time' => '12:00', 'status' => 'active']);
        $payload = ['doctor_id' => $doctor->id, 'patient_name' => 'Patient', 'service' => 'Cleaning', 'appointment_date' => $date->toDateString(), 'start_time' => '13:00', 'end_time' => '13:30'];
        $this->postJson('/admin/appointments', $payload)->assertUnprocessable()->assertJsonValidationErrors('start_time');
        $this->postJson('/admin/appointments', array_replace($payload, ['start_time' => '09:00', 'end_time' => '09:30']))->assertCreated();
        $this->putJson('/admin/clinic/modules/booking-rules/1', ['advance_days' => 1, 'minimum_notice_hours' => 0, 'cancellation_notice_hours' => 0, 'require_working_hours' => 0])->assertOk();
        $this->postJson('/admin/appointments', array_replace($payload, ['appointment_date' => now()->addDays(3)->toDateString()]))->assertUnprocessable()->assertJsonValidationErrors('appointment_date');
    }

    public function test_permissions_can_only_be_changed_by_super_admin_and_are_enforced(): void
    {
        $admin = $this->actor();
        $permission = DB::table('clinic_role_permissions')->where('role', 'receptionist')->where('module', 'finance')->value('id');
        $this->putJson('/admin/clinic/modules/roles/'.$permission, ['role' => 'receptionist', 'module' => 'finance', 'can_read' => 0, 'can_write' => 0])->assertOk();
        $this->actor('receptionist');
        $this->getJson('/admin/clinic/modules/payments')->assertForbidden();
        $this->putJson('/admin/clinic/modules/roles/'.$permission, ['role' => 'receptionist', 'module' => 'finance', 'can_read' => 1, 'can_write' => 1])->assertForbidden();
        $this->actingAs($admin)->getJson('/admin/clinic/modules/payments')->assertOk();
    }

    private function telegramHeader(string $user = '12345', int $age = 0): array
    {
        $data = ['auth_date' => (string) (now()->timestamp - $age), 'user' => json_encode(['id' => (int) $user, 'first_name' => 'Patient'])];
        ksort($data);
        $check = implode("\n", array_map(fn ($k, $v) => $k.'='.$v, array_keys($data), $data));
        $data['hash'] = hash_hmac('sha256', $check, hash_hmac('sha256', '123:test_token', 'WebAppData', true));

        return ['X-Telegram-Init-Data' => http_build_query($data)];
    }

    public function test_access_codes_are_hashed_single_use_and_bind_only_verified_telegram_users(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        $this->actor();
        $patient = $this->patient();
        $code = $this->createRecord('access-codes', ['patient_id' => $patient['id'], 'expires_hours' => 24]);
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code['activation_code']);
        $this->getJson('/admin/clinic/modules/access-codes')->assertOk()->assertJsonMissingPath('data.0.code_hash')->assertJsonMissingPath('data.0.activation_code');
        $this->postJson('/clinic/telegram/activate', ['code' => $code['activation_code']], ['X-Telegram-Init-Data' => 'invalid'])->assertUnauthorized();
        $this->postJson('/clinic/telegram/activate', ['code' => $code['activation_code']], $this->telegramHeader('12345', 4000))->assertUnauthorized();
        $this->postJson('/clinic/telegram/activate', ['code' => $code['activation_code']], $this->telegramHeader())->assertOk();
        $this->assertDatabaseHas('clinic_patients', ['id' => $patient['id'], 'telegram_user_id' => '12345']);
        $this->postJson('/clinic/telegram/activate', ['code' => $code['activation_code']], $this->telegramHeader())->assertUnprocessable();
    }

    public function test_generating_new_access_code_revokes_previous_unused_code(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        $this->actor();
        $patient = $this->patient();
        $old = $this->createRecord('access-codes', ['patient_id' => $patient['id'], 'expires_hours' => 1]);
        $new = $this->createRecord('access-codes', ['patient_id' => $patient['id'], 'expires_hours' => 1]);
        $this->assertNotNull(DB::table('clinic_access_codes')->find($old['id'])->revoked_at);
        $this->postJson('/clinic/telegram/activate', ['code' => $old['activation_code']], $this->telegramHeader())->assertUnprocessable();
        $this->postJson('/clinic/telegram/activate', ['code' => $new['activation_code']], $this->telegramHeader())->assertOk();
    }

    public function test_telegram_patient_cannot_read_or_change_another_patient_booking(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        $this->actor();
        $patient = $this->patient();
        $service = $this->service();
        $doctor = User::factory()->create(['role' => 'dentist']);
        DB::table('clinic_patients')->where('id', $patient['id'])->update(['telegram_user_id' => '12345']);
        $payload = ['doctor_id' => $doctor->id, 'service_id' => $service['id'], 'appointment_date' => now()->addDay()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30'];
        $id = $this->postJson('/clinic/telegram/appointments', $payload, $this->telegramHeader())->assertCreated()->assertJsonPath('data.source', 'telegram')->json('data.id');
        $other = $this->patient();
        DB::table('clinic_patients')->where('id', $other['id'])->update(['telegram_user_id' => '67890']);
        $this->getJson('/clinic/telegram/appointments', $this->telegramHeader('67890'))->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/clinic/telegram/appointments/'.$id.'/requests', ['type' => 'cancellation'], $this->telegramHeader('67890'))->assertNotFound();
    }

    public function test_telegram_patient_flow_from_registration_to_paid_treatment(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        Http::fake(['https://api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 123]])]);
        $receptionist = $this->actor('receptionist');
        $manager = User::factory()->create(['role' => 'super_admin']);
        $doctor = User::factory()->create(['role' => 'dentist']);
        $patient = $this->patient();
        $this->actingAs($manager);
        $service = $this->service();
        $this->actingAs($receptionist);
        $telegram = $this->telegramHeader();
        $this->getJson('/clinic/telegram/profile', $telegram)->assertForbidden();

        $expired = $this->createRecord('access-codes', ['patient_id' => $patient['id'], 'expires_hours' => 1]);
        DB::table('clinic_access_codes')->where('id', $expired['id'])->update(['expires_at' => now()->subMinute()]);
        $this->postJson('/clinic/telegram/activate', ['code' => $expired['activation_code']], $telegram)->assertUnprocessable();
        $this->postJson('/clinic/telegram/activate', ['code' => 'bad'], $telegram)->assertUnprocessable();
        $access = $this->createRecord('access-codes', ['patient_id' => $patient['id'], 'expires_hours' => 1]);
        $this->postJson('/clinic/telegram/activate', ['code' => $access['activation_code']], $telegram)->assertOk();
        $this->postJson('/clinic/telegram/activate', ['code' => $access['activation_code']], $telegram)->assertUnprocessable();

        $day = app(ClinicSettings::class)->now()->addDays(2);
        $this->actingAs($manager);
        $this->createRecord('working-hours', ['doctor_id' => $doctor->id, 'weekday' => $day->dayOfWeek, 'start_time' => '09:00', 'end_time' => '12:00', 'status' => 'active']);
        $this->actingAs($receptionist);
        $slot = ['doctor_id' => $doctor->id, 'service_id' => $service['id'], 'appointment_date' => $day->toDateString()];
        $availability = '/clinic/telegram/availability?'.http_build_query($slot);
        $this->getJson($availability, $telegram)->assertOk()->assertJsonPath('data.0', ['start_time' => '09:00', 'end_time' => '09:30']);
        $booking = [...$slot, 'start_time' => '09:00', 'end_time' => '09:15'];
        $appointment = $this->postJson('/clinic/telegram/appointments', $booking, $telegram)
            ->assertCreated()->assertJsonPath('data.end_time', '09:30')->assertJsonPath('data.status', 'pending')
            ->assertJsonMissingPath('data.telegram_chat_id')->json('data.id');
        $this->postJson('/clinic/telegram/appointments', $booking, $telegram)->assertUnprocessable()->assertJsonValidationErrors('start_time');
        $this->getJson($availability, $telegram)->assertOk()->assertJsonMissing(['start_time' => '09:00', 'end_time' => '09:30'])
            ->assertJsonPath('data.0.start_time', '09:30');

        $this->postJson("/admin/appointments/$appointment/decision", ['decision' => 'approve'])->assertOk();
        $this->getJson('/clinic/telegram/appointments?calendar=1&date='.$slot['appointment_date'], $telegram)
            ->assertOk()->assertJsonPath('data.0.id', $appointment)
            ->assertJsonPath('dates.0', $slot['appointment_date']);
        $this->getJson('/clinic/telegram/appointments?date=invalid', $telegram)->assertUnprocessable();
        $this->getJson('/clinic/telegram/appointments?upcoming=1', $telegram)
            ->assertOk()->assertJsonPath('data.0.id', $appointment);
        $this->getJson('/clinic/telegram/appointments', $telegram)->assertOk()->assertJsonPath('data.0.status', 'confirmed');
        $this->artisan('clinic:notifications')->assertSuccessful();
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $appointment, 'event' => 'approved', 'status' => 'sent']);
        Http::assertSent(fn ($request) => (string) $request['chat_id'] === '12345' && str_contains($request['text'], 'confirmed'));

        $changeSlots = $availability.'&appointment_id='.$appointment;
        $this->getJson($changeSlots, $telegram)->assertOk()->assertJsonPath('data.1.start_time', '09:15');
        $requests = "/clinic/telegram/appointments/$appointment/requests";
        $this->postJson($requests, ['type' => 'reschedule', 'requested_date' => $day->toDateString(),
            'requested_start_time' => '09:15', 'requested_end_time' => '09:45'], $telegram)
            ->assertOk()->assertJsonPath('data.start_time', '09:00')->assertJsonPath('data.request_type', 'reschedule');
        $this->postJson("/admin/appointments/$appointment/decision", ['decision' => 'approve'])
            ->assertOk()->assertJsonPath('data.start_time', '09:15');
        $this->postJson($requests, ['type' => 'cancellation'], $telegram)->assertOk()
            ->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.request_type', 'cancellation');
        $this->postJson("/admin/appointments/$appointment/decision", ['decision' => 'decline'])->assertOk();

        $this->travelTo($day->copy()->setTime(9, 15));
        $telegram = $this->telegramHeader();
        $this->postJson("/admin/appointments/$appointment/check-in")->assertOk();
        $this->actingAs($doctor)->postJson("/admin/appointments/$appointment/start")->assertOk();
        $this->postJson("/admin/appointments/$appointment/complete", ['notes' => 'Private clinical note'])->assertOk();
        $invoice = DB::table('clinic_invoices')->where('appointment_id', $appointment)->value('id');
        $this->actingAs($receptionist);
        $this->createRecord('payments', ['invoice_id' => $invoice, 'amount_cents' => '40.00', 'method' => 'cash', 'paid_on' => now()->toDateString()]);
        $this->getJson('/clinic/telegram/treatments', $telegram)->assertOk()->assertJsonPath('data.0.service', 'Dental cleaning')
            ->assertJsonMissingPath('data.0.notes');
        $this->getJson('/clinic/telegram/invoices', $telegram)->assertOk()->assertJsonPath('data.0.paid_cents', 4000)
            ->assertJsonPath('data.0.balance_cents', 6000)->assertJsonPath('balances.0.balance_cents', 6000)
            ->assertJsonMissingPath('data.0.commission_bps');

        $other = $this->patient();
        DB::table('clinic_patients')->where('id', $other['id'])->update(['telegram_user_id' => '67890']);
        $otherTelegram = $this->telegramHeader('67890');
        $this->getJson($changeSlots, $otherTelegram)->assertNotFound();
        $this->getJson('/clinic/telegram/treatments', $otherTelegram)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/clinic/telegram/invoices', $otherTelegram)->assertOk()->assertJsonCount(0, 'data')->assertJsonCount(0, 'balances');
        $this->getJson('/clinic/telegram/profile?patient_id='.$other['id'], $telegram)->assertOk()->assertJsonPath('data.id', $patient['id']);
        $this->patchJson('/clinic/telegram/profile', ['patient_id' => $other['id'], 'phone' => '099999999'], $telegram)
            ->assertOk()->assertJsonPath('data.phone', '099999999');
        $this->assertDatabaseHas('clinic_patients', ['id' => $other['id'], 'phone' => '012345678']);
    }

    public function test_completion_creates_one_treatment_and_invoice_with_service_rate_snapshot(): void
    {
        $this->actor();
        $patient = $this->patient();
        $service = $this->service('12.50');
        $doctor = User::factory()->create(['role' => 'dentist']);
        $id = DB::table('clinic_appointments')->insertGetId(['patient_id' => $patient['id'], 'service_id' => $service['id'], 'doctor_id' => $doctor->id, 'patient_name' => 'Sok Dara', 'service' => 'Dental cleaning', 'appointment_date' => now()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30', 'status' => 'confirmed', 'created_at' => now(), 'updated_at' => now()]);
        $this->travelTo(now()->setTime(5, 0));
        DB::table('clinic_appointments')->where('id', $id)->update(['appointment_date' => app(ClinicSettings::class)->now()->toDateString()]);
        $this->postJson('/admin/appointments/'.$id.'/complete')->assertConflict();
        $this->postJson('/admin/appointments/'.$id.'/check-in')->assertOk();
        $this->postJson('/admin/appointments/'.$id.'/start')->assertOk();
        $this->postJson('/admin/appointments/'.$id.'/complete', ['notes' => 'Treatment completed'])->assertOk()->assertJsonPath('data.status', 'completed');
        $this->postJson('/admin/appointments/'.$id.'/complete', [])->assertConflict();
        $this->assertDatabaseCount('clinic_treatments', 1);
        $this->assertDatabaseCount('clinic_invoices', 1);
        $this->assertDatabaseHas('clinic_invoices', ['appointment_id' => $id, 'amount_cents' => 10000, 'commission_bps' => 1250]);
    }

    public function test_patient_mini_app_is_served_inside_this_project(): void
    {
        $this->get('/clinic/mini-app?lang=en')->assertRedirect('/mini-app?lang=en');
        $response = $this->get('/mini-app')->assertOk();
        $this->assertSame(public_path('mini-app/index.html'), $response->getFile()->getPathname());
        $html = $response->getFile()->getContent();
        $this->assertStringContainsString('id="root"', $html);
        $this->assertStringContainsString('/mini-app/assets/', $html);
        $this->assertStringContainsString('telegram.org/js/telegram-web-app.js', $html);
    }

    public function test_local_preview_is_unavailable_outside_local_environment(): void
    {
        config(['services.telegram.local_demo' => true]);
        $this->getJson('/clinic/mini-app/settings')->assertOk()->assertJsonMissingPath('demoToken');
        $this->postJson('/clinic/demo/activate', ['code' => '123456'])->assertNotFound();
        $this->getJson('/clinic/demo/profile')->assertNotFound();
    }

    public function test_failed_delivery_history_survives_a_successful_manual_retry(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        $this->actor();
        $doctor = User::factory()->create(['role' => 'dentist']);
        $id = $this->postJson('/admin/appointments', ['patient_name' => 'Patient', 'service' => 'Cleaning', 'telegram_chat_id' => '12345', 'doctor_id' => $doctor->id, 'appointment_date' => now()->addDay()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30'])->assertCreated()->json('data.id');
        $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
        Http::fakeSequence()->push(['ok' => false, 'error_code' => 403], 403)->push(['ok' => true, 'result' => ['message_id' => 999]], 200);
        app(TelegramDelivery::class)->send($log);
        $this->postJson('/admin/notification-logs/'.$log.'/retry', ['confirm_unconfirmed' => true])->assertOk();
        app(TelegramDelivery::class)->send($log);
        $this->getJson('/admin/notification-logs/'.$log.'/attempts')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.status', 'sent')->assertJsonPath('data.1.status', 'failed');
        $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'sent']);
        Http::assertSentCount(2);
    }

    public function test_unlinking_telegram_prevents_delivery_to_an_old_recipient(): void
    {
        $this->actor();
        $patient = $this->patient();
        $service = $this->service();
        $doctor = User::factory()->create(['role' => 'dentist']);
        DB::table('clinic_patients')->where('id', $patient['id'])->update(['telegram_user_id' => '12345']);
        $id = $this->postJson('/admin/appointments', ['patient_id' => $patient['id'], 'patient_name' => 'Patient', 'service_id' => $service['id'], 'service' => 'Cleaning', 'doctor_id' => $doctor->id, 'appointment_date' => now()->addDay()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30'])->assertCreated()->json('data.id');
        $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
        $this->postJson('/admin/clinic/modules/patients/'.$patient['id'].'/actions', ['action' => 'unlink'])->assertOk();
        Http::fake();
        app(TelegramDelivery::class)->send($log);
        $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'skipped', 'sent_at' => null]);
        Http::assertNothingSent();
    }

    public function test_configuring_the_bot_menu_requires_https_and_api_confirmation(): void
    {
        config(['services.telegram.bot_token' => '123:test_token']);
        $this->actor();
        $this->postJson('/admin/clinic/configure-bot')->assertUnprocessable();
        $this->putJson('/admin/clinic/modules/telegram-bot/1', ['bot_username' => 'TestBot', 'mini_app_url' => 'https://clinic.example.test/clinic/mini-app', 'enabled' => 1])->assertOk();
        Http::fake(['*' => Http::response(['ok' => true, 'result' => true])]);
        $this->postJson('/admin/clinic/configure-bot')->assertOk();
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/setChatMenuButton') && $request['menu_button']['web_app']['url'] === 'https://clinic.example.test/clinic/mini-app');
    }

    public function test_patient_photo_is_validated_and_only_served_to_authenticated_staff(): void
    {
        $actor = $this->actor();
        $patient = $this->patient();
        $payload = ['first_name' => 'Sok', 'last_name' => 'Dara', 'gender' => 'Male', 'phone' => '012345678', 'registered_on' => now()->toDateString(), 'status' => 'active', 'photo_data' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0ioAAAAASUVORK5CYII='];
        $this->putJson('/admin/clinic/modules/patients/'.$patient['id'], $payload)->assertOk()->assertJsonMissingPath('data.photo_data');
        $this->get('/admin/clinic/patient-photo/'.$patient['id'])->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('X-Content-Type-Options', 'nosniff');
        $payload['photo_data'] = 'data:image/png;base64,PHNjcmlwdD4=';
        $this->putJson('/admin/clinic/modules/patients/'.$patient['id'], $payload)->assertUnprocessable()->assertJsonValidationErrors('photo_data');
        $this->post('/logout');
        $this->getJson('/admin/clinic/patient-photo/'.$patient['id'])->assertUnauthorized();
    }

    public function test_reminders_start_after_rule_is_enabled_without_stale_skipped_keys(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(10));
        $this->actor();
        $doctor = User::factory()->create(['role' => 'dentist']);
        config(['services.telegram.bot_token' => '123:test_token']);
        Http::fake(['*' => Http::response(['ok' => true, 'result' => ['message_id' => 123]])]);
        $id = $this->postJson('/admin/appointments', ['patient_name' => 'Patient', 'service' => 'Cleaning', 'telegram_chat_id' => '12345', 'doctor_id' => $doctor->id, 'appointment_date' => now()->addDay()->toDateString(), 'start_time' => '09:00', 'end_time' => '09:30'])->assertCreated()->json('data.id');
        $this->postJson('/admin/appointments/'.$id.'/decision', ['decision' => 'approve'])->assertOk();
        DB::table('clinic_notification_rules')->where('event', 'reminder')->update(['status' => 'inactive']);
        $this->artisan('clinic:notifications')->assertSuccessful();
        $this->assertSame(0, DB::table('clinic_notification_logs')->where('event', 'reminder')->count());
        DB::table('clinic_notification_rules')->where('event', 'reminder')->update(['status' => 'active']);
        $this->artisan('clinic:notifications')->assertSuccessful();
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $id, 'event' => 'reminder', 'status' => 'sent']);
        Http::assertSentCount(3);
    }
}
