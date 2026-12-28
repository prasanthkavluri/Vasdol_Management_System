# Vasdol EduSphere — School Management System

Multi-tenant school ERP with role-based portals (Super Admin, School Admin, Principal, Teacher, HOD, Accountant, Student, Parent, Driver), led by **smart school-bus transport**: QR-coded student ID cards, driver boarding/drop-off scans with a validation engine, absence detection, simulated GPS map, and parent/teacher alerts.

> **Data storage:** all school data (students, teachers, users, classes, subjects, attendance, exams, marks, results, fees, homework, timetable, transport, notifications, announcements, leave requests and other modules) is stored in **MySQL database `vasdol_school_management`** through the Django API. The React frontend keeps no ERP data in the browser; only the login tokens (`edusphere-token`) and the signed-in user summary are kept in `localStorage`.
> External services (Razorpay, FCM push, SMS, Maps/GPS, server-side QR verification) are **not connected** and are labelled as simulated where they appear.

---

## 1. Architecture

```
React 19 + Vite + Tailwind + Zustand  ──/api──▶  Django 5.1 + DRF (JWT)  ──ORM──▶  MySQL 8 `vasdol_school_management`
(src/)                                          (backend/)                          (40 tables)
```

- **Frontend (`src/`)**: the existing UI and store. `src/lib/api.ts` calls the API; `src/store/auth.ts` signs in through `/api/auth/login/` and loads the workspace from `/api/app/bootstrap/`; `src/store/erp.ts` updates the screen and saves each change to the API through a queued writer. If a save fails, the app shows an error toast and reloads the data from MySQL.
- **Backend (`backend/`)**: Django REST API with JWT auth and role-based access. School data endpoints are under `/api/app/`.
- **Database**: MySQL 8, database `vasdol_school_management`, charset `utf8mb4`. `core_genericrecord` stores the long-tail modules (hostel, library, placements, etc.) as JSON rows; all requested areas have their own relational tables.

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

## 2. Local setup (MySQL + Django + React)

Requirements: Node 20+, Python 3.12+, MySQL 8.

### 2.1 Create the database and app user

```sql
-- run as a MySQL administrator; change the password first
CREATE DATABASE IF NOT EXISTS vasdol_school_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'vasdol_app'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON vasdol_school_management.* TO 'vasdol_app'@'localhost';
FLUSH PRIVILEGES;
```

The same statements are in `backend/sql/01_create_database.sql` (with a placeholder password).

### 2.2 Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env               # then edit .env
```

Set in `backend/.env`: `DJANGO_SECRET_KEY` (long random string), `MYSQL_DATABASE=vasdol_school_management`, `MYSQL_USER=vasdol_app`, `MYSQL_PASSWORD=...`, `MYSQL_HOST=127.0.0.1`, `MYSQL_PORT=3306`, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173`. The file is gitignored; do not commit real passwords.

```bash
python manage.py migrate           # creates/updates all tables; never drops data
python manage.py seed_database     # creates the Super Admin (SEED_SUPERADMIN_EMAIL / _PASSWORD)
python manage.py runserver 127.0.0.1:8000
```

Optional SQL path (same schema, no drops): `mysql -u root -p vasdol_school_management < sql/02_schema.sql`, then still run `python manage.py migrate` so Django's migration table stays in sync. Do not run `migrate --run-syncdb` or drop tables on an existing database.

### 2.3 Frontend

```bash
npm install
npm run dev        # http://127.0.0.1:5173  (dev server proxies /api to http://127.0.0.1:8000)
npm run build      # type-check + production bundle into dist/
npm run preview    # http://127.0.0.1:4173  (also proxies /api)
```

Optional `.env` in the project root: `VITE_DEV_API_TARGET=http://127.0.0.1:8000` (dev/preview proxy target) and `VITE_API_BASE_URL=/api` (default; set an absolute URL such as `https://api.example.com/api` when the API is on another domain in production).

### 2.4 Sign in

- **Super Admin** (created by `seed_database`): `superradmin@gmail.com` / `superadmin@2003` (change it after first sign in; override with `SEED_SUPERADMIN_*` before seeding).
- The Super Admin creates each school and its admin login from the platform console.
- School admins create principal, teacher, HOD, accountant, student, parent and driver accounts. Each role sees only its own data.

---

## 3. Deployment

1. **MySQL**: create the database and user as in 2.1. Take backups with `mysqldump`.
2. **Backend** (Docker or bare metal):
   - Docker: `docker compose up --build -d` — MySQL 8 + Redis + Daphne ASGI API + Celery worker/beat. Set `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `DJANGO_SECRET_KEY`, `CORS_ALLOWED_ORIGINS` in the shell or a `.env` next to `docker-compose.yml`. The entrypoint waits for MySQL, runs `migrate` and `collectstatic`, runs `seed_database` when `SEED_SUPERADMIN=1`, then starts Gunicorn.
   - Bare metal: `python manage.py migrate && python manage.py collectstatic --noinput`, then `gunicorn edusphere.wsgi:application --bind 0.0.0.0:8000` (or Daphne for WebSockets).
   - Production `.env`: `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS=api.yourdomain.com`, `CORS_ALLOWED_ORIGINS=https://yourdomain.com`, `DJANGO_SECURE_SSL_REDIRECT=True` behind HTTPS, strong DB password, optional `MYSQL_SSL_CA`.
3. **Frontend**: `npm run build`, serve `dist/` with Nginx or any static host. Proxy `/api/` on the same domain to the Django API (no CORS needed), or set `VITE_API_BASE_URL=https://api.yourdomain.com/api` at build time and add your frontend origin to `CORS_ALLOWED_ORIGINS`.
4. **Optional services**: Redis for WebSockets/Celery; set `RAZORPAY_*`, `FCM_*`, `SMS_*` keys only when those channels are needed.

### Environment variables (`backend/.env.example`)

`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_SECURE_SSL_REDIRECT`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_POOL_MAX_AGE`, `MYSQL_POOL_HEALTH_CHECKS`, `MYSQL_CONNECT_TIMEOUT`, `MYSQL_SSL_CA`, `SEED_SUPERADMIN`, `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `QR_SIGNING_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FCM_CREDENTIALS_FILE`, `FCM_PROJECT_ID`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`, `DEFAULT_FROM_EMAIL`, `MAPBOX_ACCESS_TOKEN`, `GOOGLE_MAPS_API_KEY`.

Frontend (optional): `VITE_API_BASE_URL`, `VITE_DEV_API_TARGET`.

Never commit real keys; `.gitignore` excludes `.env` and `backend/.env`.

---

## 4. What is real and what is simulated

| Capability | Status |
|---|---|
| Data storage | MySQL `vasdol_school_management` via Django ORM; browser stores only login tokens |
| Auth | Django JWT (`/api/auth/login/`), hashed passwords, role-based access, tenant filters |
| QR scan / transport | Validation engine runs in the browser store then saves trips, scans and attendance to MySQL; camera uses `html5-qrcode` |
| GPS / live map | Simulated SVG feed |
| Parent push / SMS / email | Simulated delivery chips; no gateway connected |
| Payments | Fee ledger stored in MySQL; no payment gateway is called |
| AI study assistant | Rule-based demo |

---

## 5. Backend tests

```bash
cd backend
.venv\Scripts\python.exe manage.py test apps.core
.venv\Scripts\python.exe scripts\api_smoke.py    # 50-check API smoke script against a test school
```
