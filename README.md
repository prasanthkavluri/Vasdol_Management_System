# Vasdol EduSphere — School Management System

Multi-tenant school ERP with role-based portals (Super Admin, School Admin, Principal, Teacher, HOD, Accountant, Student, Parent, Driver), led by **smart school-bus transport**: QR-coded student ID cards, driver boarding/drop-off scans with a validation engine, absence detection, simulated GPS map, and parent/teacher alerts.

> **Data storage:** all school data (students, teachers, users, classes, subjects, attendance, exams, marks, results, fees, homework, timetable, transport, notifications, announcements, leave requests and other modules) is stored in the database through the Django API. Local work uses the **SQLite3 file `backend/db.sqlite3`**. Production uses **PostgreSQL** when `DATABASE_URL` is set (required on Render, where the filesystem is temporary). The React frontend keeps no ERP data in the browser; only the login tokens (`edusphere-token`) and the signed-in user summary are kept in `localStorage`.
> External services (Razorpay, FCM push, SMS, Maps/GPS, server-side QR verification) are **not connected** and are labelled as simulated where they appear.

---

## 1. Architecture

```
React 19 + Vite + Tailwind + Zustand  ──/api──▶  Django 5.1 + DRF (JWT)  ──ORM──▶  SQLite3 `backend/db.sqlite3`
(src/)                                          (backend/)                          (40 tables)
```

- **Frontend (`src/`)**: the existing UI and store. `src/lib/api.ts` calls the API; `src/store/auth.ts` signs in through `/api/auth/login/` and loads the workspace from `/api/app/bootstrap/`; `src/store/erp.ts` updates the screen and saves each change to the API through a queued writer. If a save fails, the app shows an error toast and reloads the data from SQLite. The interface uses CSS 3D tilt cards, floating orbs, a rotating 3D cube and page entrance animations.
- **Backend (`backend/`)**: Django REST API with JWT auth and role-based access. School data endpoints are under `/api/app/`.
- **Database**: `DATABASE_URL` (PostgreSQL) in production; otherwise SQLite3 at `backend/db.sqlite3` (path from `SQLITE_PATH`). `core_genericrecord` stores the long-tail modules (hostel, library, placements, etc.) as JSON rows; all requested areas have their own relational tables.

### API endpoints used by the frontend (prefix `/api/`)

| Method | Path | Purpose |
|---|---|---|
| POST | `auth/login/`, `auth/refresh/` | JWT issue / refresh |
| GET | `app/bootstrap/` | signed-in user, school, students, teachers, users, transport and module records (role-filtered) |
| GET/POST | `app/students/` | list one student / admit a student |
| GET/PATCH/PUT/DELETE | `app/students/<studentId>/` | student record (students may PATCH their own phone, email, address) |
| GET/POST | `app/users/` | accounts (role-controlled creation) |
| GET/PATCH/PUT/DELETE | `app/users/<id>/` | account, profile, parent-child and driver-bus links |
| GET/POST | `app/teachers/`, `app/departments/` | staff masters (plus `/<id>/`) |
| POST / GET | `app/schools/`, `app/schools/list/` | super admin provisions a school with its admin login |
| GET/PATCH | `app/schools/<id>/` | school profile, status, plan, renewal, verify |
| GET/POST/PATCH | `app/buses/<busId>/`, `app/routes/<routeId>/` | transport masters |
| GET/POST/PATCH | `app/drivers/` + `/<id>/` | drivers |
| POST/PATCH | `app/fees/`, `app/fees/<transactionId>/` | fee payment / refund |
| GET/POST | `app/notifications/`, `app/notifications/read-all/`, `app/notifications/<id>/` | in-app notifications |
| GET/POST/PATCH/DELETE | `app/records/<collection>/[<id>/]` | module records: classes, subjects, attendanceSessions, examSchedule, marks, results, feeStructures, assignments, timetable, announcements, leaveRequests, studentLeaves, drivers and all generic modules (upsert on POST) |

### Database tables (40)

Relational tables for the requested areas: `core_college` (schools), `core_user` (accounts for all roles), `core_teacher`, `core_student`, `core_parentlink`, `core_department`, `core_classsection`, `core_subject`, `core_attendance`, `core_examination`, `core_mark`, `core_examresult`, `core_feestructure`, `core_feetransaction`, `core_assignment`, `core_timetableentry`, `core_bus`, `core_route`, `core_routestop`, `core_trip`, `core_studenttransportassignment`, `core_transportattendance`, `core_scanrecord`, `core_driver`, `core_notification`, `core_announcement`, `core_leaverequest`, `core_auditlog`, `core_genericrecord`, plus Django `auth_*`, `admin`, `sessions`, `token_blacklist` and `django_migrations` tables. Full DDL: `backend/sql/02_schema.sql`.

---

