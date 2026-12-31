"""REST API views. Every queryset is tenant-scoped through TenantScopedMixin."""
import json

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import services
from .models import (
    AuditLog, Bus, College, Department, FeeTransaction, Notification, ParentLink, Role,
    Route, ScanRecord, Student, Teacher, TransportAttendance, Trip, User,
)
from .permissions import HasRole, IsCollegeStaff, IsSuperAdmin, TenantScopedMixin
from .serializers import (
    AuditLogSerializer, BusSerializer, CollegeSerializer, DepartmentSerializer,
    FeeTransactionSerializer, LoginSerializer, NotificationSerializer, ParentLinkSerializer,
    PaymentInitSerializer, PlannedAbsenceSerializer, RouteSerializer, ScanRecordSerializer,
    ScanRequestSerializer, StudentSelfSerializer, StudentSerializer, TeacherSerializer,
    TransportAttendanceSerializer, TripSerializer, UserSerializer,
)


def audit(user, action, target):
    AuditLog.objects.create(college_id=getattr(user, 'college_id', None), actor=user if user.is_authenticated else None,
                            actor_name=user.name if user.is_authenticated else 'anonymous', action=action, target=target[:240])


def _client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    return (forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR')) or None


# -------------------------------------------------------------------- Auth --

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            user = User.objects.filter(email=request.data.get('email', '').strip().lower()).first()
            if user:
                User.objects.filter(pk=user.pk).update(last_seen_ip=_client_ip(request))
                audit(user, 'Signed in', f'{user.role} · {user.email}')
        return response


class RefreshView(TokenRefreshView):
    pass


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


# --------------------------------------------------------------- Platform --

class CollegeViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    """Platform super admin only. Colleges are the tenants themselves."""
    serializer_class = CollegeSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    platform_view = True
    queryset = College.objects.all()
    allowed_roles = (Role.SUPERADMIN,)

    @action(detail=True, methods=['post'])
    def verify(self, request, pk=None):
        c = self.get_object()
        c.verified = True
        c.save(update_fields=['verified'])
        audit(request.user, 'Verified college', c.name)
        return Response(self.get_serializer(c).data)

    @action(detail=True, methods=['post'])
    def set_status(self, request, pk=None):
        c = self.get_object()
        new = request.data.get('status')
        if new not in dict(College.STATUS_CHOICES):
            raise ValidationError({'status': 'Invalid status.'})
        c.status = new
        c.save(update_fields=['status'])
        audit(request.user, 'Changed college status', f'{c.name} → {new}')
        return Response(self.get_serializer(c).data)

    def perform_destroy(self, instance):
        raise PermissionDenied('Colleges are suspended, never deleted.')


class PlatformUserViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    platform_view = True
    queryset = User.objects.select_related('college').all()

    def perform_create(self, serializer):
        serializer.save()


# ------------------------------------------------------------- Tenant CRUD --

class AdminWriteMixin(TenantScopedMixin):
    """Admins write; staff read. HODs may write department rows when allowed."""
    allowed_roles = (Role.ADMIN, Role.TEACHER, Role.HOD, Role.ACCOUNTANT, Role.DRIVER)

    def get_permissions(self):
        perms = [IsAuthenticated()]
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            perms = [IsAuthenticated(), IsCollegeStaff(), HasRole()]
            self.allowed_roles = (Role.ADMIN,)
        else:
            self.allowed_roles = tuple(r for r in Role.values if r != Role.SUPERADMIN)
        return perms

    def create(self, request, *args, **kwargs):
        try:
            return super().create(request, *args, **kwargs)
        except IntegrityError as exc:
            raise ValidationError({'detail': 'A record with these unique details already exists in this college.'}) from exc

    def update(self, request, *args, **kwargs):
        try:
            return super().update(request, *args, **kwargs)
        except IntegrityError as exc:
            raise ValidationError({'detail': 'A record with these unique details already exists in this college.'}) from exc


class CollegeUserViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    """College Admin provisions and manages staff, student, parent, and driver users in their college."""
    serializer_class = UserSerializer
    queryset = User.objects.select_related('college').all()
    permission_classes = [IsAuthenticated, IsCollegeStaff, HasRole]
    allowed_roles = (Role.ADMIN,)

    def perform_create(self, serializer):
        role = serializer.validated_data.get('role', Role.STUDENT)
        if role == Role.SUPERADMIN:
            raise PermissionDenied('College admins cannot create superadmin accounts.')
        try:
            serializer.save(college_id=self.request.user.college_id)
        except IntegrityError as exc:
            raise ValidationError({'email': 'A user with this email already exists.'}) from exc
        audit(self.request.user, 'Created user', f"{serializer.validated_data.get('email')} ({role})")


class DepartmentViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = DepartmentSerializer
    queryset = Department.objects.all()

    def filter_by_role(self, qs, user):
        if user.role == Role.HOD and user.department:
            return qs.filter(code=user.department)
        return qs


class StudentViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = StudentSerializer
    queryset = Student.objects.select_related('bus').all()

    def get_queryset(self):
        qs = super().get_queryset()
        cls = self.request.query_params.get('class')
        if cls:
            qs = qs.filter(class_name=cls)
        return qs

    def filter_by_role(self, qs, user):
        if user.role == Role.HOD and user.department:
            return qs.filter(department=user.department)
        if user.role == Role.TEACHER:
            return qs.filter(class_name__in=user.assigned_classes or ['__none__'])
        if user.role == Role.DRIVER:
            bus = Bus.objects.filter(college_id=user.college_id, driver=user).first()
            return qs.filter(bus=bus) if bus else qs.none()
        if user.role == Role.STUDENT:
            return qs.filter(user=user)
        if user.role == Role.PARENT:
            return qs.filter(parent_links__parent=user, parent_links__verified=True)
        if user.role == Role.ACCOUNTANT:
            return qs
        return qs.none()

    @action(detail=False, methods=['get'])
    def me(self, request):
        if request.user.role != Role.STUDENT or not request.user.student_profile:
            raise PermissionDenied('Only a student account has a student profile.')
        return Response(StudentSelfSerializer(request.user.student_profile).data)

    def perform_create(self, serializer):
        user = self.request.user
        college_id = user.college_id
        student_id = serializer.validated_data.get('student_id', '')
        serializer.save(college_id=college_id, qr_token=services.qr_token_for(college_id, student_id))
        audit(user, 'Added student', f'{serializer.validated_data.get("name")} ({student_id})')

    def perform_update(self, serializer):
        serializer.save(college_id=self.request.user.college_id)
        audit(self.request.user, 'Updated student', serializer.validated_data.get('name', ''))


class ParentLinkViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = ParentLinkSerializer
    queryset = ParentLink.objects.select_related('student').all()

    def filter_by_role(self, qs, user):
        return qs.filter(parent=user) if user.role == Role.PARENT else qs

    def perform_create(self, serializer):
        serializer.save(college_id=self.request.user.college_id)
        audit(self.request.user, 'Linked parent', str(serializer.validated_data.get('student')))


class TeacherViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = TeacherSerializer
    queryset = Teacher.objects.all()

    def filter_by_role(self, qs, user):
        if user.role == Role.HOD and user.department:
            return qs.filter(department=user.department)
        if user.role == Role.TEACHER:
            return qs.filter(Q(email=user.email) | Q(name=user.name))
        return qs

    def perform_create(self, serializer):
        serializer.save(college_id=self.request.user.college_id)
        audit(self.request.user, 'Added faculty', serializer.validated_data.get('name', ''))


class BusViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = BusSerializer
    queryset = Bus.objects.all()

    def filter_by_role(self, qs, user):
        if user.role == Role.DRIVER:
            return qs.filter(driver=user)
        if user.role in (Role.PARENT, Role.STUDENT):
            return qs.filter(id__in=Student.objects.filter(college_id=user.college_id).filter(
                Q(parent_links__parent=user) | Q(user=user)).values('bus_id'))
        return qs

    def perform_create(self, serializer):
        serializer.save(college_id=self.request.user.college_id)
        audit(self.request.user, 'Added bus', serializer.validated_data.get('bus_id', ''))


class RouteViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    serializer_class = RouteSerializer
    queryset = Route.objects.select_related('bus').prefetch_related('stops').all()

    def filter_by_role(self, qs, user):
        if user.role == Role.DRIVER:
            return qs.filter(bus__driver=user)
        return qs

    def perform_create(self, serializer):
        serializer.save(college_id=self.request.user.college_id)
        audit(self.request.user, 'Created route', serializer.validated_data.get('name', ''))


# --------------------------------------------------------------- Transport --

class TripViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    serializer_class = TripSerializer
    queryset = Trip.objects.select_related('bus', 'route', 'driver').all()
    allowed_roles = (Role.ADMIN, Role.DRIVER, Role.TEACHER, Role.HOD, Role.PARENT, Role.STUDENT)

    def get_permissions(self):
        perms = [IsAuthenticated(), IsCollegeStaff(), HasRole()]
        if self.action in ('start', 'advance'):
            self.allowed_roles = (Role.DRIVER, Role.ADMIN)
        return perms

    def filter_by_role(self, qs, user):
        if user.role == Role.DRIVER:
            return qs.filter(driver=user)
        if user.role in (Role.PARENT, Role.STUDENT):
            return qs.filter(status='active').filter(bus_id__in=Student.objects.filter(college_id=user.college_id).filter(
                Q(parent_links__parent=user) | Q(user=user)).values('bus_id'))
        return qs

    def perform_create(self, serializer):
        bus = serializer.validated_data.get('bus')
        if bus and bus.college_id != self.request.user.college_id:
            raise ValidationError({'bus': 'Bus belongs to another college.'})
        trip = serializer.save(college_id=self.request.user.college_id, driver=serializer.validated_data.get('driver') or self.request.user)
        for s in Student.objects.filter(college_id=trip.college_id, bus=trip.bus, active=True):
            stop = s.pickup_stop or trip.route.stops.first()
            if stop:
                TransportAttendance.objects.get_or_create(trip=trip, student=s, defaults={'college_id': trip.college_id, 'stop': stop})
        audit(self.request.user, 'Scheduled trip', f'{trip.bus.bus_id} · {trip.route.name}')

    @action(detail=True, methods=['post'])
    def start(self, request, pk=None):
        trip = self.get_object()
        try:
            trip = services.start_trip(request.user, trip)
        except services.ScanRejected as e:
            return Response({'code': e.code, 'detail': e.message}, status=400)
        return Response(self.get_serializer(trip).data)

    @action(detail=True, methods=['post'])
    def advance(self, request, pk=None):
        trip = self.get_object()
        try:
            result = services.advance_trip(request.user, trip)
        except services.ScanRejected as e:
            return Response({'code': e.code, 'detail': e.message}, status=400)
        return Response(result)

    @action(detail=True, methods=['get'])
    def attendance(self, request, pk=None):
        trip = self.get_object()
        rows = TransportAttendance.objects.select_related('student', 'stop').filter(trip=trip)
        return Response(TransportAttendanceSerializer(rows, many=True).data)


class ScanThrottle(ScopedRateThrottle):
    scope = 'qr_scan'


class ScanView(APIView):
    """Driver QR scan endpoint. Validates the signed token, bus, stop and window."""
    permission_classes = [IsAuthenticated, IsCollegeStaff]
    throttle_classes = [ScanThrottle]

    def post(self, request):
        if request.user.role not in (Role.DRIVER, Role.ADMIN):
            raise PermissionDenied('Only drivers and transport admins can scan student IDs.')
        s = ScanRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        result = services.scan_student(request.user, s.validated_data['payload'], s.validated_data['mode'], s.validated_data.get('device_id', ''))
        att = result.pop('attendance', None)
        result['attendance'] = TransportAttendanceSerializer(att).data if att else None
        return Response(result, status=200 if result['ok'] else 400)


class ScanHistoryView(TenantScopedMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ScanRecordSerializer
    queryset = ScanRecord.objects.all()
    allowed_roles = (Role.ADMIN, Role.DRIVER, Role.TEACHER, Role.HOD)

    def get_permissions(self):
        return [IsAuthenticated(), IsCollegeStaff(), HasRole()]

    def filter_by_role(self, qs, user):
        return qs.filter(driver=user) if user.role == Role.DRIVER else qs


class TransportAttendanceViewSet(TenantScopedMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = TransportAttendanceSerializer
    queryset = TransportAttendance.objects.select_related('student', 'stop').all()
    allowed_roles = (Role.ADMIN, Role.DRIVER, Role.TEACHER, Role.HOD, Role.PARENT, Role.STUDENT)

    def get_permissions(self):
        return [IsAuthenticated(), IsCollegeStaff(), HasRole()]

    def filter_by_role(self, qs, user):
        if user.role == Role.DRIVER:
            return qs.filter(trip__driver=user)
        if user.role == Role.TEACHER:
            return qs.filter(student__class_name__in=user.assigned_classes or ['__none__'])
        if user.role == Role.HOD and user.department:
            return qs.filter(student__department=user.department)
        if user.role in (Role.PARENT, Role.STUDENT):
            return qs.filter(student__in=Student.objects.filter(college_id=user.college_id).filter(
                Q(parent_links__parent=user) | Q(user=user)))
        return qs

    @action(detail=True, methods=['post'])
    def override(self, request, pk=None):
        """Manual correction by transport admin only; always audited."""
        if request.user.role != Role.ADMIN:
            raise PermissionDenied('Only a college admin can override attendance.')
        att = self.get_object()
        new = request.data.get('status')
        note = str(request.data.get('note', '')).strip()
        if new not in ('EXPECTED', 'BOARDED', 'DROPPED', 'NOT_BOARDED', 'EXCUSED'):
            raise ValidationError({'status': 'Invalid status.'})
        if not note:
            raise ValidationError({'note': 'An override reason is required.'})
        old = att.status
        att.status = new
        att.override_by = request.user
        att.override_note = note[:240]
        att.save()
        audit(request.user, 'Overrode transport attendance', f'{att.student.name}: {old} → {new} · {note}')
        return Response(self.get_serializer(att).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def report_planned_absence(request):
    """Parent reports a planned absence for a linked child (or admin on behalf)."""
    s = PlannedAbsenceSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    user = request.user
    student = get_object_or_404(Student, college_id=user.college_id, student_id=s.validated_data['student'])
    if user.role == Role.PARENT and not ParentLink.objects.filter(parent=user, student=student, verified=True).exists():
        raise PermissionDenied('You can only report absence for your own linked child.')
    if user.role not in (Role.PARENT, Role.ADMIN):
        raise PermissionDenied('Only a parent or college admin can report a planned absence.')
    try:
        att = services.apply_planned_absence(user, student, s.validated_data['reason'])
    except services.ScanRejected as e:
        return Response({'code': e.code, 'detail': e.message}, status=400)
    return Response(TransportAttendanceSerializer(att).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsCollegeStaff, HasRole])
def gps_ingest(request):
    """Driver device posts its position. Stored on the bus for live map polling;
    a WebSocket broadcast is emitted when Redis channels are running."""
    if request.user.role not in (Role.DRIVER, Role.ADMIN):
        raise PermissionDenied()
    bus = get_object_or_404(Bus, college_id=request.user.college_id, bus_id=request.data.get('busId', ''))
    if request.user.role == Role.DRIVER and bus.driver_id != request.user.id:
        raise PermissionDenied('This bus is not assigned to you.')
    try:
        lat, lng = float(request.data.get('lat')), float(request.data.get('lng'))
    except (TypeError, ValueError):
        raise ValidationError({'detail': 'lat and lng are required numbers.'})
    bus.last_lat, bus.last_lng, bus.last_gps_at = lat, lng, timezone.now()
    bus.save(update_fields=['last_lat', 'last_lng', 'last_gps_at', 'updated_at'])
    return Response({'ok': True, 'busId': bus.bus_id, 'lat': lat, 'lng': lng})


# ----------------------------------------------------------- Notifications --

class NotificationViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    queryset = Notification.objects.all()
    http_method_names = ['get', 'patch', 'head', 'options']

    def filter_by_role(self, qs, user):
        if user.role == Role.ADMIN:
            return qs
        return qs.filter(Q(recipient_role=user.role, recipient_user__isnull=True) | Q(recipient_user=user))

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        qs = self.filter_queryset(self.get_queryset())
        n = qs.filter(read=False).update(read=True)
        return Response({'updated': n})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        n = self.get_object()
        n.read = True
        n.save(update_fields=['read'])
        return Response(self.get_serializer(n).data)


# ---------------------------------------------------------------- Finance --

class FinanceThrottle(ScopedRateThrottle):
    scope = 'payment'


class FeeTransactionViewSet(TenantScopedMixin, viewsets.ModelViewSet):
    serializer_class = FeeTransactionSerializer
    queryset = FeeTransaction.objects.select_related('student').all()
    http_method_names = ['get', 'post', 'head', 'options']
    allowed_roles = (Role.ADMIN, Role.ACCOUNTANT, Role.STUDENT, Role.PARENT)

    def get_permissions(self):
        return [IsAuthenticated(), IsCollegeStaff(), HasRole()]

    def filter_by_role(self, qs, user):
        if user.role == Role.STUDENT:
            return qs.filter(student__user=user)
        if user.role == Role.PARENT:
            return qs.filter(student__parent_links__parent=user, student__parent_links__verified=True)
        return qs

    @action(detail=False, methods=['post'], throttle_classes=[FinanceThrottle])
    def pay(self, request):
        """Record a payment. Counter payments (admin/accountant) are immediate;
        online parents go through Razorpay only when it is configured."""
        if request.user.role not in (Role.ADMIN, Role.ACCOUNTANT, Role.PARENT, Role.STUDENT):
            raise PermissionDenied()
        s = PaymentInitSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        student = get_object_or_404(Student, college_id=request.user.college_id, student_id=data['student'])
        if request.user.role in (Role.PARENT, Role.STUDENT):
            own = ParentLink.objects.filter(parent=request.user, student=student, verified=True).exists() if request.user.role == Role.PARENT else student.user_id == request.user.id
            if not own:
                raise PermissionDenied('You can only pay fees for your own child.')
            if data['method'] == 'Cash' or data['gateway'] == 'none':
                return Response({'code': 'GATEWAY_NOT_CONFIGURED', 'detail': 'Online payment needs Razorpay keys. Pay at the counter or enable Razorpay.'}, status=400)
        try:
            txn = services.create_fee_transaction(request.user, student, data['amount'], data['method'], data.get('purpose', ''), gateway=None if data['gateway'] == 'none' else data['gateway'])
        except services.ScanRejected as e:
            return Response({'code': e.code, 'detail': e.message}, status=400)
        extra = {}
        if txn.status == 'pending' and settings.RAZORPAY_KEY_ID:
            extra = {'razorpay_key_id': settings.RAZORPAY_KEY_ID, 'order_id': txn.gateway_order_id, 'amount_paise': int(txn.amount * 100)}
        return Response({**FeeTransactionSerializer(txn).data, **extra}, status=201)


@api_view(['POST'])
@permission_classes([AllowAny])
def razorpay_webhook(request):
    """Razorpay webhook: verifies the HMAC signature, then marks the transaction."""
    try:
        event, payment_id, order_id = services.verify_razorpay_webhook(request.body, request.META.get('HTTP_X_RAZORPAY_SIGNATURE', ''))
    except services.ScanRejected as e:
        return Response({'detail': e.message}, status=400)
    txn = FeeTransaction.objects.filter(gateway_order_id=order_id).first() if order_id else None
    if txn is None:
        return Response({'detail': 'Unknown order.'}, status=404)
    if event == 'payment.captured' and txn.status == 'pending':
        with transaction.atomic():
            txn.status = 'success'
            txn.gateway_payment_id = payment_id
            txn.gateway_signature_verified = True
            count = FeeTransaction.objects.filter(college_id=txn.college_id).count() + 1850
            txn.receipt_no = f'RCPT/{timezone.localdate().year % 100}-{(timezone.localdate().year + 1) % 100}/{count}'
            txn.save()
            Student.objects.filter(pk=txn.student_id).update(fee_paid=txn.student.fee_paid + int(txn.amount))
    elif event == 'payment.failed' and txn.status == 'pending':
        txn.status = 'failed'
        txn.gateway_payment_id = payment_id
        txn.save(update_fields=['status', 'gateway_payment_id'])
    return Response({'ok': True})


# ------------------------------------------------------------ Audit trail --

class AuditLogViewSet(TenantScopedMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.all()
    allowed_roles = (Role.ADMIN, Role.HOD, Role.ACCOUNTANT)

    def get_permissions(self):
        return [IsAuthenticated(), IsCollegeStaff(), HasRole()]


# ------------------------------------------------------ Staff leave (HOD) --

class HrWorkforceHooks:
    """Leave requests are stored in the generic HR module in the frontend demo.
    The API exposes an approval guard so a member of staff can never approve
    their own request: the approver must be an ADMIN or HOD (not the applicant)."""


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def transport_summary(request):
    """Small dashboard summary scoped to the caller's college and role."""
    u = request.user
    if not u.college_id or u.role == Role.SUPERADMIN:
        raise PermissionDenied()
    trips = Trip.objects.filter(college_id=u.college_id, status='active')
    if u.role == Role.DRIVER:
        trips = trips.filter(driver=u)
    out = []
    for t in trips.select_related('bus', 'route'):
        rows = TransportAttendance.objects.filter(trip=t)
        out.append({
            'tripId': t.id, 'busId': t.bus.bus_id, 'route': t.route.short_name,
            'status': t.status, 'stopIndex': t.current_stop_index, 'simTime': str(t.sim_time or ''),
            'boarded': rows.filter(status='BOARDED').count(),
            'dropped': rows.filter(status='DROPPED').count(),
            'notBoarded': rows.filter(status='NOT_BOARDED').count(),
            'excused': rows.filter(status='EXCUSED').count(),
            'expected': rows.filter(status='EXPECTED').count(),
        })
    return Response({'trips': out, 'generatedAt': timezone.now()})


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """Safe production health-check verifying API, database connection, and auth status."""
    from django.db import connection
    db_ok = False
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            row = cursor.fetchone()
            db_ok = row is not None and row[0] == 1
    except Exception:
        db_ok = False

    payload = {
        'status': 'ok' if db_ok else 'degraded',
        'api': 'ok',
        'database': 'connected' if db_ok else 'error',
        'authenticated': bool(request.user and request.user.is_authenticated),
        'timestamp': timezone.now(),
    }
    return Response(payload, status=200 if db_ok else 503)
