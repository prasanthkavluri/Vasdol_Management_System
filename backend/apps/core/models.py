"""Core data model for EduSphere ERP.

Every tenant-owned row carries a ``college`` foreign key. API querysets are
always filtered through ``TenantQuerySetMixin`` so one college can never read
or change another college's records.
"""
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


class Role(models.TextChoices):
    SUPERADMIN = 'superadmin', 'Super Admin'
    ADMIN = 'admin', 'School Admin'
    PRINCIPAL = 'principal', 'Principal'
    TEACHER = 'teacher', 'Teacher'
    STUDENT = 'student', 'Student'
    PARENT = 'parent', 'Parent'
    DRIVER = 'driver', 'Driver'
    HOD = 'hod', 'HOD'
    ACCOUNTANT = 'accountant', 'Accountant'


class College(models.Model):
    """A tenant. All institution data is scoped to one College row."""
    PLAN_CHOICES = [('starter', 'Starter'), ('professional', 'Professional'), ('enterprise', 'Enterprise')]
    STATUS_CHOICES = [('active', 'Active'), ('trial', 'Trial'), ('expired', 'Expired'), ('suspended', 'Suspended')]

    id = models.SlugField(primary_key=True, max_length=40)
    code = models.CharField(max_length=24, unique=True)
    name = models.CharField(max_length=160)
    short_name = models.CharField(max_length=60, blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=80, blank=True)
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default='starter')
    billing_cycle = models.CharField(max_length=10, choices=[('monthly', 'Monthly'), ('yearly', 'Yearly')], default='monthly')
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='trial')
    verified = models.BooleanField(default=False)
    mrr = models.PositiveIntegerField(default=0)
    addons = models.JSONField(default=list, blank=True)
    modules = models.JSONField(default=list, blank=True)
    trial_ends_at = models.DateField(null=True, blank=True)
    renewal_at = models.DateField(null=True, blank=True)
    color = models.CharField(max_length=16, default='#356AE6')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f'{self.name} ({self.code})'


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault('role', Role.STUDENT)
        extra.setdefault('is_staff', False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault('role', Role.SUPERADMIN)
        extra.setdefault('name', 'Platform Owner')
        extra['is_staff'] = True
        extra['is_superuser'] = True
        return self._create_user(email, password, **extra)


class User(AbstractUser):
    username = None
    # Client-facing identifier used by the web app. Django keeps its own numeric primary key.
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=120)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.STUDENT)
    college = models.ForeignKey(College, null=True, blank=True, on_delete=models.CASCADE, related_name='users')
    phone = models.CharField(max_length=24, blank=True)
    avatar = models.URLField(blank=True)
    title = models.CharField(max_length=160, blank=True)
    department = models.CharField(max_length=80, blank=True)
    assigned_classes = models.JSONField(default=list, blank=True)
    last_seen_ip = models.GenericIPAddressField(null=True, blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['name']
    objects = UserManager()

    class Meta:
        indexes = [models.Index(fields=['college', 'role'])]

    def __str__(self):
        return f'{self.name} <{self.email}>'

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.lower().strip()
        super().save(*args, **kwargs)


class Timestamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Department(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='departments')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    name = models.CharField(max_length=140)
    code = models.CharField(max_length=12)
    hod_name = models.CharField(max_length=120, blank=True)
    faculty_count = models.PositiveIntegerField(default=0)
    student_count = models.PositiveIntegerField(default=0)
    placement_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    avg_cgpa = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    attendance = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    class Meta:
        unique_together = [('college', 'code')]
        ordering = ['name']

    def __str__(self):
        return f'{self.code} · {self.college_id}'


class Student(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='students', db_index=True)
    student_id = models.CharField(max_length=24)
    name = models.CharField(max_length=120)
    photo = models.URLField(blank=True)
    roll_no = models.CharField(max_length=24, blank=True)
    admission_no = models.CharField(max_length=40, blank=True)
    class_name = models.CharField(max_length=24, db_index=True)
    department = models.CharField(max_length=80)
    year = models.PositiveSmallIntegerField(default=1)
    semester = models.PositiveSmallIntegerField(default=1)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=24, blank=True)
    parent_name = models.CharField(max_length=120, blank=True)
    parent_phone = models.CharField(max_length=24, blank=True)
    gender = models.CharField(max_length=10, default='Male')
    dob = models.DateField(null=True, blank=True)
    blood_group = models.CharField(max_length=8, blank=True)
    address = models.CharField(max_length=240, blank=True)
    admission_date = models.DateField(null=True, blank=True)
    attendance_percent = models.DecimalField(max_digits=5, decimal_places=2, default=100)
    cgpa = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    backlogs = models.PositiveSmallIntegerField(default=0)
    fee_total = models.PositiveIntegerField(default=0)
    fee_paid = models.PositiveIntegerField(default=0)
    risk = models.CharField(max_length=8, choices=[('Low', 'Low'), ('Medium', 'Medium'), ('High', 'High')], default='Low')
    # Signed QR token printed on the digital ID card (never guessable in production).
    qr_token = models.CharField(max_length=64, unique=True)
    bus = models.ForeignKey('Bus', null=True, blank=True, on_delete=models.SET_NULL, related_name='students')
    pickup_stop = models.ForeignKey('RouteStop', null=True, blank=True, on_delete=models.SET_NULL, related_name='students')
    # Optional login for the student portal. Parent links live in ParentLink.
    user = models.OneToOneField(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='student_profile')
    active = models.BooleanField(default=True)

    class Meta:
        unique_together = [('college', 'student_id')]
        indexes = [models.Index(fields=['college', 'class_name']), models.Index(fields=['college', 'bus'])]
        ordering = ['name']

    def __str__(self):
        return f'{self.name} ({self.student_id})'

    @property
    def fee_due(self):
        return max(0, self.fee_total - self.fee_paid)


