# Local development with Docker

## 1. First setup after cloning

Open Docker Desktop and open a terminal in the cloned repository root. Run all the commands below from that folder. Docker provides PHP, Composer, MySQL, and both Vite development servers.

### Start with a fresh database

Create the Laravel environment file if it does not exist, then install the PHP dependencies:

```sh
test -f dinist_system/.env || cp dinist_system/.env.example dinist_system/.env
docker compose -f docker/compose.yaml build app
docker compose -f docker/compose.yaml run --rm --no-deps app composer install --no-interaction --prefer-dist
```

Run the following command only if your Laravel environment file is new and has no application key:

```sh
docker compose -f docker/compose.yaml run --rm --no-deps app php artisan key:generate --no-interaction
```

Start MySQL, create the tables, and start the development stack:

```sh
docker compose -f docker/compose.yaml up -d --wait mysql
docker compose -f docker/compose.yaml run --rm app php artisan migrate --no-interaction
docker compose -f docker/compose.yaml up -d
```

### Move an existing local database

Skip the fresh database steps if you want to continue with your existing records. On the original computer, export MySQL while its container is running:

```sh
docker compose -f docker/compose.yaml exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --single-transaction --no-tablespaces --set-gtid-purged=OFF -u "$MYSQL_USER" "$MYSQL_DATABASE"' \
  > ../dinist-backup.sql
```

Transfer the backup and the original `dinist_system/.env` privately to the new computer. Put the backup one folder above the cloned repository and the environment file in `dinist_system/`. Preserve the original `APP_KEY` so Laravel can still read encrypted settings and validate existing access codes. Keep both files out of Git.

On the new computer, restore into a **new, empty local MySQL volume** before running migrations:

```sh
docker compose -f docker/compose.yaml build app
docker compose -f docker/compose.yaml run --rm --no-deps app composer install --no-interaction --prefer-dist
docker compose -f docker/compose.yaml up -d --wait mysql
docker compose -f docker/compose.yaml exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"' \
  < ../dinist-backup.sql
docker compose -f docker/compose.yaml run --rm app php artisan migrate --no-interaction
docker compose -f docker/compose.yaml up -d
```

## 2. Daily use, shutdown, and restart

With Docker Desktop running, start all four services from the repository root:

```sh
docker compose -f docker/compose.yaml up -d
```

The first start installs the Node dependencies for both dev servers. To check when they are ready, watch their logs and press **Ctrl+C** to stop watching:

```sh
docker compose -f docker/compose.yaml logs -f vite react
```

- [Laravel staff admin](http://localhost:8000/admin) reloads after Blade changes and updates CSS and JavaScript through Vite.
- [React Mini App preview](http://localhost:5174/) updates after React edits. It proxies the same Laravel patient APIs as the built app.

Save edits and leave the containers running while you work. When you finish, stop the stack:

```sh
docker compose -f docker/compose.yaml stop
```

The next time you work, open Docker Desktop and run the same `up -d` command. Docker reuses the MySQL and dependency volumes. There is no need to reimport your database or rebuild frontend assets for ordinary edits. Run migrations if you pull new migrations from Git.

Use `stop` for normal shutdown. The `down -v` command deletes the local database volume along with the other project volumes.

### Test the Mini App without Telegram

From the repository root, run `docker compose -f docker/compose.yaml up -d`.
Build the patient UI before the first visit and after edits with `npm --prefix dinist_system/telegram_mini_app_appointment run build`.
Open [the patient page](http://localhost:8000/mini-app) in a browser.
Enter **123456**. The code is reusable after restarts.
Use fictional data only. Everyone using this local demo shares one test patient.
Demo bookings persist in the `patient_demo` SQLite volume and do not appear in the MySQL staff dashboard.

This works with the React Mini App in Laravel's local environment on localhost or 127.0.0.1.
Telegram launches with signed data still use the regular API. To disable the demo, run
`DINIST_LOCAL_DEMO=false docker compose -f docker/compose.yaml up -d app`.
Keep the flag disabled when sharing the app through a tunnel.
