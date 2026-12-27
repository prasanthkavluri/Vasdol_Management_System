"""Domain services: QR verification, transport attendance state machine,
absence detection and notification dispatch.

External channels (push via FCM, SMS, email, live GPS) are NOT connected by
default. When credentials are missing, notifications are stored with a
``simulated`` delivery marker instead of being silently reported as sent.
"""
import hashlib
import hmac
from datetime import datetime

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import (
    AuditLog, FeeTransaction, Notification, Role, ScanRecord, Student,
    TransportAttendance, Trip,
)

# ---------------------------------------------------------------- QR tokens --

def qr_token_for(college_id: str, student_id: str) -> str:
    """Deterministic signed token printed on the student ID card.

    In production the secret must be a per-deployment key (QR_SIGNING_KEY);
    the default derives from SECRET_KEY.
    """
    key = getattr(settings, 'QR_SIGNING_KEY', '') or settings.SECRET_KEY
    msg = f'{college_id}:{student_id}'.encode()
    return hmac.new(key.encode(), msg, hashlib.sha256).hexdigest()[:40]


def parse_qr_payload(payload: str):
    """Accepted formats: ``EDUSPHERE|<college>|<studentId>|<token>``,
    ``EDUSPHERE:<college>:<studentId>:<token>``, or JSON with ``college``,
    ``studentId`` and ``token``."""
    payload = (payload or '').strip()
    if not payload:
        return None
    if payload.startswith('{'):
        import json
        try:
            data = json.loads(payload)
        except ValueError:
            return None
        if not all(k in data for k in ('college', 'studentId', 'token')):
            return None
        return {'college': str(data['college']), 'studentId': str(data['studentId']), 'token': str(data['token'])}
    for sep in ('|', ':'):
        parts = payload.split(sep)
        if len(parts) == 4 and parts[0] == 'EDUSPHERE':
            return {'college': parts[1], 'studentId': parts[2], 'token': parts[3]}
    return None


# ---------------------------------------------------- Attendance state machine

