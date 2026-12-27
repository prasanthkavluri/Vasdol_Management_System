# EduSphere ERP

Multi-tenant Education ERP SaaS with eight role-based portals, led by **smart school-bus transport**: QR-coded student ID cards, driver boarding/drop-off scans with a strict validation engine, automatic absence detection once the pickup window closes, simulated GPS on a live map, and parent/teacher alerts.

> **Demo status:** the React app in this repository is a complete, working **client-side demo** (data in `localStorage`, sign-in `demo1234`, no network calls). The Django backend under `backend/` is the production architecture: `manage.py check`, migrations, `seed_demo` and a 28-check API smoke script pass on SQLite, but it is **not yet wired to the frontend**, and the MySQL, Redis, WebSocket and Docker paths were **not run**. External services (Razorpay, FCM push, SMS, Maps/GPS, server-side QR verification) are **not connected** and are clearly labelled as simulated wherever they appear.

---

## 1. Frontend (working demo)

Requirements: Node 20+.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check + production bundle into dist/
npm run preview    # serve dist/ on http://127.0.0.1:4173
```

### Demo sign-in

Choose a role on the login page — the matching account and password are filled automatically. Password for every demo account: **`demo1234`**.

| Portal role | Demo account | Email | Landing |
|---|---|---|---|
| Super Admin | Arjun Malhotra | owner@edusphere.io | `/app/super/overview` |
| College Admin | Dr. K. Srinivas Rao | admin@vjit.edu.in | `/app/admin/overview` |
| Teacher | Ananya Sharma | ananya.sharma@vjit.edu.in | `/app/teacher/overview` |
| Student | Rahul Kumar (STU1025) | rahul.kumar@vjit.edu.in | `/app/student/overview` |
| Parent | Suresh Kumar (Rahul & Aarav) | suresh.kumar@gmail.com | `/app/parent/overview` |
| Driver | Ravi Kumar (BUS-04) | ravi.kumar@vjit.edu.in | `/app/driver/overview` |
| HOD | Dr. Meera Nair (CSE) | meera.nair@vjit.edu.in | `/app/hod/overview` |
| Accountant | Pooja Agarwal | accounts@vjit.edu.in | `/app/accountant/overview` |

The demo workspace is **VJIT** (`vjit`); the Super Admin manages ten tenants on the platform console. State is persisted under `localStorage` keys `edusphere-erp-v3` and `edusphere-auth-v1`. Use **Reset demo data** in the app to restore the seed state.

### What is implemented

- **All eight portals**, each with its own navigation, permissions and tenant-scoped data.
- **Smart transport**
  - Driver: camera QR scanning (`html5-qrcode`, loaded on demand), manual ID entry, offline queue toggle, demo ID cards and reject test buttons. Rejections: `INVALID_QR`, `WRONG_TENANT`, `NOT_FOUND`, `WRONG_BUS`, `DUPLICATE`, `EXCUSED`, `NOT_BOARDED`, `WRONG_STOP`, `WINDOW_CLOSED`, `NO_BOARDING_RECORD`, `NOT_AT_DESTINATION`, `TRIP_CLOSED`, `NO_TRIP`.
  - Automatic absence: `EXPECTED → NOT_BOARDED` only after the pickup stop's window closes; `EXCUSED` students never get an alert.
  - Parent: live simulated bus map, boarding/drop alerts with delivery chips, **Report planned absence** → `EXCUSED` + class teacher notification.
  - Admin: transport command centre, fleet, routes, scan history, manual overrides (audited), vehicle document expiry.
  - Teacher / HOD: class and department transport monitoring with excused reasons.
- **Fees & finance**: fee collection, receipts, refunds, reconciliation, structures, expenses, reports. Payments are recorded in the local demo ledger — **no payment gateway is called**.
- **Academic, HR, communication** modules across admin, teacher, HOD, student and accountant portals (attendance, marks, assignments, timetable, leave with no self-approval, payroll labelled simulated, helpdesk, announcements, calendar).
- Light/dark theme, collapsible sidebar, responsive layouts, sortable/filterable tables, forms with validation, modals, toasts, notification centre, loading/empty states, Recharts analytics.
- Student **AI study assistant** is a rule-based demo; no AI service is connected.

---

## 2. Backend architecture (Django + DRF + Channels + Celery)

The `backend/` folder is a standalone Django project intended to replace the client-side demo store. **Verified on Python 3.15 + Django 5.1 with the SQLite fallback:** `manage.py check` (0 issues), `migrate`, `seed_demo`, ASGI/Celery import, and a 28-assertion REST smoke script covering JWT login, QR scan accept/reject codes, absence engine, planned absence, tenant isolation, fee collection and the audit log. **Not verified:** MySQL, Redis, live WebSocket traffic, Celery worker/beat, Docker Compose, Razorpay/FCM/SMS calls, and any frontend-to-API wiring. Migrations for `core` are committed (`0001_initial.py`).

```
backend/
├─ manage.py
├─ requirements.txt
├─ .env.example
├─ Dockerfile, entrypoint.sh
├─ edusphere/            settings, urls, asgi (WebSocket), wsgi, celery
└─ apps/core/
   ├─ models.py          College, User(role), Department, Student, ParentLink, Teacher,
   │                     Bus, Route, RouteStop, Trip, TransportAttendance, ScanRecord,
   │                     Notification, FeeTransaction, AuditLog
   ├─ permissions.py     role permissions + TenantScopedMixin (college filter on every queryset)
   ├─ services.py        QR token signing/verification, scan state machine, absence engine,
   │                     planned absence, fee transactions, Razorpay signature check
   ├─ serializers.py     role-specific serializers (no fee/ID card leakage)
   ├─ views.py           JWT auth, platform + tenant CRUD, scan, gps, absence, fees, audit
   ├─ tasks.py           Celery: notification delivery/retry, absence sweep, renewal reminders
   ├─ middleware.py      JWT auth for WebSockets
   ├─ consumers.py       TransportConsumer (live fleet), NotificationConsumer (per-user)
   ├─ admin.py           Django admin with custom User admin
   └─ management/commands/seed_demo.py
