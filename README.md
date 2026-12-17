# Meeza POS

Phase 1 migration of the Arabic React point-of-sale UI to Laravel 12 and MySQL. This repository contains code only. It is not a copy of the original data or credentials.

Available: login with Laravel sessions, required first-use password changes, personal profile, selected settings, read-only branch stock and barcode printing, sale, suspended sales and returns. Sales and returns own their transactions; prices and branch identity are determined by the server. Purchases and supplier payments have transaction services, but no connected screen in Phase 1.

Not yet live: staff and branch management UI, inventory editing, purchasing UI, reporting, expenses, treasury, archive, database backups or restore. No legacy database was imported. Importing old accounts requires verified mapping, one-time reset credentials, and never copying plaintext password columns. Legacy stock was a single total; allocate it to branches as a separate migration decision.

## Local development

Requirements: PHP 8.2+ with PDO MySQL, Composer, Node.js 22, MySQL 8, and a new database. `cp .env.example .env`, set `DB_*`, `composer install`, `php artisan key:generate`, `php artisan migrate --seed`, `npm ci`, `npm run build`, then `php artisan serve`. `MEEZA_BOOTSTRAP_USERNAME=your-owner-name php artisan meeza:bootstrap-owner` prompts for a temporary password and refuses to add another owner to an existing user database. Add test inventory to the database only in a separate development environment. Never seed a production demo user.

Run `php artisan test`. For the MySQL variant run with `DB_CONNECTION=mysql` and `DB_*` pointing only at a disposable test database, since test migrations reset the selected database.

## Hosting

Deploy the Dockerfile as a Render Free web service if appropriate for evaluation. Free plans can sleep and may throttle; do not treat this as an always-on production POS. Connect a dedicated external MySQL-compatible database using TLS and the provider's CA, with `DB_*` configured in the hosting dashboard. Use `APP_DEBUG=false`, `APP_ENV=production`, `SESSION_SECURE_COOKIE=true`, `SESSION_DRIVER=database`, `CACHE_STORE=database`, `LOG_CHANNEL=stderr`, and a persistent Laravel `APP_KEY` or generated `APP_KEY_SEED`. No credentials belong in Git. Seed and migrate on startup. If provisioning via `MEEZA_BOOTSTRAP_PASSWORD`, remove that variable immediately after the owner is created, and change the first-use password. Back up the database before later migrations.


### Railway option

`railway.json` uses the same Dockerfile and `/up` health check; PHP listens on Railway's `PORT`. On Railway use the Free plan only if it allows access to the external MySQL TLS endpoint. Set `APP_URL` to the public URL, or let the entrypoint use `RAILWAY_PUBLIC_DOMAIN`. Never upgrade the plan to work around free limits. Use only a dedicated database and never provision a replica owner in an existing user database.