class ScanRejected(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code
        self.message = message


def _minutes(hhmm: str) -> int:
    h, m = hhmm.split(':')[:2]
    return int(h) * 60 + int(m)


def _trip_clock(trip: Trip):
    if trip.sim_time:
        return trip.sim_time
    return timezone.localtime().time()


def _result(code, message, ok=False, attendance=None):
    return {'ok': ok, 'code': code, 'message': message, 'attendance': attendance}


def _log(college, trip, student, student_name, mode, ok, code, message, driver, bus, device_id=''):
    ScanRecord.objects.create(
        college=college, trip=trip, student=student, student_name=student_name,
        mode=mode, result='success' if ok else 'rejected', code=code, message=message[:240],
        driver=driver, bus=bus, device_id=device_id or '',
    )


def _notify_parent(college, student, title, message, mode, stop_name, channels=None):
    """Create a parent notification and attempt delivery.

    Push (FCM) and SMS are only attempted when configured. Otherwise the
    delivery map records ``simulated`` so the UI never claims a real send.
    """
    from .tasks import deliver_notification

    channels = channels or ['in_app', 'push', 'sms']
    dedupe = f'parent:{student.id}:{mode}:{timezone.localdate()}'
    existing = Notification.objects.filter(dedupe_key=dedupe).first()
    if existing:
        return existing
    notif = Notification.objects.create(
        college=college, recipient_role=Role.PARENT, student=student,
        title=title, message=message, category='transport', severity='info',
        channels=channels, dedupe_key=dedupe, link='/app/parent/transport',
        meta={'studentId': student.student_id, 'stop': stop_name, 'mode': mode},
        delivery={
            'in_app': 'delivered',
            'push': 'queued' if settings.FCM_CREDENTIALS_FILE else 'simulated',
            'sms': 'queued' if settings.SMS_PROVIDER_API_KEY else 'simulated',
        },
    )
    # Also notify the class teacher dashboard.
    Notification.objects.create(
        college=college, recipient_role=Role.TEACHER, student=student,
        title=title, message=message, category='transport', severity='info',
        channels=['in_app'], dedupe_key=dedupe + ':teacher', link='/app/teacher/transport',
        delivery={'in_app': 'delivered'}, meta={'studentId': student.student_id},
    )
    if settings.FCM_CREDENTIALS_FILE or settings.SMS_PROVIDER_API_KEY:
        transaction.on_commit(lambda: deliver_notification.delay(notif.id))
    return notif


@transaction.atomic
def scan_student(user, payload: str, mode: str, device_id: str = ''):
    """Validate a QR scan against the driver's active trip.

    Returns a dict ``{ok, code, message, attendance}``. Every attempt, successful
    or rejected, is written to ``ScanRecord``. Codes mirror the frontend engine:
    NO_TRIP, INVALID_QR, WRONG_TENANT, NOT_FOUND, WRONG_BUS, DUPLICATE,
    EXCUSED, NOT_BOARDED, WRONG_STOP, WINDOW_CLOSED, NO_BOARDING_RECORD,
    NOT_AT_DESTINATION, TRIP_CLOSED.
    """
    mode = 'DROP' if str(mode).upper() == 'DROP' else 'BOARD'
    college = user.college
    trip = Trip.objects.select_related('bus', 'route').filter(college=college, driver=user, status='active').first()
    parsed = parse_qr_payload(payload)

    def reject(code, message, student=None):
        _log(college, trip, student, student.name if student else '', mode, False, code, message, user, trip.bus if trip else None, device_id)
        return _result(code, message, ok=False)

    if trip is None:
        return reject('NO_TRIP', 'Start a trip before scanning student IDs.')
    if trip.status != 'active':
        return reject('TRIP_CLOSED', 'This trip is closed. Scans are no longer accepted.')
    if not parsed:
        return reject('INVALID_QR', 'This QR code is not a valid EduSphere student ID.')
    if parsed['college'] not in (college.id, college.code):
        return reject('WRONG_TENANT', 'This student ID belongs to another institution.')

    student = Student.objects.select_related('pickup_stop').filter(college=college, student_id=parsed['studentId'], active=True).first()
    if student is None:
        return reject('NOT_FOUND', f"No active student found with ID {parsed['studentId']}.")
    if not hmac.compare_digest(parsed['token'], qr_token_for(college.id, student.student_id)):
        return reject('INVALID_QR', 'The QR signature does not match this student record.', student)
    if student.bus_id != trip.bus_id:
        bus_label = student.bus.bus_id if student.bus_id else 'no bus'
        return reject('WRONG_BUS', f'{student.name} ({student.student_id}) is assigned to {bus_label}, not {trip.bus.bus_id}. Do not mark attendance.', student)

    clock = _trip_clock(trip)
    stops = list(trip.route.stops.all())

    if mode == 'BOARD':
        stop = trip.route.stops.filter(sequence=trip.current_stop_index + 1).first() or (stops[0] if stops else None)
        if stop is None or stop.kind not in ('pickup', 'both'):
            stop = next((s for s in stops if s.kind in ('pickup', 'both') and s.sequence >= trip.current_stop_index + 1), stops[0] if stops else None)
        att, _ = TransportAttendance.objects.select_for_update().get_or_create(
            trip=trip, student=student,
            defaults={'college': college, 'stop': stop or student.pickup_stop, 'status': 'EXPECTED'},
        )
        # State checks first: an already-boarded or excused student is rejected
        # before stop/window checks so the driver sees the most useful reason.
        if att.status == 'EXCUSED':
            return reject('EXCUSED', f'{student.name} is marked excused for this trip.', student)
        if att.status in ('BOARDED', 'DROPPED'):
            return reject('DUPLICATE', f'{student.name} already boarded at {att.board_time:%H:%M}.', student)
        if student.pickup_stop_id and stop and student.pickup_stop_id != stop.id:
            return reject('WRONG_STOP', f"{student.name}'s pickup stop is {student.pickup_stop.name}, not {stop.name}.", student)
        if stop and clock > stop.window_close:
            return reject('WINDOW_CLOSED', f'The boarding window at {stop.name} closed at {stop.window_close:%H:%M}.', student)
        att.status = 'BOARDED'
        att.board_time = clock
        att.board_method = 'QR'
        att.board_stop = stop
        att.save()
        _log(college, trip, student, student.name, mode, True, 'VALID', f'{student.name} boarded {trip.bus.bus_id} at {stop.name if stop else "pickup stop"}.', user, trip.bus, device_id)
        _notify_parent(college, student, f'{student.name} boarded {trip.bus.bus_id}',
                       f'{student.name} boarded {trip.bus.bus_id} at {stop.name if stop else "the pickup stop"} at {clock:%H:%M}.', 'BOARD', stop.name if stop else '')
        return _result('VALID', f'{student.name} boarded {trip.bus.bus_id}. Parent notification created.', True, att)

    # ---- DROP-OFF ----
    att = TransportAttendance.objects.select_for_update().filter(trip=trip, student=student).first()
    if att is None:
        return reject('NO_BOARDING_RECORD', f'{student.name} has no boarding record on this trip.', student)
    if att.status == 'EXCUSED':
        return reject('EXCUSED', f'{student.name} is marked excused for this trip.', student)
    if att.status != 'BOARDED':
        return reject('NOT_BOARDED', f'{student.name} is not currently on the bus.', student)
    drop_stop = stops[-1] if stops else None
    if drop_stop is None or trip.current_stop_index + 1 < len(stops):
        current = stops[trip.current_stop_index] if trip.current_stop_index < len(stops) else None
        return reject('NOT_AT_DESTINATION', f'Drop-off is allowed only at the final stop ({drop_stop.name if drop_stop else "campus gate"}). Current stop: {current.name if current else "—"}.', student)
    att.status = 'DROPPED'
    att.drop_time = clock
    att.drop_method = 'QR'
    att.drop_stop = drop_stop
    att.save()
    _log(college, trip, student, student.name, mode, True, 'VALID', f'{student.name} dropped safely at {drop_stop.name}.', user, trip.bus, device_id)
    _notify_parent(college, student, f'{student.name} dropped safely at campus',
                   f'{student.name} was dropped safely at {drop_stop.name} at {clock:%H:%M}.', 'DROP', drop_stop.name)
    return _result('VALID', f'{student.name} dropped safely at {drop_stop.name}. Parent notification created.', True, att)


@transaction.atomic
def start_trip(user, trip):
    if trip.college_id != user.college_id or trip.driver_id != user.id:
        raise ScanRejected('WRONG_TENANT', 'You can only start your own assigned trip.')
    if trip.status == 'active':
        return trip
    trip.status = 'active'
    trip.started_at = timezone.now()
    trip.current_stop_index = 0
    trip.save(update_fields=['status', 'started_at', 'current_stop_index', 'updated_at'])
    trip.bus.status = 'on_trip'
    trip.bus.save(update_fields=['status', 'updated_at'])
    # Prepare an EXPECTED row for every student on this bus.
    stop_ids = list(trip.route.stops.values_list('id', flat=True))
    for s in Student.objects.filter(college_id=user.college_id, bus_id=trip.bus_id, active=True):
        TransportAttendance.objects.get_or_create(
            trip=trip, student=s,
            defaults={'college_id': user.college_id, 'stop_id': s.pickup_stop_id or stop_ids[0], 'status': 'EXPECTED'},
        )
    AuditLog.objects.create(college_id=user.college_id, actor=user, actor_name=user.name, action='Started trip', target=f'{trip.bus.bus_id} · {trip.route.name}')
    return trip


@transaction.atomic
def advance_trip(user, trip):
    """Move the trip to the next stop. Closing it marks un-boarded students
    as NOT_BOARDED (unless excused) and raises parent alerts."""
    if trip.college_id != user.college_id or trip.driver_id != user.id:
        raise ScanRejected('WRONG_TENANT', 'You can only advance your own trip.')
    stops = list(trip.route.stops.all())
    if trip.current_stop_index + 1 < len(stops):
        trip.current_stop_index += 1
        trip.save(update_fields=['current_stop_index', 'updated_at'])
        flipped = run_absence_check(trip)
        return {'status': 'active', 'stopIndex': trip.current_stop_index, 'absent': flipped}
    trip.status = 'completed'
    trip.ended_at = timezone.now()
    trip.save(update_fields=['status', 'ended_at', 'updated_at'])
    trip.bus.status = 'idle'
    trip.bus.save(update_fields=['status', 'updated_at'])
    flipped = run_absence_check(trip, closing=True)
    AuditLog.objects.create(college_id=user.college_id, actor=user, actor_name=user.name, action='Completed trip', target=f'{trip.bus.bus_id} · {trip.route.name}')
    return {'status': 'completed', 'stopIndex': trip.current_stop_index, 'absent': flipped}


# ------------------------------------------------------------ Absence engine

def run_absence_check(trip: Trip, closing: bool = False) -> int:
    """Mark EXPECTED students as NOT_BOARDED once their pickup window closes.

    A student is never marked absent before the pickup stop's window_close.
    EXCUSED students are skipped and get no alert. Idempotent: repeats do not
    re-alert. Returns the number of newly marked absences.
    """
    clock = _trip_clock(trip)
    stops = list(trip.route.stops.all())
    marked = 0
    rows = TransportAttendance.objects.select_related('student', 'stop').filter(trip=trip, status='EXPECTED')
    for att in rows:
        stop = att.stop or (stops[0] if stops else None)
        if stop is None:
            continue
        # Only evaluate the current stop (or everything when closing).
        if not closing and stop.sequence > trip.current_stop_index + 1:
            continue
        if clock <= stop.window_close and not closing:
            continue
        att.status = 'NOT_BOARDED'
        att.absence_reason = 'Pickup window closed without a boarding scan'
        att.save(update_fields=['status', 'absence_reason', 'updated_at'])
        marked += 1
        student = att.student
        if not att.parent_notified:
            _notify_parent(
                trip.college, student,
                f'Transport Alert: {student.name} did not board {trip.bus.bus_id}',
                f'Your child {student.name} ({student.student_id}) has not boarded {trip.bus.bus_id} at {stop.name}. '
                f'Expected pickup window closed at {stop.window_close:%H:%M}. Please contact the transport desk if you need help.',
                'ABSENCE', stop.name,
            )
            att.parent_notified = True
            att.notification_sent_at = timezone.now()
            att.save(update_fields=['parent_notified', 'notification_sent_at', 'updated_at'])
        AuditLog.objects.create(
            college=trip.college, actor_name='Absence engine', action='Marked student NOT_BOARDED',
            target=f'{student.name} ({student.student_id}) · {trip.bus.bus_id} · {stop.name}',
        )
    return marked


def apply_planned_absence(user, student: Student, reason: str):
    """Parent reports a planned absence. Sets EXCUSED, suppresses alerts."""
    trip = Trip.objects.filter(college_id=student.college_id, bus_id=student.bus_id, status='active').order_by('-date').first()
    if trip is None:
        raise ScanRejected('NO_TRIP', 'There is no active trip for this bus today.')
    att = TransportAttendance.objects.filter(trip=trip, student=student).first()
    if att and att.status in ('BOARDED', 'DROPPED'):
        raise ScanRejected('ALREADY_BOARDED', f'{student.name} has already boarded today and cannot be marked absent.')
    if att is None:
        stop = student.pickup_stop or trip.route.stops.first()
        att = TransportAttendance.objects.create(college_id=student.college_id, trip=trip, student=student, stop=stop, status='EXCUSED')
    att.status = 'EXCUSED'
    att.absence_reason = reason[:240]
    att.save(update_fields=['status', 'absence_reason', 'updated_at'])
    AuditLog.objects.create(college_id=user.college_id, actor=user, actor_name=user.name, action='Reported planned absence', target=f'{student.name} ({student.student_id}) · {reason[:120]}')
    return att


# ------------------------------------------------------------------ Payments

def create_fee_transaction(user, student, amount, method, purpose='', gateway=None):
    """Record a fee payment.

    With Razorpay configured, ``gateway='razorpay'`` creates an order and the
    transaction stays ``pending`` until the signature-verified webhook marks it
    success. Without keys, the request is rejected with ``gateway_not_configured``
    instead of pretending the payment succeeded. Counter payments (cash/UPI
    recorded by the accountant) are saved as success with a receipt number.
    """
    amount = int(round(float(amount)))
    if amount <= 0:
        raise ScanRejected('INVALID_AMOUNT', 'Amount must be greater than zero.')
    due = student.fee_total - student.fee_paid
    if amount > due:
        raise ScanRejected('EXCEEDS_DUE', f'Amount exceeds the outstanding balance of ₹{due:,}.')
    receipt = ''
    if method != 'Cash' or gateway is None:
        count = FeeTransaction.objects.filter(college_id=student.college_id).count() + 1850
        receipt = f'RCPT/{timezone.localdate().year % 100}-{(timezone.localdate().year + 1) % 100}/{count}'
    status = 'success'
    order_id = ''
    if gateway == 'razorpay':
        if not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET):
            raise ScanRejected('GATEWAY_NOT_CONFIGURED', 'Razorpay keys are not configured on the server.')
        import razorpay  # imported lazily so the app runs without keys
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        order = client.order.create({'amount': amount * 100, 'currency': 'INR', 'receipt': receipt or 'edusphere'})
        order_id = order['id']
        status = 'pending'
        receipt = ''
    txn = FeeTransaction.objects.create(
        college_id=student.college_id, student=student, amount=amount, method=method,
        status=status, receipt_no=receipt, purpose=purpose[:160], recorded_by=user,
        gateway_order_id=order_id, gateway_payment_id=order_id if gateway == 'razorpay' else '',
    )
    if status == 'success':
        student.fee_paid += amount
        student.save(update_fields=['fee_paid', 'updated_at'])
    AuditLog.objects.create(college_id=student.college_id, actor=user, actor_name=user.name, action='Recorded fee payment', target=f'{student.name} · ₹{amount:,} · {method}')
    return txn


def verify_razorpay_webhook(body: bytes, signature: str):
    """Return (event, payment_id, order_id) when the webhook signature is valid."""
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        raise ScanRejected('GATEWAY_NOT_CONFIGURED', 'Razorpay webhook secret is not configured.')
    import hashlib
    import hmac as _hmac
    import json
    expected = _hmac.new(settings.RAZORPAY_WEBHOOK_SECRET.encode(), body, hashlib.sha256).hexdigest()
    if not _hmac.compare_digest(expected, signature or ''):
        raise ScanRejected('INVALID_SIGNATURE', 'Webhook signature verification failed.')
    data = json.loads(body.decode())
    entity = data.get('payload', {}).get('payment', {}).get('entity', {})
    return data.get('event'), entity.get('id', ''), entity.get('order_id', '')
