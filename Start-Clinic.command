#!/bin/zsh
set -eu
cd "${0:A:h}/dinist_system"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export APP_ENV=local APP_DEBUG=false APP_URL=http://dinist.localhost:8017
export DB_CONNECTION=sqlite DB_URL='' DB_DATABASE="$PWD/storage/app/private/clinic-local-demo.sqlite"
export SESSION_COOKIE=dinist_demo_session SESSION_DOMAIN=null CACHE_PREFIX=dinist_demo_ DINIST_LOCAL_DEMO=false
export SESSION_DRIVER=file SESSION_SECURE_COOKIE=false CACHE_STORE=file MAIL_MAILER=log
mkdir -p storage/app/private
if [[ ! -e "$DB_DATABASE" ]]; then
  touch "$DB_DATABASE"
fi
php artisan migrate --no-interaction
php artisan db:seed --class=ClinicDemoSeeder --no-interaction
if [[ "${1:-}" == "--check" ]]; then exit 0; fi
if lsof -nP -iTCP:8017 -sTCP:LISTEN >/dev/null; then
  echo 'Port 8017 is already in use. Check http://dinist.localhost:8017/login'
  exit 1
fi
echo "Keep this window open. Press Control+C to stop."
( for i in {1..20}; do
    if curl --resolve dinist.localhost:8017:127.0.0.1 -fsS --max-time 2 "$APP_URL/login" >/dev/null 2>&1; then
      open "$APP_URL/login"
      break
    fi
    sleep 1
  done ) &
exec php artisan serve --host=127.0.0.1 --port=8017 --no-reload --tries=1 --no-interaction
