<!DOCTYPE html>
@php
    $language = request()->cookie('staff_language', session('employee_login_language')) === 'en' ? 'en' : 'km';
@endphp
<html lang="{{ $language }}">
<head>
    <meta charset="utf-8">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{-- Keep initial branding consistent before the selected language loads. --}}
    <title>{{ __('employee_login.clinic', [], $language) }}</title>
    @vite(['resources/css/admin.css', 'resources/js/admin.js'])
</head>
<body>
    {{-- Mount the shared admin UI with live employee accounts and existing demo modules. --}}
    {{-- Expose public account details and the CSRF token to the shared admin UI. --}}
    <div id="school-admin" data-csrf="{{ csrf_token() }}" data-user="{{ json_encode(auth()->user()->only(['id', 'name', 'email', 'role'])) }}">
        <x-staff-loading :language="$language" />
    </div>
</body>
</html>