class ParentLink(Timestamped):
    """Verified parent-child link. A parent can only see linked children."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='parent_links')
    parent = models.ForeignKey(User, on_delete=models.CASCADE, related_name='child_links')
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='parent_links')
    relation = models.CharField(max_length=24, default='Guardian')
    verified = models.BooleanField(default=False)

    class Meta:
        unique_together = [('parent', 'student')]


class Teacher(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='teachers')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    employee_id = models.CharField(max_length=24)
    name = models.CharField(max_length=120)
    photo = models.URLField(blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=24, blank=True)
    experience = models.PositiveSmallIntegerField(default=0)
    department = models.CharField(max_length=80)
    designation = models.CharField(max_length=80, blank=True)
    subjects = models.JSONField(default=list, blank=True)
    classes = models.JSONField(default=list, blank=True)
    workload_hours = models.PositiveSmallIntegerField(default=0)
    status = models.CharField(max_length=12, default='Active')

    class Meta:
        unique_together = [('college', 'employee_id')]


class Bus(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='buses')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    bus_id = models.CharField(max_length=16)
    reg_no = models.CharField(max_length=24)
    model_name = models.CharField(max_length=80, blank=True)
    capacity = models.PositiveSmallIntegerField(default=40)
    odometer = models.PositiveIntegerField(default=0)
    fuel_level = models.PositiveSmallIntegerField(default=100)
    insurance_expiry = models.DateField(null=True, blank=True)
    permit_expiry = models.DateField(null=True, blank=True)
    fitness_expiry = models.DateField(null=True, blank=True)
    driver = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='buses_driven')
    status = models.CharField(max_length=14, choices=[('on_trip', 'On trip'), ('idle', 'Idle'), ('maintenance', 'Maintenance')], default='idle')
    gps_enabled = models.BooleanField(default=False)
    last_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_gps_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [('college', 'bus_id')]


class Route(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='routes')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    name = models.CharField(max_length=140)
    short_name = models.CharField(max_length=40)
    bus = models.ForeignKey(Bus, null=True, blank=True, on_delete=models.SET_NULL, related_name='routes')
    distance_km = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    path = models.JSONField(default=list, blank=True)
    active = models.BooleanField(default=True)


class RouteStop(models.Model):
    KIND_CHOICES = [('pickup', 'Pickup'), ('drop', 'Drop-off'), ('both', 'Pickup & drop')]
    route = models.ForeignKey(Route, on_delete=models.CASCADE, related_name='stops')
    stop_key = models.CharField(max_length=24, blank=True)
    map_x = models.SmallIntegerField(default=0)
    map_y = models.SmallIntegerField(default=0)
    name = models.CharField(max_length=140)
    sequence = models.PositiveSmallIntegerField()
    scheduled_time = models.TimeField()
    window_close = models.TimeField()
    kind = models.CharField(max_length=8, choices=KIND_CHOICES, default='pickup')
    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    geofence_radius_m = models.PositiveIntegerField(default=120)

    class Meta:
        ordering = ['sequence']
        unique_together = [('route', 'sequence')]


class Trip(Timestamped):
    STATUS_CHOICES = [('scheduled', 'Scheduled'), ('active', 'Active'), ('completed', 'Completed')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='trips')
    bus = models.ForeignKey(Bus, on_delete=models.PROTECT, related_name='trips')
    route = models.ForeignKey(Route, on_delete=models.PROTECT, related_name='trips')
    driver = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='trips')
    date = models.DateField(default=timezone.localdate)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='scheduled')
    current_stop_index = models.PositiveSmallIntegerField(default=0)
    # Demo/testing clock. When set, the absence engine uses this instead of wall time.
    sim_time = models.TimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=['college', 'status']), models.Index(fields=['college', 'date'])]
        ordering = ['-date', '-created_at']

    def clean(self):
        if self.bus_id and self.college_id and self.bus.college_id != self.college_id:
            from django.core.exceptions import ValidationError
            raise ValidationError('Bus and trip must belong to the same college.')


class TransportAttendance(Timestamped):
    STATUS_CHOICES = [
        ('EXPECTED', 'Expected'), ('BOARDED', 'Boarded'), ('DROPPED', 'Dropped'),
        ('NOT_BOARDED', 'Not boarded'), ('EXCUSED', 'Excused'),
    ]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='transport_attendance')
    trip = models.ForeignKey(Trip, on_delete=models.CASCADE, related_name='attendance')
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='transport_attendance')
    stop = models.ForeignKey(RouteStop, on_delete=models.PROTECT, related_name='pickup_attendance')
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='EXPECTED')
    board_time = models.TimeField(null=True, blank=True)
    board_method = models.CharField(max_length=18, blank=True)
    board_stop = models.ForeignKey(RouteStop, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    drop_time = models.TimeField(null=True, blank=True)
    drop_method = models.CharField(max_length=18, blank=True)
    drop_stop = models.ForeignKey(RouteStop, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    absence_reason = models.CharField(max_length=240, blank=True)
    parent_notified = models.BooleanField(default=False)
    notification_sent_at = models.DateTimeField(null=True, blank=True)
    override_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    override_note = models.CharField(max_length=240, blank=True)

    class Meta:
        unique_together = [('trip', 'student')]
        indexes = [models.Index(fields=['college', 'trip', 'status'])]


class ScanRecord(models.Model):
    MODE_CHOICES = [('BOARD', 'Boarding'), ('DROP', 'Drop-off')]
    RESULT_CHOICES = [('success', 'Success'), ('rejected', 'Rejected')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='scans')
    trip = models.ForeignKey(Trip, null=True, on_delete=models.SET_NULL, related_name='scans')
    student = models.ForeignKey(Student, null=True, on_delete=models.SET_NULL, related_name='scans')
    student_name = models.CharField(max_length=120, blank=True)
    mode = models.CharField(max_length=5, choices=MODE_CHOICES)
    result = models.CharField(max_length=8, choices=RESULT_CHOICES)
    code = models.CharField(max_length=24, blank=True)
    message = models.CharField(max_length=240, blank=True)
    driver = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='scans')
    bus = models.ForeignKey(Bus, null=True, on_delete=models.SET_NULL, related_name='scans')
    device_id = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['college', 'trip'])]


class Notification(models.Model):
    CATEGORY_CHOICES = [
        ('transport', 'Transport'), ('fee', 'Fee'), ('academic', 'Academic'),
        ('exam', 'Exam'), ('system', 'System'), ('emergency', 'Emergency'), ('announcement', 'Announcement'),
    ]
    SEVERITY_CHOICES = [('info', 'Info'), ('success', 'Success'), ('warning', 'Warning'), ('critical', 'Critical')]

    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='notifications')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    recipient_role = models.CharField(max_length=16, choices=Role.choices)
    recipient_user = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE, related_name='notifications')
    student = models.ForeignKey(Student, null=True, blank=True, on_delete=models.SET_NULL, related_name='notifications')
    title = models.CharField(max_length=180)
    message = models.TextField()
    category = models.CharField(max_length=14, choices=CATEGORY_CHOICES, default='system')
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES, default='info')
    channels = models.JSONField(default=list)
    delivery = models.JSONField(default=dict)
    dedupe_key = models.CharField(max_length=160, null=True, blank=True, unique=True)
    read = models.BooleanField(default=False)
    retries = models.PositiveSmallIntegerField(default=0)
    link = models.CharField(max_length=160, blank=True)
    meta = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['college', 'recipient_role', 'recipient_user', 'read'])]


class FeeTransaction(Timestamped):
    METHOD_CHOICES = [('UPI', 'UPI'), ('Card', 'Card'), ('Net Banking', 'Net Banking'), ('Cash', 'Cash'), ('Bank Transfer', 'Bank Transfer')]
    STATUS_CHOICES = [('pending', 'Pending'), ('success', 'Success'), ('failed', 'Failed'), ('refunded', 'Refunded')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='fee_transactions')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    student = models.ForeignKey(Student, on_delete=models.PROTECT, related_name='fee_transactions')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(max_length=14, choices=METHOD_CHOICES, default='UPI')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    receipt_no = models.CharField(max_length=40, blank=True)
    purpose = models.CharField(max_length=160, blank=True)
    recorded_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='collected_payments')
    gateway_order_id = models.CharField(max_length=80, blank=True)
    gateway_payment_id = models.CharField(max_length=80, blank=True, db_index=True)
    gateway_signature_verified = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['college', 'status'])]


class AuditLog(models.Model):
    college = models.ForeignKey(College, null=True, blank=True, on_delete=models.SET_NULL, related_name='audit_logs')
    actor = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='audit_logs')
    actor_name = models.CharField(max_length=140)
    action = models.CharField(max_length=140)
    target = models.CharField(max_length=240)
    ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['college', 'created_at'])]


# ============================================================================
# School management tables used by the Vasdol EduSphere web app
# ============================================================================

class ClassSection(Timestamped):
    """Classes and sections (for example Class 5 / A)."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='class_sections')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    class_name = models.CharField(max_length=32)
    section = models.CharField(max_length=8)
    stage = models.CharField(max_length=40, blank=True)
    room = models.CharField(max_length=40, blank=True)
    students = models.PositiveIntegerField(default=0)
    advisor = models.CharField(max_length=120, blank=True)
    capacity = models.PositiveSmallIntegerField(default=40)

    class Meta:
        unique_together = [('college', 'class_name', 'section')]
        ordering = ['class_name', 'section']
        indexes = [models.Index(fields=['college', 'class_name'])]

    def __str__(self):
        return f'{self.class_name}-{self.section}'


