#!/bin/sh
set -e

# Ensure the folder of the SQLite file exists (SQLITE_PATH defaults to
# /app/db.sqlite3 inside the container). With DATABASE_URL set, PostgreSQL is used.
if [ -n "${SQLITE_PATH:-}" ]; then
  mkdir -p "$(dirname "$SQLITE_PATH")"
fi

python manage.py migrate --noinput
python manage.py collectstatic --noinput

if [ "${SEED_SUPERADMIN:-0}" = "1" ]; then
  python manage.py seed_database --if-configured
fi

exec gunicorn edusphere.wsgi:application --bind 0.0.0.0:8000 --workers "${GUNICORN_WORKERS:-3}" --timeout 60
