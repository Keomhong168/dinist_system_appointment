Run locally with Docker
Start Docker Desktop. From the project root, run:

cd docker
docker compose build app
docker compose run --rm --no-deps app composer install --no-interaction
docker compose up -d --wait mysql
docker compose run --rm app php artisan config:clear --no-interaction
docker compose run --rm app php artisan migrate --no-interaction
docker compose run --rm node
docker compose up -d --wait app

==========================================================================================

The development .env is already configured for Docker MySQL and has an app key. On a fresh local database, create the first staff account:
    docker compose exec app php artisan employees:create-super-admin \
    --email=admin@example.test --no-interaction

