<?php

namespace App;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TelegramIdentity
{
    // Authenticate Telegram initData rather than trusting a supplied chat or patient ID.
    public function user(Request $request): string
    {
        $raw = (string) $request->header('X-Telegram-Init-Data', '');
        abort_if(strlen($raw) > 16384, 401, 'Invalid Telegram authentication.');
        parse_str($raw, $data);
        $hash = $data['hash'] ?? '';
        unset($data['hash']);
        abort_unless(is_string($hash) && preg_match('/^[a-f0-9]{64}$/', $hash), 401, 'Invalid Telegram authentication.');
        foreach ($data as $value) {
            abort_unless(is_string($value), 401, 'Invalid Telegram authentication.');
        }
        $settings = app(ClinicSettings::class);
        $token = $settings->token();
        abort_unless($token && ($settings->get('telegram-bot')['enabled'] ?? true), 503, 'Telegram is not configured or enabled.');
        ksort($data, SORT_STRING);
        $check = implode("\n", array_map(fn ($key, $value) => $key.'='.$value, array_keys($data), $data));
        $secret = hash_hmac('sha256', $token, 'WebAppData', true);
        abort_unless(hash_equals(hash_hmac('sha256', $check, $secret), $hash), 401, 'Invalid Telegram authentication.');
        $age = now()->timestamp - (int) ($data['auth_date'] ?? 0);
        abort_unless($age >= -30 && $age <= 3600, 401, 'Telegram authentication expired. Reopen the Mini App.');
        $user = json_decode($data['user'] ?? '{}', true);
        abort_unless(is_array($user) && isset($user['id']) && preg_match('/^[1-9][0-9]{0,19}$/', (string) $user['id']), 401, 'Invalid Telegram user.');

        return (string) $user['id'];
    }

    public function patient(Request $request): object
    {
        $id = $this->user($request);
        $patient = DB::table('clinic_patients')->where('telegram_user_id', $id)->where('status','active')->first();
        abort_unless($patient,403,'Activate your patient account using a clinic access code.');

        return $patient;
    }
}
