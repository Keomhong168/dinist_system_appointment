<?php

namespace App\Http\Controllers;

use App\ClinicCatalog;
use App\ClinicOperations;
use App\ClinicSettings;
use App\EmployeeRole;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Throwable;

class ClinicModuleController extends Controller
{
    // The browser receives field metadata and labels, never secret integration values.
    public function bootstrap(ClinicCatalog $catalog, ClinicOperations $operations, ClinicSettings $settings): JsonResponse
    {
        $permissions = [];
        foreach (['dashboard', 'appointments', 'patients', 'staff', 'services', 'finance', 'inventory', 'settings', 'financial-reports'] as $group) {
            $permissions[$group] = ['read' => $settings->allowed($group), 'write' => $settings->allowed($group, true)];
        }
        $lookups = $operations->lookups();
        foreach (['staff' => ['staff'], 'patients' => ['patients', 'appointments', 'finance'], 'doctors' => ['staff', 'appointments', 'patients', 'finance'], 'services' => ['services', 'appointments', 'patients', 'finance'], 'categories' => ['services'], 'materials' => ['inventory'], 'appointments' => ['appointments', 'patients', 'finance', 'inventory'], 'invoices' => ['finance']] as $key => $groups) {
            if (! collect($groups)->contains(fn ($group) => $permissions[$group]['read'])) {
                $lookups[$key] = [];
            }
        }

        return response()->json(['modules' => $catalog->metadata(), 'lookups' => $lookups, 'permissions' => $permissions, 'role' => auth()->user()->role->value, 'clinic_time' => $settings->now()->format('H:i'), 'dentist_id' => $settings->dentistId(), 'pending_count' => $permissions['appointments']['read'] ? DB::table('clinic_appointments')->when($settings->dentistId(), fn ($q, $id) => $q->where('doctor_id', $id))->where('status', 'pending')->count() : 0, 'super_admin' => auth()->user()->role === EmployeeRole::SuperAdmin, 'timezone' => $settings->timezone(), 'today' => $settings->now()->toDateString()]);
    }

    public function index(Request $request, string $module, ClinicOperations $operations): JsonResponse
    {
        return response()->json($operations->rows($module, $request));
    }

    public function store(Request $request, string $module, ClinicOperations $operations): JsonResponse
    {
        try {
            $data = $operations->save($module, $request->all());
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['record' => 'A record with this name, reference, or appointment already exists.']);
        }

        return response()->json(['data' => $data], 201);
    }

    public function update(Request $request, string $module, int $record, ClinicOperations $operations): JsonResponse
    {
        try {
            $data = $operations->save($module, $request->all(), $record);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['record' => 'A record with this name, reference, or appointment already exists.']);
        }

        return response()->json(['data' => $data]);
    }

    public function action(Request $request, string $module, int $record, ClinicOperations $operations): JsonResponse
    {
        $data = $request->validate(['action' => ['required', 'in:archive,restore,reverse,revoke,void,unlink,inherit'], 'reason' => ['nullable', 'string', 'max:1000']]);

        return response()->json(['data' => $operations->action($module, $record, $data['action'], $data['reason'] ?? '')]);
    }

    public function summary(Request $request, ClinicOperations $operations): JsonResponse
    {
        return response()->json(['data' => $operations->summary($request)]);
    }

    public function photo(int $patient): Response
    {
        $data = DB::table('clinic_patients')->where('id', $patient)->value('photo_data');
        abort_unless($data && preg_match('#^data:(image/(?:png|jpeg|webp));base64,(.+)$#s', $data, $match), 404);

        return response(base64_decode($match[2], true), 200, ['Content-Type' => $match[1], 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function testBot(ClinicSettings $settings): JsonResponse
    {
        abort_unless($settings->allowed('settings', true), 403);
        $token = $settings->token();
        if (! $token) {
            throw ValidationException::withMessages(['bot_token' => 'Configure a bot token first.']);
        }
        try {
            $response = Http::connectTimeout(5)->timeout(15)->post('https://api.telegram.org/bot'.$token.'/getMe');
            if (! $response->successful() || $response->json('ok') !== true) {
                return response()->json(['message' => 'Telegram rejected the bot token.'], 422);
            }

            return response()->json(['username' => $response->json('result.username'), 'id' => $response->json('result.id')]);
        } catch (Throwable) {
            return response()->json(['message' => 'Telegram connection failed. Check the token and network.'], 502);
        }
    }

    // Apply the saved public Mini App URL only through an explicit admin action.
    public function configureBot(ClinicSettings $settings): JsonResponse
    {
        abort_unless($settings->allowed('settings', true), 403);
        $bot = $settings->get('telegram-bot');
        $token = $settings->token();
        if (! $token || empty($bot['mini_app_url']) || ! str_starts_with($bot['mini_app_url'], 'https://')) {
            throw ValidationException::withMessages(['mini_app_url' => 'Save a bot token and a public HTTPS Mini App URL first.']);
        }
        try {
            $response = Http::connectTimeout(5)->timeout(15)->post('https://api.telegram.org/bot'.$token.'/setChatMenuButton', ['menu_button' => ['type' => 'web_app', 'text' => 'Book appointment', 'web_app' => ['url' => $bot['mini_app_url']]]]);
            if (! $response->successful() || $response->json('ok') !== true) {
                return response()->json(['message' => 'Telegram did not accept the Mini App menu.'], 422);
            }

            return response()->json(['message' => 'Telegram Mini App menu configured.']);
        } catch (Throwable) {
            return response()->json(['message' => 'Telegram connection failed.'], 502);
        }
    }
}
