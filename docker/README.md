# Laravel Docker (local development)

This folder runs only `dinist_system` using PHP 8.4, Apache, Composer, MySQL 8.4, and an optional Node 22 asset builder. Start Docker Desktop first. All commands below run from `docker/`, alongside `dinist_system/`.

## First run

```sh
cd docker
docker compose build app
```

Keep the existing Laravel `.env` and APP_KEY. Only if `../dinist_system/.env` does not exist, create it and generate a key:

```sh
cp ../dinist_system/.env.example ../dinist_system/.env
docker compose run --rm --no-deps app composer install --no-interaction --prefer-dist
docker compose run --rm --no-deps app php artisan key:generate --no-interaction
```

If `.env` already exists, install dependencies without generating a new key:

```sh
docker compose run --rm --no-deps app composer install --no-interaction --prefer-dist
```

## MySQL connection

Docker creates the `dinist_system` database and a dedicated `dinist_user` account on the first startup. The default local development password is `dinist_local_password`. Inside Docker, Laravel connects to `mysql:3306`. A host database client connects to `127.0.0.1:3317` with the same database and account.

The app service supplies the database settings as environment variables, matching Laravel's `.env.example`. To customize them, put `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, and optionally `MYSQL_PORT` in a local `docker/.env` file, or export them in your shell. These credentials are for local development. MySQL initialization settings apply only to a new data volume; changing them later does not change an existing MySQL account or database.

The old SQLite file is preserved. Its records are not automatically transferred to MySQL. SQLite remains available for the existing in-memory PHPUnit tests.

Apply the project's existing migrations, build Laravel's assets, and start Apache:

```sh
docker compose up -d --wait mysql
docker compose run --rm app php artisan config:clear --no-interaction
docker compose run --rm app php artisan migrate --no-interaction
docker compose run --rm node
docker compose up -d app
docker compose ps
```

Open http://dinist-docker.localhost:8018 or http://dinist-docker.localhost:8018/admin. Health check: http://dinist-docker.localhost:8018/up.

The migration command creates the tables defined by the existing Laravel migrations in MySQL. No new migrations, columns, seed data, or SQL files are added.

## Daily commands

```sh
# Start / stop; MySQL data remains in its named volume.
docker compose up -d
docker compose down

# Inspect logs or run Laravel commands.
docker compose logs -f app
docker compose exec app php artisan route:list --no-interaction
docker compose exec app php artisan test --compact

# Rebuild Laravel's CSS/JS after editing assets.
docker compose run --rm node

# Rebuild PHP infrastructure after changing the Dockerfile.
docker compose up -d --build app
```

## Live development

After first-run setup, start Laravel, MySQL, and both live development servers from the repository root:

```sh
docker compose -f docker/compose.yaml up -d
```

- [Laravel and staff admin](http://dinist-docker.localhost:8018/admin) use Vite on port 5217. Saving Blade and Laravel translations reloads the page. CSS and JavaScript changes are served by Vite.
- [React Mini App preview](http://dinist-docker.localhost:5218/) uses React Fast Refresh. Its `/clinic/telegram/*` requests are forwarded to the Laravel service. Patient API requests still require valid signed Telegram launch data.
- Use `docker compose logs -f vite react` from `docker/` to check when both servers are ready. The React service installs its locked dependencies automatically on first start and after a lockfile change. Restart the React service if the lockfile changes while it is running.

Stop any host Vite servers before starting Docker live development so the ports and Laravel's `public/hot` file have one owner. Stop the development servers with `docker compose stop vite react` from `docker/`. Laravel removes its hot file on normal Vite shutdown and resumes serving the last production build. After stopping Laravel Vite, use `docker compose run --rm node` to prepare production assets.

To use another HTTP port:

```sh
LARAVEL_PORT=8080 docker compose up -d app
```

Use the matching `APP_URL` in Laravel's `.env` if changing ports. Apache listens only on host loopback. This is a local development setup; the source and `.env` are mounted at runtime and are not copied into the image. Startup adjusts ownership only for storage, bootstrap cache, so Apache can write them. Composer and asset commands write their normal generated files into the Laravel project. The named Node volume keeps Linux Node dependencies separate from host dependencies.

## MySQL commands and SQL

Open the MySQL client (enter the local development password when prompted):

```sh
docker compose exec mysql mysql -u dinist_user -p dinist_system
```

Then inspect the database:

```sql
SHOW DATABASES;
USE dinist_system;
SHOW TABLES;
```

The equivalent database creation SQL is shown below for reference; Docker already creates it on first initialization:

```sql
CREATE DATABASE IF NOT EXISTS dinist_system CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Do not use `docker compose down -v` unless you intend to delete the stored MySQL data. For running Laravel directly on the host instead of Docker, use `DB_HOST=127.0.0.1` and `DB_PORT=3317` in Laravel's `.env`.
