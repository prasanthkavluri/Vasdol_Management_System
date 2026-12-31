from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import (
    AuditLog, Bus, College, Department, FeeTransaction, Notification, ParentLink,
    Role, Route, RouteStop, ScanRecord, Student, Teacher, TransportAttendance, Trip, User,
)
from .services import qr_token_for


class CollegeSerializer(serializers.ModelSerializer):
    class Meta:
        model = College
        fields = '__all__'
        read_only_fields = ['created_at']


class UserSerializer(serializers.ModelSerializer):
    college_name = serializers.CharField(source='college.name', read_only=True)
    student_id = serializers.CharField(source='student_profile.student_id', read_only=True, default=None)
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = ['id', 'email', 'name', 'role', 'college', 'college_name', 'phone', 'avatar',
                  'title', 'department', 'assigned_classes', 'student_id', 'is_active', 'last_login', 'password']
        read_only_fields = ['id', 'is_active', 'last_login']

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # Emails are stored in lower case, so a mixed-case sign-in still matches.
        if isinstance(attrs.get('email'), str):
            attrs['email'] = attrs['email'].strip().lower()
        return super().validate(attrs)

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['college'] = user.college_id
        token['name'] = user.name
        return token


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'college', 'name', 'code', 'hod_name', 'faculty_count', 'student_count']
        read_only_fields = ['college']


class StudentSerializer(serializers.ModelSerializer):
    fee_due = serializers.ReadOnlyField()
    bus_id_label = serializers.CharField(source='bus.bus_id', read_only=True, default=None)
    has_login = serializers.SerializerMethodField()

    class Meta:
        model = Student
        exclude = ['qr_token']
        read_only_fields = ['college', 'fee_paid']

    def get_has_login(self, obj):
        return obj.user_id is not None


class StudentSelfSerializer(serializers.ModelSerializer):
    """What a student may see about themselves."""
    fee_due = serializers.ReadOnlyField()

    class Meta:
        model = Student
        fields = ['student_id', 'name', 'photo', 'roll_no', 'class_name', 'department', 'semester',
                  'email', 'phone', 'parent_name', 'parent_phone', 'attendance_percent', 'cgpa',
                  'backlogs', 'fee_total', 'fee_paid', 'fee_due', 'risk']


class ParentLinkSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)

    class Meta:
        model = ParentLink
        fields = ['id', 'college', 'parent', 'student', 'student_name', 'relation', 'verified']
        read_only_fields = ['college', 'parent']


class TeacherSerializer(serializers.ModelSerializer):
    class Meta:
        model = Teacher
        fields = ['id', 'college', 'employee_id', 'name', 'email', 'phone', 'department',
                  'designation', 'subjects', 'classes', 'workload_hours', 'status']
        read_only_fields = ['college']


class BusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bus
        fields = ['id', 'college', 'bus_id', 'reg_no', 'model_name', 'capacity', 'driver',
                  'status', 'gps_enabled', 'last_lat', 'last_lng', 'last_gps_at']
        read_only_fields = ['college']


class RouteStopSerializer(serializers.ModelSerializer):
    class Meta:
        model = RouteStop
        fields = ['id', 'name', 'sequence', 'scheduled_time', 'window_close', 'kind', 'lat', 'lng', 'geofence_radius_m']


class RouteSerializer(serializers.ModelSerializer):
    stops = RouteStopSerializer(many=True, read_only=True)
    bus_label = serializers.CharField(source='bus.bus_id', read_only=True, default=None)

    class Meta:
        model = Route
        fields = ['id', 'college', 'name', 'short_name', 'bus', 'bus_label', 'distance_km', 'active', 'stops']
        read_only_fields = ['college']


class TripSerializer(serializers.ModelSerializer):
    bus_label = serializers.CharField(source='bus.bus_id', read_only=True)
    route_name = serializers.CharField(source='route.short_name', read_only=True)

    class Meta:
        model = Trip
        fields = ['id', 'college', 'bus', 'bus_label', 'route', 'route_name', 'driver', 'date', 'status',
                  'current_stop_index', 'sim_time', 'started_at', 'ended_at']
        read_only_fields = ['college', 'driver', 'status', 'started_at', 'ended_at']


class TransportAttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)
    student_id_label = serializers.CharField(source='student.student_id', read_only=True)
    class_name = serializers.CharField(source='student.class_name', read_only=True)
    stop_name = serializers.CharField(source='stop.name', read_only=True)

    class Meta:
        model = TransportAttendance
        fields = ['id', 'college', 'trip', 'student', 'student_name', 'student_id_label', 'class_name',
                  'stop', 'stop_name', 'status', 'board_time', 'board_method', 'board_stop',
                  'drop_time', 'drop_method', 'drop_stop', 'absence_reason', 'parent_notified',
                  'notification_sent_at', 'override_by', 'override_note']
        read_only_fields = ['college']


class ScanRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = ScanRecord
        fields = '__all__'
        read_only_fields = ['college', 'driver', 'bus', 'created_at']


class ScanRequestSerializer(serializers.Serializer):
    payload = serializers.CharField(max_length=400)
    mode = serializers.ChoiceField(choices=['BOARD', 'DROP'])
    device_id = serializers.CharField(max_length=80, required=False, allow_blank=True, default='')


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'recipient_role', 'recipient_user', 'student', 'title', 'message', 'category',
                  'severity', 'channels', 'delivery', 'read', 'link', 'meta', 'created_at']
        read_only_fields = ['delivery', 'created_at']


class PlannedAbsenceSerializer(serializers.Serializer):
    student = serializers.CharField(max_length=20, help_text='Student ID such as STU1025')
    reason = serializers.CharField(max_length=240)


class FeeTransactionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)
    student_id_label = serializers.CharField(source='student.student_id', read_only=True)

    class Meta:
        model = FeeTransaction
        fields = ['id', 'college', 'student', 'student_name', 'student_id_label', 'amount', 'method',
                  'status', 'receipt_no', 'purpose', 'recorded_by', 'gateway_order_id',
                  'gateway_payment_id', 'gateway_signature_verified', 'created_at']
        read_only_fields = ['college', 'status', 'receipt_no', 'recorded_by', 'gateway_order_id',
                            'gateway_payment_id', 'gateway_signature_verified', 'created_at']


class PaymentInitSerializer(serializers.Serializer):
    student = serializers.CharField(max_length=20)
    amount = serializers.IntegerField(min_value=1)
    method = serializers.ChoiceField(choices=['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'])
    purpose = serializers.CharField(max_length=160, required=False, allow_blank=True, default='')
    gateway = serializers.ChoiceField(choices=['none', 'razorpay'], default='none')


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = ['id', 'college', 'actor_name', 'action', 'target', 'ip', 'created_at']
