# Project status

## 2027-01-02 — ADM-01 through ADM-16

The master plan dated 2027-01-02 supersedes the earlier 14-phase discussion. Dashboard work is ADM-15. The user approved the remaining ADM phases together. See ADMIN_ROADMAP.md, ADMIN_CHECKLIST.md, ADMIN_WORKFLOW.md, ADMIN_ROUTES.md and ADMIN_UI_GUIDELINES.md.

### Implemented

- ADM-01 to ADM-03. Audited existing routes and permissions, filtered staff navigation, scoped dentist queries and removed the unused school sample dataset and duplicate appointment interface. Kept the Blade and vanilla JavaScript shell.
- ADM-04 to ADM-07. Extended clinic settings, staff specialties, services, eligibility lists and closure scheduling. The patient and staff availability calculations use the same schedule restrictions.
- ADM-08 to ADM-11. Patient-linked navigation, arrival, no-show, treatment start, clinical notes, follow-up, invoice items, balances, payment shortcuts and print layouts.
- ADM-12 to ADM-15. Retained the stock ledger and scheduled outbox. Added Khmer template overrides, verified Telegram user throttling, report permissions, six reports, CSV and print controls, daily totals and recent visits.

### Verification and rollout

- ADM-16. PHP 8.5.2 and Node 24.13.0. 118 PHP tests, 873 assertions, 23 JavaScript tests. Both builds, React lint, admin browser-global lint and git diff checks passed. Two new migrations were applied, rolled back and reapplied on disposable SQLite. The demo seeder ran twice. Direct Laravel checks returned 200 for 35 admin requests and four each for receptionist and dentist.
- No packages or environment variable changes required. The local demo SQLite database was backed up before migration. Fresh installs and the uncustomized three-account Mac demo get limited initial roles. Existing clinic grants are preserved. Review those grants before rollout. Financial reports require finance and financial-reports read access. Cost summaries also require inventory access.
- Other databases require a backup and `php artisan migrate --no-interaction` from dinist_system. New migrations are 2027_01_02_000002_extend_clinic_workflows.php and 2027_01_02_000003_add_invoice_charges.php. Earlier check-in migration 000001 is also required. Rollback removes added fields and data. Restore the backup to recover them.
- Start-Clinic.command launches the isolated Mac demo. Open http://dinist.localhost:8017/login. Verify each role at desktop, tablet and mobile widths in both languages. Register a patient, book and approve a visit, check in, start, complete, add charges, collect two partial payments and print. Compare balances with reports and verify reversal. Check the disabled and empty states, keyboard navigation and CSV contents.
- Docker socket access and local listening are blocked in the execution workspace. MySQL concurrency, real Telegram delivery, responsive and accessibility checks, print output and interactive translations remain open. The Telegram tests simulate delivery. No production deployment.
- Reproduce from dinist_system with `APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=:memory: DB_URL='' php vendor/bin/phpunit`, `node --test tests/Unit/*.mjs`, `npm run build`, `npm --prefix telegram_mini_app_appointment run lint` and `npm --prefix telegram_mini_app_appointment run build`.

### Changed areas

- Database migrations 000002 and 000003, ClinicCatalog, ClinicOperations, ClinicSettings, AppointmentWorkflow, PatientPortal, TelegramDelivery and SendAppointmentReminders.
- ClinicAccess, employee model, request and resource, session, employee, appointment, clinic and Telegram controllers, routes/web.php and lang/{km,en}/workflow.php.
- resources/views/admin.blade.php, resources/js/admin.js, admin-clinic.js, admin-data.js, admin-employees.js, admin-i18n.js and resources/css/admin.css.
- ClinicComplete.postman_collection.json, AppointmentWorkflowTest, ClinicBusinessTest, ClinicPostmanTest, EmployeeAccountTest and AdminClinic.test.mjs. The Postman check-in step requires the scheduled date. The automated collection test moves the clock forward.

### Historical notes


## 2027-01-02 — Admin dashboard phase 01

### Done

The dashboard shows today's schedule, pending bookings and change requests, appointment search, separate pagination, daily activity and posted payments, and low stock. Finance totals require finance read access. Dentist dashboard queries and check-in are limited to assigned visits. Existing permissions remain in place.

Check-in sets checked_in_at once for a confirmed visit today with no pending change. It keeps the slot reserved and blocks subsequent change requests. Completion still uses the existing workflow.

Changed files under dinist_system/

- app/ClinicOperations.php, app/AppointmentWorkflow.php, app/Http/Controllers/AppointmentController.php, routes/web.php
- database/migrations/2027_01_02_000001_add_check_in_to_clinic_appointments.php
- resources/js/admin-clinic.js, resources/js/admin-i18n.js, resources/css/admin.css
- lang/en/dashboard.php, lang/km/dashboard.php
- tests/Feature/ClinicBusinessTest.php, tests/Unit/AdminClinic.test.mjs

No installation or environment changes. Both builds passed. From dinist_system run `php vendor/bin/phpunit` (114 tests, 804 assertions), `node --test tests/Unit/*.mjs` (18 tests), `npm run build` and `npm --prefix telegram_mini_app_appointment run build`.

### In progress

Docker socket access was denied. Only isolated SQLite has been tested. On the intended local database run `php artisan migrate --no-interaction` before opening the dashboard. Verify the Khmer and English layouts at phone and desktop sizes, search, approve a booking for today, record arrival once, then complete it. Disable finance read for a test account and verify that both payment metrics disappear. Live Telegram verification remains open.