class Subject(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='subjects')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    code = models.CharField(max_length=24)
    name = models.CharField(max_length=120)
    department = models.CharField(max_length=80, blank=True)
    semester = models.PositiveSmallIntegerField(default=1)
    credits = models.PositiveSmallIntegerField(default=1)
    class_name = models.CharField(max_length=32, blank=True)
    teacher_name = models.CharField(max_length=120, blank=True)

    class Meta:
        unique_together = [('college', 'code')]
        ordering = ['name']
        indexes = [models.Index(fields=['college', 'class_name'])]

    def __str__(self):
        return f'{self.code} · {self.name}'


class Attendance(Timestamped):
    """Class attendance session recorded by a teacher."""
    STATUS_CHOICES = [('Submitted', 'Submitted'), ('Draft', 'Draft')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='attendance_sessions')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    class_section = models.ForeignKey(ClassSection, null=True, blank=True, on_delete=models.SET_NULL, related_name='attendance_sessions')
    class_name = models.CharField(max_length=32)
    date = models.DateField()
    period = models.CharField(max_length=40, blank=True)
    subject = models.CharField(max_length=80)
    teacher_name = models.CharField(max_length=120, blank=True)
    present = models.PositiveSmallIntegerField(default=0)
    absent = models.PositiveSmallIntegerField(default=0)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Submitted')

    class Meta:
        ordering = ['-date', 'class_name']
        indexes = [models.Index(fields=['college', 'class_name', 'date'])]


