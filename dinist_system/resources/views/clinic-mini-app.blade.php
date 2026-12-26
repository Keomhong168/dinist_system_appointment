<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="no-referrer">
    <title>{{ __('patient.clinic_name') }}</title>
    <script defer src="https://telegram.org/js/telegram-web-app.js"></script>
    @vite(['resources/css/admin.css', 'resources/js/clinic-mini-app.js'])
</head>
<body class="patient-app-body">
    <main id="clinic-patient-app" class="patient-app-container patient-entry" data-loading-label="{{ __('patient.entry_loading') }}">
        <header class="patient-entry-header">
            <span class="patient-entry-brand">
                <span class="patient-entry-mark" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                        <path d="M7.2 3.8C5 4.7 4 7 4.5 9.4c.5 2.5 1.8 4.4 2.2 7.4.3 2.2.8 4.2 2.3 4.2 1.4 0 1.4-3.8 3-3.8s1.6 3.8 3 3.8c1.5 0 2-2 2.3-4.2.4-3 1.7-4.9 2.2-7.4.5-2.4-.5-4.7-2.7-5.6-1.9-.8-3.1.6-4.8.6s-2.9-1.4-4.8-.6Z"/>
                    </svg>
                </span>
                {{ __('patient.clinic_name') }}
            </span>
            <nav class="patient-entry-languages" aria-label="{{ __('patient.entry_language') }}">
                @foreach (['km', 'en'] as $language)
                    <a href="{{ route('clinic.mini-app', ['lang' => $language]) }}" lang="{{ $language }}"
                        @if (app()->getLocale() === $language) aria-current="page" @endif>{{ __('patient.language_'.$language) }}</a>
                @endforeach
            </nav>
        </header>
        <section class="patient-entry-card" aria-labelledby="patient-entry-title">
            <div class="patient-entry-art" aria-hidden="true">
                <span class="patient-entry-plane">
                    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
                        <path d="m10 30 43-16-9 37-14-12-9 8 2-14z"/>
                        <path d="m23 33 21-12-14 18"/>
                    </svg>
                </span>
            </div>
            <div class="patient-entry-content">
                <h1 id="patient-entry-title">{{ __('patient.entry_title') }}</h1>
                <p>{{ __('patient.entry_description') }}</p>
                <ol class="patient-entry-steps">
                    <li>{{ __('patient.entry_step_bot') }}</li>
                    <li>{{ __('patient.entry_step_app') }}</li>
                </ol>
                @if ($botUrl)
                    <a class="patient-entry-button" href="{{ $botUrl }}">
                        {{ __('patient.entry_open') }}
                        <span aria-hidden="true">↗</span>
                    </a>
                @else
                    <p class="patient-entry-note">{{ __('patient.entry_bot_missing') }}</p>
                @endif
            </div>
        </section>
    </main>
</body>
</html>
