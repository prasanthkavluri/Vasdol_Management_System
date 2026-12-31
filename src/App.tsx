import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { Logo } from './components/Logo';
import { getPortalRole, PORTAL_HOME, useAuth } from './store/auth';
import { useERP } from './store/erp';
import Landing from './pages/Landing';
import Login from './pages/Login';

import { SuperOverview, SchoolsPage, PlansPage, RevenuePage } from './pages/super/SuperPages';
import { AdminStudentsPage, AdminTransportPage, AdminFleetPage, AdminRoutesPage, AdminAnalyticsPage, AdminOverview, AdminClassesPage } from './pages/admin/AdminPages';
import { LeaveManagementPage, SchoolManagementPage, SchoolReportsPage, SchoolSettingsPage, UserManagementPage } from './pages/shared/SchoolAdminPages';
import { PrincipalOverview } from './pages/principal/PrincipalPages';
import { TeacherClassesPage, TeacherOverview, TeacherTransportPage } from './pages/teacher/TeacherPages';
import { ClassTeacherPage } from './pages/teacher/ClassTeacherPage';
import { TeacherLeavePage } from './pages/teacher/TeacherLeavePage';
import { StudentIDCardPage, StudentProfilePage, StudentTransportPage, AIAssistantPage, StudentAssignmentsPage, AttendanceInsightsPage, AcademicCalendarPage } from './pages/student/StudentPages';
import { StudentOverview } from './pages/student/StudentHome';
import { ParentTransportPage, ParentChildrenPage, ParentTransportNotificationsPage, ParentLeavePage } from './pages/parent/ParentPages';
import { ParentOverview } from './pages/parent/ParentHome';
import { DriverOverview, DriverTripPage, DriverScanPage, DriverStudentsPage, DriverHistoryPage, DriverSosPage, DriverProfilePage } from './pages/driver/DriverPages';
import { HodOverview, HodDepartmentPage, HodFacultyPage, HodAnalyticsPage } from './pages/hod/HodPages';
import { HodAnalyticsPage as _unusedAnalytics, HodLeaveApprovals, HodTimetablePage, HodWorkloadPage, SubjectAllocationPage } from './pages/hod/HodExtra';
import { AccountantOverview } from './pages/accountant/AccountantPages';

import { GenericModule } from './pages/shared/GenericModule';
import { FeeCollectionPage, PersonalFeesPage, ReconciliationPage } from './pages/shared/FinancePages';
import { CommunicationPage, GlobalNotificationsPage, NotificationsPage, PlatformSettingsPage, PlatformUsersPage, ProfilePage } from './pages/shared/MiscPages';
import { GradebookPage, MarksEntryPage, StudentResultsPage } from './pages/shared/MarksAndResults';

void _unusedAnalytics;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<AppIndex />} />
      <Route path="/app/:portal/*" element={<PortalGate />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function AppIndex() {
  const user = useAuth((s) => s.user);
  return <Navigate to={user ? PORTAL_HOME[user.role] : '/login'} replace />;
}

function PortalGate() {
  const { portal } = useParams();
  const location = useLocation();
  const user = useAuth((s) => s.user);
  const hydrated = useAuth((s) => s.hydrated);
  const hydrate = useAuth((s) => s.hydrate);
  const expected = getPortalRole(portal);
  useEffect(() => {
    // A saved session reloads its school data from the SQLite backend.
    if (user && !hydrated) void hydrate();
  }, [user, hydrated, hydrate]);
  if (!expected) return <Navigate to="/" replace />;
  if (!user) return <Navigate to={`/login?role=${portal}`} replace />;
  if (user.role !== expected) return <Navigate to={PORTAL_HOME[user.role]} replace />;
  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
        <Logo compact />
        <div className="text-[13.5px] font-semibold">Loading your school data…</div>
        <div className="text-[12px] text-muted">Reading records from the school database.</div>
      </div>
    );
  }
  const prefix = `/app/${portal}`;
  const section = location.pathname.startsWith(prefix) ? location.pathname.slice(prefix.length).replace(/^\//, '').replace(/\/$/, '') : '';
  return (
    <AppShell>
      <PortalPage portal={portal ?? ''} section={section || 'overview'} />
    </AppShell>
  );
}

