"""End-to-end API smoke test against a running Django server and SQLite.

Usage:
    python scripts/api_smoke.py [base_url]

It creates a test school, signs in as several roles and checks create / read /
update / delete for the main modules. Run it only on a development database.
"""
import json
import sys
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000/api').rstrip('/')
TOKENS = {}
RESULTS = []


def call(method, path, body=None, token=None, expect=None):
    url = f'{BASE}{path}'
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header('Content-Type', 'application/json')
    if token:
        req.add_header('Authorization', f'Bearer {token}')
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            raw = res.read().decode()
            payload = json.loads(raw) if raw else None
            status = res.status
    except urllib.error.HTTPError as err:
        raw = err.read().decode()
        try:
            payload = json.loads(raw)
        except ValueError:
            payload = raw
        status = err.code
    if expect is not None and status != expect:
        raise AssertionError(f'{method} {path} -> {status} (expected {expect}): {payload}')
    return status, payload


def check(name, condition, detail=''):
    RESULTS.append((name, bool(condition), detail))
    mark = 'PASS' if condition else 'FAIL'
    print(f'[{mark}] {name}' + (f' - {detail}' if detail and not condition else ''))


def login(email, password):
    status, data = call('POST', '/auth/login/', {'email': email, 'password': password})
    if status != 200:
        raise AssertionError(f'Login failed for {email}: {status} {data}')
    return data['access']


