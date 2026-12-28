#!/bin/sh
set -e

echo "Waiting for database..."
python - <<'PY'
import os, time
import MySQLdb
for i in range(30):
    try:
        MySQLdb.connect(host=os.environ.get('MYSQL_HOST', 'db'), user=os.environ.get('MYSQL_USER', 'edusphere'),
                        passwd=os.environ.get('MYSQL_PASSWORD', ''), db=os.environ.get('MYSQL_DATABASE', 'edusphere'))
        break
    except Exception:
        time.sleep(2)
else:
    raise SystemExit('Database not reachable')
PY

python manage.py migrate --noinput
python manage.py collectstatic --noinput

if [ "${SEED_SUPERADMIN:-0}" = "1" ]; then
  python manage.py seed_database || true
fi

exec gunicorn edusphere.wsgi:application --bind 0.0.0.0:8000 --workers "${GUNICORN_WORKERS:-3}" --timeout 60
