<!DOCTYPE html>
@php
    $settings = app(\App\ClinicSettings::class);
    $clinic = $settings->get('clinic-settings');
    $access = collect(['dashboard','appointments','patients','services','inventory','settings','finance','staff','financial-reports'])->mapWithKeys(fn($key)=>[$key=>['read'=>$settings->allowed($key),'write'=>$settings->allowed($key,true)]]);
    $language = request()->cookie('staff_language', session('employee_login_language',$clinic['language']??'km')) === 'en' ? 'en' : 'km';
@endphp
<html lang="{{ $language }}">
<head>
    <link rel="icon" type="image/svg+xml" href="/dinist.svg?v=dinist1">
    <meta charset="utf-8">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{-- Keep initial branding consistent before the selected language loads. --}}
    <title>{{ __('employee_login.clinic', [], $language) }}</title>
    @vite(['resources/css/admin.css', 'resources/js/admin.js'])
</head>
<body>
    {{-- Mount the shared admin UI with the signed-in staff account. --}}
    {{-- Expose public account details and the CSRF token to the shared admin UI. --}}
    <div id="clinic-admin" data-access="{{ json_encode($access) }}" data-clinic="{{ $clinic['clinic_name'] ?? '' }}" data-logo="{{ $clinic['logo'] ?? '' }}" data-csrf="{{ csrf_token() }}" data-user="{{ json_encode(auth()->user()->only(['id', 'name', 'email', 'role'])) }}">
        <x-staff-loading :language="$language" />
    </div>
</body>
</html>