```

### Tenant isolation and permissions

- Every tenant row has a `college` FK. All viewsets inherit `TenantScopedMixin`: `get_queryset()` filters to `request.user.college_id`, writes force the caller's college, and a super admin sees only platform tables (`College`, platform users), never a college's operational rows.
- `filter_by_role()` further narrows data: students → self only; parents → verified linked children only; drivers → own bus/trips/scans; teachers → assigned classes; HODs → own department; accountants → fee data for their college.
- QR tokens are HMAC-signed per college + student ID; scanning verifies signature, bus, pickup stop, time window, duplicate state and drop-off eligibility, and logs **every** attempt (accepted or rejected) to `ScanRecord`.
- Manual attendance overrides are allowed only for college admins, require a reason, and write to `AuditLog`.
- WebSocket groups are namespaced `transport_<college_id>` and `notify_<college_id>_<user_id>` and reject sockets whose JWT belongs to another college.
- JWT access 30 min / refresh 7 d with rotation + blacklist; throttles for login, scans and payments.

### API surface (prefix `/api/`)

| Method | Path | Purpose |
|---|---|---|
| POST | `auth/login/`, `auth/refresh/` | JWT issue / rotate |
| GET | `auth/me/` | current user |
| CRUD | `colleges/` + `verify/`, `set_status/` | platform console (super admin) |
| CRUD | `departments/ students/ parent-links/ teachers/ buses/ routes/ trips/` | tenant masters, role-filtered |
| POST | `trips/<id>/start/`, `trips/<id>/advance/` | driver trip controls |
| POST | `transport/scan/` | QR scan validation engine |
| POST | `transport/absence/` | parent planned absence → EXCUSED |
| POST | `transport/gps/` | driver GPS ingest (stores lat/lng; demo uses simulated feed) |
| GET/DELETE | `attendance/`, `attendance/<id>/override/`, `scans/`, `audit-logs/` | monitoring |
| CRUD | `notifications/` + `mark_read/`, `mark_all_read/` | in-app alerts |
| POST | `fees/pay/`, `payments/razorpay/webhook/` | fee collection / verified webhook |
| GET | `schema/`, `docs/` | OpenAPI schema + Swagger UI |
| WS | `ws/transport/<college_id>/?token=…`, `ws/notifications/<college_id>/?token=…` | live updates |

### Running the backend locally

```bash
cd backend
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # set DJANGO_SECRET_KEY; leave MYSQL_DATABASE empty for SQLite
python manage.py migrate
python manage.py seed_demo                            # demo college vjit + users (password demo1234)
python manage.py runserver 127.0.0.1:8000
```

Celery (needs Redis):

```bash
celery -A edusphere worker -l info
celery -A edusphere beat -l info
```

### Running the full stack with Docker

```bash
cp backend/.env.example backend/.env    # optional overrides; compose passes its own env
docker compose up --build               # MySQL 8 + Redis + Daphne ASGI API + Celery worker + beat
```

`SEED_DEMO=1` (default) runs `seed_demo` on API start. The frontend is not containerised: run `npm run dev` locally with `VITE_API_URL=http://127.0.0.1:8000/api` once the frontend API client is wired.

---

## 3. Demo vs production — explicit status

| Capability | In this workspace | To make it live |
|---|---|---|
| Auth | Client-side demo accounts, shared password `demo1234` | Django JWT (`auth/login/`) + point the frontend login at it |
| Data store | Browser `localStorage` seed data | MySQL 8 via Django ORM; `seed_demo` for sample rows |
| QR scan | Camera via `html5-qrcode` in the driver's browser + local validation engine | `POST /api/transport/scan/` (server-side HMAC token check, persisted records) |
| GPS / live map | Animated **simulated** SVG feed, badged "Simulated GPS feed" | Driver device → `POST /api/transport/gps/` or Mapbox/Google SDK → `TransportConsumer` WebSocket → map SDK |
| Parent push / SMS | Delivery chips labelled **simulated** | Set `FCM_CREDENTIALS_FILE` and `SMS_PROVIDER_API_KEY` + implement `_send_sms` adapter in `tasks.py` |
| Payments | Demo ledger + printable receipt; no gateway called | Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`; configure the webhook URL; `fees/pay/` with `gateway=razorpay` |
| Email | Not connected | Configure `DEFAULT_FROM_EMAIL` + an SMTP backend in `settings.py` |
| AI study assistant | Rule-based canned responses | Replace with an LLM provider adapter (not included) |
| Payroll | Marked simulated | Integrate payroll/bank provider (not included) |

Without credentials the backend returns `GATEWAY_NOT_CONFIGURED` for online payments, and notifications store `simulated` in their `delivery` map — it never reports an unconfigured channel as delivered.

### Environment variables (`backend/.env.example`)

`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `QR_SIGNING_KEY`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FCM_CREDENTIALS_FILE`, `FCM_PROJECT_ID`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`, `DEFAULT_FROM_EMAIL`, `MAPBOX_ACCESS_TOKEN`, `GOOGLE_MAPS_API_KEY`.

Never commit real keys; `.gitignore` excludes `.env` and service-account JSON files.