function PortalPage({ portal, section }: { portal: string; section: string }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const home = PORTAL_HOME[user.role];
  const back = () => <Navigate to={home} replace />;

  if (portal === 'super') {
    switch (section) {
      case 'overview': return <SuperOverview />;
      case 'schools': return <SchoolsPage mode="schools" />;
      case 'verification': return <SchoolsPage mode="verification" />;
      case 'subscriptions': return <SchoolsPage mode="subscriptions" />;
      case 'trials': return <SchoolsPage mode="trials" />;
      case 'plans': return <PlansPage />;
      case 'payments': return <GenericModule module="platformPayments" />;
      case 'invoices': return <GenericModule module="invoices" />;
      case 'revenue': return <RevenuePage />;
      case 'tickets': return <GenericModule module="tickets" />;
      case 'global-notifications': return <GlobalNotificationsPage />;
      case 'features': return <GenericModule module="features" />;
      case 'roles': return <GenericModule module="roles" />;
      case 'audit-logs': return <GenericModule module="auditLogsPlatform" />;
      case 'security': return <GenericModule module="security" />;
      case 'api': return <GenericModule module="api" />;
      case 'backups': return <GenericModule module="backups" />;
      case 'reports': return <GenericModule module="platformReports" />;
      case 'settings': return <PlatformSettingsPage />;
      case 'users': return <PlatformUsersPage />;
      default: return back();
    }
  }

  if (portal === 'admin') {
    switch (section) {
      case 'overview': return <AdminOverview />;
      case 'school': return <SchoolManagementPage />;
      case 'users': return <UserManagementPage />;
      case 'leave': return <LeaveManagementPage />;
      case 'announcements': return <GenericModule module="announcements" />;
      case 'notifications': return <NotificationsPage title="Notifications" />;
      case 'reports': return <SchoolReportsPage />;
      case 'settings': return <SchoolSettingsPage />;
      case 'transport': return <AdminTransportPage />;
      case 'students': return <AdminStudentsPage />;
      case 'teachers': return <GenericModule module="faculty" />;
      case 'departments': return <GenericModule module="departments" />;
      case 'hods': return <GenericModule module="hods" />;
      case 'courses': return <GenericModule module="courses" />;
      case 'subjects': return <GenericModule module="subjects" />;
      case 'academic-years': return <GenericModule module="academic-years" />;
      case 'semesters': return <GenericModule module="semesters" />;
      case 'classes': return <AdminClassesPage />;
      case 'profile': return <ProfilePage />;
      case 'admissions': return <GenericModule module="admissions" />;
      case 'attendance': return <GenericModule module="attendance" />;
      case 'timetable': return <GenericModule module="timetable" />;
      case 'exams': return <GenericModule module="exams" />;
      case 'results': return <GenericModule module="results" />;
      case 'assignments': return <GenericModule module="assignments" />;
      case 'fees': return <FeeCollectionPage mode="fee-records" />;
      case 'payments': return <FeeCollectionPage mode="transactions" />;
      case 'hr-payroll': return <GenericModule module="hrPayroll" />;
      case 'parents': return <GenericModule module="parents" />;
      case 'fleet': return <AdminFleetPage />;
      case 'routes': return <AdminRoutesPage />;
      case 'maintenance': return <GenericModule module="transportMaintenance" />;
      case 'transport-expenses': return <GenericModule module="transportExpenses" />;
      case 'hostel': return <GenericModule module="hostel" />;
      case 'library': return <GenericModule module="library" />;
      case 'inventory': return <GenericModule module="inventory" />;
      case 'certificates': return <GenericModule module="certificates" />;
      case 'events': return <GenericModule module="holidaysEvents" />;
      case 'communication': return <CommunicationPage />;
      case 'placements': return <GenericModule module="placements" />;
      case 'analytics': return <AdminAnalyticsPage />;
      default: return back();
    }
  }

  if (portal === 'teacher') {
    const liveUser = store.users.find((u) => u.id === user.id);
    const classes = liveUser?.assignedClasses ?? user.assignedClasses ?? [];
    // A teacher with no assigned classes must see no class records, not all school records.
    const classScope = classes.length ? classes : ['__no_class__'];
    switch (section) {
      case 'overview': return <TeacherOverview />;
      case 'class-teacher': return <ClassTeacherPage />;
      case 'announcements': return <GenericModule module="announcements" titleOverride="Class Announcements" />;
      case 'transport': return <TeacherTransportPage />;
      case 'classes': return <TeacherClassesPage />;
      case 'students': return <GenericModule module="studentsRoster" onlyClasses={classScope} titleOverride="My Students" />;
      case 'attendance': return <GenericModule module="attendance" onlyClasses={classScope} />;
      case 'timetable': return <GenericModule module="timetable" onlyClasses={classScope} />;
      case 'subjects': return <GenericModule module="subjects" onlyField={{ key: 'teacher', values: [user.name] }} />;
      case 'materials': return <GenericModule module="studyMaterials" onlyClasses={classScope} />;
      case 'assignments': return <GenericModule module="assignments" onlyClasses={classScope} />;
      case 'tests': return <GenericModule module="onlineTests" onlyClasses={classScope} />;
      case 'exams': return <GenericModule module="exams" onlyClasses={classScope} />;
      case 'marks': return <MarksEntryPage classes={classes} />;
      case 'gradebook': return <GradebookPage onlyClasses={classes} title="Gradebook" subtitle="Internal marks, assessment performance and grade calculations for the classes you teach." />;
      case 'performance': return <GradebookPage onlyClasses={classes} title="Student Performance" subtitle="Compare assessment scores, attendance and risk for students in your classes." />;
      case 'communication': return <CommunicationPage />;
      case 'meetings': return <GenericModule module="meetings" onlyField={{ key: 'teacher', values: [user.name] }} />;
      case 'leave': return <TeacherLeavePage />;
      case 'notifications': return <NotificationsPage title="Notifications" />;
      case 'profile': return <ProfilePage />;
      default: return back();
    }
  }

  if (portal === 'student') {
    const student = store.students.find((s) => s.id === user.studentId && s.tenantId === user.tenantId);
    if (!student) return <div className="card p-6 text-[13px] text-muted">Student record not linked to this login.</div>;
    const classes = [student.className];
    switch (section) {
      case 'overview': return <StudentOverview />;
      case 'id-card': return <StudentIDCardPage />;
      case 'profile': return <StudentProfilePage />;
      case 'attendance': return <AttendanceInsightsPage studentIds={[student.id]} title="My Attendance" subtitle="Subject-wise attendance and exam eligibility for the current semester." />;
      case 'timetable': return <GenericModule module="timetable" onlyClasses={classes} hideAdd={false} />;
      case 'courses': return <GenericModule module="courses" onlyField={{ key: 'department', values: [student.department] }} hideAdd={false} />;
      case 'materials': return <GenericModule module="studyMaterials" onlyClasses={classes} />;
      case 'assignments': return <StudentAssignmentsPage />;
      case 'exams': return <GenericModule module="exams" onlyClasses={classes} hideAdd titleOverride="Examination Schedule" />;
      case 'tests': return <GenericModule module="onlineTests" onlyClasses={classes} />;
      case 'events': return <GenericModule module="holidaysEvents" hideAdd />;
      case 'announcements': return <GenericModule module="announcements" hideAdd />;
      case 'results': return <StudentResultsPage studentIds={[student.id]} title="My Results" subtitle="Published examination results and grade summaries for your programme." />;
      case 'gradebook': return <GradebookPage studentIds={[student.id]} title="My Gradebook" subtitle="Internal assessments and how they add up to your current grade." />;
      case 'transport': return <StudentTransportPage />;
      case 'transport/live': return <StudentTransportPage liveOnly />;
      case 'library': return <GenericModule module="library" hideAdd />;
      case 'hostel': return <GenericModule module="hostel" hideAdd />;
      case 'certificates': return <GenericModule module="certificates" onlyField={{ key: 'studentName', values: [student.name] }} />;
      case 'calendar': return <AcademicCalendarPage />;
      case 'placements': return <GenericModule module="placements" hideAdd titleOverride="Placement Portal" />;
      case 'fees': return <PersonalFeesPage />;
      case 'ai-assistant': return <AIAssistantPage />;
      case 'notifications': return <NotificationsPage title="Notifications" />;
      case 'helpdesk': return <GenericModule module="helpdesk" hideAdd={false} titleOverride="Helpdesk" />;
      default: return back();
    }
  }

  if (portal === 'parent') {
    const childIds = user.childIds ?? [];
    const children = store.students.filter((s) => s.tenantId === user.tenantId && childIds.includes(s.id));
    const childClasses = Array.from(new Set(children.map((c) => c.className)));
    const childNames = children.map((c) => c.name);
    const childSummary = children.map((c) => c.name.split(' ')[0]).join(' and ') || 'your children';
    switch (section) {
      case 'overview': return <ParentOverview />;
      case 'children': return <ParentChildrenPage />;
      case 'transport': return <ParentTransportPage />;
      case 'transport-notifications': return <ParentTransportNotificationsPage />;
      case 'attendance': return <AttendanceInsightsPage studentIds={childIds} title="Attendance Monitoring" subtitle="Subject-wise attendance for your children and exam eligibility alerts." />;
      case 'results': return <StudentResultsPage studentIds={childIds} title="Academic Results" subtitle={`Published examination results for ${childSummary}.`} />;
      case 'performance': return <GradebookPage studentIds={childIds} title="Performance Analytics" subtitle="Internal assessment trends, strengths and subjects that need attention." />;
      case 'assignments': return <GenericModule module="assignments" onlyClasses={childClasses} hideAdd titleOverride="Assignments Monitoring" />;
      case 'certificates': return <GenericModule module="certificates" onlyField={{ key: 'studentName', values: childNames }} />;
      case 'fees': return <PersonalFeesPage />;
      case 'timetable': return <GenericModule module="timetable" onlyClasses={childClasses} hideAdd titleOverride="Timetable" />;
      case 'events': return <GenericModule module="holidaysEvents" hideAdd />;
      case 'announcements': return <GenericModule module="announcements" hideAdd />;
      case 'communication': return <CommunicationPage />;
      case 'meetings': return <GenericModule module="meetings" onlyField={{ key: 'parent', values: [user.name] }} />;
      case 'leave': return <ParentLeavePage />;
      case 'profile': return <ProfilePage />;
      case 'notifications': return <NotificationsPage title="Notifications" />;
      default: return back();
    }
  }

  if (portal === 'principal') {
    switch (section) {
      case 'overview': return <PrincipalOverview />;
      case 'students': return <GenericModule module="studentsAll" titleOverride="Students" hideAdd />;
      case 'teachers': return <GenericModule module="faculty" titleOverride="Teachers" hideAdd />;
      case 'classes': return <GenericModule module="classes" titleOverride="Classes & Sections" hideAdd />;
      case 'attendance': return <GenericModule module="attendance" titleOverride="Attendance" hideAdd />;
      case 'timetable': return <GenericModule module="timetable" hideAdd />;
      case 'exams': return <GenericModule module="exams" titleOverride="Examinations" hideAdd />;
      case 'results': return <GenericModule module="results" hideAdd />;
      case 'leave': return <LeaveManagementPage />;
      case 'announcements': return <GenericModule module="announcements" />;
      case 'events': return <GenericModule module="holidaysEvents" hideAdd />;
      case 'notifications': return <NotificationsPage title="Notifications" />;
      case 'reports': return <SchoolReportsPage />;
      case 'profile': return <ProfilePage />;
      default: return back();
    }
  }

  if (portal === 'driver') {
    switch (section) {
      case 'overview': return <DriverOverview />;
      case 'trip': return <DriverTripPage />;
      case 'scan': return <DriverScanPage />;
      case 'students': return <DriverStudentsPage />;
      case 'history': return <DriverHistoryPage />;
      case 'sos': return <DriverSosPage />;
      case 'profile': return <DriverProfilePage />;
      default: return back();
    }
  }

  if (portal === 'hod') {
    const deptCode = user.department || 'High School';
    const dept = store.departments.find((d) => d.tenantId === user.tenantId && (d.code.toLowerCase() === deptCode.toLowerCase() || d.name.toLowerCase() === deptCode.toLowerCase()));
    const matchDept = (v?: string) => {
      const s = String(v ?? '').trim().toLowerCase();
      return !!s && (s === deptCode.toLowerCase() || (!!dept && s === dept.name.toLowerCase()));
    };
    const deptStudents = store.students.filter((s) => s.tenantId === user.tenantId && matchDept(s.department));
    const deptClasses = Array.from(new Set([...deptStudents.map((s) => s.className), ...store.teachers.filter((t) => t.tenantId === user.tenantId && matchDept(t.department)).flatMap((t) => t.classes)])).filter(Boolean);
    const classScope = deptClasses.length ? deptClasses : ['__no_class__'];
    switch (section) {
      case 'overview': return <HodOverview />;
      case 'department': return <HodDepartmentPage />;
      case 'faculty': return <HodFacultyPage />;
      case 'subjects': return <SubjectAllocationPage />;
      case 'workload': return <HodWorkloadPage />;
      case 'timetable': return <HodTimetablePage />;
      case 'performance': return <GradebookPage onlyClasses={classScope} title="Student Performance" subtitle={`Assessment scores, attendance and risk across ${deptCode} classes for HOD review.`} />;
      case 'attendance': return <AttendanceInsightsPage studentIds={deptStudents.map((s) => s.id)} title="Attendance Reports" subtitle={`Subject-wise attendance overview for the ${deptCode} department.`} />;
      case 'exams': return <GenericModule module="exams" onlyClasses={classScope} titleOverride="Examination Reports" />;
      case 'leave': return <HodLeaveApprovals />;
      case 'announcements': return <GenericModule module="announcements" />;
      case 'analytics': return <HodAnalyticsPage />;
      default: return back();
    }
  }

  if (portal === 'accountant') {
    switch (section) {
      case 'overview': return <AccountantOverview />;
      case 'collect': return <FeeCollectionPage mode="collect" />;
      case 'fee-records': return <FeeCollectionPage mode="fee-records" />;
      case 'pending': return <FeeCollectionPage mode="pending" />;
      case 'transactions': return <FeeCollectionPage mode="transactions" />;
      case 'fee-structures': return <GenericModule module="feeStructures" />;
      case 'receipts': return <FeeCollectionPage mode="receipts" />;
      case 'refunds': return <FeeCollectionPage mode="refunds" />;
      case 'expenses': return <GenericModule module="expenses" />;
      case 'reconciliation': return <ReconciliationPage />;
      case 'invoices': return <GenericModule module="feeInvoices" />;
      case 'reports': return <FeeCollectionPage mode="reports" />;
      default: return back();
    }
  }

  return <Navigate to="/" replace />;
}

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-ink">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-lift">
        <div className="font-display text-[56px] font-extrabold leading-none tracking-tight text-brand-600">404</div>
        <h1 className="mt-3 font-display text-[20px] font-extrabold">This page does not exist</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">The link may be broken or the module may not exist in your portal. Sign in again or return to the home page.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/" className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-surface px-4 text-[13px] font-semibold text-ink shadow-sm hover:bg-canvas">Back to home</Link>
          <Link to="/login" className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-[13px] font-semibold text-white shadow-sm hover:bg-brand-700">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