def main():
    # 1. Super Admin sign in and bootstrap
    TOKENS['super'] = login('superradmin@gmail.com', 'superadmin@2003')
    status, boot = call('GET', '/app/bootstrap/', token=TOKENS['super'], expect=200)
    check('superadmin bootstrap', boot['me']['role'] == 'superadmin')

    # 2. Provision a school (idempotent: reuse if it already exists)
    school_body = {
        'id': 'vps2026', 'code': 'VPS-2026', 'name': 'Vasdol Public School', 'shortName': 'VPS',
        'city': 'Warangal', 'state': 'Telangana', 'plan': 'professional', 'billingCycle': 'yearly',
        'adminName': 'School Admin', 'adminEmail': 'admin@vasdolpublic.edu.in', 'adminPassword': 'Admin@2026',
        'color': '#356AE6', 'modules': [], 'addons': [],
    }
    status, school = call('POST', '/app/schools/', school_body, token=TOKENS['super'])
    if status == 409:
        status, school = call('GET', '/app/schools/vps2026/', token=TOKENS['super'])
    check('school provisioned in SQLite', status in (200, 201) and school['id'] == 'vps2026', str(school))

    # 3. School Admin sign in (password was hashed by Django)
    TOKENS['admin'] = login('admin@vasdolpublic.edu.in', 'Admin@2026')
    status, boot = call('GET', '/app/bootstrap/', token=TOKENS['admin'], expect=200)
    check('admin bootstrap returns own school', boot['meta']['tenantId'] == 'vps2026' and len(boot['schools']) == 1)

    # 4. Seed classes / subjects / timetable / announcement through the records API
    cls = {'id': 'cls-vps2026-class-5-a', 'className': 'Class 5', 'section': 'A', 'stage': 'Primary', 'room': 'R-12', 'students': 1, 'advisor': 'Priya Verma'}
    status, created = call('POST', '/app/records/classes/', cls, token=TOKENS['admin'])
    check('class section created', status in (200, 201) and created['className'] == 'Class 5', str(created))
    status, created = call('POST', '/app/records/subjects/', {'code': 'MATH5', 'name': 'Mathematics', 'department': 'Primary', 'semester': 1, 'credits': 1, 'className': 'Class 5-A', 'teacher': 'Priya Verma'}, token=TOKENS['admin'])
    check('subject created', status in (200, 201), str(created))
    status, created = call('POST', '/app/records/timetable/', {'day': 'Monday', 'time': '09:00 - 09:50', 'subject': 'Mathematics', 'className': 'Class 5-A', 'room': 'R-12', 'teacher': 'Priya Verma'}, token=TOKENS['admin'])
    check('timetable entry created', status in (200, 201), str(created))

    # 5. Create a student, then verify it is in SQLite through the API and by re-reading bootstrap
    student_body = {
        'id': 'STU9001', 'name': 'Aarav Sharma', 'className': 'Class 5-A', 'department': 'Primary', 'rollNo': '26PR1A01',
        'admissionNo': 'VPS/2026/PR/0001', 'email': 'student@vasdolpublic.edu.in', 'phone': '+91 90000 00001',
        'parentName': 'Rajesh Sharma', 'parentPhone': '+91 90000 00002', 'gender': 'Male', 'dob': '2015-04-12',
        'bloodGroup': 'B+', 'address': 'Warangal, Telangana', 'feeTotal': 60000, 'feePaid': 0,
    }
    status, student = call('POST', '/app/students/', student_body, token=TOKENS['admin'])
    created_student = status == 201
    if status == 409:
        status, student = call('GET', '/app/students/STU9001/', token=TOKENS['admin'])
    check('student stored in SQLite', student and student['id'] == 'STU9001' and student['name'] == 'Aarav Sharma', str(student))

    # Student login + parent login linked to the student
    status, user = call('POST', '/app/users/', {'id': 'usr-student-9001', 'role': 'student', 'name': 'Aarav Sharma', 'email': 'student@vasdolpublic.edu.in', 'password': 'Student@2026', 'tenantId': 'vps2026', 'title': 'Primary · Class 5-A', 'studentId': 'STU9001', 'phone': '+91 90000 00001'}, token=TOKENS['admin'])
    check('student login account created', status in (200, 201) and user.get('studentId') == 'STU9001', str(user))
    status, parent = call('POST', '/app/users/', {'id': 'usr-parent-9001', 'role': 'parent', 'name': 'Rajesh Sharma', 'email': 'parent@vasdolpublic.edu.in', 'password': 'Parent@2026', 'tenantId': 'vps2026', 'title': 'Parent · Aarav Sharma', 'childIds': ['STU9001'], 'phone': '+91 90000 00002'}, token=TOKENS['admin'])
    check('parent login linked to child', status in (200, 201) and parent.get('childIds') == ['STU9001'], str(parent))

    # Teacher
    status, teacher = call('POST', '/app/teachers/', {'id': 'TCH001', 'name': 'Priya Verma', 'employeeId': 'VPS/FAC/001', 'department': 'Primary', 'designation': 'Senior Teacher', 'email': 'teacher@vasdolpublic.edu.in', 'phone': '+91 90000 00003', 'subjects': ['Mathematics', 'EVS'], 'classes': ['Class 5-A'], 'experience': 6, 'workloadHours': 18, 'status': 'Active'}, token=TOKENS['admin'])
    check('teacher stored in SQLite', status in (200, 201) and teacher['employeeId'] == 'VPS/FAC/001', str(teacher))
    status, tuser = call('POST', '/app/users/', {'id': 'usr-teacher-9001', 'role': 'teacher', 'name': 'Priya Verma', 'email': 'teacher@vasdolpublic.edu.in', 'password': 'Teacher@2026', 'tenantId': 'vps2026', 'title': 'Senior Teacher · Primary', 'department': 'Primary', 'assignedClasses': ['Class 5-A']}, token=TOKENS['admin'])
    check('teacher login created', status in (200, 201) and tuser.get('assignedClasses') == ['Class 5-A'], str(tuser))

    # Bus, route and driver
    status, bus = call('POST', '/app/buses/', {'id': 'BUS-04', 'regNo': 'TS09UA 1234', 'model': 'Tata Starbus 40', 'capacity': 48, 'odometer': 148230, 'fuelLevel': 72, 'gpsEnabled': True}, token=TOKENS['admin'])
    check('bus stored in SQLite', status in (200, 201) and bus['id'] == 'BUS-04', str(bus))
    status, route = call('POST', '/app/routes/', {'id': 'R4', 'name': 'Hanamkonda - Kazipet - School Campus', 'shortName': 'Route 4', 'busId': 'BUS-04', 'distanceKm': 18.5, 'path': [[8, 28], [84, 22]], 'stops': [{'id': 's1', 'name': 'Hanamkonda Clock Tower', 'time': '08:15', 'windowClose': '08:20', 'kind': 'pickup', 'x': 12, 'y': 26}, {'id': 's2', 'name': 'School Campus Gate', 'time': '09:05', 'windowClose': '09:15', 'kind': 'drop', 'x': 84, 'y': 22}]}, token=TOKENS['admin'])
    check('route and stops stored in SQLite', status in (200, 201) and len(route['stops']) == 2, str(route))
    status, student = call('PATCH', '/app/students/STU9001/', {'busId': 'BUS-04', 'routeId': 'R4', 'stopIndex': 0}, token=TOKENS['admin'])
    check('student transport assignment saved', status == 200 and student.get('busId') == 'BUS-04', str(student))
    status, duser = call('POST', '/app/users/', {'id': 'usr-driver-9001', 'role': 'driver', 'name': 'Ravi Kumar', 'email': 'driver@vasdolpublic.edu.in', 'password': 'Driver@2026', 'tenantId': 'vps2026', 'title': 'Driver · BUS-04', 'phone': '+91 90000 00004', 'busId': 'BUS-04'}, token=TOKENS['admin'])
    status, driver = call('POST', '/app/drivers/', {'id': 'drv-9001', 'name': 'Ravi Kumar', 'phone': '+91 90000 00004', 'licenceNo': 'TS-0920150001234', 'licenceExpiry': '2029-12-31', 'experience': '8 years', 'bus': 'BUS-04', 'route': 'Route 4', 'status': 'Active', 'email': 'driver@vasdolpublic.edu.in', 'userId': 'usr-driver-9001'}, token=TOKENS['admin'])
    check('driver stored in SQLite', status in (200, 201) and driver['bus'] == 'BUS-04', str(driver))

    # Attendance, exam, marks, assignment, announcement, leave
    status, att = call('POST', '/app/records/attendanceSessions/', {'id': 'att-9001', 'className': 'Class 5-A', 'date': '2026-12-28', 'period': '09:00 - 09:50', 'subject': 'Mathematics', 'teacher': 'Priya Verma', 'present': 27, 'absent': 1, 'percentage': 96.4, 'status': 'Submitted'}, token=TOKENS['admin'])
    check('attendance session created', status in (200, 201), str(att))
    status, exam = call('POST', '/app/records/examSchedule/', {'id': 'exm-9001', 'exam': 'Mid-Term Examination', 'className': 'Class 5-A', 'subject': 'Mathematics', 'date': '2027-01-10', 'time': '10:00 AM - 12:00 PM', 'room': 'Hall A', 'status': 'Scheduled'}, token=TOKENS['admin'])
    check('examination scheduled', status in (200, 201), str(exam))
    status, mark = call('POST', '/app/records/marks/', {'id': 'mrk-9001', 'studentId': 'STU9001', 'studentName': 'Aarav Sharma', 'className': 'Class 5-A', 'assessment': 'Mid-Term Mathematics', 'maxMarks': 100, 'marks': 92, 'published': True, 'updatedBy': 'Priya Verma'}, token=TOKENS['admin'])
    check('mark created', status in (200, 201), str(mark))
    status, res = call('POST', '/app/records/results/', {'id': 'res-9001', 'studentName': 'Aarav Sharma', 'rollNo': '26PR1A01', 'exam': 'Mid-Term Examination', 'percentage': 92, 'grade': 'A+', 'status': 'Published'}, token=TOKENS['admin'])
    check('result created', status in (200, 201), str(res))
    status, asg = call('POST', '/app/records/assignments/', {'id': 'asg-9001', 'title': 'Fractions worksheet', 'subject': 'Mathematics', 'className': 'Class 5-A', 'dueDate': '2027-01-05', 'submitted': 0, 'total': 28, 'status': 'Open'}, token=TOKENS['admin'])
    check('assignment created', status in (200, 201), str(asg))
    status, ann = call('POST', '/app/records/announcements/', {'id': 'anc-9001', 'title': 'Mid-term exam schedule released', 'audience': 'All', 'date': '2026-12-28', 'message': 'Check the exam timetable.', 'status': 'Published'}, token=TOKENS['admin'])
    check('announcement created', status in (200, 201), str(ann))
    status, leave = call('POST', '/app/records/leaveRequests/', {'id': 'lvr-9001', 'staffName': 'Priya Verma', 'role': 'Senior Teacher, Primary', 'type': 'Casual Leave', 'from': '2027-01-08', 'to': '2027-01-08', 'days': 1, 'reason': 'Personal work', 'status': 'Pending'}, token=TOKENS['admin'])
    check('staff leave request stored', status in (200, 201), str(leave))
    status, sleave = call('POST', '/app/records/studentLeaves/', {'id': 'slv-9001', 'childName': 'Aarav Sharma', 'from': '2027-01-09', 'to': '2027-01-09', 'reason': 'Family function', 'reportedOn': '2026-12-28', 'status': 'Pending'}, token=TOKENS['admin'])
    check('student leave request stored', status in (200, 201), str(sleave))
    status, generic = call('POST', '/app/records/events/', {'id': 'evt-9001', 'title': 'Sports Day', 'date': '2027-02-10', 'type': 'Event', 'description': 'Annual sports day'}, token=TOKENS['admin'])
    check('holiday / event stored in generic records', status in (200, 201), str(generic))
    status, unpaid = call('POST', '/app/fees/', {'id': 'TXN-9001', 'studentId': 'STU9001', 'amount': 25000, 'method': 'UPI', 'purpose': 'Term 1 fee', 'receiptNo': 'SCH/RCPT/26-27/1844'}, token=TOKENS['admin'])
    check('fee payment stored and student balance updated', status == 201 and unpaid['status'] == 'success', str(unpaid))
    _, s_after = call('GET', '/app/students/STU9001/', token=TOKENS['admin'], expect=200)
    check('student feePaid updated by payment', s_after.get('feePaid') == 25000, str(s_after.get('feePaid')))
    status, refund = call('PATCH', '/app/fees/TXN-9001/', {'status': 'refunded'}, token=TOKENS['admin'])
    _, s_after = call('GET', '/app/students/STU9001/', token=TOKENS['admin'], expect=200)
    check('refund updates payment and balance', status == 200 and refund['status'] == 'refunded' and s_after.get('feePaid') == 0, str(refund))

    # Audit log written by the backend
    _, boot = call('GET', '/app/bootstrap/', token=TOKENS['admin'], expect=200)
    check('bootstrap now returns students/classes/marks/announcements',
          len(boot['students']) == 1 and len(boot['generic']['classes']) == 1 and len(boot['generic']['marks']) == 1 and len(boot['generic']['announcements']) == 1,
          f"students={len(boot['students'])} classes={len(boot['generic']['classes'])}")

    # 6. Role-based dashboards: sign in as teacher, student, parent, driver
    TOKENS['teacher'] = login('teacher@vasdolpublic.edu.in', 'Teacher@2026')
    _, tb = call('GET', '/app/bootstrap/', token=TOKENS['teacher'], expect=200)
    check('teacher sees own class students', [s['id'] for s in tb['students']] == ['STU9001'] and tb['me']['role'] == 'teacher')
    TOKENS['student'] = login('student@vasdolpublic.edu.in', 'Student@2026')
    _, sb = call('GET', '/app/bootstrap/', token=TOKENS['student'], expect=200)
    check('student sees own record, marks, exams only', [s['id'] for s in sb['students']] == ['STU9001'] and len(sb['generic']['marks']) == 1 and len(sb['generic']['results']) == 1 and len(sb['generic']['leaveRequests']) == 0)
    TOKENS['parent'] = login('parent@vasdolpublic.edu.in', 'Parent@2026')
    _, pb = call('GET', '/app/bootstrap/', token=TOKENS['parent'], expect=200)
    check('parent sees linked child only + child leave + fees', [s['id'] for s in pb['students']] == ['STU9001'] and len(pb['generic']['marks']) == 1 and len(pb['feeTransactions']) == 1, str([s['id'] for s in pb['students']]))
    TOKENS['driver'] = login('driver@vasdolpublic.edu.in', 'Driver@2026')
    _, db = call('GET', '/app/bootstrap/', token=TOKENS['driver'], expect=200)
    check('driver sees own bus and bus students', [b['id'] for b in db['buses']] == ['BUS-04'] and [s['id'] for s in db['students']] == ['STU9001'])

    # 7. RBAC: forbidden actions
    status, _ = call('POST', '/app/students/', {'name': 'Hack'}, token=TOKENS['student'])
    check('student cannot create students (403)', status == 403, f'status={status}')
    status, _ = call('POST', '/app/schools/', {'name': 'X'}, token=TOKENS['admin'])
    check('school admin cannot create schools (403)', status == 403, f'status={status}')
    status, _ = call('POST', '/app/records/classes/', {'className': 'Class 9', 'section': 'Z'}, token=TOKENS['student'])
    check('student cannot create class sections (403)', status == 403, f'status={status}')
    status, _ = call('POST', '/app/records/classes/', {'className': 'Class 9', 'section': 'Z'}, token=TOKENS['teacher'])
    check('teacher cannot create class sections (403)', status == 403, f'status={status}')
    status, _ = call('POST', '/app/fees/', {'studentId': 'STU9001', 'amount': 1000, 'method': 'Cash'}, token=TOKENS['teacher'])
    check('teacher cannot record fee payments (403)', status == 403, f'status={status}')

    # 8. Validation and error handling
    status, err = call('POST', '/app/students/', {'name': 'No Class'}, token=TOKENS['admin'])
    check('missing class returns 400 with a clear message', status == 400 and 'detail' in err, str(err))
    status, err = call('POST', '/app/records/timetable/', {'day': 'Monday'}, token=TOKENS['admin'])
    check('invalid timetable data returns 400', status == 400 and 'detail' in err, str(err))
    status, err = call('POST', '/app/records/classes/', {'className': 'Class 5', 'section': 'A'}, token=TOKENS['admin'])
    check('duplicate class section returns 409', status == 409, f'status={status} {err}')
    status, err = call('POST', '/app/fees/', {'studentId': 'STU9001', 'amount': 999999, 'method': 'UPI'}, token=TOKENS['admin'])
    check('fee amount above balance returns 400', status == 400, str(err))
    status, err = call('GET', '/app/students/', token='bad-token')
    check('bad token returns 401', status == 401, f'status={status}')

    # 9. Update and delete
    status, upd = call('PATCH', '/app/students/STU9001/', {'phone': '+91 90000 99999', 'parentName': 'Rajesh Kumar Sharma'}, token=TOKENS['admin'])
    check('student update saved', status == 200 and upd['phone'] == '+91 90000 99999', str(upd))
    status, upd = call('PATCH', '/app/records/marks/mrk-9001/', {'marks': 95}, token=TOKENS['teacher'])
    check('teacher can update marks', status == 200 and upd['marks'] == 95.0, str(upd))
    status, upd = call('PATCH', '/app/records/leaveRequests/lvr-9001/', {'status': 'Approved'}, token=TOKENS['admin'])
    check('leave approved', status == 200 and upd['status'] == 'Approved', str(upd))
    _, tmp = call('POST', '/app/records/certificates/', {'id': 'crt-temp', 'title': 'Temp certificate'}, token=TOKENS['admin'], expect=201)
    status, _ = call('DELETE', '/app/records/certificates/crt-temp/', token=TOKENS['admin'])
    check('generic record delete works', status == 204, f'status={status}')
    call('POST', '/app/students/', {'id': 'STU-DEL', 'name': 'Delete Me', 'className': 'Class 5-A', 'department': 'Primary'}, token=TOKENS['admin'], expect=201)
    status, _ = call('DELETE', '/app/students/STU-DEL/', token=TOKENS['admin'])
    status2, _ = call('GET', '/app/students/STU-DEL/', token=TOKENS['admin'])
    check('student delete removes row', status == 204 and status2 == 404, f'delete={status} get={status2}')

    # 10. Notification flow
    status, ntf = call('POST', '/app/notifications/', {'id': 'ntf-9001', 'recipientRole': 'parent', 'recipientUserId': 'usr-parent-9001', 'studentId': 'STU9001', 'title': 'Fee receipt', 'message': 'Payment of Rs 25,000 recorded.', 'category': 'fee', 'severity': 'success', 'channels': ['inapp', 'push'], 'delivery': {'inapp': 'delivered', 'push': 'delivered'}, 'read': False}, token=TOKENS['admin'])
    check('notification created', status in (200, 201), str(ntf))
    status, marked = call('PATCH', '/app/notifications/ntf-9001/', {'read': True}, token=TOKENS['parent'])
    check('parent can mark own notification read', status == 200 and marked['read'] is True, str(marked))
    status, _ = call('PATCH', '/app/notifications/ntf-9001/', {'read': True}, token=TOKENS['teacher'])
    check('teacher cannot change another user notification (403)', status == 403, f'status={status}')

    failed = [r for r in RESULTS if not r[1]]
    print(f'\n{len(RESULTS) - len(failed)}/{len(RESULTS)} checks passed')
    if failed:
        for name, _, detail in failed:
            print(f'FAILED: {name} :: {detail}')
        sys.exit(1)


if __name__ == '__main__':
    main()