## 2. Local setup (SQLite3 + Django + React)

Requirements: Node 20+, Python 3.12+. No database server is needed.

### 2.1 Database file

The local database is one SQLite3 file, `backend/db.sqlite3`. Django creates it automatically on the first `migrate`; you do not create a server, user or password. To use another path, set `SQLITE_PATH` in `backend/.env` (default `db.sqlite3`, relative to `backend/`). See `backend/sql/01_create_database.sql`.

If `DATABASE_URL` is set, Django connects to PostgreSQL instead and `SQLITE_PATH` is not used. Keep `DATABASE_URL` empty in local `backend/.env`.

### 2.2 Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env               # then edit .env
```

Set in `backend/.env`: `DJANGO_SECRET_KEY` (long random string), `SQLITE_PATH=db.sqlite3`, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173`. The file is gitignored; do not commit real secrets.

```bash
python manage.py migrate           # creates/updates all tables in db.sqlite3; never drops data
python manage.py seed_database     # creates the Super Admin (SEED_SUPERADMIN_EMAIL / _PASSWORD, or a prompt)
python manage.py runserver 127.0.0.1:8000
```

Optional SQL reference (same schema, no drops): `backend/sql/02_schema.sql`. Apply it only on a new empty SQLite file, then still run `python manage.py migrate` so Django's migration table stays in sync. Do not delete `db.sqlite3` or drop tables on a database that holds real data. Back up the file by copying it while the server is stopped.

### 2.3 Frontend

```bash
npm install
npm run dev        # http://127.0.0.1:5173  (dev server proxies /api to http://127.0.0.1:8000)
npm run build      # type-check + production bundle into dist/
npm run preview    # http://127.0.0.1:4173  (also proxies /api)
```

Optional `.env` in the project root: `VITE_DEV_API_TARGET=http://127.0.0.1:8000` (dev/preview proxy target) and `VITE_API_BASE_URL=/api` (default; set an absolute URL such as `https://api.example.com/api` when the API is on another domain in production).

### 2.4 Sign in

- **Super Admin**: created with `python manage.py seed_database`. The password comes from `SEED_SUPERADMIN_PASSWORD` or a hidden prompt; there is no default password in the code. The local `backend/db.sqlite3` already holds the existing Super Admin account. Run `python manage.py seed_database --check` to list Super Admin accounts.
- The Super Admin creates each school and its admin login from the platform console.
- School admins create principal, teacher, HOD, accountant, student, parent and driver accounts. Each role sees only its own data.

---

## 3. Deployment

### 3.1 Render (backend + frontend)

Render web services use a temporary filesystem. A SQLite file saved there is deleted on every deploy or restart, and a new empty database has no users. That is why login works on localhost but returns 401 on Render. Use Render PostgreSQL for production data.

1. **Database**: in Render, create a PostgreSQL instance in the same region as the backend and copy its **Internal Database URL**.
2. **Backend service** (`vasdol-management-system`, root directory `backend/`):
   - Build command: `pip install -r requirements.txt`
   - Start command:
     `python manage.py migrate --noinput && python manage.py collectstatic --noinput && python manage.py seed_database --if-configured && gunicorn edusphere.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 60`
   - Environment variables:
     - `DATABASE_URL` = the PostgreSQL Internal Database URL (this switches Django from SQLite to PostgreSQL)
     - `DJANGO_SECRET_KEY` = long random string (keep it stable; a new value logs everyone out)
     - `DJANGO_DEBUG=False`
     - `DJANGO_ALLOWED_HOSTS=vasdol-management-system.onrender.com` (`RENDER_EXTERNAL_HOSTNAME` is added automatically)
     - `CORS_ALLOWED_ORIGINS=https://vasdol-management-system-1.onrender.com`
     - `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD` = Super Admin login for the first start (optional later; the command never resets an existing password)
   - `migrate` only adds or updates tables; it never drops tables or deletes rows. Do not run `flush` and do not delete the database.
   - No Render Shell is needed: the start command creates the Super Admin from the environment variables on the first deploy.
   - If the log shows `WARNING: Render has a temporary filesystem and DATABASE_URL is not set`, the variable is missing.
3. **Frontend service** (`vasdol-management-system-1`, static site):
   - Build command: `npm ci && npm run build`, publish directory `dist`
   - Environment variable: `VITE_API_BASE_URL=https://vasdol-management-system.onrender.com/api` (production builds also fall back to this URL when the variable is empty)
4. **Check the Super Admin**: the Render log shows `Super Admin created: <email>` on the first start and `Super Admin already exists: <email>` after that. Test the API with:
   `curl -X POST https://vasdol-management-system.onrender.com/api/auth/login/ -H "Content-Type: application/json" -d '{"email":"<email>","password":"<password>"}'`
   A working login returns `access` and `refresh`. A 401 means the account is not in the production database.