### Next

Review authentication and permissions, including the default grants for dentists and receptionists, staff overrides, appointment actions and patient API field exposure. Await approval before changing access defaults.


## Milestone 1 — implemented, awaiting live Telegram verification

### Done

- React is the only patient UI at `/mini-app`. Removed the Blade patient view, legacy script, styles and build flag. Build the React project before Laravel tests and deployment.
- Verified browser login with `123456` and booking options against the isolated local SQLite preview. Signed Telegram requests continue to use the authenticated patient API. No new packages, environment changes or migrations.

- Connected the React Mini App to signed Telegram activation, options, available slots, appointments, and cancellation and reschedule requests. Removed the demo login and static patient records.
- Added authenticated profile view and contact updates, treatment history, and invoice balances. Patient-facing records are scoped to the verified Telegram identity. The appointment response excludes staff-only fields.
- Staff approval is the confirmation step. The existing notification outbox, visit completion, invoicing, and payment entry are used end to end. The React app displays pending and confirmed statuses.
- All 106 PHP tests and 13 JavaScript tests passed. Both Vite builds and React lint passed. The full-flow test uses a simulated Telegram API response, and verifies cross-patient isolation and reschedule and cancellation handling.
- A disposable Docker MySQL test verified that two concurrent booking requests for the same slot produced one booking and one rejection. With the React flag enabled, Laravel served the React entry and its JavaScript on the same origin.

### In progress

- Live Telegram verification is blocked. The local clinic reports no configured bot token, and a registered public HTTPS test Mini App URL is needed. Verify activation, booking, approval notification, and the treatment and invoice screens from a real Telegram client before cutover.
- Next, verify a signed Telegram launch against the React build using a test bot and fictional records.
- npm reported one high and one critical audit finding in the React install. Review before release.

### Changes and how to test

- Backend changes are in `routes/web.php`, `config/services.php`, `bootstrap/app.php`, `app/PatientPortal.php`, the appointment workflow and controllers, patient HTTP requests, middleware, resources, `TelegramIdentity`, `ClinicOperations`, and `lang/{km,en}/patient.php`.
- Frontend changes are inside `dinist_system/telegram_mini_app_appointment/`. The approved `react-i18next` and `i18next` dependencies are locked in npm. Vite outputs to `dinist_system/public/mini-app`. The generated output is gitignored.
- Feature coverage was added to `tests/Feature/ClinicBusinessTest.php`. There are no new migrations or edits to local environment files.
- From the repository root, use the Milestone 0 test and install commands below. For React lint, run `npm --prefix dinist_system/telegram_mini_app_appointment run lint`. For live notification verification with a configured test bot, run `php artisan clinic:notifications` in the test Laravel environment after staff approval.
- The production scheduler and queue remain planned for Milestone 4. Milestone 2 requires approval of its plan before changes.

## Milestone 0 — baseline

## Done

- Milestone 0 baseline verified on December 26, 2026. Docker Laravel and MySQL are running. MySQL migration check found zero pending migrations.
- The Docker PHP suite passed all 105 tests with 672 assertions. All 13 JavaScript unit tests passed. The Laravel Vite build passed on the host and in Docker, and the nested React app build passed on the host.
- Laravel returned HTTP 200 for the health, sign-in, and current Mini App routes when checked inside Docker.
- Added an opt-in local clinic demo seeder. Two runs against a disposable SQLite database produced three staff accounts, one patient, two services, five working-hour entries, and one invoice without duplicates.

## In progress

- The Docker Node install reported two high and three critical npm audit findings. Review before release. The Laravel build also warned that optional optimized font fallbacks were unavailable.
- Initial Docker PHP tests used the local MySQL database because Docker's database values took precedence over PHPUnit's SQLite defaults. The reschedule format assertion failed with seconds included. Refresh-database tests may have reset the local MySQL tables. A later check found zero users and patients. Pre-run counts and any recovery source are unknown.

## Next

- Complete the live Telegram acceptance test described under Milestone 1.
- The separate sign-in redesign and loading and error UI proposal awaits approval.

## Decisions

- PHPUnit sets the test database explicitly in both environment and server variables. The feature test base class checks the resolved database configuration before refresh traits run.
- The demo seeder is local/testing only and runs explicitly. It preserves an existing super admin. It was verified in a disposable database; the running MySQL database was not demo-seeded.
- No new dependencies, migrations, or environment file edits.

## Reproduce the baseline

Run from the repository root with the existing Laravel installation:

```sh
docker compose -f docker/compose.yaml up -d --wait
docker compose -f docker/compose.yaml exec -T app php artisan migrate --no-interaction
docker compose -f docker/compose.yaml exec -T app php artisan test --compact
node --test dinist_system/tests/Unit/*.test.mjs
docker compose -f docker/compose.yaml run --rm node
npm --prefix dinist_system/telegram_mini_app_appointment ci
npm --prefix dinist_system/telegram_mini_app_appointment run build
```

To populate an explicitly selected local demo database, run `php artisan db:seed --class=ClinicDemoSeeder --no-interaction` inside its Laravel environment. Demo sign-in addresses are `admin@clinic-demo.test`, `dentist@clinic-demo.test`, and `receptionist@clinic-demo.test`. The local-only password is defined in the seeder.
