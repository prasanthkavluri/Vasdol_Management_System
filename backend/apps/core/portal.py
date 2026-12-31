"""SQLite-backed data layer for the Vasdol EduSphere web app.

The React app talks in camelCase records with string ids. This module maps those
records to the relational SQLite tables and back, validates incoming data, and
filters every row by school (tenant) and role.
"""
from __future__ import annotations

import secrets
from datetime import date, time
from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

from .models import (
    Announcement, Assignment, Attendance, AuditLog, Bus, ClassSection, College, Department, Driver,
    ExamResult, Examination, FeeStructure, FeeTransaction, GenericRecord, LeaveRequest, Mark, Notification,
    ParentLink, Role, Route, RouteStop, Student, StudentTransportAssignment, Subject, Teacher, TimetableEntry, User,
)
from .services import qr_token_for


class ApiError(Exception):
    """Validation or permission error that is returned to the client as JSON."""

    def __init__(self, message, status=400, errors=None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.errors = errors or {}


# ------------------------------------------------------------------ helpers --

def gen_key(prefix: str) -> str:
    return f'{prefix}-{secrets.token_hex(4)}'


def iso(value):
    return value.isoformat() if value else None


def p_str(payload, key, default=''):
    value = payload.get(key, default)
    return '' if value is None else str(value).strip()


def p_int(payload, key, default=0):
    value = payload.get(key, default)
    if value in (None, ''):
        return default
    try:
        return int(float(value))
    except (TypeError, ValueError):
        raise ApiError(f'{key} must be a number.')


def p_dec(payload, key, default=Decimal('0')):
    value = payload.get(key, default)
    if value in (None, ''):
        return default
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise ApiError(f'{key} must be a number.')


def p_bool(payload, key, default=False):
    value = payload.get(key, default)
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.lower() in ('1', 'true', 'yes', 'on')
    return bool(value)


def p_date(payload, key, label=None, required=False):
    value = payload.get(key)
    if value in (None, ''):
        if required:
            raise ApiError(f'{label or key} is required.')
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        raise ApiError(f'{label or key} must be a date in YYYY-MM-DD format.')


def p_time(value, label='time'):
    try:
        return time.fromisoformat(str(value)[:5])
    except (TypeError, ValueError):
        raise ApiError(f'{label} must be a time in HH:MM format.')


def hhmm(value):
    return value.strftime('%H:%M') if value else ''


def reverse_one(obj, name):
    try:
        return getattr(obj, name)
    except Exception:
        return None


def apply_spec(obj, payload, spec, partial):
    for pkey, fname, kind in spec:
        if partial and pkey not in payload:
            continue
        if kind == 'str':
            value = p_str(payload, pkey)
        elif kind in ('int', 'sint'):
            value = p_int(payload, pkey)
        elif kind == 'dec':
            value = p_dec(payload, pkey)
        elif kind == 'bool':
            value = p_bool(payload, pkey)
        elif kind == 'date':
            value = p_date(payload, pkey)
        elif kind == 'list':
            raw = payload.get(pkey)
            if isinstance(raw, list):
                value = [str(x).strip() for x in raw if str(x).strip()]
            else:
                value = [x.strip() for x in str(raw or '').split(',') if x.strip()]
        else:
            value = payload.get(pkey)
        setattr(obj, fname, value)


def require_fields(payload, fields):
    for key, label in fields:
        if not str(payload.get(key, '') or '').strip():
            raise ApiError(f'{label} is required.', errors={key: f'{label} is required.'})


# ----------------------------------------------------------- record mappers --

def user_record(u: User) -> dict:
    rec = {
        'id': u.record_key or f'usr{u.pk}',
        'role': u.role,
        'name': u.name,
        'email': u.email,
        'tenantId': u.college_id or 'platform',
        'title': u.title or '',
    }
    if u.avatar:
        rec['avatar'] = u.avatar
    if u.phone:
        rec['phone'] = u.phone
    if u.department:
        rec['department'] = u.department
    if u.assigned_classes:
        rec['assignedClasses'] = list(u.assigned_classes)
    profile = reverse_one(u, 'student_profile')
    if profile is not None:
        rec['studentId'] = profile.student_id
    if u.role == Role.PARENT:
        rec['childIds'] = list(ParentLink.objects.filter(parent=u, verified=True).values_list('student__student_id', flat=True))
    if u.role == Role.DRIVER:
        bus = Bus.objects.filter(college_id=u.college_id, driver=u).order_by('id').first()
        if bus:
            rec['busId'] = bus.bus_id
    return rec


def school_record(c: College, admin=None) -> dict:
    if admin is None:
        admin = User.objects.filter(college=c, role=Role.ADMIN).order_by('id').first()
    return {
        'id': c.id,
        'code': c.code,
        'name': c.name,
        'shortName': c.short_name or c.name,
        'city': c.city,
        'state': c.state,
        'plan': c.plan,
        'billingCycle': c.billing_cycle,
        'status': c.status,
        'verified': c.verified,
        'students': Student.objects.filter(college=c, active=True).count(),
        'teachers': Teacher.objects.filter(college=c).count(),
        'mrr': c.mrr,
        'joinedAt': iso(c.created_at),
        'renewalAt': iso(c.renewal_at),
        'adminName': admin.name if admin else '',
        'adminEmail': admin.email if admin else '',
        'modules': list(c.modules or []),
        'color': c.color or '#356AE6',
        'addons': list(c.addons or []),
        'trialEndsAt': iso(c.trial_ends_at),
    }


def student_record(s: Student) -> dict:
    assignment = reverse_one(s, 'transport_assignment')
    bus = s.bus
    route_id = None
    stop_index = 0
    if assignment is not None:
        if assignment.route_id:
            route_id = route_key_to_id(assignment.route.record_key)
        stop_index = assignment.stop_index or 0
    if bus is not None and not route_id:
        r = bus.routes.order_by('id').first()
        if r:
            route_id = route_key_to_id(r.record_key)
    if s.pickup_stop_id and not assignment:
        stop_index = max(0, (s.pickup_stop.sequence or 1) - 1)
    status = 'Inactive' if not s.active else ('Probation' if s.risk == 'High' else 'Active')
    rec = {
        'id': s.student_id,
        'tenantId': s.college_id,
        'name': s.name,
        'photo': s.photo or '',
        'rollNo': s.roll_no,
        'admissionNo': s.admission_no,
        'className': s.class_name,
        'department': s.department,
        'year': s.year,
        'semester': s.semester,
        'email': s.email or '',
        'phone': s.phone or '',
        'parentName': s.parent_name or '—',
        'parentPhone': s.parent_phone or '—',
        'gender': s.gender or 'Male',
        'dob': iso(s.dob) or '',
        'bloodGroup': s.blood_group or '',
        'address': s.address or '',
        'attendance': float(s.attendance_percent or 0),
        'cgpa': float(s.cgpa or 0),
        'backlogs': s.backlogs,
        'feeTotal': s.fee_total,
        'feePaid': s.fee_paid,
        'status': status,
        'admissionDate': iso(s.admission_date) or '',
        'risk': s.risk,
        'qrToken': s.qr_token,
    }
    if bus is not None:
        rec['busId'] = bus.bus_id
    if route_id:
        rec['routeId'] = route_id
    if bus is not None or assignment is not None:
        rec['stopIndex'] = stop_index
    return rec


STUDENT_SPEC = [
    ('name', 'name', 'str'), ('photo', 'photo', 'str'), ('rollNo', 'roll_no', 'str'),
    ('admissionNo', 'admission_no', 'str'), ('className', 'class_name', 'str'), ('department', 'department', 'str'),
    ('year', 'year', 'int'), ('semester', 'semester', 'int'), ('email', 'email', 'str'), ('phone', 'phone', 'str'),
    ('parentName', 'parent_name', 'str'), ('parentPhone', 'parent_phone', 'str'), ('gender', 'gender', 'str'),
    ('bloodGroup', 'blood_group', 'str'), ('address', 'address', 'str'), ('backlogs', 'backlogs', 'int'),
    ('feeTotal', 'fee_total', 'int'), ('feePaid', 'fee_paid', 'int'),
]
STUDENT_DATE_FIELDS = [('dob', 'dob'), ('admissionDate', 'admission_date')]


def apply_student(s: Student, payload: dict, partial: bool):
    apply_spec(s, payload, STUDENT_SPEC, partial)
    for pkey, fname in STUDENT_DATE_FIELDS:
        if partial and pkey not in payload:
            continue
        setattr(s, fname, p_date(payload, pkey))
    if not partial:
        require_fields({'name': s.name, 'className': s.class_name}, [('name', 'Student name'), ('className', 'Class')])
        s.department = s.department or 'General'
    if 'attendance' in payload:
        s.attendance_percent = p_dec(payload, 'attendance')
    if 'cgpa' in payload:
        s.cgpa = p_dec(payload, 'cgpa')
    if 'risk' in payload:
        risk = p_str(payload, 'risk', 'Low')
        s.risk = risk if risk in ('Low', 'Medium', 'High') else 'Low'
    if 'status' in payload:
        status = p_str(payload, 'status', 'Active')
        s.active = status != 'Inactive'
        if status == 'Probation':
            s.risk = 'High'


def apply_student_transport(s: Student, college: College, payload: dict):
    """Store bus, route and stop in the student_transport_assignment table."""
    if not any(k in payload for k in ('busId', 'routeId', 'stopIndex')):
        return
    bus = None
    if 'busId' in payload:
        bus_id = p_str(payload, 'busId')
        bus = Bus.objects.filter(college=college, bus_id=bus_id).first() if bus_id else None
        if bus_id and bus is None:
            raise ApiError(f'Bus {bus_id} does not exist in this school.')
        s.bus = bus
        s.save(update_fields=['bus', 'updated_at'])
    route = None
    if bus is not None:
        route = bus.routes.order_by('id').first()
        if 'routeId' in payload and p_str(payload, 'routeId'):
            route = Route.objects.filter(college=college, record_key=route_join_key(college.id, p_str(payload, 'routeId'))).first() or route
    existing = reverse_one(s, 'transport_assignment')
    if bus is None and 'busId' in payload:
        if existing is not None:
            existing.delete()
        return
    if bus is None and existing is None:
        return
    assignment = existing or StudentTransportAssignment(college=college, student=s)
    assignment.bus = bus if bus is not None else existing.bus
    assignment.route = route if route is not None else (existing.route if existing else None)
    if 'stopIndex' in payload:
        assignment.stop_index = max(0, p_int(payload, 'stopIndex'))
    assignment.active = True
    assignment.assigned_on = assignment.assigned_on or timezone.localdate()
    assignment.save()


def teacher_record(t: Teacher) -> dict:
    return {
        'id': t.record_key or f'TCH{t.pk:03}',
        'tenantId': t.college_id,
        'name': t.name,
        'photo': t.photo or '',
        'employeeId': t.employee_id,
        'department': t.department,
        'designation': t.designation or '',
        'email': t.email or '',
        'phone': t.phone or '',
        'subjects': list(t.subjects or []),
        'classes': list(t.classes or []),
        'experience': t.experience,
        'workloadHours': t.workload_hours,
        'status': t.status or 'Active',
    }


def department_record(d: Department) -> dict:
    return {
        'id': d.record_key or f'dep{d.pk}', 'tenantId': d.college_id, 'name': d.name, 'code': d.code,
        'hod': d.hod_name or 'To be appointed', 'faculty': d.faculty_count, 'students': d.student_count,
        'placementRate': float(d.placement_rate or 0), 'avgCgpa': float(d.avg_cgpa or 0), 'attendance': float(d.attendance or 0),
    }


def route_key(college_id: str, route_id: str) -> str:
    return f'{college_id}:{route_id}'


def route_join_key(college_id: str, route_id: str) -> str:
    return route_key(college_id, route_id)


def route_key_to_id(key: str | None) -> str:
    if not key:
        return ''
    return key.split(':', 1)[1] if ':' in key else key


def bus_key(college_id: str, bus_id: str) -> str:
    return f'{college_id}:{bus_id}'


def bus_record(b: Bus) -> dict:
    route = b.routes.order_by('id').first()
    driver = b.driver
    return {
        'id': b.bus_id,
        'tenantId': b.college_id,
        'regNo': b.reg_no,
        'model': b.model_name or 'School Bus',
        'capacity': b.capacity,
        'driverId': (driver.record_key or f'usr{driver.pk}') if driver else '',
        'driverName': driver.name if driver else 'Unassigned',
        'driverPhone': (driver.phone if driver else '') or '—',
        'routeId': route_key_to_id(route.record_key) if route else '',
        'status': b.status,
        'speed': 0,
        'etaMin': 0,
        'lastGpsUpdate': 'just now',
        'odometer': b.odometer,
        'fuelLevel': b.fuel_level,
        'insuranceExpiry': iso(b.insurance_expiry) or '',
        'permitExpiry': iso(b.permit_expiry) or '',
        'fitnessExpiry': iso(b.fitness_expiry) or '',
        'gpsEnabled': b.gps_enabled,
    }


def stop_record(st: RouteStop) -> dict:
    return {
        'id': st.stop_key or f's{st.sequence}', 'name': st.name, 'time': hhmm(st.scheduled_time),
        'windowClose': hhmm(st.window_close), 'kind': st.kind, 'x': st.map_x, 'y': st.map_y,
    }


def route_record(r: Route) -> dict:
    return {
        'id': route_key_to_id(r.record_key),
        'tenantId': r.college_id,
        'name': r.name,
        'shortName': r.short_name,
        'busId': r.bus.bus_id if r.bus else '',
        'distanceKm': float(r.distance_km or 0),
        'path': list(r.path or []),
        'stops': [stop_record(st) for st in r.stops.all()],
    }


def fee_record(t: FeeTransaction) -> dict:
    return {
        'id': t.record_key or f'TXN{t.pk}', 'tenantId': t.college_id,
        'studentId': t.student.student_id, 'studentName': t.student.name,
        'amount': float(t.amount), 'method': t.method, 'status': t.status,
        'date': iso(t.created_at.date()) if t.created_at else '', 'receiptNo': t.receipt_no or '',
        'purpose': t.purpose or '',
    }


def notification_record(n: Notification) -> dict:
    rec = {
        'id': n.record_key or f'ntf{n.pk}', 'tenantId': n.college_id, 'recipientRole': n.recipient_role,
        'title': n.title, 'message': n.message, 'category': n.category, 'severity': n.severity,
        'channels': list(n.channels or []), 'delivery': dict(n.delivery or {}), 'read': n.read,
        'createdAt': iso(n.created_at), 'dedupeKey': n.dedupe_key or None,
        'retries': n.retries, 'link': n.link or None, 'meta': dict(n.meta or {}),
    }
    if n.recipient_user_id:
        rec['recipientUserId'] = n.recipient_user.record_key or f'usr{n.recipient_user_id}'
    if n.student_id:
        rec['studentId'] = n.student.student_id
    return rec


def driver_record(d: Driver) -> dict:
    rec = {
        'id': d.record_key or f'drv{d.pk}', 'tenantId': d.college_id, 'name': d.name,
        'phone': d.phone or '—', 'licenceNo': d.licence_no or '—', 'licenceExpiry': iso(d.licence_expiry) or '',
        'experience': d.experience or '—', 'bus': d.bus.bus_id if d.bus else '—',
        'route': d.route_name or '—', 'status': d.status or 'Active', 'email': d.email or '',
    }
    if d.user_id:
        rec['userId'] = d.user.record_key or f'usr{d.user.pk}'
    return rec


def audit_record(a: AuditLog) -> dict:
    return {
        'id': f'aud{a.pk}', 'tenantId': a.college_id or 'platform', 'actor': a.actor_name or 'System',
        'action': a.action, 'target': a.target, 'time': iso(a.created_at), 'ip': a.ip or '—',
    }


def write_audit(user, action, target):
    AuditLog.objects.create(
        college_id=getattr(user, 'college_id', None),
        actor=user if getattr(user, 'is_authenticated', False) else None,
        actor_name=getattr(user, 'name', 'System') if getattr(user, 'is_authenticated', False) else 'System',
        action=action[:140], target=str(target)[:240],
    )


# ------------------------------------------------------ collection adapters --

class Adapter:
    """One mapped module collection (for example ``classes`` or ``marks``)."""

    def __init__(self, name, model, fields, record, required=(), model_kwargs=None, order=None, pre_save=None,
                 post_save=None, queryset=None):
        self.name = name
        self.model = model
        self.fields = fields
        self.required = required
        self.record = record
        self.model_kwargs = model_kwargs or {}
        self.order = order
        self.pre_save = pre_save
        self.post_save = post_save
        self.queryset = queryset

    def base_qs(self, college):
        qs = self.queryset(college) if self.queryset else self.model.objects.filter(college=college)
        return qs

    def create(self, college, user, payload):
        if not isinstance(payload, dict):
            raise ApiError('Send a JSON object.')
        require_fields(payload, self.required)
        key = p_str(payload, 'id') or gen_key(self.name[:3])
        if self.model.objects.filter(record_key=key).exists():
            raise ApiError('A record with this id already exists.', 409)
        obj = self.model(college=college, record_key=key, **self.model_kwargs)
        apply_spec(obj, payload, self.fields, partial=False)
        if self.pre_save:
            self.pre_save(obj, payload, college, user, True)
        obj.save()
        if self.post_save:
            self.post_save(obj, payload, college, user, True)
        return obj

    def update(self, obj, payload, user, partial=True):
        if not isinstance(payload, dict):
            raise ApiError('Send a JSON object.')
        apply_spec(obj, payload, self.fields, partial=partial)
        if self.pre_save:
            self.pre_save(obj, payload, obj.college, user, False)
        obj.save()
        if self.post_save:
            self.post_save(obj, payload, obj.college, user, False)
        return obj


def _clean_str_list(value):
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    return [x.strip() for x in str(value or '').split(',') if x.strip()]


def p_str_list(value):
    return _clean_str_list(value)


def _teacher_pre(obj, payload, college, user, creating):
    if creating and not obj.employee_id:
        obj.employee_id = f'TCH{Teacher.objects.filter(college=college).count() + 1:03d}'


def _mark_pre(obj, payload, college, user, creating):
    if not creating and 'studentId' not in payload:
        return
    ref = getattr(obj, 'student_ref', '') or ''
    obj.student = Student.objects.filter(college=college, student_id=ref).first() if ref else None


def _mark_post(obj, payload, college, user, creating):
    pass


def _assignment_pre(obj, payload, college, user, creating):
    if not creating and 'dueDate' not in payload:
        return
    if obj.due_date is None:
        raise ApiError('Due date is required.')


def _attendance_pre(obj, payload, college, user, creating):
    if obj.present < 0 or obj.absent < 0:
        raise ApiError('Attendance counts cannot be negative.')
    total = obj.present + obj.absent
    if total > 0 and (creating or 'percentage' not in payload):
        obj.percentage = (Decimal(obj.present) * Decimal('100') / Decimal(total)).quantize(Decimal('0.01'))


def _subject_pre(obj, payload, college, user, creating):
    if obj.semester < 0 or obj.credits < 0:
        raise ApiError('Semester and credits cannot be negative.')


def _leave_pre(obj, payload, college, user, creating):
    if obj.from_date and obj.to_date and obj.to_date < obj.from_date:
        raise ApiError('The end date cannot be before the start date.')
    if creating and 'days' not in payload and obj.from_date and obj.to_date:
        obj.days = (obj.to_date - obj.from_date).days + 1


def _student_leave_pre(obj, payload, college, user, creating):
    _leave_pre(obj, payload, college, user, creating)
    if creating or 'childName' in payload:
        child = Student.objects.filter(college=college, name=obj.child_name).first()
        obj.student = child


def _announcement_pre(obj, payload, college, user, creating):
    if obj.audience not in ('All', 'Students', 'Parents', 'Faculty'):
        raise ApiError('Audience must be All, Students, Parents or Faculty.')
    if creating:
        obj.published_by = user


ADAPTERS: dict[str, Adapter] = {}


def _register(adapter):
    ADAPTERS[adapter.name] = adapter
    return adapter


_register(Adapter(
    'classes', ClassSection,
    [('className', 'class_name', 'str'), ('section', 'section', 'str'), ('stage', 'stage', 'str'),
     ('room', 'room', 'str'), ('students', 'students', 'int'), ('advisor', 'advisor', 'str'), ('capacity', 'capacity', 'int')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'className': o.class_name, 'section': o.section,
               'stage': o.stage, 'room': o.room, 'students': o.students, 'advisor': o.advisor},
    required=(('className', 'Class'), ('section', 'Section')),
    order=('class_name', 'section'),
))

_register(Adapter(
    'subjects', Subject,
    [('code', 'code', 'str'), ('name', 'name', 'str'), ('department', 'department', 'str'),
     ('semester', 'semester', 'int'), ('credits', 'credits', 'int'), ('className', 'class_name', 'str'),
     ('teacher', 'teacher_name', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'code': o.code, 'name': o.name,
               'department': o.department, 'semester': o.semester, 'credits': o.credits,
               'className': o.class_name, 'teacher': o.teacher_name},
    required=(('code', 'Subject code'), ('name', 'Subject name')),
    order=('name',), pre_save=_subject_pre,
))

_register(Adapter(
    'attendanceSessions', Attendance,
    [('className', 'class_name', 'str'), ('period', 'period', 'str'), ('subject', 'subject', 'str'),
     ('teacher', 'teacher_name', 'str'), ('present', 'present', 'int'), ('absent', 'absent', 'int'),
     ('percentage', 'percentage', 'dec'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'className': o.class_name, 'date': iso(o.date),
               'period': o.period, 'subject': o.subject, 'teacher': o.teacher_name, 'present': o.present,
               'absent': o.absent, 'percentage': float(o.percentage), 'status': o.status},
    required=(('className', 'Class'), ('subject', 'Subject')),
    order=('-date', 'class_name'), pre_save=_attendance_pre,
    post_save=None,
))

# Attendance date is handled separately (not in the simple spec above).
_attendance_adapter = ADAPTERS['attendanceSessions']
_attendance_adapter.fields += [('date', 'date', 'date')]
_attendance_adapter.required = (('className', 'Class'), ('subject', 'Subject'))
_att_orig_create = _attendance_adapter.create
_att_orig_update = _attendance_adapter.update


def _att_create(college, user, payload):
    if not p_str(payload, 'date'):
        raise ApiError('Date is required.', errors={'date': 'Date is required.'})
    obj = _att_orig_create(college, user, payload)
    return obj


def _att_update(obj, payload, user, partial=True):
    return _att_orig_update(obj, payload, user, partial)


_attendance_adapter.create = _att_create
_attendance_adapter.update = _att_update

_register(Adapter(
    'examSchedule', Examination,
    [('exam', 'name', 'str'), ('className', 'class_name', 'str'), ('subject', 'subject', 'str'),
     ('date', 'date', 'date'), ('time', 'time', 'str'), ('room', 'room', 'str'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'exam': o.name, 'className': o.class_name,
               'subject': o.subject, 'date': iso(o.date), 'time': o.time, 'room': o.room, 'status': o.status},
    required=(('exam', 'Examination'), ('subject', 'Subject'), ('date', 'Date')),
    order=('date', 'name'),
))

_register(Adapter(
    'marks', Mark,
    [('studentId', 'student_ref', 'str'), ('studentName', 'student_name', 'str'), ('className', 'class_name', 'str'),
     ('assessment', 'assessment', 'str'), ('maxMarks', 'max_marks', 'int'), ('marks', 'marks', 'dec'),
     ('published', 'published', 'bool'), ('updatedBy', 'updated_by', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'studentId': o.student_ref, 'studentName': o.student_name,
               'className': o.class_name, 'assessment': o.assessment, 'maxMarks': o.max_marks,
               'marks': float(o.marks), 'published': o.published, 'updatedBy': o.updated_by},
    required=(('studentName', 'Student'), ('className', 'Class'), ('assessment', 'Assessment')),
    pre_save=_mark_pre, post_save=_mark_post,
))

_register(Adapter(
    'results', ExamResult,
    [('studentName', 'student_name', 'str'), ('rollNo', 'roll_no', 'str'), ('exam', 'exam', 'str'),
     ('percentage', 'percentage', 'dec'), ('grade', 'grade', 'str'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'studentName': o.student_name, 'rollNo': o.roll_no,
               'exam': o.exam, 'percentage': float(o.percentage), 'grade': o.grade, 'status': o.status},
    required=(('studentName', 'Student'), ('exam', 'Examination')),
))

_register(Adapter(
    'feeStructures', FeeStructure,
    [('program', 'program', 'str'), ('semester', 'semester', 'str'), ('tuition', 'tuition', 'dec'),
     ('transport', 'transport', 'dec'), ('hostel', 'hostel', 'dec'), ('total', 'total', 'dec'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'program': o.program, 'semester': o.semester,
               'tuition': float(o.tuition), 'transport': float(o.transport), 'hostel': float(o.hostel),
               'total': float(o.total), 'status': o.status},
    required=(('program', 'Class / program'), ('semester', 'Term')),
))

_register(Adapter(
    'assignments', Assignment,
    [('title', 'title', 'str'), ('subject', 'subject', 'str'), ('className', 'class_name', 'str'),
     ('dueDate', 'due_date', 'date'), ('submitted', 'submitted', 'int'), ('total', 'total', 'int'),
     ('status', 'status', 'str'), ('description', 'description', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'title': o.title, 'subject': o.subject,
               'className': o.class_name, 'dueDate': iso(o.due_date), 'submitted': o.submitted, 'total': o.total,
               'status': o.status, 'description': o.description},
    required=(('title', 'Title'), ('subject', 'Subject'), ('className', 'Class'), ('dueDate', 'Due date')),
    order=('due_date',), pre_save=_assignment_pre,
))

_register(Adapter(
    'timetable', TimetableEntry,
    [('day', 'day', 'str'), ('time', 'time_slot', 'str'), ('subject', 'subject', 'str'),
     ('className', 'class_name', 'str'), ('room', 'room', 'str'), ('teacher', 'teacher_name', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'day': o.day, 'time': o.time_slot, 'subject': o.subject,
               'className': o.class_name, 'room': o.room, 'teacher': o.teacher_name},
    required=(('day', 'Day'), ('time', 'Time'), ('subject', 'Subject'), ('className', 'Class')),
    order=('day', 'time_slot'),
))

_register(Adapter(
    'announcements', Announcement,
    [('title', 'title', 'str'), ('audience', 'audience', 'str'), ('date', 'date', 'date'),
     ('message', 'message', 'str'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'title': o.title, 'audience': o.audience,
               'date': iso(o.date), 'message': o.message, 'status': o.status},
    required=(('title', 'Title'),), order=('-date', '-id'), pre_save=_announcement_pre,
))
# Announcement model has no created_at ordering issue; id desc keeps the newest first.

_register(Adapter(
    'drivers', Driver,
    [('name', 'name', 'str'), ('email', 'email', 'str'), ('phone', 'phone', 'str'), ('licenceNo', 'licence_no', 'str'),
     ('licenceExpiry', 'licence_expiry', 'date'), ('experience', 'experience', 'str'), ('route', 'route_name', 'str'),
     ('status', 'status', 'str')],
    driver_record, required=(('name', 'Driver name'),),
))


def _driver_pre(obj, payload, college, user, creating):
    if creating or 'bus' in payload:
        bus_id = p_str(payload, 'bus')
        obj.bus = Bus.objects.filter(college=college, bus_id=bus_id).first() if bus_id and bus_id != '—' else None
    if creating or 'userId' in payload:
        uid = p_str(payload, 'userId')
        obj.user = User.objects.filter(record_key=uid, college=college).first() if uid else None


ADAPTERS['drivers'].pre_save = _driver_pre
ADAPTERS['drivers'].post_save = lambda o, p, c, u, creating: None

_register(Adapter(
    'leaveRequests', LeaveRequest,
    [('staffName', 'staff_name', 'str'), ('role', 'role_label', 'str'), ('type', 'leave_type', 'str'),
     ('from', 'from_date', 'date'), ('to', 'to_date', 'date'), ('days', 'days', 'int'),
     ('reason', 'reason', 'str'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'staffName': o.staff_name, 'role': o.role_label,
               'type': o.leave_type, 'from': iso(o.from_date), 'to': iso(o.to_date), 'days': o.days,
               'reason': o.reason, 'status': o.status},
    required=(('staffName', 'Staff member'), ('from', 'From date'), ('to', 'To date'), ('reason', 'Reason')),
    model_kwargs={'kind': 'staff'}, pre_save=_leave_pre,
))

_register(Adapter(
    'studentLeaves', LeaveRequest,
    [('childName', 'child_name', 'str'), ('from', 'from_date', 'date'), ('to', 'to_date', 'date'),
     ('reason', 'reason', 'str'), ('reportedOn', 'reported_on', 'date'), ('status', 'status', 'str')],
    lambda o: {'id': o.record_key, 'tenantId': o.college_id, 'childName': o.child_name, 'from': iso(o.from_date),
               'to': iso(o.to_date), 'reason': o.reason, 'reportedOn': iso(o.reported_on), 'status': o.status},
    required=(('childName', 'Child'), ('from', 'From date'), ('to', 'To date'), ('reason', 'Reason')),
    model_kwargs={'kind': 'student'}, pre_save=_student_leave_pre,
))

# Platform-only collections are stored in the generic records table.
PLATFORM_COLLECTIONS = {
    'platformPayments', 'invoices', 'tickets', 'featureFlags', 'roles', 'backups', 'securityEvents', 'apiKeys',
    'auditLogsPlatform', 'platformReports', 'globalNotifications', 'reconciliations', 'usage', 'messages',
}

# Ordered list of every collection the web app knows about (mirrors src/data/seedGeneric.ts).
ALL_COLLECTIONS = [
    'admissions', 'timetable', 'examSchedule', 'results', 'marks', 'assignments', 'certificates', 'events',
    'library', 'hostel', 'inventory', 'placements', 'parents', 'leaveRequests', 'courses', 'subjects',
    'academicYears', 'classes', 'hrPayroll', 'drivers', 'transportExpenses', 'transportMaintenance',
    'feeStructures', 'studyMaterials', 'onlineTests', 'meetings', 'helpdesk', 'announcements', 'semesters',
    'attendanceSessions', 'studentLeaves', 'feeInvoices', 'expenses', 'recruitment', 'ngsAdmissions',
    'platformPayments', 'invoices', 'tickets', 'apiKeys', 'backups', 'roles', 'featureFlags', 'securityEvents',
    'auditLogsPlatform', 'platformReports', 'messages', 'globalNotifications', 'reconciliations', 'usage',
]

# Internal collections stored in generic_records (transport simulation state and UI preferences).
TRANSPORT_TRIPS = '_transport_trips'
TRANSPORT_ATTENDANCE = '_transport_attendance'
TRANSPORT_SCANS = '_transport_scans'
CUSTOM_COLUMNS = '_custom_columns'

WRITE_ROLES = {
    'classes': {'admin', 'principal'},
    'subjects': {'admin', 'principal', 'hod'},
    'attendanceSessions': {'admin', 'principal', 'teacher', 'hod'},
    'examSchedule': {'admin', 'principal', 'teacher', 'hod'},
    'marks': {'admin', 'principal', 'teacher', 'hod'},
    'results': {'admin', 'principal', 'teacher', 'hod'},
    'assignments': {'admin', 'principal', 'teacher', 'hod'},
    'timetable': {'admin', 'principal', 'teacher', 'hod'},
    'announcements': {'admin', 'principal', 'teacher', 'hod'},
    'feeStructures': {'admin', 'principal', 'accountant'},
    'leaveRequests': {'admin', 'principal', 'hod', 'teacher', 'accountant'},
    'studentLeaves': {'admin', 'principal', 'teacher', 'parent', 'student'},
    'drivers': {'admin', 'principal'},
    'studyMaterials': {'admin', 'principal', 'teacher', 'hod'},
    'onlineTests': {'admin', 'principal', 'teacher', 'hod'},
    'meetings': {'admin', 'principal', 'teacher', 'parent'},
    'helpdesk': {'admin', 'principal', 'teacher', 'parent', 'student', 'accountant', 'hod'},
    TRANSPORT_TRIPS: {'admin', 'principal', 'driver'},
    TRANSPORT_ATTENDANCE: {'admin', 'principal', 'driver', 'teacher', 'parent'},
    TRANSPORT_SCANS: {'admin', 'principal', 'driver'},
    CUSTOM_COLUMNS: {'admin', 'principal', 'teacher', 'hod'},
}
DEFAULT_WRITE_ROLES = {'admin', 'principal'}

# Collections whose rows carry a className field and can be filtered by class for teachers.
CLASS_SCOPED = {'attendanceSessions', 'examSchedule', 'marks', 'assignments', 'timetable', 'classes', 'subjects',
                'studyMaterials', 'onlineTests', 'studentLeaves'}


def can_write(collection: str, role: str) -> bool:
    if collection in PLATFORM_COLLECTIONS:
        return role == Role.SUPERADMIN
    if role == Role.SUPERADMIN:
        return False
    return role in WRITE_ROLES.get(collection, DEFAULT_WRITE_ROLES)


def can_read_collection(collection: str, role: str) -> bool:
    if collection in PLATFORM_COLLECTIONS:
        return role == Role.SUPERADMIN
    return role != Role.SUPERADMIN


def generic_record_out(row: GenericRecord, tenant_id: str) -> dict:
    payload = dict(row.payload or {})
    payload['id'] = row.record_key
    payload['tenantId'] = payload.get('tenantId') or tenant_id
    return payload


def collection_rows(college: College, user, name: str, only_key: str | None = None) -> list[dict]:
    """Return the rows of one collection, already filtered for the caller's role."""
    if name in ADAPTERS:
        adapter = ADAPTERS[name]
        qs = adapter.base_qs(college)
        if adapter.order:
            qs = qs.order_by(*adapter.order)
        rows = [adapter.record(o) for o in qs]
    else:
        rows = []
        for row in GenericRecord.objects.filter(college=college, collection=name).order_by('-id'):
            rows.append(generic_record_out(row, college.id))
    rows = _filter_rows_for_role(rows, user, name)
    if only_key is not None:
        rows = [r for r in rows if str(r.get('id')) == only_key]
    return rows


# Modules that only school staff may read. Students, parents and drivers never see them.
STAFF_ONLY = {
    'leaveRequests', 'hrPayroll', 'drivers', 'transportExpenses', 'transportMaintenance', 'expenses',
    'feeInvoices', 'admissions', 'recruitment', 'inventory', 'helpdesk', 'placements', 'hostel',
}


def _filter_rows_for_role(rows: list[dict], user, name: str) -> list[dict]:
    role = user.role
    if role in (Role.ADMIN, Role.PRINCIPAL, Role.ACCOUNTANT):
        return rows
    if role in (Role.STUDENT, Role.PARENT, Role.DRIVER) and name in STAFF_ONLY:
        return []
    if role == Role.TEACHER:
        classes = set(getattr(user, 'assigned_classes', None) or [])
        if name in CLASS_SCOPED:
            if name == 'classes':
                return [r for r in rows if f"{r.get('className')}-{r.get('section')}" in classes or r.get('className') in classes]
            return [r for r in rows if not classes or r.get('className') in classes or name == 'subjects' and not r.get('className')]
        if name == 'announcements':
            return [r for r in rows if r.get('status') == 'Published' and r.get('audience') in ('All', 'Faculty')]
        if name == 'results':
            return rows
        return rows
    if role == Role.STUDENT:
        student = reverse_one(user, 'student_profile')
        if student is None:
            return []
        own_name = student.name
        own_id = student.student_id
        own_class = student.class_name
        if name == 'marks':
            return [r for r in rows if r.get('studentId') == own_id]
        if name == 'studentLeaves':
            return [r for r in rows if r.get('childName') == own_name]
        if name == 'results':
            return [r for r in rows if r.get('studentName') == own_name]
        if name == 'announcements':
            return [r for r in rows if r.get('status') == 'Published' and r.get('audience') in ('All', 'Students')]
        if name in ('examSchedule', 'timetable', 'assignments', 'onlineTests', 'studyMaterials'):
            return [r for r in rows if r.get('className') == own_class]
        if name == 'feeStructures':
            return [r for r in rows if r.get('status') == 'Active']
        return rows
    if role == Role.PARENT:
        links = ParentLink.objects.filter(parent=user, verified=True).select_related('student')
        children = [l.student for l in links]
        child_names = {c.name for c in children}
        child_ids = {c.student_id for c in children}
        child_classes = {c.class_name for c in children}
        if name == 'marks':
            return [r for r in rows if r.get('studentId') in child_ids]
        if name == 'results':
            return [r for r in rows if r.get('studentName') in child_names]
        if name == 'studentLeaves':
            return [r for r in rows if r.get('childName') in child_names]
        if name == 'announcements':
            return [r for r in rows if r.get('status') == 'Published' and r.get('audience') in ('All', 'Parents')]
        if name in ('examSchedule', 'timetable', 'assignments', 'onlineTests', 'studyMaterials'):
            return [r for r in rows if r.get('className') in child_classes]
        if name == 'feeStructures':
            return [r for r in rows if r.get('status') == 'Active']
        return rows
    if role == Role.HOD:
        dept = user.department
        if name == 'subjects' and dept:
            return [r for r in rows if not r.get('department') or r.get('department') == dept]
        return rows
    if role == Role.DRIVER:
        if name == 'events':
            return rows
        return []
    return []


def mapped_collection_names():
    return list(ADAPTERS.keys())


# ------------------------------------------------------------ school helpers --

def create_school(payload: dict, user) -> College:
    require_fields(payload, [('name', 'School name'), ('code', 'School code'), ('adminName', 'Admin name'),
                             ('adminEmail', 'Admin email'), ('adminPassword', 'Admin password')])
    school_id = p_str(payload, 'id') or gen_key('sch')
    code = p_str(payload, 'code').upper()
    if College.objects.filter(pk=school_id).exists():
        raise ApiError('A school with this id already exists.', 409)
    if College.objects.filter(code=code).exists():
        raise ApiError('A school with this code already exists.', 409)
    admin_email = p_str(payload, 'adminEmail').lower()
    if User.objects.filter(email=admin_email).exists():
        raise ApiError('A user with this admin email already exists.', 409)
    password = p_str(payload, 'adminPassword')
    if len(password) < 6:
        raise ApiError('The admin password must have at least 6 characters.')
    today = timezone.localdate()
    with transaction.atomic():
        college = College.objects.create(
            id=school_id, code=code, name=p_str(payload, 'name'), short_name=p_str(payload, 'shortName') or p_str(payload, 'name'),
            city=p_str(payload, 'city'), state=p_str(payload, 'state'), plan=p_str(payload, 'plan', 'starter'),
            billing_cycle=p_str(payload, 'billingCycle', 'monthly'), status=p_str(payload, 'status', 'trial'),
            verified=False, mrr=p_int(payload, 'mrr'), addons=list(payload.get('addons') or []),
            modules=list(payload.get('modules') or []), trial_ends_at=p_date(payload, 'trialEndsAt') or date.fromordinal(today.toordinal() + 30),
            renewal_at=p_date(payload, 'renewalAt'), color=p_str(payload, 'color', '#356AE6') or '#356AE6',
        )
        admin = User(record_key=f'admin-{school_id}', email=admin_email, name=p_str(payload, 'adminName'),
                     role=Role.ADMIN, college=college, title='School Administrator')
        admin.set_password(password)
        admin.save()
        write_audit(user, 'Provisioned school', f'{college.name} ({college.code})')
    return college


def apply_school_patch(college: College, payload: dict, user) -> College:
    role = user.role
    if role == Role.SUPERADMIN:
        allowed = {'name', 'shortName', 'city', 'state', 'color', 'status', 'verified', 'plan', 'billingCycle',
                   'renewalAt', 'trialEndsAt', 'mrr'}
    elif role == Role.ADMIN and user.college_id == college.id:
        allowed = {'name', 'shortName', 'city', 'state', 'color'}
    else:
        raise ApiError('You can update only your own school.', 403)
    if 'name' in payload and 'name' in allowed:
        name = p_str(payload, 'name')
        if len(name) < 3:
            raise ApiError('School name must have at least 3 characters.')
        college.name = name
    if 'shortName' in payload and 'shortName' in allowed:
        short = p_str(payload, 'shortName')
        if not short:
            raise ApiError('Short name is required.')
        college.short_name = short
    if 'city' in payload and 'city' in allowed:
        city = p_str(payload, 'city')
        if not city:
            raise ApiError('City is required.')
        college.city = city
    if 'state' in payload and 'state' in allowed:
        state = p_str(payload, 'state')
        if not state:
            raise ApiError('State is required.')
        college.state = state
    if 'color' in payload and 'color' in allowed and p_str(payload, 'color'):
        college.color = p_str(payload, 'color')
    if role == Role.SUPERADMIN:
        if 'status' in payload:
            status = p_str(payload, 'status')
            if status not in dict(College.STATUS_CHOICES):
                raise ApiError('Invalid school status.')
            college.status = status
        if 'verified' in payload:
            college.verified = p_bool(payload, 'verified')
        if 'plan' in payload:
            plan = p_str(payload, 'plan')
            if plan not in dict(College.PLAN_CHOICES):
                raise ApiError('Invalid plan.')
            college.plan = plan
        if 'billingCycle' in payload:
            cycle = p_str(payload, 'billingCycle')
            if cycle not in ('monthly', 'yearly'):
                raise ApiError('Billing cycle must be monthly or yearly.')
            college.billing_cycle = cycle
        if 'renewalAt' in payload:
            college.renewal_at = p_date(payload, 'renewalAt')
        if 'trialEndsAt' in payload:
            college.trial_ends_at = p_date(payload, 'trialEndsAt')
        if 'mrr' in payload:
            college.mrr = p_int(payload, 'mrr')
    college.save()
    return college


# ------------------------------------------------------------------ bootstrap --

def known_collections():
    return ALL_COLLECTIONS + [TRANSPORT_TRIPS, TRANSPORT_ATTENDANCE, TRANSPORT_SCANS, CUSTOM_COLUMNS]


def bootstrap(user) -> dict:
    """All data the signed-in user needs, already filtered for their school and role."""
    role = user.role
    if role == Role.SUPERADMIN:
        return _bootstrap_superadmin(user)
    college = user.college
    if college is None:
        raise ApiError('This account is not linked to a school.', 403)

    generic = {}
    for name in known_collections():
        try:
            generic[name] = collection_rows(college, user, name)
        except Exception:
            generic[name] = []

    students = list(Student.objects.filter(college=college).select_related('bus', 'pickup_stop', 'transport_assignment__route').order_by('name'))
    if role == Role.STUDENT:
        profile = reverse_one(user, 'student_profile')
        students = [profile] if profile is not None else []
    elif role == Role.PARENT:
        ids = list(ParentLink.objects.filter(parent=user, verified=True).values_list('student_id', flat=True))
        students = [s for s in students if s.pk in ids]
    elif role == Role.TEACHER:
        classes = set(user.assigned_classes or [])
        students = [s for s in students if s.class_name in classes]
    elif role == Role.DRIVER:
        bus = Bus.objects.filter(college=college, driver=user).first()
        students = [s for s in students if bus is not None and s.bus_id == bus.id]

    teachers = list(Teacher.objects.filter(college=college).order_by('name'))
    if role == Role.TEACHER:
        teachers = [t for t in teachers if (t.email or '').lower() == (user.email or '').lower() or t.name == user.name] or teachers

    buses_qs = Bus.objects.filter(college=college).select_related('driver').prefetch_related('routes').order_by('bus_id')
    routes_qs = Route.objects.filter(college=college).select_related('bus').prefetch_related('stops').order_by('short_name')
    if role == Role.DRIVER:
        buses_qs = buses_qs.filter(driver=user)
        routes_qs = routes_qs.filter(bus__driver=user)
    elif role in (Role.STUDENT, Role.PARENT):
        student_pks = [s.pk for s in students]
        buses_qs = buses_qs.filter(students__pk__in=student_pks).distinct()
        routes_qs = routes_qs.filter(bus__students__pk__in=student_pks).distinct()

    notifications_qs = Notification.objects.filter(college=college).select_related('recipient_user', 'student').order_by('-created_at')
    if role not in (Role.ADMIN, Role.PRINCIPAL):
        notifications_qs = notifications_qs.filter(
            Q(recipient_user=user) | Q(recipient_user__isnull=True, recipient_role=role)
        )

    fees_qs = FeeTransaction.objects.filter(college=college).select_related('student').order_by('-created_at')
    if role == Role.STUDENT:
        fees_qs = fees_qs.filter(student__user=user)
    elif role == Role.PARENT:
        fees_qs = fees_qs.filter(student__parent_links__parent=user, student__parent_links__verified=True).distinct()
    elif role in (Role.TEACHER, Role.DRIVER, Role.HOD):
        fees_qs = fees_qs.none()

    users_qs = User.objects.filter(college=college).select_related('college')
    generic['_transport_trips'] = _transport_rows(college, TRANSPORT_TRIPS, user)
    generic['_transport_attendance'] = _transport_rows(college, TRANSPORT_ATTENDANCE, user)
    generic['_transport_scans'] = _transport_rows(college, TRANSPORT_SCANS, user)

    return {
        'schools': [school_record(college)],
        'users': [user_record(u) for u in users_qs],
        'students': [student_record(s) for s in students],
        'teachers': [teacher_record(t) for t in teachers],
        'departments': [department_record(d) for d in Department.objects.filter(college=college).order_by('name')],
        'buses': [bus_record(b) for b in buses_qs],
        'routes': [route_record(r) for r in routes_qs],
        'trips': generic[TRANSPORT_TRIPS],
        'attendance': generic[TRANSPORT_ATTENDANCE],
        'scans': generic[TRANSPORT_SCANS],
        'pastTrips': [],
        'notifications': [notification_record(n) for n in notifications_qs],
        'feeTransactions': [fee_record(t) for t in fees_qs],
        'auditLogs': [audit_record(a) for a in AuditLog.objects.filter(college=college).order_by('-created_at')[:200]],
        'generic': generic,
        'customColumns': generic.get(CUSTOM_COLUMNS, []),
        'settings': None,
        'me': user_record(user),
        'meta': {'userId': user_record(user)['id'], 'role': role, 'tenantId': college.id},
    }


def _transport_rows(college, name, user):
    rows = [generic_record_out(r, college.id) for r in GenericRecord.objects.filter(college=college, collection=name).order_by('-id')]
    role = user.role
    if role in (Role.ADMIN, Role.PRINCIPAL):
        return rows
    if role == Role.DRIVER:
        return rows
    if role == Role.TEACHER:
        return rows
    if role == Role.PARENT:
        children = [l.student for l in ParentLink.objects.filter(parent=user, verified=True).select_related('student')]
        ids = {c.student_id for c in children}
        if name == TRANSPORT_ATTENDANCE:
            return [r for r in rows if r.get('studentId') in ids]
        if name == TRANSPORT_TRIPS:
            return [r for r in rows if r.get('status') == 'active']
        return []
    if role == Role.STUDENT:
        profile = reverse_one(user, 'student_profile')
        if profile is None:
            return []
        if name == TRANSPORT_ATTENDANCE:
            return [r for r in rows if r.get('studentId') == profile.student_id]
        if name == TRANSPORT_TRIPS:
            return [r for r in rows if r.get('status') == 'active']
        return []
    return []


def _bootstrap_superadmin(user) -> dict:
    colleges = list(College.objects.all().order_by('name'))
    admins = {u.college_id: u for u in User.objects.filter(role=Role.ADMIN, college__isnull=False).order_by('id')}
    generic = {name: [] for name in known_collections()}
    for name in PLATFORM_COLLECTIONS:
        generic[name] = [generic_record_out(r, 'platform') for r in GenericRecord.objects.filter(college__isnull=True, collection=name).order_by('-id')]
    for name in (TRANSPORT_TRIPS, TRANSPORT_ATTENDANCE, TRANSPORT_SCANS, CUSTOM_COLUMNS):
        generic[name] = []
    return {
        'schools': [school_record(c, admins.get(c.id)) for c in colleges],
        'users': [user_record(u) for u in User.objects.select_related('college').order_by('id')],
        'students': [], 'teachers': [], 'departments': [], 'buses': [], 'routes': [],
        'trips': [], 'attendance': [], 'scans': [], 'pastTrips': [],
        'notifications': [], 'feeTransactions': [],
        'auditLogs': [audit_record(a) for a in AuditLog.objects.filter(college__isnull=True).order_by('-created_at')[:200]],
        'generic': generic,
        'customColumns': [],
        'settings': None,
        'me': user_record(user),
        'meta': {'userId': user_record(user)['id'], 'role': user.role, 'tenantId': 'platform'},
    }