class Examination(Timestamped):
    """Examination schedule entry."""
    STATUS_CHOICES = [('Scheduled', 'Scheduled'), ('Completed', 'Completed'), ('Evaluation', 'Evaluation')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='examinations')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    name = models.CharField(max_length=120)
    class_name = models.CharField(max_length=32, blank=True)
    subject = models.CharField(max_length=80)
    date = models.DateField()
    time = models.CharField(max_length=48, blank=True)
    room = models.CharField(max_length=60, blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Scheduled')

    class Meta:
        ordering = ['date', 'name']
        indexes = [models.Index(fields=['college', 'class_name', 'date'])]


class Mark(Timestamped):
    """Marks entered for one student and one assessment."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='marks')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    student = models.ForeignKey(Student, null=True, blank=True, on_delete=models.SET_NULL, related_name='marks')
    student_ref = models.CharField(max_length=24, blank=True)
    student_name = models.CharField(max_length=120)
    class_name = models.CharField(max_length=32)
    assessment = models.CharField(max_length=120)
    max_marks = models.PositiveSmallIntegerField(default=100)
    marks = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    published = models.BooleanField(default=False)
    updated_by = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['college', 'class_name']), models.Index(fields=['college', 'student_ref'])]


class ExamResult(Timestamped):
    """Published examination result summary."""
    STATUS_CHOICES = [('Published', 'Published'), ('Pending', 'Pending')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='exam_results')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    student = models.ForeignKey(Student, null=True, blank=True, on_delete=models.SET_NULL, related_name='exam_results')
    student_name = models.CharField(max_length=120)
    roll_no = models.CharField(max_length=32, blank=True)
    exam = models.CharField(max_length=120)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    grade = models.CharField(max_length=8, blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Published')

    class Meta:
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['college', 'exam'])]


class FeeStructure(Timestamped):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='fee_structures')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    program = models.CharField(max_length=80)
    semester = models.CharField(max_length=40)
    tuition = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    transport = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    hostel = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(max_length=12, default='Active')

    class Meta:
        ordering = ['program', 'semester']


class Assignment(Timestamped):
    STATUS_CHOICES = [('Open', 'Open'), ('Grading', 'Grading'), ('Closed', 'Closed')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='assignments')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    subject = models.CharField(max_length=80)
    class_name = models.CharField(max_length=32)
    due_date = models.DateField()
    submitted = models.PositiveSmallIntegerField(default=0)
    total = models.PositiveSmallIntegerField(default=0)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Open')
    teacher = models.ForeignKey(Teacher, null=True, blank=True, on_delete=models.SET_NULL, related_name='assignments')

    class Meta:
        ordering = ['due_date']
        indexes = [models.Index(fields=['college', 'class_name', 'due_date'])]


class TimetableEntry(Timestamped):
    DAY_CHOICES = [(d, d) for d in ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='timetable_entries')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    day = models.CharField(max_length=10, choices=DAY_CHOICES)
    time_slot = models.CharField(max_length=40)
    subject = models.CharField(max_length=80)
    class_name = models.CharField(max_length=32)
    room = models.CharField(max_length=40, blank=True)
    teacher_name = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ['day', 'time_slot']
        indexes = [models.Index(fields=['college', 'class_name', 'day'])]


class Driver(Timestamped):
    """Driver record. A driver can also have a login account (User with role driver)."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='drivers')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    user = models.OneToOneField(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='driver_profile')
    name = models.CharField(max_length=120)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=24, blank=True)
    licence_no = models.CharField(max_length=40, blank=True)
    licence_expiry = models.DateField(null=True, blank=True)
    experience = models.CharField(max_length=24, blank=True)
    bus = models.ForeignKey(Bus, null=True, blank=True, on_delete=models.SET_NULL, related_name='drivers')
    route_name = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=12, default='Active')

    class Meta:
        ordering = ['name']


