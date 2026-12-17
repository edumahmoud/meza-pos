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
sed -i 's/^Listen 80$/Listen 10000/' /etc/apache2/ports.conf
php artisan migrate --force
php artisan db:seed --force
if [ -n "${MEEZA_BOOTSTRAP_USERNAME:-}" ] && [ -n "${MEEZA_BOOTSTRAP_PASSWORD:-}" ]; then
  php artisan meeza:bootstrap-owner
fi
unset MEEZA_BOOTSTRAP_PASSWORD
exec apache2-foreground
