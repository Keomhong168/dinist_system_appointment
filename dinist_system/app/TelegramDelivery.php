<?php

namespace App;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class TelegramDelivery
{
    // Claim each outbox entry once; ambiguous network failures require manual review.
    public function send(int $id): void
    {
        if (! DB::table('clinic_notification_logs')->where('id', $id)->where('status', 'pending')->update(['status' => 'sending', 'updated_at' => now()])) {
            return;
        }
        $entry = DB::table('clinic_notification_logs')->find($id);
        $appointment = DB::table('clinic_appointments')->find($entry->appointment_id);
        if ($appointment->patient_id && $entry->event !== 'admin_booking') {
            $currentChat = DB::table('clinic_patients')->where('id', $appointment->patient_id)->where('status', 'active')->value('telegram_user_id');
            if (! $currentChat || $currentChat !== $entry->recipient) {
                DB::table('clinic_notification_logs')->where('id', $id)->update(['status' => 'skipped', 'error' => 'Patient Telegram account is no longer linked to this recipient.', 'updated_at' => now()]);

                return;
            }
        }
        if ($entry->event === 'reminder') {
            $appointment = DB::table('clinic_appointments')->find($entry->appointment_id);
            if ($appointment->checked_in_at || $appointment->status !== 'confirmed' || $entry->event_key !== $appointment->id.':'.$appointment->revision.':reminder' || $appointment->appointment_date.' '.substr($appointment->start_time, 0, 5) <= app(ClinicSettings::class)->now()->format('Y-m-d H:i')) {
                DB::table('clinic_notification_logs')->where('id', $id)->update(['status' => 'skipped', 'error' => 'Reminder no longer applies to the current appointment.', 'updated_at' => now()]);

                return;
            }
        }
        $result = ['status' => 'failed', 'error' => 'Telegram bot token or recipient is not configured.', 'updated_at' => now()];
        $settings = app(ClinicSettings::class);
        $token = $settings->token();
        if (! ($settings->get('telegram-bot')['enabled'] ?? true)) {
            DB::table('clinic_notification_logs')->where('id', $id)->update(['status' => 'skipped', 'error' => 'Telegram notifications are disabled.', 'updated_at' => now()]);

            return;
        }
        $attempt = DB::table('clinic_notification_attempts')->insertGetId(['notification_id' => $id, 'status' => 'sending', 'created_at' => now(), 'updated_at' => now()]);
        if ($token && $entry->recipient) {
            try {
                $response = Http::connectTimeout(5)->timeout(15)->post('https://api.telegram.org/bot'.$token.'/sendMessage', ['chat_id' => $entry->recipient, 'text' => $entry->message]);
                // HTTP success alone does not prove Telegram accepted a message.
                if ($response->successful() && $response->json('ok') === true && $response->json('result.message_id') !== null) {
                    $result = ['status' => 'sent', 'telegram_message_id' => (string) $response->json('result.message_id'), 'sent_at' => now(), 'error' => null, 'updated_at' => now()];
                } else {
                    $result['error'] = 'Telegram rejected the send operation (HTTP '.$response->status().', code '.(int) $response->json('error_code', 0).').';
                }
            } catch (Throwable) {
                // Do not persist exception text containing the bot token URL.
                $result['error'] = 'Telegram transport failed; delivery is unconfirmed. Review before retrying.';
            }
        }
        DB::transaction(function () use ($id, $attempt, $result): void {
            DB::table('clinic_notification_logs')->where('id', $id)->update($result);
            DB::table('clinic_notification_attempts')->where('id', $attempt)->update($result);
        });
        if ($result['status'] === 'failed') {
            Log::warning('Telegram delivery failed', ['notification_id' => $id, 'appointment_id' => $entry->appointment_id, 'event' => $entry->event]);
        }
    }
}