### 3.2 Move existing local data (SQLite → PostgreSQL)

Run this once from the local machine. It adds rows and deletes nothing.

```bash
cd backend
# 1. Export all school data and users (password hashes included) from local SQLite
#    PYTHONUTF8=1 stops a Windows encoding error on the export.
PYTHONUTF8=1 .venv\Scripts\python.exe manage.py dumpdata core --indent 2 -o core_data.json
#    PowerShell: $env:PYTHONUTF8="1"; .venv\Scripts\python.exe manage.py dumpdata core --indent 2 -o core_data.json
# 2. Point this shell at the production PostgreSQL database
#    Use the Render External Database URL (the internal URL works only inside Render).
export DATABASE_URL="postgres://..."        # PowerShell: $env:DATABASE_URL="postgres://..."
.venv\Scripts\python.exe manage.py migrate --noinput
.venv\Scripts\python.exe manage.py loaddata core_data.json
# 3. Verify, then delete the export (it holds password hashes; never commit it)
.venv\Scripts\python.exe manage.py seed_database --check
rm core_data.json
```

`loaddata` stops with an error if a row with the same key already exists; it does not overwrite data.

### 3.3 Docker / bare metal

1. **SQLite3**: keep `db.sqlite3` on a persistent disk (Docker volume `sqlite_data`, mounted at `/data`, `SQLITE_PATH=/data/db.sqlite3`). Take backups by copying the file while the API is stopped. A managed PostgreSQL with `DATABASE_URL` is recommended for real production.
2. **Backend** (Docker or bare metal):
   - Docker: `docker compose up --build -d` — Redis + Daphne ASGI API + Celery worker/beat, with the SQLite file on the `sqlite_data` volume. Set `DJANGO_SECRET_KEY`, `CORS_ALLOWED_ORIGINS`, `SEED_SUPERADMIN=1`, `SEED_SUPERADMIN_EMAIL` and `SEED_SUPERADMIN_PASSWORD` in the shell or a `.env` next to `docker-compose.yml`. The entrypoint runs `migrate` and `collectstatic`, runs `seed_database --if-configured` when `SEED_SUPERADMIN=1`, then starts Gunicorn.
   - Bare metal: `python manage.py migrate && python manage.py collectstatic --noinput`, then `gunicorn edusphere.wsgi:application --bind 0.0.0.0:8000` (or Daphne for WebSockets).
   - Production `.env`: `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS=api.yourdomain.com`, `CORS_ALLOWED_ORIGINS=https://yourdomain.com`, `DJANGO_SECURE_SSL_REDIRECT=True` behind HTTPS, `SQLITE_PATH=/data/db.sqlite3` or `DATABASE_URL`.
3. **Frontend**: `npm run build`, serve `dist/` with Nginx or any static host. Proxy `/api/` on the same domain to the Django API (no CORS needed), or set `VITE_API_BASE_URL=https://api.yourdomain.com/api` at build time and add your frontend origin to `CORS_ALLOWED_ORIGINS`.
4. **Optional services**: Redis for WebSockets/Celery; set `RAZORPAY_*`, `FCM_*`, `SMS_*` keys only when those channels are needed.

### Environment variables (`backend/.env.example`)

`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_SECURE_SSL_REDIRECT`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `DATABASE_URL`, `DB_SSLMODE`, `DB_CONN_MAX_AGE`, `SQLITE_PATH`, `SEED_SUPERADMIN`, `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD`, `SEED_SUPERADMIN_NAME`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `QR_SIGNING_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FCM_CREDENTIALS_FILE`, `FCM_PROJECT_ID`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`, `DEFAULT_FROM_EMAIL`, `MAPBOX_ACCESS_TOKEN`, `GOOGLE_MAPS_API_KEY`.

Frontend (optional): `VITE_API_BASE_URL`, `VITE_DEV_API_TARGET`.

Never commit real keys; `.gitignore` excludes `.env` and `backend/.env`.

---

## 4. What is real and what is simulated

| Capability | Status |
|---|---|
| Data storage | SQLite3 file `backend/db.sqlite3` via Django ORM; browser stores only login tokens |
| Auth | Django JWT (`/api/auth/login/`), hashed passwords, role-based access, tenant filters |
| QR scan / transport | Validation engine runs in the browser store then saves trips, scans and attendance to SQLite; camera uses `html5-qrcode` |
| GPS / live map | Simulated SVG feed |
| Parent push / SMS / email | Simulated delivery chips; no gateway connected |
| Payments | Fee ledger stored in SQLite; no payment gateway is called |
| AI study assistant | Rule-based demo |

---

## 5. Backend tests

```bash
cd backend
.venv\Scripts\python.exe manage.py test apps.core
.venv\Scripts\python.exe scripts\api_smoke.py    # 50-check API smoke script against a test school
```
