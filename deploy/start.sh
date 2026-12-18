#!/bin/sh
set -eu
# Render's generated value is a persistent seed, not a Laravel formatted key.
if [ -z "${APP_KEY:-}" ]; then
  test "${#APP_KEY_SEED}" -ge 32
  APP_KEY="base64:$(printf '%s' "$APP_KEY_SEED" | openssl dgst -sha256 -binary | base64 -w0)"
  export APP_KEY
fi
unset APP_KEY_SEED
if [ "${DB_CONNECTION:-}" != mysql ]; then echo 'MySQL is required for the hosted service.' >&2; exit 1; fi
if [ "${APP_ENV:-}" = production ] && [ -z "${MYSQL_ATTR_SSL_CA:-}" ]; then echo 'A TLS CA is required for hosted MySQL.' >&2; exit 1; fi
port="${PORT:-10000}"
case "$port" in ''|*[!0-9]*) echo 'Invalid service port.' >&2; exit 1;; esac
if [ "$port" -lt 1 ] || [ "$port" -gt 65535 ]; then echo 'Invalid service port.' >&2; exit 1; fi
sed -i "s/^Listen 80$/Listen $port/" /etc/apache2/ports.conf
sed -i "s/^<VirtualHost \*:10000>$/<VirtualHost *:$port>/" /etc/apache2/sites-available/000-default.conf
if [ -z "${APP_URL:-}" ] && [ -n "${RAILWAY_PUBLIC_DOMAIN:-}" ]; then
  APP_URL="https://$RAILWAY_PUBLIC_DOMAIN"
  export APP_URL
fi
php artisan migrate --force
php artisan db:seed --force
# Cache config, routes and views once per boot so each request skips discovery and Blade compilation.
php artisan config:cache >/dev/null 2>&1 || php artisan config:clear
php artisan route:cache  >/dev/null 2>&1 || php artisan route:clear
php artisan view:cache   >/dev/null 2>&1 || php artisan view:clear
if [ -n "${MEEZA_BOOTSTRAP_USERNAME:-}" ] && [ -n "${MEEZA_BOOTSTRAP_PASSWORD:-}" ]; then
  php artisan meeza:bootstrap-owner
fi
unset MEEZA_BOOTSTRAP_PASSWORD
if [ -n "${MEEZA_RESET_PASSWORD:-}" ]; then
  php artisan meeza:reset-owner
fi
exec apache2-foreground
