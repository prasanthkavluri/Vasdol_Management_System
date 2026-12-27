from datetime import time
from django.db import IntegrityError
from django.test import TestCase
from rest_framework.test import APIClient

from apps.core.models import Bus, College, Department, ParentLink, Role, Route, RouteStop, Student, Teacher, Trip, User


class EduSphereBackendTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.superadmin = User.objects.create_superuser(
            email='superradmin@gmail.com',
            password='superadmin@2003',
            name='Super Admin',
        )
        self.college = College.objects.create(
            id='vjit', code='VJIT-2026', name='VJIT Test Academy', short_name='VJIT',
            plan='professional', status='active', verified=True,
        )
        self.admin = User.objects.create_user(
            email='admin@vjit.test', password='AdminPassword@123', name='Dr. Srinivas',
            role=Role.ADMIN, college=self.college,
        )

    def _auth(self, email, password):
        res = self.client.post('/api/auth/login/', {'email': email, 'password': password}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_platform_user_create_sets_password_and_college(self):
        self._auth('superradmin@gmail.com', 'superadmin@2003')
        res = self.client.post('/api/platform-users/', {
            'email': 'newadmin@vjit.test',
            'name': 'New Admin',
            'role': Role.ADMIN,
            'college': 'vjit',
            'password': 'AdminPassword@123',
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        login = self.client.post('/api/auth/login/', {
            'email': 'newadmin@vjit.test',
            'password': 'AdminPassword@123',
        }, format='json')
        self.assertEqual(login.status_code, 200, f'Created user cannot log in: {login.content}')

    def test_duplicate_department_and_student_returns_400_not_500(self):
        self._auth('admin@vjit.test', 'AdminPassword@123')
        r1 = self.client.post('/api/departments/', {'name': 'CSE', 'code': 'CSE'}, format='json')
        self.assertEqual(r1.status_code, 201)
        try:
            r2 = self.client.post('/api/departments/', {'name': 'CSE Dup', 'code': 'CSE'}, format='json')
            self.assertEqual(r2.status_code, 400, f'Expected 400, got {r2.status_code}')
        except IntegrityError as exc:
            self.fail(f'Duplicate department raised unhandled IntegrityError: {exc}')

    def test_qr_scan_accepts_colon_format_from_frontend(self):
        driver = User.objects.create_user(
            email='driver@vjit.test', password='DriverPassword@123', name='Ravi Driver',
            role=Role.DRIVER, college=self.college,
        )
        bus = Bus.objects.create(college=self.college, bus_id='BUS-04', reg_no='TS09UA1234', driver=driver)
        route = Route.objects.create(college=self.college, name='Route 4', short_name='R4', bus=bus)
        stop1 = RouteStop.objects.create(route=route, name='Stop 1', sequence=1, scheduled_time=time(8, 15), window_close=time(8, 20), kind='pickup')
        RouteStop.objects.create(route=route, name='Campus', sequence=2, scheduled_time=time(9, 0), window_close=time(9, 15), kind='drop')

        self._auth('admin@vjit.test', 'AdminPassword@123')
        stu_res = self.client.post('/api/students/', {
            'student_id': 'STU1001', 'name': 'Rahul', 'class_name': 'Class 5-A',
            'department': 'Primary', 'bus': bus.id, 'pickup_stop': stop1.id,
        }, format='json')
        self.assertEqual(stu_res.status_code, 201, stu_res.content)
        student = Student.objects.get(college=self.college, student_id='STU1001')

        self._auth('driver@vjit.test', 'DriverPassword@123')
        trip_res = self.client.post('/api/trips/', {'bus': bus.id, 'route': route.id, 'sim_time': '08:16:00'}, format='json')
        self.assertEqual(trip_res.status_code, 201, trip_res.content)
        trip_id = trip_res.data['id']
        self.client.post(f'/api/trips/{trip_id}/start/', {}, format='json')

        # Frontend StudentIDCard generates colon-delimited payload with college.code
        payload = f'EDUSPHERE:{self.college.code}:{student.student_id}:{student.qr_token}'
        scan_res = self.client.post('/api/transport/scan/', {'payload': payload, 'mode': 'BOARD'}, format='json')
        self.assertEqual(scan_res.status_code, 200, f'Scan failed: {scan_res.content}')

    def test_parent_only_sees_verified_fee_transactions(self):
        parent = User.objects.create_user(
            email='parent@vjit.test', password='ParentPassword@123', name='Suresh',
            role=Role.PARENT, college=self.college,
        )
        stu = Student.objects.create(
            college=self.college, student_id='STU1002', name='Child', class_name='Class 5-A',
            department='Primary', fee_total=50000, qr_token='tok_1002',
        )
        ParentLink.objects.create(college=self.college, parent=parent, student=stu, verified=False)
        self._auth('admin@vjit.test', 'AdminPassword@123')
        self.client.post('/api/fees/pay/', {'student': 'STU1002', 'amount': 5000, 'method': 'Cash'}, format='json')

        self._auth('parent@vjit.test', 'ParentPassword@123')
        fees_res = self.client.get('/api/fees/')
        self.assertEqual(fees_res.status_code, 200)
        self.assertEqual(fees_res.data['count'], 0, 'Unverified parent should not see student fee transactions')

    def test_college_admin_can_create_college_users(self):
        self._auth('admin@vjit.test', 'AdminPassword@123')
        # Check if an endpoint exists for college admin to provision teacher/student/parent/hod/driver users
        res = self.client.post('/api/users/', {
            'email': 'teacher2@vjit.test',
            'name': 'Teacher Two',
            'role': Role.TEACHER,
            'password': 'TeacherPassword@123',
            'assigned_classes': ['Class 5-A'],
        }, format='json')
        self.assertEqual(res.status_code, 201, f'College admin user creation endpoint status={res.status_code}: {res.content}')