class StudentTransportAssignment(Timestamped):
    """Which bus, route and stop a student uses for school transport."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='transport_assignments')
    student = models.OneToOneField(Student, on_delete=models.CASCADE, related_name='transport_assignment')
    bus = models.ForeignKey(Bus, null=True, blank=True, on_delete=models.SET_NULL, related_name='transport_assignments')
    route = models.ForeignKey(Route, null=True, blank=True, on_delete=models.SET_NULL, related_name='transport_assignments')
    stop_index = models.PositiveSmallIntegerField(default=0)
    active = models.BooleanField(default=True)
    assigned_on = models.DateField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=['college', 'bus'])]


class Announcement(Timestamped):
    AUDIENCE_CHOICES = [('All', 'All'), ('Students', 'Students'), ('Parents', 'Parents'), ('Faculty', 'Faculty')]
    STATUS_CHOICES = [('Published', 'Published'), ('Draft', 'Draft'), ('Archived', 'Archived')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='announcements')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    title = models.CharField(max_length=180)
    message = models.TextField(blank=True)
    audience = models.CharField(max_length=12, choices=AUDIENCE_CHOICES, default='All')
    date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Published')
    published_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='announcements')

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [models.Index(fields=['college', 'audience', 'status'])]


class LeaveRequest(Timestamped):
    """Staff leave requests and student/parent leave requests."""
    KIND_CHOICES = [('staff', 'Staff'), ('student', 'Student')]
    STATUS_CHOICES = [('Pending', 'Pending'), ('Approved', 'Approved'), ('Rejected', 'Rejected')]
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name='leave_requests')
    record_key = models.CharField(max_length=64, unique=True, null=True, blank=True)
    kind = models.CharField(max_length=8, choices=KIND_CHOICES, default='staff')
    staff_name = models.CharField(max_length=120, blank=True)
    role_label = models.CharField(max_length=120, blank=True)
    leave_type = models.CharField(max_length=40, blank=True)
    from_date = models.DateField()
    to_date = models.DateField()
    days = models.PositiveSmallIntegerField(default=1)
    reason = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='Pending')
    child_name = models.CharField(max_length=120, blank=True)
    reported_on = models.DateField(null=True, blank=True)
    student = models.ForeignKey(Student, null=True, blank=True, on_delete=models.SET_NULL, related_name='leave_requests')
    applicant = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='leave_requests')

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['college', 'kind', 'status'])]


class GenericRecord(Timestamped):
    """Rows for the long-tail school modules (library, hostel, payroll, helpdesk and more).

    Each row belongs to one module (``collection``) and one school. The module fields
    are stored in ``payload`` as JSON so new modules need no schema change.
    """
    college = models.ForeignKey(College, null=True, blank=True, on_delete=models.CASCADE, related_name='generic_records')
    collection = models.CharField(max_length=60)
    record_key = models.CharField(max_length=80)
    payload = models.JSONField(default=dict, blank=True)

    class Meta:
        unique_together = [('collection', 'record_key')]
        indexes = [models.Index(fields=['college', 'collection'])]
        ordering = ['-id']
