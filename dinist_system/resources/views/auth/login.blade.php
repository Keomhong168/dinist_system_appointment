<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <link rel="icon" type="image/svg+xml" href="/dinist.svg?v=dinist1">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ __('employee_login.title') }} · {{ __('employee_login.clinic') }}</title>
    @vite(['resources/css/admin.css', 'resources/js/employee-login.js'])
</head>
<body class="employee-login-page">
    <x-staff-loading :language="app()->getLocale()" />
    <main class="staff-login" aria-labelledby="staff-login-title">
        <section class="staff-login-content">
            {{-- Load both dictionaries once so switching never submits the form. --}}
            <nav class="staff-login-languages"
                data-translations="{{ json_encode(['km' => __('employee_login', [], 'km'), 'en' => __('employee_login', [], 'en')]) }}" aria-label="{{ __('employee_login.language') }}">
                @foreach (['km', 'en'] as $language)
                    <a href="{{ route('login', ['lang' => $language]) }}" lang="{{ $language }}"
                        @if (app()->getLocale() === $language) aria-current="page" @endif>
                        <img src="{{ asset('flags_language/'.($language === 'km' ? 'khmer.png' : 'uk.svg')) }}" alt="" width="22" height="16">
                        {{ __('employee_login.language_'.$language) }}
                    </a>
                @endforeach
            </nav>

            {{-- Keep the clinic identity with the form on small screens. --}}
            <span class="staff-login-brand-name">
                {{ __('employee_login.clinic') }}
            </span>
            <header>
                <h1 id="staff-login-title">{{ __('employee_login.title') }}</h1>
                <p>{{ __('employee_login.intro') }}</p>
            </header>

            <form method="POST" action="{{ route('login.store') }}" class="staff-login-form" data-staff-login>
                @csrf
                <div class="staff-login-field">
                    <label for="staff-login-email">{{ __('employee_login.email') }}</label>
                    <input id="staff-login-email" type="email" name="email" placeholder="{{ __('employee_login.email_placeholder') }}" value="{{ old('email') }}"
                        autocomplete="username" autocapitalize="none" spellcheck="false" required
                        @error('email') aria-invalid="true" aria-describedby="staff-login-email-error" @enderror>
                    @error('email')
                        <p id="staff-login-email-error" class="staff-login-error" role="alert">{{ $message }}</p>
                    @enderror
                </div>
                <div class="staff-login-field">
                    <label for="staff-login-password">{{ __('employee_login.password') }}</label>
                    <div class="staff-login-password">
                        <input id="staff-login-password" type="password" name="password" placeholder="{{ __('employee_login.password_placeholder') }}" autocomplete="current-password" required
                            @error('password') aria-invalid="true" aria-describedby="staff-login-password-error" @enderror>
                        <button type="button" class="staff-login-password-toggle" aria-controls="staff-login-password"
                            data-show-password="{{ __('employee_login.show_password') }}"
                            data-hide-password="{{ __('employee_login.hide_password') }}"
                            aria-label="{{ __('employee_login.show_password') }}" hidden>
                            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
                                <circle cx="12" cy="12" r="2.5"/>
                                <path d="m4 4 16 16" data-password-slash/>
                            </svg>
                        </button>
                    </div>
                    @error('password')
                        <p id="staff-login-password-error" class="staff-login-error" role="alert">{{ $message }}</p>
                    @enderror
                </div>
                <button type="submit" class="staff-login-submit">
                    <span data-login-idle>{{ __('employee_login.title') }}</span>
                    <span data-login-pending role="status" hidden>{{ __('employee_login.submitting') }}</span>
                </button>
            </form>
        </section>
        <div class="staff-login-illustration" aria-hidden="true">
            <img src="{{ asset('staff-login-team.png') }}" alt="">
        </div>
    </main>
</body>
</html>
