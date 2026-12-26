<!DOCTYPE html>
<html lang="km">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="no-referrer">
    <title>Dinist — Patient App</title>
    {{-- Keep the patient app within this project and reuse the existing clinic theme. --}}
    @vite(['resources/css/admin.css', 'resources/js/clinic-mini-app.js'])
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
</head>
<body class="patient-app-body">
    <main id="clinic-patient-app" class="patient-app-container" aria-live="polite">
        <section class="card form-card">កំពុងផ្ទុកគ្លីនិក…</section>
    </main>
</body>
</html>
