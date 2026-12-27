# Project status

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
