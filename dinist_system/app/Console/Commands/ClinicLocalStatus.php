<?php

namespace App\Console\Commands;

use App\ClinicSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ClinicLocalStatus extends Command
{
    protected $signature = 'clinic:status';

    protected $description = 'Check local clinic database and Telegram delivery readiness';

    // Report configuration presence without printing credentials or patient details.
    public function handle(ClinicSettings $settings): int
    {
        foreach (['clinic_patients', 'clinic_services', 'clinic_invoices', 'clinic_payments', 'clinic_material_movements', 'clinic_settings', 'clinic_access_codes'] as $table) {
            if (! Schema::hasTable($table)) {
                $this->error('Missing table: '.$table.'. Run php artisan migrate.');

                return self::FAILURE;
            }
        }
        $this->info('Clinic database is ready.');
        $this->line('Timezone: '.$settings->timezone());
        $this->line('Currency: USD');
        $this->line('Telegram token: '.($settings->token() ? 'configured' : 'not configured (save it in Telegram Bot Setup)'));
        $this->line('Pending notifications: '.DB::table('clinic_notification_logs')->where('status', 'pending')->count());
        $this->line('Failed notifications: '.DB::table('clinic_notification_logs')->where('status', 'failed')->count());
        $this->line('Scheduler: run php artisan schedule:work in a separate process.');

        return self::SUCCESS;
    }
}
