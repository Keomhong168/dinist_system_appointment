#!/bin/sh
set -eu

# Prepare only Laravel's writable paths when starting Apache.
if [ "${1:-}" = "apache2-foreground" ]; then
    if [ ! -f vendor/autoload.php ] || [ ! -f .env ]; then
        echo "Laravel setup is incomplete. Follow the sibling docker/README.md before starting Apache." >&2
        exit 1
    fi

    mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
    chown -R www-data:www-data storage bootstrap/cache
fi

# Preserve the official PHP image's command handling and signal delivery.
exec docker-php-entrypoint "$@"
