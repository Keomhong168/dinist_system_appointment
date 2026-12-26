{{-- Keep the new employee login bilingual without changing the existing admin layout. --}}
@php
    $language = request('lang', old('lang', 'km')) === 'en' ? 'en' : 'km';
    $labels = [
        'Dinist system' => 'ប្រព័ន្ធ Dinist', 'Sign in' => 'ចូលប្រើប្រាស់',
        'Use your employee account to continue.' => 'សូមប្រើគណនីបុគ្គលិករបស់អ្នកដើម្បីបន្ត។',
        'Email' => 'អ៊ីមែល', 'Password' => 'ពាក្យសម្ងាត់',
        'This field is required.' => 'សូមបំពេញប្រអប់នេះ។',
        'Please enter a valid email address.' => 'សូមបញ្ចូលអ៊ីមែលត្រឹមត្រូវ។',
        'The email or password is incorrect.' => 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។',
        'Too many login attempts. Please try again later.' => 'បានព្យាយាមចូលច្រើនដងពេក។ សូមព្យាយាមម្ដងទៀតនៅពេលក្រោយ។',
    ];
    $t = fn ($text) => $language === 'km' ? ($labels[$text] ?? $text) : $text;
@endphp
<!DOCTYPE html>
<html lang="{{ $language }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $t('Sign in') }} · {{ $t('Dinist system') }}</title>
    @vite('resources/css/admin.css')
</head>
<body class="employee-login-page">
    <main class="card employee-login-card">
        <nav class="employee-login-languages" aria-label="Language">
            <a href="{{ route('login', ['lang' => 'km']) }}" lang="km" @if($language === 'km') aria-current="page" @endif>ខ្មែរ</a>
            <a href="{{ route('login', ['lang' => 'en']) }}" lang="en" @if($language === 'en') aria-current="page" @endif>English</a>
        </nav>
        <h1>{{ $t('Dinist system') }}</h1>
        <h2>{{ $t('Sign in') }}</h2>
        <p>{{ $t('Use your employee account to continue.') }}</p>
        @if($errors->any())
            <div class="employee-form-errors" role="alert">
                @foreach($errors->all() as $error)<p>{{ $t($error) }}</p>@endforeach
            </div>
        @endif
        <form method="POST" action="{{ route('login.store') }}" class="employee-login-form">
            @csrf
            <input type="hidden" name="lang" value="{{ $language }}">
            <label class="form-field"><span>{{ $t('Email') }}</span><input type="email" name="email" value="{{ old('email') }}" autocomplete="username" required autofocus></label>
            <label class="form-field"><span>{{ $t('Password') }}</span><input type="password" name="password" autocomplete="current-password" required></label>
            <button type="submit" class="btn btn-primary">{{ $t('Sign in') }}</button>
        </form>
    </main>
</body>
</html>
