<?php

namespace App\Console\Commands;

use App\AppointmentWorkflow;
use App\ClinicSettings;
use App\TelegramDelivery;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SendAppointmentReminders extends Command
{
    protected $signature = 'clinic:notifications';

    protected $description = 'Queue appointment reminders and deliver pending Telegram notifications';

    // The unique event key prevents duplicate reminders on repeated scheduler runs.
    public function handle(AppointmentWorkflow $workflow, TelegramDelivery $delivery): int
    {
        $settings = app(ClinicSettings::class);
        $ruleHours = DB::table('clinic_notification_rules')->where('event', 'reminder')->value('reminder_hours');
        $until = $settings->now()->addHours((int) ($ruleHours ?? config('services.telegram.reminder_hours', 24)));
        $remindersEnabled = DB::table('clinic_notification_rules')->where('event', 'reminder')->value('status') === 'active' && DB::table('clinic_notification_templates')->where('event', 'reminder')->value('status') === 'active' && ($settings->get('telegram-bot')['enabled'] ?? true);
        if ($remindersEnabled) {
            DB::table('clinic_appointments')->where('status', 'confirmed')->whereNull('checked_in_at')->whereBetween('appointment_date', [$settings->now()->toDateString(), $until->toDateString()])->orderBy('id')->chunkById(100, function ($rows) use ($workflow, $until): void {
                foreach ($rows as $row) {
                    DB::transaction(function () use ($row, $workflow, $until): void {
                        $current = DB::table('clinic_appointments')->where('id', $row->id)->lockForUpdate()->first();
                        $start = $current->appointment_date.' '.substr($current->start_time, 0, 5);
                        if ($current->status === 'confirmed' && ! $current->checked_in_at && $start > app(ClinicSettings::class)->now()->format('Y-m-d H:i') && $start <= $until->format('Y-m-d H:i')) {
                            $workflow->notification($current, 'reminder');
                        }
                    });
                }
            });
        }
        DB::table('clinic_notification_attempts')->where('status', 'sending')->where('updated_at', '<', now()->subMinutes(5))->update(['status' => 'failed', 'error' => 'Delivery interrupted; unconfirmed.', 'updated_at' => now()]);
        DB::table('clinic_notification_logs')->where('status', 'sending')->where('updated_at', '<', now()->subMinutes(5))->update(['status' => 'failed', 'error' => 'Delivery interrupted; unconfirmed. Review before retrying.', 'updated_at' => now()]);
        DB::table('clinic_notification_logs')->where('status', 'pending')->orderBy('id')->limit(100)->pluck('id')->each(function (int $id) use ($delivery): void {
            $delivery->send($id);
        });

        return self::SUCCESS;
    }
}
