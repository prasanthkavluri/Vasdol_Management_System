"""JSON API used by the Vasdol EduSphere web app.

Every endpoint checks the signed-in user's role, limits data to the user's school
(tenant), validates the body and returns clear error messages. All data is read
from and written to SQLite.
"""
import logging
import re
from functools import wraps

from django.db import DatabaseError, IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import portal
from .models import (
    Bus, College, ExamResult, FeeStructure, FeeTransaction, GenericRecord, Notification, ParentLink, Role, Route,
    RouteStop, Student, StudentTransportAssignment, Teacher, TimetableEntry, User,
)
from .portal import ApiError, gen_key, p_bool, p_dec, p_int, p_str
from .services import qr_token_for

logger = logging.getLogger(__name__)

EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')


def endpoint(methods):
    """Wrap a view: JSON errors for validation and database failures."""

    def deco(fn):
        def safe(request, *args, **kwargs):
            try:
                return fn(request, *args, **kwargs)
            except ApiError as exc:
                return Response({'detail': exc.message, 'errors': exc.errors}, status=exc.status)
            except IntegrityError:
                return Response({'detail': 'This record conflicts with an existing record. Check for a duplicate value.'}, status=409)
            except DatabaseError:
                logger.exception('Database error while handling %s', fn.__name__)
                return Response({'detail': 'The database could not complete this request. Try again.'}, status=503)

        safe.__name__ = fn.__name__
        safe.__doc__ = fn.__doc__
        return api_view(list(methods))(permission_classes([IsAuthenticated])(safe))

    return deco


def tenant(request) -> College:
    user = request.user
    if user.role == Role.SUPERADMIN or not user.college_id:
        raise ApiError('This action needs a school account.', 403)
    return user.college


def need_role(request, *roles):
    if request.user.role not in roles:
        raise ApiError('Your role cannot perform this action.', 403)


def body(request):
    data = request.data
    if not isinstance(data, dict):
        raise ApiError('Send a JSON object.')
    return data


# ---------------------------------------------------------------- bootstrap --

@endpoint(['GET'])
def app_bootstrap(request):
    return Response(portal.bootstrap(request.user))


# ----------------------------------------------------------------- students --

def _student_out(student):
    student = Student.objects.select_related('bus', 'pickup_stop', 'transport_assignment__route').get(pk=student.pk)
    return portal.student_record(student)


