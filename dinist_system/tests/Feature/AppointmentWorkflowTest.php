<?php

namespace Tests\Feature;

use App\AppointmentWorkflow;
use App\Models\User;
use App\TelegramDelivery;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AppointmentWorkflowTest extends TestCase
{
    use LazilyRefreshDatabase;

    // Keep external delivery fake while exercising the real appointment routes.
    private function book(array $overrides = []): int
    {
        $doctor = isset($overrides['doctor_id']) ? User::findOrFail($overrides['doctor_id']) : User::factory()->create(['role' => 'dentist']);
        $this->actingAs($doctor);
        $result = $this->postJson('/admin/appointments', array_replace([
            'patient_name' => 'Test Patient', 'doctor_id' => $doctor->id, 'service' => 'Dental cleaning',
            'telegram_chat_id' => '12345', 'appointment_date' => now()->addDay()->toDateString(),
            'start_time' => '09:00', 'end_time' => '09:30',
        ], $overrides))->assertCreated()->assertJsonPath('data.status', 'pending');

        return $result->json('data.id');
    }

    public function test_guest_cannot_read_appointments_or_logs(): void
    {
        $this->getJson('/admin/appointments')->assertUnauthorized();
        $this->getJson('/admin/notification-logs')->assertUnauthorized();
    }

    public function test_inactive_staff_cannot_create_a_booking(): void
    {
        $this->actingAs(User::factory()->create(['status' => 'inactive']))->postJson('/admin/appointments', [])->assertUnauthorized();
        $this->assertDatabaseCount('clinic_appointments', 0);
    }

    public function test_booking_creates_pending_acknowledgment_without_sending_http(): void
    {
        Http::fake();
        $id = $this->book();
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $id, 'event' => 'booking_received', 'status' => 'pending', 'sent_at' => null]);
        Http::assertNothingSent();
    }

    public function test_validation_rejects_invalid_doctor_and_time_range(): void
    {
        $staff = User::factory()->create(['role' => 'receptionist']);
        $this->actingAs($staff)->postJson('/admin/appointments', ['doctor_id' => $staff->id, 'patient_name' => 'Patient', 'service' => 'Cleaning', 'appointment_date' => 'bad', 'start_time' => '10:00', 'end_time' => '09:00'])->assertUnprocessable()->assertJsonValidationErrors(['doctor_id', 'appointment_date', 'end_time']);
        $this->assertDatabaseCount('clinic_appointments', 0);
    }

    public function test_approval_rechecks_overlap_and_allows_adjacent_slots(): void
    {
        $id = $this->book();
        $doctor = DB::table('clinic_appointments')->find($id)->doctor_id;
        $second = $this->book(['doctor_id' => $doctor, 'start_time' => '09:15', 'end_time' => '09:45']);
        $adjacent = $this->book(['doctor_id' => $doctor, 'start_time' => '09:30', 'end_time' => '10:00']);
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk()->assertJsonPath('data.status', 'confirmed');
        $this->postJson("/admin/appointments/$second/decision", ['decision' => 'approve'])->assertUnprocessable()->assertJsonValidationErrors('start_time');
        $this->postJson("/admin/appointments/$adjacent/decision", ['decision' => 'approve'])->assertOk();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertConflict();
        $this->assertDatabaseHas('clinic_appointments', ['id' => $second, 'status' => 'pending']);
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $id, 'event' => 'approved', 'status' => 'pending']);
    }

    public function test_reschedule_preserves_slot_until_approval_and_cancellation_is_reviewed(): void
    {
        $id = $this->book();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk();
        $this->postJson("/admin/appointments/$id/requests", ['type' => 'reschedule', 'requested_date' => now()->addDays(2)->toDateString(), 'requested_start_time' => '11:00', 'requested_end_time' => '11:30'])->assertOk()->assertJsonPath('data.start_time', '09:00');
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk()->assertJsonPath('data.start_time', '11:00')->assertJsonPath('data.request_type', null);
        $this->postJson("/admin/appointments/$id/requests", ['type' => 'cancellation'])->assertOk()->assertJsonPath('data.status', 'confirmed');
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->assertDatabaseHas('clinic_notification_logs', ['appointment_id' => $id, 'event' => 'cancelled']);
    }

    public function test_declining_change_preserves_confirmed_booking(): void
    {
        $id = $this->book();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk();
        $this->postJson("/admin/appointments/$id/requests", ['type' => 'cancellation'])->assertOk();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'decline'])->assertOk()->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.request_type', null)->assertJsonPath('data.revision', 1);
    }

    public function test_telegram_ok_and_message_id_are_required_and_delivery_is_not_duplicated(): void
    {
        config(['services.telegram.bot_token' => 'test-token']);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 123]])]);
        $id = $this->book();
        $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
        app(TelegramDelivery::class)->send($log);
        app(TelegramDelivery::class)->send($log);
        $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'sent', 'telegram_message_id' => '123', 'error' => null]);
        $this->assertNotNull(DB::table('clinic_notification_logs')->find($log)->sent_at);
        Http::assertSentCount(1);
    }

    public function test_api_rejection_or_missing_message_id_is_never_marked_sent(): void
    {
        config(['services.telegram.bot_token' => 'test-token']);
        Http::fakeSequence()->push(['ok' => false, 'error_code' => 403], 200)->push(['ok' => true], 200);
        foreach ([1, 2] as $unused) {
            $id = $this->book();
            $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
            app(TelegramDelivery::class)->send($log);
            $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'failed', 'sent_at' => null]);
        }
        Http::assertSentCount(2);
    }

    public function test_transport_failure_is_logged_without_leaking_bot_token(): void
    {
        config(['services.telegram.bot_token' => 'secret-token']);
        Http::fake(['*' => Http::failedConnection()]);
        $id = $this->book();
        $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
        app(TelegramDelivery::class)->send($log);
        $entry = DB::table('clinic_notification_logs')->find($log);
        $this->assertSame('failed', $entry->status);
        $this->assertNull($entry->sent_at);
        $this->assertStringNotContainsString('secret-token', $entry->error);
        Http::assertSentCount(1);
    }

    public function test_scheduler_sends_one_reminder_per_appointment_revision(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(10));
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.reminder_hours' => 24]);
        Http::fake(['*' => Http::response(['ok' => true, 'result' => ['message_id' => 123]])]);
        $id = $this->book();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk();
        $this->artisan('clinic:notifications')->assertSuccessful();
        $this->artisan('clinic:notifications')->assertSuccessful();
        $this->assertSame(1, DB::table('clinic_notification_logs')->where('appointment_id', $id)->where('event', 'reminder')->count());
        Http::assertSentCount(3);
    }

    public function test_missing_configuration_records_failure_without_http(): void
    {
        config(['services.telegram.bot_token' => null]);
        Http::fake();
        $id = $this->book();
        $log = DB::table('clinic_notification_logs')->where('appointment_id', $id)->value('id');
        app(TelegramDelivery::class)->send($log);
        $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'failed', 'sent_at' => null]);
        Http::assertNothingSent();
    }

    public function test_cancelled_appointments_do_not_receive_queued_reminders(): void
    {
        Http::fake();
        $id = $this->book();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk();
        $row = DB::table('clinic_appointments')->find($id);
        $log = app(AppointmentWorkflow::class)->notification($row, 'reminder');
        $this->postJson("/admin/appointments/$id/requests", ['type' => 'cancellation'])->assertOk();
        $this->postJson("/admin/appointments/$id/decision", ['decision' => 'approve'])->assertOk();
        app(TelegramDelivery::class)->send($log);
        $this->assertDatabaseHas('clinic_notification_logs', ['id' => $log, 'status' => 'skipped', 'sent_at' => null]);
        Http::assertNothingSent();
    }
}
