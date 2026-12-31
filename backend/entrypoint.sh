#!/bin/sh
set -e

# SQLite3 is the only data store. Make sure the folder that holds the database
# file exists (SQLITE_PATH defaults to /app/db.sqlite3 inside the container).
if [ -n "${SQLITE_PATH:-}" ]; then
  mkdir -p "$(dirname "$SQLITE_PATH")"
fi

python manage.py migrate --noinput
python manage.py collectstatic --noinput

if [ "${SEED_SUPERADMIN:-0}" = "1" ]; then
  python manage.py seed_database || true
fi

exec gunicorn edusphere.wsgi:application --bind 0.0.0.0:8000 --workers "${GUNICORN_WORKERS:-3}" --timeout 60
