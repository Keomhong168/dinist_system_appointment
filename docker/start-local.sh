#!/bin/sh
set -eu

if [ "${DINIST_LOCAL_DEMO:-false}" = true ] && [ -f vendor/autoload.php ] && [ -f .env ]; then
    touch /demo/patient.sqlite
    php artisan migrate --database=clinic_demo --no-interaction
    php artisan db:seed --database=clinic_demo --class=ClinicDemoSeeder --no-interaction
    chown www-data:www-data /demo /demo/patient.sqlite
fi

exec laravel-entrypoint apache2-foreground