@endpoint(['POST'])
def app_students(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    name = p_str(p, 'name')
    if len(name) < 2:
        raise ApiError('Student name is required.', errors={'name': 'Student name is required.'})
    sid = p_str(p, 'id') or f'STU{1100 + Student.objects.filter(college=college).count() + 1}'
    if len(sid) > 24:
        raise ApiError('Student id must be 24 characters or fewer.')
    if Student.objects.filter(college=college, student_id=sid).exists():
        raise ApiError(f'A student with id {sid} already exists in this school.', 409)
    with transaction.atomic():
        student = Student(college=college, student_id=sid, qr_token=qr_token_for(college.id, sid))
        portal.apply_student(student, p, partial=False)
        student.admission_date = student.admission_date or timezone.localdate()
        student.save()
        portal.apply_student_transport(student, college, p)
        portal.write_audit(actor, 'Added student', f'{student.name} ({sid}) · {student.class_name}')
    return Response(_student_out(student), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_student_detail(request, key):
    actor = request.user
    college = tenant(request)
    student = Student.objects.filter(college=college, student_id=key).first()
    if student is None:
        raise ApiError('Student not found in this school.', 404)
    if request.method == 'GET':
        return Response(_student_out(student))
    if request.method == 'DELETE':
        need_role(request, Role.ADMIN, Role.PRINCIPAL)
        with transaction.atomic():
            linked_user = student.user
            StudentTransportAssignment.objects.filter(student=student).delete()
            ParentLink.objects.filter(student=student).delete()
            label = f'{student.name} ({student.student_id})'
            student.delete()
            if linked_user is not None and linked_user.role == Role.STUDENT:
                linked_user.delete()
            portal.write_audit(actor, 'Removed student', label)
        return Response(status=204)
    if request.method == 'PATCH' and actor.role == Role.STUDENT and student.user_id == actor.id:
        # A student may change only their own contact details from the profile page.
        p = body(request)
        patch = {k: p[k] for k in ('phone', 'email', 'address') if k in p}
        if not patch:
            raise ApiError('No contact detail to update.')
        with transaction.atomic():
            portal.apply_student(student, patch, partial=True)
            student.save()
            portal.write_audit(actor, 'Updated contact details', f'{student.name} ({student.student_id})')
        return Response(_student_out(student))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    with transaction.atomic():
        portal.apply_student(student, p, partial=request.method == 'PATCH')
        student.save()
        portal.apply_student_transport(student, college, p)
        portal.write_audit(actor, 'Updated student', f'{student.name} ({student.student_id})')
    return Response(_student_out(student))


# ------------------------------------------------------------ user accounts --

ALLOWED_CREATE = {
    Role.SUPERADMIN: {Role.ADMIN, Role.PRINCIPAL, Role.TEACHER, Role.STUDENT, Role.PARENT, Role.DRIVER, Role.HOD, Role.ACCOUNTANT},
    Role.ADMIN: {Role.PRINCIPAL, Role.TEACHER, Role.STUDENT, Role.PARENT, Role.DRIVER, Role.HOD, Role.ACCOUNTANT},
    Role.PRINCIPAL: {Role.PRINCIPAL, Role.TEACHER, Role.HOD, Role.ACCOUNTANT},
}


def _apply_user_relations(user, payload, college):
    if 'studentId' in payload:
        student = Student.objects.filter(college=college, student_id=p_str(payload, 'studentId')).first()
        if student is not None:
            student.user = user
            student.save(update_fields=['user', 'updated_at'])
    if 'childIds' in payload:
        raw = payload.get('childIds') or []
        ids = [str(x) for x in raw] if isinstance(raw, list) else [x.strip() for x in str(raw).split(',') if x.strip()]
        students = list(Student.objects.filter(college=college, student_id__in=ids))
        ParentLink.objects.filter(parent=user).exclude(student__in=students).delete()
        for student in students:
            link, created = ParentLink.objects.get_or_create(
                parent=user, student=student, defaults={'college': college, 'relation': 'Guardian', 'verified': True})
            if not created and not link.verified:
                link.verified = True
                link.save(update_fields=['verified', 'updated_at'])
    if 'busId' in payload and user.role == Role.DRIVER:
        bus_id = p_str(payload, 'busId')
        Bus.objects.filter(college=college, driver=user).exclude(bus_id=bus_id).update(driver=None)
        if bus_id:
            bus = Bus.objects.filter(college=college, bus_id=bus_id).first()
            if bus is not None:
                bus.driver = user
                bus.save(update_fields=['driver', 'updated_at'])


@endpoint(['POST'])
def app_users(request):
    actor = request.user
    p = body(request)
    role = p_str(p, 'role')
    name = p_str(p, 'name')
    email = p_str(p, 'email').lower()
    if role not in Role.values:
        raise ApiError('Choose a valid role for this account.')
    if len(name) < 2:
        raise ApiError('Enter the account holder name.')
    if not EMAIL_RE.match(email):
        raise ApiError('Enter a valid email address.')
    if actor.role == Role.SUPERADMIN:
        if role == Role.SUPERADMIN:
            college = None
        else:
            college = College.objects.filter(pk=p_str(p, 'tenantId')).first()
            if college is None:
                raise ApiError('Choose the school for this account.')
    else:
        if actor.role not in ALLOWED_CREATE or role not in ALLOWED_CREATE[actor.role]:
            raise ApiError('Your role cannot create this type of account.', 403)
        college = tenant(request)
    if User.objects.filter(email__iexact=email).exists():
        raise ApiError(f'An account with the email {email} already exists.', 409)
    password = p_str(p, 'password') or 'changeme123'
    if len(password) < 6:
        raise ApiError('Password must have at least 6 characters.')
    key = p_str(p, 'id') or gen_key('usr')
    if User.objects.filter(record_key=key).exists():
        raise ApiError('An account with this id already exists.', 409)
    with transaction.atomic():
        user = User(
            record_key=key, email=email, name=name, role=role, college=college,
            title=p_str(p, 'title'), phone=p_str(p, 'phone'), avatar=p_str(p, 'avatar'),
            department=p_str(p, 'department'), assigned_classes=portal.p_str_list(p.get('assignedClasses')),
        )
        user.set_password(password)
        user.save()
        if college is not None:
            _apply_user_relations(user, p, college)
        portal.write_audit(actor, f'Created {role} account', f'{name} · {email}')
    return Response(portal.user_record(user), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_user_detail(request, key):
    actor = request.user
    target = User.objects.select_related('college', 'student_profile').filter(record_key=key).first()
    if target is None:
        raise ApiError('Account not found.', 404)
    if actor.role != Role.SUPERADMIN:
        if target.college_id != actor.college_id or target.role == Role.SUPERADMIN:
            raise ApiError('Account not found in your school.', 404)
    if request.method == 'GET':
        return Response(portal.user_record(target))
    if request.method == 'DELETE':
        if actor.role not in (Role.ADMIN, Role.SUPERADMIN):
            raise ApiError('Only a school admin can delete accounts.', 403)
        if target.pk == actor.pk or target.role == Role.SUPERADMIN:
            raise ApiError('This account cannot be deleted.', 403)
        if target.role == Role.ADMIN and User.objects.filter(college_id=target.college_id, role=Role.ADMIN).count() <= 1:
            raise ApiError('A school needs at least one admin account.')
        email = target.email
        with transaction.atomic():
            Student.objects.filter(user=target).update(user=None)
            target.delete()
            portal.write_audit(actor, 'Deleted account', email)
        return Response(status=204)

    p = body(request)
    is_self = target.pk == actor.pk
    privileged = actor.role == Role.SUPERADMIN or (not is_self and actor.role in (Role.ADMIN, Role.PRINCIPAL))
    if not (is_self or privileged):
        raise ApiError('You can update only your own profile.', 403)
    if privileged and not is_self:
        if actor.role == Role.PRINCIPAL and target.role in (Role.ADMIN, Role.PRINCIPAL):
            raise ApiError('Only a school admin can change this account.', 403)
    with transaction.atomic():
        if 'name' in p:
            name = p_str(p, 'name')
            if len(name) < 2:
                raise ApiError('Enter the account holder name.')
            target.name = name
        if 'email' in p:
            if not privileged:
                raise ApiError('Only an admin can change the email of an account.', 403)
            email = p_str(p, 'email').lower()
            if not EMAIL_RE.match(email):
                raise ApiError('Enter a valid email address.')
            if User.objects.filter(email__iexact=email).exclude(pk=target.pk).exists():
                raise ApiError(f'An account with the email {email} already exists.', 409)
            target.email = email
        if 'phone' in p:
            target.phone = p_str(p, 'phone')
        if 'avatar' in p:
            target.avatar = p_str(p, 'avatar')
        if privileged:
            if 'title' in p:
                target.title = p_str(p, 'title')
            if 'department' in p:
                target.department = p_str(p, 'department')
            if 'assignedClasses' in p:
                target.assigned_classes = portal.p_str_list(p.get('assignedClasses'))
            if p_str(p, 'password'):
                password = p_str(p, 'password')
                if len(password) < 6:
                    raise ApiError('Password must have at least 6 characters.')
                target.set_password(password)
        target.save()
        if privileged and target.college_id:
            _apply_user_relations(target, p, target.college)
    return Response(portal.user_record(target))


# ----------------------------------------------------------------- teachers --

TEACHER_SPEC = [
    ('name', 'name', 'str'), ('photo', 'photo', 'str'), ('employeeId', 'employee_id', 'str'),
    ('department', 'department', 'str'), ('designation', 'designation', 'str'), ('email', 'email', 'str'),
    ('phone', 'phone', 'str'), ('subjects', 'subjects', 'list'), ('classes', 'classes', 'list'),
    ('experience', 'experience', 'int'), ('workloadHours', 'workload_hours', 'int'), ('status', 'status', 'str'),
]


@endpoint(['POST'])
def app_teachers(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    if len(p_str(p, 'name')) < 2:
        raise ApiError('Faculty name is required.', errors={'name': 'Faculty name is required.'})
    key = p_str(p, 'id') or f'TCH{Teacher.objects.filter(college=college).count() + 1:03d}'
    if Teacher.objects.filter(record_key=key).exists():
        raise ApiError('A faculty record with this id already exists.', 409)
    teacher = Teacher(college=college, record_key=key, employee_id=key)
    portal.apply_spec(teacher, p, TEACHER_SPEC, partial=False)
    if not teacher.status:
        teacher.status = 'Active'
    if not teacher.employee_id:
        teacher.employee_id = key
    with transaction.atomic():
        teacher.save()
        portal.write_audit(actor, 'Added faculty member', f'{teacher.name} · {teacher.designation} · {teacher.department}')
    return Response(portal.teacher_record(teacher), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_teacher_detail(request, key):
    actor = request.user
    college = tenant(request)
    teacher = Teacher.objects.filter(college=college, record_key=key).first()
    if teacher is None:
        raise ApiError('Faculty record not found in this school.', 404)
    if request.method == 'GET':
        return Response(portal.teacher_record(teacher))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    if request.method == 'DELETE':
        label = teacher.name
        teacher.delete()
        portal.write_audit(actor, 'Removed faculty member', label)
        return Response(status=204)
    portal.apply_spec(teacher, body(request), TEACHER_SPEC, partial=request.method == 'PATCH')
    teacher.save()
    portal.write_audit(actor, 'Updated faculty member', teacher.name)
    return Response(portal.teacher_record(teacher))


# -------------------------------------------------------------- departments --

DEPARTMENT_SPEC = [
    ('name', 'name', 'str'), ('code', 'code', 'str'), ('hod', 'hod_name', 'str'), ('faculty', 'faculty_count', 'int'),
    ('students', 'student_count', 'int'), ('placementRate', 'placement_rate', 'dec'), ('avgCgpa', 'avg_cgpa', 'dec'),
    ('attendance', 'attendance', 'dec'),
]


@endpoint(['POST'])
def app_departments(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    if not p_str(p, 'name') or not p_str(p, 'code'):
        raise ApiError('Department name and short code are required.')
    key = p_str(p, 'id') or gen_key('dep')
    if portal.Department.objects.filter(record_key=key).exists():
        raise ApiError('A department with this id already exists.', 409)
    dept = portal.Department(college=college, record_key=key)
    portal.apply_spec(dept, p, DEPARTMENT_SPEC, partial=False)
    dept.code = dept.code.upper()
    if not dept.hod_name:
        dept.hod_name = 'To be appointed'
    with transaction.atomic():
        dept.save()
        portal.write_audit(actor, 'Created department', f'{dept.name} ({dept.code})')
    return Response(portal.department_record(dept), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_department_detail(request, key):
    actor = request.user
    college = tenant(request)
    dept = portal.Department.objects.filter(college=college, record_key=key).first()
    if dept is None:
        raise ApiError('Department not found in this school.', 404)
    if request.method == 'GET':
        return Response(portal.department_record(dept))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    if request.method == 'DELETE':
        label = f'{dept.name} ({dept.code})'
        dept.delete()
        portal.write_audit(actor, 'Deleted department', label)
        return Response(status=204)
    old_code = dept.code
    portal.apply_spec(dept, body(request), DEPARTMENT_SPEC, partial=request.method == 'PATCH')
    dept.code = dept.code.upper() or old_code
    with transaction.atomic():
        dept.save()
        if dept.code != old_code:
            Teacher.objects.filter(college=college, department=old_code).update(department=dept.code)
            Student.objects.filter(college=college, department=old_code).update(department=dept.code)
            User.objects.filter(college=college, department=old_code).update(department=dept.code)
        portal.write_audit(actor, 'Updated department', f'{dept.name} ({dept.code})')
    return Response(portal.department_record(dept))


# ------------------------------------------------------------------- schools --

@endpoint(['GET'])
def app_schools(request):
    actor = request.user
    if actor.role == Role.SUPERADMIN:
        admins = {u.college_id: u for u in User.objects.filter(role=Role.ADMIN, college__isnull=False).order_by('id')}
        return Response([portal.school_record(c, admins.get(c.id)) for c in College.objects.all().order_by('name')])
    college = tenant(request)
    return Response([portal.school_record(college)])


@endpoint(['POST'])
def app_schools_create(request):
    actor = request.user
    need_role(request, Role.SUPERADMIN)
    college = portal.create_school(body(request), actor)
    return Response(portal.school_record(college), status=201)


@endpoint(['GET', 'PATCH', 'PUT'])
def app_school_detail(request, key):
    actor = request.user
    college = College.objects.filter(pk=key).first()
    if college is None:
        raise ApiError('School not found.', 404)
    if actor.role == Role.SUPERADMIN:
        admins = {u.college_id: u for u in User.objects.filter(role=Role.ADMIN, college=college).order_by('id')}
        if request.method == 'GET':
            return Response(portal.school_record(college, admins.get(college.id)))
        college = portal.apply_school_patch(college, body(request), actor)
        portal.write_audit(actor, 'Updated school', f'{college.name} ({college.code})')
        return Response(portal.school_record(college, admins.get(college.id)))
    own = tenant(request)
    if own.id != college.id:
        raise ApiError('You can update only your own school.', 403)
    if request.method == 'GET':
        return Response(portal.school_record(college))
    college = portal.apply_school_patch(college, body(request), actor)
    portal.write_audit(actor, 'Updated school profile', f'{college.name} ({college.short_name})')
    return Response(portal.school_record(college))


# ------------------------------------------------------------ buses & routes --

@endpoint(['POST'])
def app_buses(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    bus_id = p_str(p, 'id').upper()
    if not bus_id:
        raise ApiError('Bus name / ID is required.')
    if Bus.objects.filter(college=college, bus_id=bus_id).exists():
        raise ApiError(f'Bus {bus_id} already exists in this school.', 409)
    capacity = p_int(p, 'capacity', 40)
    if capacity < 1 or capacity > 200:
        raise ApiError('Bus capacity must be between 1 and 200 seats.')
    bus = Bus.objects.create(
        college=college, bus_id=bus_id, record_key=portal.bus_key(college.id, bus_id), reg_no=p_str(p, 'regNo') or '—',
        model_name=p_str(p, 'model') or 'School Bus', capacity=capacity, odometer=p_int(p, 'odometer'),
        fuel_level=min(100, max(0, p_int(p, 'fuelLevel', 100))), gps_enabled=p_bool(p, 'gpsEnabled', True),
        insurance_expiry=portal.p_date(p, 'insuranceExpiry'), permit_expiry=portal.p_date(p, 'permitExpiry'),
        fitness_expiry=portal.p_date(p, 'fitnessExpiry'),
    )
    portal.write_audit(actor, 'Added bus', f'{bus.bus_id} · {bus.reg_no} · {bus.capacity} seats')
    return Response(portal.bus_record(bus), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_bus_detail(request, key):
    actor = request.user
    college = tenant(request)
    bus = Bus.objects.select_related('driver').prefetch_related('routes').filter(college=college, bus_id=key.upper()).first()
    if bus is None:
        raise ApiError('Bus not found in this school.', 404)
    if request.method == 'GET':
        return Response(portal.bus_record(bus))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    if request.method == 'DELETE':
        label = bus.bus_id
        bus.delete()
        portal.write_audit(actor, 'Removed bus', label)
        return Response(status=204)
    p = body(request)
    if 'regNo' in p:
        bus.reg_no = p_str(p, 'regNo') or '—'
    if 'model' in p:
        bus.model_name = p_str(p, 'model') or 'School Bus'
    if 'capacity' in p:
        capacity = p_int(p, 'capacity', bus.capacity)
        if capacity < 1 or capacity > 200:
            raise ApiError('Bus capacity must be between 1 and 200 seats.')
        bus.capacity = capacity
    if 'odometer' in p:
        bus.odometer = max(0, p_int(p, 'odometer'))
    if 'fuelLevel' in p:
        bus.fuel_level = min(100, max(0, p_int(p, 'fuelLevel', bus.fuel_level)))
    if 'status' in p and p_str(p, 'status') in ('on_trip', 'idle', 'maintenance'):
        bus.status = p_str(p, 'status')
    if 'gpsEnabled' in p:
        bus.gps_enabled = p_bool(p, 'gpsEnabled')
    for pkey, fname in (('insuranceExpiry', 'insurance_expiry'), ('permitExpiry', 'permit_expiry'), ('fitnessExpiry', 'fitness_expiry')):
        if pkey in p:
            setattr(bus, fname, portal.p_date(p, pkey))
    bus.save()
    portal.write_audit(actor, 'Updated bus', bus.bus_id)
    return Response(portal.bus_record(bus))


@endpoint(['POST'])
def app_routes(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    p = body(request)
    name = p_str(p, 'name')
    stops = p.get('stops') or []
    if not name:
        raise ApiError('Route name is required.')
    if not isinstance(stops, list) or not stops:
        raise ApiError('Add at least one stop to the route.')
    route_id = p_str(p, 'id') or gen_key('R').upper()
    key = portal.route_key(college.id, route_id)
    if Route.objects.filter(record_key=key).exists():
        raise ApiError('A route with this id already exists.', 409)
    with transaction.atomic():
        route = Route(
            college=college, record_key=key, name=name, short_name=p_str(p, 'shortName') or name,
            distance_km=p_dec(p, 'distanceKm'), path=p.get('path') if isinstance(p.get('path'), list) else [], active=True,
        )
        bus_id = p_str(p, 'busId')
        if bus_id:
            route.bus = Bus.objects.filter(college=college, bus_id=bus_id).first()
        route.save()
        for idx, stop in enumerate(stops):
            if not isinstance(stop, dict):
                raise ApiError('Each stop must be an object.')
            stop_name = p_str(stop, 'name')
            if not stop_name:
                raise ApiError('Every stop needs a name.')
            kind = p_str(stop, 'kind')
            RouteStop.objects.create(
                route=route, stop_key=p_str(stop, 'id') or f's{idx + 1}', name=stop_name, sequence=idx + 1,
                scheduled_time=portal.p_time(stop.get('time') or '08:00', 'Stop time'),
                window_close=portal.p_time(stop.get('windowClose') or stop.get('time') or '08:05', 'Stop window close'),
                kind=kind if kind in ('pickup', 'drop', 'both') else 'pickup',
                map_x=p_int(stop, 'x'), map_y=p_int(stop, 'y'),
            )
        portal.write_audit(actor, 'Created route', f'{route.short_name} · {name}')
    route = Route.objects.select_related('bus').prefetch_related('stops').get(pk=route.pk)
    return Response(portal.route_record(route), status=201)


@endpoint(['GET', 'DELETE'])
def app_route_detail(request, key):
    actor = request.user
    college = tenant(request)
    route = Route.objects.select_related('bus').prefetch_related('stops').filter(
        college=college, record_key=portal.route_key(college.id, key)).first()
    if route is None:
        raise ApiError('Route not found in this school.', 404)
    if request.method == 'GET':
        return Response(portal.route_record(route))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    label = f'{route.short_name} · {route.name}'
    route.delete()
    portal.write_audit(actor, 'Deleted route', label)
    return Response(status=204)


# ------------------------------------------------------------------- drivers --

@endpoint(['POST'])
def app_drivers(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    obj = portal.ADAPTERS['drivers'].create(college, actor, body(request))
    portal.write_audit(actor, 'Added driver', obj.name)
    return Response(portal.driver_record(obj), status=201)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_driver_detail(request, key):
    actor = request.user
    college = tenant(request)
    driver = portal.Driver.objects.filter(college=college, record_key=key).first()
    if driver is None:
        raise ApiError('Driver not found in this school.', 404)
    if request.method == 'GET':
        return Response(portal.driver_record(driver))
    need_role(request, Role.ADMIN, Role.PRINCIPAL)
    if request.method == 'DELETE':
        label = driver.name
        driver.delete()
        portal.write_audit(actor, 'Removed driver', label)
        return Response(status=204)
    portal.ADAPTERS['drivers'].update(driver, body(request), actor)
    return Response(portal.driver_record(driver))


# ---------------------------------------------------------------- fees -------

@endpoint(['POST'])
def app_fees(request):
    actor = request.user
    college = tenant(request)
    need_role(request, Role.ADMIN, Role.PRINCIPAL, Role.ACCOUNTANT, Role.PARENT, Role.STUDENT)
    p = body(request)
    sid = p_str(p, 'studentId')
    student = Student.objects.filter(college=college, student_id=sid).first()
    if student is None:
        raise ApiError('Student not found in this school.', 404)
    if actor.role == Role.PARENT and not ParentLink.objects.filter(parent=actor, student=student, verified=True).exists():
        raise ApiError('You can pay fees only for your own child.', 403)
    if actor.role == Role.STUDENT and student.user_id != actor.pk:
        raise ApiError('You can pay fees only for your own account.', 403)
    amount = p_int(p, 'amount')
    if amount <= 0:
        raise ApiError('Enter a valid amount.')
    due = student.fee_total - student.fee_paid
    if amount > due:
        raise ApiError(f'Amount exceeds the outstanding balance of Rs {due:,}.')
    method = p_str(p, 'method', 'UPI')
    if method not in ('UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'):
        raise ApiError('Choose a valid payment method.')
    key = p_str(p, 'id') or gen_key('TXN')
    existing = FeeTransaction.objects.select_related('student').filter(record_key=key).first()
    if existing is not None:
        return Response(portal.fee_record(existing))
    with transaction.atomic():
        txn = FeeTransaction.objects.create(
            college=college, record_key=key, student=student, amount=amount, method=method, status='success',
            receipt_no=p_str(p, 'receiptNo'), purpose=p_str(p, 'purpose'), recorded_by=actor,
        )
        student.fee_paid = student.fee_paid + amount
        student.save(update_fields=['fee_paid', 'updated_at'])
        portal.write_audit(actor, 'Recorded fee payment', f'{student.name} · Rs {amount:,} · {method}')
    return Response(portal.fee_record(txn), status=201)


@endpoint(['GET', 'PATCH'])
def app_fee_detail(request, key):
    actor = request.user
    college = tenant(request)
    txn = FeeTransaction.objects.select_related('student').filter(college=college, record_key=key).first()
    if txn is None:
        raise ApiError('Transaction not found.', 404)
    if request.method == 'GET':
        return Response(portal.fee_record(txn))
    need_role(request, Role.ADMIN, Role.PRINCIPAL, Role.ACCOUNTANT)
    p = body(request)
    if p_str(p, 'status') != 'refunded':
        raise ApiError('Only a refund can be applied to a recorded payment.')
    if txn.status != 'success':
        raise ApiError('Only successful payments can be refunded.')
    with transaction.atomic():
        txn.status = 'refunded'
        txn.save(update_fields=['status', 'updated_at'])
        student = txn.student
        student.fee_paid = max(0, student.fee_paid - int(txn.amount))
        student.save(update_fields=['fee_paid', 'updated_at'])
        portal.write_audit(actor, 'Refunded fee payment', f'{student.name} · Rs {txn.amount}')
    return Response(portal.fee_record(txn))


# ------------------------------------------------------------ notifications --

def _notification_out(n):
    n = Notification.objects.select_related('recipient_user', 'student').get(pk=n.pk)
    return portal.notification_record(n)


@endpoint(['POST'])
def app_notifications(request):
    actor = request.user
    college = tenant(request)
    p = body(request)
    title = p_str(p, 'title')
    message = p_str(p, 'message')
    if not title or not message:
        raise ApiError('A notification needs a title and a message.')
    key = p_str(p, 'id') or gen_key('ntf')
    existing = Notification.objects.filter(record_key=key).first()
    if existing is not None:
        return Response(_notification_out(existing))
    dedupe = p_str(p, 'dedupeKey') or None
    if dedupe:
        existing = Notification.objects.filter(dedupe_key=dedupe).first()
        if existing is not None:
            return Response(_notification_out(existing))
    recipient_role = p_str(p, 'recipientRole', 'all')
    if recipient_role not in set(Role.values) | {'all'}:
        raise ApiError('Invalid recipient role.')
    recipient = None
    uid = p_str(p, 'recipientUserId')
    if uid:
        recipient = User.objects.filter(record_key=uid, college=college).first()
        if recipient is None:
            raise ApiError('Recipient account not found in this school.', 404)
    student = None
    sid = p_str(p, 'studentId')
    if sid:
        student = Student.objects.filter(college=college, student_id=sid).first()
    category = p_str(p, 'category', 'system')
    if category not in ('transport', 'fee', 'academic', 'exam', 'system', 'emergency', 'announcement'):
        category = 'system'
    severity = p_str(p, 'severity', 'info')
    if severity not in ('info', 'success', 'warning', 'critical'):
        severity = 'info'
    meta = p.get('meta') if isinstance(p.get('meta'), dict) else {}
    notification = Notification.objects.create(
        college=college, record_key=key, recipient_role=recipient_role, recipient_user=recipient, student=student,
        title=title[:180], message=message, category=category, severity=severity,
        channels=p.get('channels') if isinstance(p.get('channels'), list) else ['inapp'],
        delivery=p.get('delivery') if isinstance(p.get('delivery'), dict) else {},
        dedupe_key=dedupe, link=p_str(p, 'link'), meta={str(k): str(v) for k, v in meta.items()},
    )
    return Response(_notification_out(notification), status=201)


@endpoint(['GET', 'PATCH', 'DELETE'])
def app_notification_detail(request, key):
    actor = request.user
    college = tenant(request)
    notification = Notification.objects.select_related('recipient_user', 'student').filter(college=college, record_key=key).first()
    if notification is None:
        raise ApiError('Notification not found.', 404)
    if request.method == 'GET':
        return Response(portal.notification_record(notification))
    if request.method == 'DELETE':
        if actor.role not in (Role.ADMIN, Role.PRINCIPAL):
            raise ApiError('Your role cannot delete notifications.', 403)
        notification.delete()
        return Response(status=204)
    allowed = actor.role in (Role.ADMIN, Role.PRINCIPAL)
    if not allowed:
        allowed = notification.recipient_user_id == actor.pk or (
            notification.recipient_user_id is None and notification.recipient_role in (actor.role, 'all'))
    if not allowed:
        raise ApiError('You can change only your own notifications.', 403)
    p = body(request)
    fields = []
    if 'read' in p:
        notification.read = p_bool(p, 'read')
        fields.append('read')
    if 'delivery' in p and isinstance(p.get('delivery'), dict):
        notification.delivery = p['delivery']
        fields.append('delivery')
    if 'retries' in p:
        notification.retries = p_int(p, 'retries')
        fields.append('retries')
    if fields:
        notification.save(update_fields=fields)
    return Response(_notification_out(notification))


@endpoint(['POST'])
def app_notifications_read_all(request):
    actor = request.user
    college = tenant(request)
    updated = Notification.objects.filter(college=college, read=False).filter(
        Q(recipient_user=actor) | Q(recipient_user__isnull=True, recipient_role=actor.role)
    ).update(read=True)
    return Response({'updated': updated})


# --------------------------------------------------- generic module records --

def _generic_upsert(college, tenant_id, collection, payload):
    key = p_str(payload, 'id') or gen_key(collection[:3])
    data = {k: v for k, v in payload.items() if k not in ('id', 'tenantId')}
    college_id = college.id if college else None
    row = GenericRecord.objects.filter(collection=collection, record_key=key).first()
    if row is None:
        row = GenericRecord.objects.create(collection=collection, record_key=key, college=college, payload=data)
        return Response(portal.generic_record_out(row, tenant_id), status=201)
    if row.college_id != college_id:
        raise ApiError('A record with this id already exists in another school.', 409)
    merged = dict(row.payload or {})
    merged.update(data)
    row.payload = merged
    row.save(update_fields=['payload', 'updated_at'])
    return Response(portal.generic_record_out(row, tenant_id))


@endpoint(['GET', 'POST'])
def app_records(request, collection):
    actor = request.user
    if not re.match(r'^[A-Za-z0-9_-]{1,60}$', collection):
        raise ApiError('Invalid module name.')
    if request.method == 'GET':
        if actor.role == Role.SUPERADMIN:
            if collection not in portal.PLATFORM_COLLECTIONS:
                raise ApiError('Super Admin cannot read school records.', 403)
            rows = [portal.generic_record_out(r, 'platform') for r in GenericRecord.objects.filter(college__isnull=True, collection=collection).order_by('-id')]
            return Response(rows)
        college = tenant(request)
        if not portal.can_read_collection(collection, actor.role):
            raise ApiError('Your role cannot read this module.', 403)
        return Response(portal.collection_rows(college, actor, collection))

    p = body(request)
    if actor.role == Role.SUPERADMIN:
        if collection not in portal.PLATFORM_COLLECTIONS:
            raise ApiError('Super Admin can only change platform records.', 403)
        return _generic_upsert(None, 'platform', collection, p)
    college = tenant(request)
    if collection in portal.PLATFORM_COLLECTIONS:
        raise ApiError('Only the platform Super Admin can change this module.', 403)
    if not portal.can_write(collection, actor.role):
        raise ApiError('Your role cannot change records in this module.', 403)
    if collection in portal.ADAPTERS:
        adapter = portal.ADAPTERS[collection]
        existing = adapter.base_qs(college).filter(record_key=p_str(p, 'id')).first() if p_str(p, 'id') else None
        if existing is not None:
            obj = adapter.update(existing, p, actor, partial=True)
            return Response(adapter.record(obj))
        obj = adapter.create(college, actor, p)
        return Response(adapter.record(obj), status=201)
    return _generic_upsert(college, college.id, collection, p)


@endpoint(['GET', 'PATCH', 'PUT', 'DELETE'])
def app_record_detail(request, collection, key):
    actor = request.user
    if not re.match(r'^[A-Za-z0-9_-]{1,60}$', collection):
        raise ApiError('Invalid module name.')
    if request.method == 'GET':
        if actor.role == Role.SUPERADMIN:
            if collection not in portal.PLATFORM_COLLECTIONS:
                raise ApiError('Super Admin cannot read school records.', 403)
            row = GenericRecord.objects.filter(college__isnull=True, collection=collection, record_key=key).first()
            if row is None:
                raise ApiError('Record not found.', 404)
            return Response(portal.generic_record_out(row, 'platform'))
        college = tenant(request)
        if not portal.can_read_collection(collection, actor.role):
            raise ApiError('Your role cannot read this module.', 403)
        rows = portal.collection_rows(college, actor, collection, only_key=key)
        if not rows:
            raise ApiError('Record not found.', 404)
        return Response(rows[0])

    if request.method == 'DELETE':
        if actor.role == Role.SUPERADMIN:
            if collection not in portal.PLATFORM_COLLECTIONS:
                raise ApiError('Super Admin can only change platform records.', 403)
            deleted, _ = GenericRecord.objects.filter(college__isnull=True, collection=collection, record_key=key).delete()
            if not deleted:
                raise ApiError('Record not found.', 404)
            return Response(status=204)
        college = tenant(request)
        if not portal.can_write(collection, actor.role):
            raise ApiError('Your role cannot change records in this module.', 403)
        if collection in portal.ADAPTERS:
            adapter = portal.ADAPTERS[collection]
            obj = adapter.base_qs(college).filter(record_key=key).first()
            if obj is None:
                raise ApiError('Record not found.', 404)
            obj.delete()
            return Response(status=204)
        deleted, _ = GenericRecord.objects.filter(college=college, collection=collection, record_key=key).delete()
        if not deleted:
            raise ApiError('Record not found.', 404)
        return Response(status=204)

    p = body(request)
    if actor.role == Role.SUPERADMIN:
        if collection not in portal.PLATFORM_COLLECTIONS:
            raise ApiError('Super Admin can only change platform records.', 403)
        row = GenericRecord.objects.filter(college__isnull=True, collection=collection, record_key=key).first()
        if row is None:
            raise ApiError('Record not found.', 404)
        merged = dict(row.payload or {})
        merged.update({k: v for k, v in p.items() if k not in ('id', 'tenantId')})
        row.payload = merged
        row.save(update_fields=['payload', 'updated_at'])
        return Response(portal.generic_record_out(row, 'platform'))

    college = tenant(request)
    if not portal.can_write(collection, actor.role):
        raise ApiError('Your role cannot change records in this module.', 403)
    if collection in portal.ADAPTERS:
        adapter = portal.ADAPTERS[collection]
        obj = adapter.base_qs(college).filter(record_key=key).first()
        if obj is None:
            raise ApiError('Record not found.', 404)
        adapter.update(obj, p, actor, partial=request.method == 'PATCH')
        return Response(adapter.record(obj))
    row = GenericRecord.objects.filter(college=college, collection=collection, record_key=key).first()
    if row is None:
        raise ApiError('Record not found.', 404)
    merged = dict(row.payload or {})
    merged.update({k: v for k, v in p.items() if k not in ('id', 'tenantId')})
    row.payload = merged
    row.save(update_fields=['payload', 'updated_at'])
    return Response(portal.generic_record_out(row, college.id))
