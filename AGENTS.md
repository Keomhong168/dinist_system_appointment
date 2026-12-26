# Task for Codex: finish the Digital Dental Clinic system end to end

## Role and goal
You are a senior Laravel and React engineer. Make one complete patient-to-clinic flow work with real data first, then redesign the dashboard. Target: testing now (Dec 2026), deployment in Jan 2027.

## Repository (read before changing anything)
- `dinist_system/`: Laravel 13, PHP 8.3+. Serves the staff admin (`resources/views/admin.blade.php`, `resources/js/admin*.js`, `resources/css/admin.css`, vanilla JS) and the JSON routes in `routes/web.php`.
- `dinist_system/telegram_mini_app_appointment/`: React 19 + Vite patient app. It is UI only: static data, demo code `123456`, no API calls.
- `dinist_system/resources/js/clinic-mini-app.js`: a second, vanilla mini app that already calls the real `/clinic/telegram/*` routes. Use it as the reference for API integration.
- `docker/`: app + MySQL 8.4.

Read `dinist_system/AGENTS.md` and follow it and the existing conventions (`ClinicCatalog`, `ClinicOperations`, `AppointmentWorkflow`, `ClinicSettings`, `TelegramIdentity`).

## Rules
- Before each milestone, post a short plan (files, migrations, risks) and wait for my approval.
- Extend what exists. Do not rewrite working code. Never invent tables or columns: check the migrations.
- Keep the staff admin in vanilla JS. Do not convert it to React.
- No new dependencies without asking.
- Thin controllers, Form Requests, Services, API Resources, Policies, PSR-12. Keep the current permission system (`ClinicAccess`, `ClinicSettings::allowed`) working.
- Languages: Khmer (`km`, default and fallback) and English. No hard-coded UI text in anything you touch. Use react-i18next (ask first, it is a new dependency) with `km.json` and `en.json`, and Laravel `lang/` files. Send `Accept-Language`. Remember the choice.
- Khmer: Noto Sans Khmer, line-height 1.6 or more, no letter-spacing, no clipped text. utf8mb4. Locale-aware dates and numbers, clinic timezone.
- Every screen has loading, empty, error and success states. Confirm before delete or cancel.
- Never commit or print `.env` values.

## Milestone 0: baseline
1. Start the Docker stack, run migrations, `php artisan test`, the `.mjs` tests, and both builds. Report failures before fixing them.
2. Add seeders for local demo data only: super admin, dentist, receptionist, patient, services, working hours, one invoice. Fake data, no production use.

## Milestone 1: end-to-end flow (most important)
Flow: staff registers patient → issues access code → patient activates in Telegram → books a visit → staff confirms → patient gets the Telegram notification → dentist records treatment → receptionist records invoice and payment → patient sees history and balance.

1. Connect the React app to the existing routes: `activate`, `options`, `appointments` (list, create), `appointments/{id}/requests`. One API service file plus custom hooks. Send `X-Telegram-Init-Data`. Load the Telegram WebApp script.
2. Remove the demo login code and all static patient data.
3. Booking: the patient picks service, dentist, date and a free time. Calculate end time from service duration. Add an availability endpoint; the server stays the final check against double booking.
4. Add the missing patient endpoints (treatment history, invoices and balance, profile view and update, pending appointment confirmation). Every query must be scoped to the authenticated patient.
5. Build the React app into `dinist_system/public/mini-app` (correct Vite `base`) and serve it at `/clinic/mini-app`, same origin. Retire the vanilla mini app only after the React one has the same features and tests pass.
6. Feature tests for the whole flow, including invalid, expired and reused codes, wrong patient access, and double booking.

## Milestone 2: fix known issues
- `ClinicOperations::summary` returns payment totals to anyone with dashboard access. Hide finance figures from users without finance read permission, and test it.
- `TelegramPatientController::index` returns every appointment column. Return only needed fields through an API Resource.
- Activation is throttled by IP only. Also throttle by verified Telegram user ID.
- Remove school leftovers (students, teachers, grades, `school-admin` IDs, demo seed records) from the admin after confirming nothing live uses them. Change the "Admin Demo" title.

## Milestone 3: dashboard redesign (staff admin)
- Define design tokens first (color, spacing, font, radius) in CSS and reuse them.
- Order by daily use: today's appointments with confirm and check-in actions, pending requests, then summary cards, then charts, then low stock.
- Charts: appointments per day and payments per day, drawn with SVG or CSS. Extend the summary endpoint.
- Role-aware content for super admin, receptionist and dentist.
- Tables with search, filter and pagination. Sidebar, top bar, language switcher. Works on desktop, tablet and mobile, with keyboard use and accessible contrast.
- "Check in" may need a new appointment status. Check `AppointmentWorkflow` and propose it in the plan.

## Milestone 4: release
Scheduler and queue for `clinic:notifications`, production `.env.example`, HTTPS, BotFather Mini App registration, database backup, deployment and rollback steps.

## Done means
Tests pass, both builds succeed, the Milestone 1 flow works in real Telegram, and no hard-coded text remains in touched screens.

## After every milestone
List changed files, install commands, `.env` changes, migrations and how to test. Update `PROJECT_STATUS.md` (done, in progress, next, decisions). Explain in simple English.

Start with Milestone 0.
