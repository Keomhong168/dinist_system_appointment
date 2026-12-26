<?php

namespace App;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class ClinicSettings
{
    // Decrypt integration secrets only on the server at the point of use.
    public function get(string $section): array
    {
        return json_decode(DB::table('clinic_settings')->where('section', $section)->value('value') ?? '{}', true);
    }

    public function token(): ?string
    {
        $encrypted = $this->get('telegram-bot')['bot_token'] ?? null;

        return $encrypted ? Crypt::decryptString($encrypted) : config('services.telegram.bot_token');
    }

    public function timezone(): string
    {
        return $this->get('clinic-settings')['timezone'] ?? config('app.timezone');
    }

    public function now(): Carbon
    {
        return now($this->timezone());
    }

    public function allowed(string $module, bool $write = false): bool
    {
        $user = auth()->user();
        if (! $user || $user->status !== 'active') {
            return false;
        }
        if ($user->role === EmployeeRole::SuperAdmin) {
            return true;
        }
        // A named staff override takes precedence over the account role defaults.
        $override = DB::table('clinic_staff_permissions')->where('user_id', $user->id)->where('module', $module)->first();
        if ($override) {
            return $write ? (bool) $override->can_write : (bool) $override->can_read;
        }
        $permission = DB::table('clinic_role_permissions')->where('role', $user->role->value)->where('module', $module)->first();

        return $permission && ($write ? (bool) $permission->can_write : (bool) $permission->can_read);
    }
}
