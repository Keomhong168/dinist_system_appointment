<?php

use App\ClinicSettings;
use App\Http\Controllers\AppointmentController;
use App\Http\Controllers\Auth\SessionController;
use App\Http\Controllers\ClinicModuleController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\TelegramPatientController;
use App\Http\Middleware\AuthenticateTelegramPatient;
use App\Http\Middleware\ClinicAccess;
use App\Http\Middleware\EnsureEmployeeIsActive;
use App\Http\Middleware\PatientTelegramLocale;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Protect every module equally; roles will receive narrower permissions later.
Route::middleware('guest')->group(function (): void {
    Route::get('/login', [SessionController::class, 'create'])->name('login');
    Route::post('/login', [SessionController::class, 'store'])->name('login.store');
});
Route::post('/logout', [SessionController::class, 'destroy'])->middleware('auth')->name('logout');
Route::middleware(['auth', EnsureEmployeeIsActive::class, ClinicAccess::class])->group(function (): void {
    // Persist every clinic module through a single validated, allow-listed API boundary.
    Route::get('/admin/clinic/bootstrap', [ClinicModuleController::class, 'bootstrap']);
    Route::get('/admin/clinic/summary', [ClinicModuleController::class, 'summary']);
    Route::get('/admin/clinic/patient-photo/{patient}', [ClinicModuleController::class, 'photo'])->whereNumber('patient');
    Route::post('/admin/clinic/configure-bot', [ClinicModuleController::class, 'configureBot']);
    Route::post('/admin/clinic/test-bot', [ClinicModuleController::class, 'testBot']);
    Route::get('/admin/clinic/modules/{module}', [ClinicModuleController::class, 'index']);
    Route::post('/admin/clinic/modules/{module}', [ClinicModuleController::class, 'store']);
    Route::put('/admin/clinic/modules/{module}/{record}', [ClinicModuleController::class, 'update'])->whereNumber('record');
    Route::post('/admin/clinic/modules/{module}/{record}/actions', [ClinicModuleController::class, 'action'])->whereNumber('record');
    Route::view('/admin', 'admin')->name('admin');
    Route::apiResource('/admin/employees', EmployeeController::class);
    // Keep appointment review and delivery logs within the authenticated clinic.
    Route::get('/admin/appointments', [AppointmentController::class, 'index']);
    Route::post('/admin/appointments', [AppointmentController::class, 'store']);
    Route::post('/admin/appointments/{appointment}/complete', [AppointmentController::class, 'complete'])->whereNumber('appointment');
    Route::post('/admin/appointments/{appointment}/decision', [AppointmentController::class, 'decide'])->whereNumber('appointment');
    Route::post('/admin/appointments/{appointment}/requests', [AppointmentController::class, 'requestChange'])->whereNumber('appointment');
    Route::get('/admin/notification-logs/{notification}/attempts', [AppointmentController::class, 'attempts'])->whereNumber('notification');
    Route::post('/admin/notification-logs/{notification}/retry', [AppointmentController::class, 'retry'])->whereNumber('notification');
    Route::get('/admin/notification-logs', [AppointmentController::class, 'logs']);
});

// Serve the patient Mini App inside the authorized Laravel project.
Route::get('/clinic/mini-app', function (Request $request, ClinicSettings $settings) {
    $entry = public_path('mini-app/index.html');

    if (config('services.telegram.react_mini_app') && is_file($entry)) {
        return response()->file($entry, ['Cache-Control' => 'no-cache']);
    }

    $language = $request->query('lang');
    if (in_array($language, ['km', 'en'], true)) {
        $request->session()->put('clinic_mini_app_language', $language);
    }
    app()->setLocale($request->session()->get('clinic_mini_app_language', 'km'));

    $bot = $settings->get('telegram-bot');
    $username = ltrim((string) ($bot['bot_username'] ?? ''), '@');
    $botUrl = ($bot['enabled'] ?? true) && preg_match('/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/D', $username)
        ? 'https://t.me/'.$username
        : null;

    return response()->view('clinic-mini-app', ['botUrl' => $botUrl]);
})->name('clinic.mini-app');

// Telegram routes verify fresh signed initData on every request.
Route::prefix('clinic/telegram')->middleware([PatientTelegramLocale::class, 'throttle:telegram'])->group(function (): void {
    Route::post('/activate', [TelegramPatientController::class, 'activate'])->middleware('throttle:telegram-activation');
    Route::middleware(AuthenticateTelegramPatient::class)->controller(TelegramPatientController::class)->group(function (): void {
        Route::get('/options', 'options');
        Route::get('/availability', 'availability');
        Route::get('/appointments', 'index');
        Route::post('/appointments', 'store');
        Route::post('/appointments/{appointment}/requests', 'requestChange')->whereNumber('appointment');
        Route::get('/treatments', 'history');
        Route::get('/invoices', 'invoices');
        Route::get('/profile', 'profile');
        Route::patch('/profile', 'updateProfile');
    });
});
