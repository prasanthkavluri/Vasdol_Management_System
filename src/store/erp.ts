import { create } from 'zustand';
import type {
  AppNotification, AppSettings, AuditEntry, BoardingStatus, Bus, BusRoute, Channel, School, CustomColumn, DeliveryState, FeeTransaction,
  GenericRecord, PlanId, Role, RouteStop, ScanRecord, Student, Teacher, Toast, TransportAttendance, Trip, User,
} from '../types';
import { buildGenericSeed } from '../data/seedGeneric';
import { apiRequest, syncWrite } from '../lib/api';
import {
  AUDIT_LOGS, BUSES, SCHOOLS, DEFAULT_SETTINGS, DEPARTMENTS, FEE_TRANSACTIONS, INITIAL_ATTENDANCE, INITIAL_GENERIC,
  INITIAL_NOTIFICATIONS, INITIAL_SCANS, PAST_TRIPS, PLANS, ROUTES, STUDENTS, TEACHERS, USERS,
} from '../data/seed';
import { nowISO, toMinutes, todayISO, uid } from '../lib/utils';
import { DEFAULT_CLASS_SECTIONS, SCHOOL_CLASS_NAMES, classStage } from '../lib/school';

export interface ScanResult {
  ok: boolean;
  code: 'VALID' | 'INVALID_QR' | 'WRONG_TENANT' | 'NOT_FOUND' | 'WRONG_BUS' | 'DUPLICATE' | 'NO_TRIP' | 'WINDOW_CLOSED' | 'WRONG_STOP' | 'NOT_BOARDED' | 'EXCUSED' | 'NO_BOARDING_RECORD' | 'NOT_AT_DESTINATION' | 'TRIP_CLOSED';
  title: string;
  message: string;
  student?: Student;
  attendance?: TransportAttendance;
  action?: 'boarded' | 'dropped';
}

interface ESSState {
  schools: School[];
  plans: typeof PLANS;
  users: typeof USERS;
  students: Student[];
  teachers: typeof TEACHERS;
  departments: typeof DEPARTMENTS;
  buses: Bus[];
  routes: typeof ROUTES;
  trips: Trip[];
  attendance: TransportAttendance[];
  notifications: AppNotification[];
  feeTransactions: FeeTransaction[];
  auditLogs: AuditEntry[];
  scans: ScanRecord[];
  generic: Record<string, GenericRecord[]>;
  customColumns: CustomColumn[];
  pastTrips: GenericRecord[];
  settings: AppSettings;
  toasts: Toast[];

  toggleTheme: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toast: (title: string, tone?: Toast['tone'], description?: string) => void;
  dismissToast: (id: string) => void;

  addStudent: (data: Partial<Student> & { name: string; className: string; department: string; password?: string; parentEmail?: string; parentPassword?: string }) => Student;
  updateStudent: (id: string, patch: Partial<Student>) => void;
  updateUserProfile: (userId: string, patch: { name?: string; phone?: string; avatar?: string }) => void;
  updateSchool: (id: string, patch: Partial<Pick<School, 'name' | 'shortName' | 'city' | 'state' | 'color'>>) => { ok: boolean; message: string };
  addUserAccount: (data: { name: string; email: string; role: 'principal' | 'hod' | 'accountant'; password?: string; phone?: string; department?: string }) => { ok: boolean; message: string; login?: { email: string; password: string } };
  addTeacher: (data: Record<string, string | number | boolean | undefined>) => { ok: boolean; message?: string; teacher: Teacher; loginEmail: string; loginPassword: string; accountCreated: boolean };
  updateTeacher: (id: string, data: Record<string, string | number | boolean | undefined>) => { ok: boolean; message: string };
  addDepartment: (data: Record<string, string | number | boolean | undefined>) => { code: string; hodLogin?: { name: string; email: string; password: string } };
  updateDepartment: (id: string, data: Record<string, string | number | boolean | undefined>) => { ok: boolean; message: string };
  addDriver: (data: { name: string; email?: string; phone?: string; password?: string; licenceNo?: string; licenceExpiry?: string; experience?: string; busId?: string }) => { ok: boolean; message: string; loginEmail?: string; loginPassword?: string };
  addBus: (data: { id: string; regNo: string; model: string; capacity: number }) => { ok: boolean; message: string; bus?: Bus };
  addRoute: (data: { name: string; shortName: string; busId: string; distanceKm: number; stops: Omit<RouteStop, 'id' | 'x' | 'y'>[] }) => { ok: boolean; message: string; route?: BusRoute };
  addGeneric: (collection: string, data: Record<string, string | number | boolean | undefined>) => GenericRecord;
  addCustomColumn: (data: { tenantId: string; module: string; label: string; type: 'text' | 'number' }) => CustomColumn;
  updateGeneric: (collection: string, id: string, patch: Record<string, string | number | boolean | undefined>) => void;
  removeGeneric: (collection: string, id: string) => void;

  payFee: (studentId: string, amount: number, method: FeeTransaction['method'], purpose: string, actor: string) => { ok: boolean; message: string; txn?: FeeTransaction };
  refundTransaction: (txnId: string, actor: string) => { ok: boolean; message: string };

  startTrip: () => { ok: boolean; message: string; tripId?: string };
  departToNextStop: () => { ok: boolean; message: string };
  endTrip: () => { ok: boolean; message: string };
  scanStudent: (input: string, mode: 'BOARD' | 'DROP', offline?: boolean) => ScanResult;
  overrideLateBoarding: (studentId: string, note: string, actor: string) => { ok: boolean; message: string };
  markExcused: (studentId: string, reason: string, actor: string) => { ok: boolean; message: string };
  markAllNotificationsRead: (tenantId: string, role: Role, userId: string) => void;
  markNotificationRead: (id: string) => void;
  retryNotification: (id: string) => void;
  sendNotification: (n: Partial<AppNotification> & { title: string; message: string; recipientRole: Role | 'all'; tenantId: string }) => void;

  /** Loads all data for the signed-in user from the SQLite backend. Returns the signed-in user record. */
  hydrate: () => Promise<User | null>;
  /** Clears in-memory data (used on sign out). */
  resetLocal: () => void;

  verifySchool: (id: string, actor: string) => void;
  setSchoolStatus: (id: string, status: School['status'], actor: string, reason?: string) => void;
  renewSchool: (id: string, actor: string) => void;
  extendTrial: (id: string, days: number, actor: string) => void;
  changeSchoolPlan: (id: string, plan: PlanId, cycle: 'monthly' | 'yearly', actor: string) => void;
  addSchool: (data: { name: string; code: string; city: string; state: string; plan: PlanId; adminName: string; adminEmail: string; adminPassword: string }) => School;
  resetDemo: () => void;
}

let localSeq = 0;
function nid(prefix: string) {
  localSeq += 1;
  return `${prefix}-${Date.now().toString(36).slice(-5)}${localSeq}`;
}

function addMonths(dateISO: string, months: number) {
  const d = new Date(dateISO);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function addDays(dateISO: string, days: number) {
  const d = new Date(dateISO);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Default bus and route provisioned for every new school so transport, QR scanning and alerts work straight away. */
export function defaultTenantTransport(tenantId: string): { bus: Bus; route: BusRoute } {
  const stops: RouteStop[] = [
    { id: 's1', name: 'Hanamkonda Clock Tower', time: '08:15', windowClose: '08:20', kind: 'pickup', x: 12, y: 26 },
    { id: 's2', name: 'Kazipet Railway Station', time: '08:35', windowClose: '08:40', kind: 'pickup', x: 38, y: 34 },
    { id: 's3', name: 'Warangal Bus Stand', time: '08:50', windowClose: '08:55', kind: 'both', x: 62, y: 52 },
    { id: 's4', name: 'School Campus Gate', time: '09:05', windowClose: '09:15', kind: 'drop', x: 84, y: 22 },
  ];
  const route: BusRoute = {
    id: 'R4', tenantId, name: 'Hanamkonda – Kazipet – School Campus', shortName: 'Route 4', busId: 'BUS-04', distanceKm: 18.5,
    path: [[8, 28], [20, 24], [38, 34], [50, 42], [62, 52], [72, 40], [84, 22]], stops,
  };
  const bus: Bus = {
    id: 'BUS-04', tenantId, regNo: 'TS09UA 1234', model: 'Tata Starbus 40', capacity: 48, driverId: '', driverName: 'Transport desk', driverPhone: '—',
    routeId: 'R4', status: 'idle', speed: 0, etaMin: 0, lastGpsUpdate: 'just now', odometer: 148230, fuelLevel: 72,
    insuranceExpiry: addDays(todayISO(), 120), permitExpiry: addDays(todayISO(), 90), fitnessExpiry: addDays(todayISO(), 60), gpsEnabled: true,
  };
  return { bus, route };
}

/** Default class sections (Pre-KG to Class 10, sections A and B) for a new school. */
export function defaultClassSections(tenantId: string): GenericRecord[] {
  const rows: GenericRecord[] = [];
  for (const className of SCHOOL_CLASS_NAMES) {
    for (const section of DEFAULT_CLASS_SECTIONS) {
      const slug = `${className}-${section}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      rows.push({
        id: `cls-${tenantId}-${slug}`, tenantId, className, section, stage: classStage(className),
        room: '', advisor: '', students: 0,
      });
    }
  }
  return rows;
}

/** Picks the bus, route and tenant code for the signed-in user's school. */
function transportContext(state: Pick<CoreState, 'buses' | 'routes'>, tenantId: string, user: { role?: Role; busId?: string } | null) {
  const tenantBuses = state.buses.filter((b) => b.tenantId === tenantId);
  const tenantRoutes = state.routes.filter((r) => r.tenantId === tenantId);
  const bus = (user?.busId ? tenantBuses.find((b) => b.id === user.busId) : undefined)
    ?? tenantBuses.find((b) => b.id === 'BUS-04') ?? tenantBuses[0];
  const route = (bus ? tenantRoutes.find((r) => r.id === bus.routeId) : undefined) ?? tenantRoutes[0];
  return { bus, route };
}

export function planAmount(plan: PlanId, cycle: 'monthly' | 'yearly') {
  const p = PLANS.find((x) => x.id === plan)!;
  return cycle === 'yearly' ? p.yearly : p.monthly;
}

function baseState() {
  // Deep clone seed objects so resetDemo always restores pristine data.
  return {
    schools: structuredClone(SCHOOLS),
    plans: structuredClone(PLANS),
    users: structuredClone(USERS),
    students: structuredClone(STUDENTS),
    teachers: structuredClone(TEACHERS),
    departments: structuredClone(DEPARTMENTS),
    buses: structuredClone(BUSES),
    routes: structuredClone(ROUTES),
    trips: [] as Trip[],
    attendance: structuredClone(INITIAL_ATTENDANCE),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    feeTransactions: structuredClone(FEE_TRANSACTIONS),
    auditLogs: structuredClone(AUDIT_LOGS),
    scans: structuredClone(INITIAL_SCANS),
    generic: structuredClone(INITIAL_GENERIC),
    customColumns: [] as CustomColumn[],
    pastTrips: structuredClone(PAST_TRIPS),
    settings: structuredClone(DEFAULT_SETTINGS),
    toasts: [] as Toast[],
  };
}

function makeNotification(
  partial: Partial<AppNotification> & { title: string; message: string; recipientRole: Role | 'all'; tenantId: string },
  settings: AppSettings,
): AppNotification {
  const channels = partial.channels ?? ['inapp', 'push'];
  const delivery: Partial<Record<Channel, DeliveryState>> = { ...(partial.delivery ?? {}) };
  for (const c of channels) {
    if (delivery[c]) continue;
    if (c === 'inapp') delivery[c] = 'delivered';
    if (c === 'push') delivery[c] = settings.pushEnabled ? 'delivered' : 'failed';
    if (c === 'sms') delivery[c] = settings.smsFallback ? 'delivered' : 'failed';
    if (c === 'email') delivery[c] = settings.emailEnabled ? 'delivered' : 'failed';
  }
  return {
    id: nid('ntf'), tenantId: partial.tenantId, recipientRole: partial.recipientRole, recipientUserId: partial.recipientUserId,
    studentId: partial.studentId, title: partial.title, message: partial.message, category: partial.category ?? 'system',
    severity: partial.severity ?? 'info', channels, delivery, read: false, createdAt: nowISO(), dedupeKey: partial.dedupeKey,
    retries: 0, link: partial.link, meta: partial.meta,
  };
}

function clock12(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function audit(tenantId: string, actor: string, action: string, target: string, ip = '10.20.4.18'): AuditEntry {
  return { id: nid('aud'), tenantId, actor, action, target, time: nowISO(), ip };
}

/** Current signed-in user's tenant, actor label and account, so new records never land in another school. */
function actorContext() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('edusphere-auth-v2') : null;
    const u = raw ? JSON.parse(raw)?.state?.user : null;
    if (u?.tenantId) {
      const roleLabel = u.role === 'admin' ? 'School Admin' : u.role === 'superadmin' ? 'Super Admin' : (u.title ?? 'Staff');
      return {
        tenantId: String(u.tenantId), actor: `${u.name ?? 'User'} (${roleLabel})`,
        user: u as { id?: string; role?: Role; name?: string; busId?: string },
      };
    }
  } catch { /* ignore malformed stored auth */ }
  return { tenantId: 'platform', actor: 'System', user: null as { id?: string; role?: Role; name?: string; busId?: string } | null };
}

interface CoreState {
  buses: Bus[];
  routes: typeof ROUTES;
  trips: Trip[];
  attendance: TransportAttendance[];
  students: Student[];
  users: typeof USERS;
  notifications: AppNotification[];
  auditLogs: AuditEntry[];
  scans: ScanRecord[];
  settings: AppSettings;
  pastTrips: GenericRecord[];
}

/** Generates deduplicated absence alerts for parent, class teacher and school admin. */
function absenceAlerts(state: CoreState, trip: Trip, att: TransportAttendance, student: Student): AppNotification[] {
  const bus = state.buses.find((b) => b.id === trip.busId && b.tenantId === trip.tenantId);
  const route = state.routes.find((r) => r.id === trip.routeId && r.tenantId === trip.tenantId);
  const stop = route?.stops[att.stopIndex];
  if (!bus || !route || !stop) return [];
  const expected = clock12(stop.time);
  const out: AppNotification[] = [];
  const exists = (key: string) => state.notifications.some((n) => n.dedupeKey === key);
  const parents = state.users.filter((u) => u.role === 'parent' && u.tenantId === student.tenantId && u.childIds?.includes(student.id));
  const teachers = state.users.filter((u) => u.role === 'teacher' && u.tenantId === student.tenantId && u.assignedClasses?.includes(student.className));
  const parentTargets = parents.length ? parents : [{ id: undefined as string | undefined }];
  for (const p of parentTargets) {
    const key = `absence:${trip.id}:${student.id}:parent:${p.id ?? 'all'}`;
    if (exists(key)) continue;
    out.push(makeNotification({
      tenantId: trip.tenantId, recipientRole: 'parent', recipientUserId: p.id, studentId: student.id,
      title: `Transport Alert: ${student.name.split(' ')[0]} did not board ${bus.id}`,
      message: `Your child ${student.name} (${student.id}) has not boarded Bus ${bus.id} at the scheduled ${stop.name} pickup stop. Expected pickup: ${expected}. Please contact the school transport department if you need assistance.`,
      category: 'transport', severity: 'critical', channels: state.settings.smsFallback ? ['inapp', 'push', 'sms'] : ['inapp', 'push'],
      dedupeKey: key, link: p.id === undefined ? undefined : '/app/parent/transport',
      meta: { studentId: student.id, busId: bus.id, stop: stop.name, expected },
    }, state.settings));
  }
  for (const t of (teachers.length ? teachers : [{ id: undefined as string | undefined }])) {
    const key = `absence:${trip.id}:${student.id}:teacher:${t.id ?? 'all'}`;
    if (exists(key)) continue;
    out.push(makeNotification({
      tenantId: trip.tenantId, recipientRole: 'teacher', recipientUserId: t.id, studentId: student.id,
      title: 'Transport Attendance Alert',
      message: `${student.name} (${student.id}), Class ${student.className}, has not boarded the assigned bus ${bus.id} at ${stop.name} (expected ${expected}). Parent notification has been initiated.`,
      category: 'transport', severity: 'warning', channels: ['inapp', 'push'], dedupeKey: key, link: '/app/teacher/transport',
      meta: { studentId: student.id, busId: bus.id },
    }, state.settings));
  }
  const adminKey = `absence:${trip.id}:${student.id}:admin`;
  if (!exists(adminKey)) {
    out.push(makeNotification({
      tenantId: trip.tenantId, recipientRole: 'admin', studentId: student.id,
      title: `Absent student on ${bus.id} · ${route.shortName}`,
      message: `${student.name} (${student.id}, ${student.className}) did not board at ${stop.name} (expected ${expected}). Parent notification was initiated and the class teacher was alerted.`,
      category: 'transport', severity: 'warning', channels: ['inapp', 'email'], dedupeKey: adminKey, link: '/app/admin/transport',
      meta: { studentId: student.id, busId: bus.id },
    }, state.settings));
  }
  return out;
}

/** Shape of the data bundle returned by GET /api/app/bootstrap/ (Django + SQLite). */
interface BootstrapPayload {
  schools: School[]; users: User[]; students: Student[]; teachers: Teacher[]; departments: typeof DEPARTMENTS;
  buses: Bus[]; routes: typeof ROUTES; trips: Trip[]; attendance: TransportAttendance[]; scans: ScanRecord[];
  notifications: AppNotification[]; feeTransactions: FeeTransaction[]; auditLogs: AuditEntry[];
  generic: Record<string, GenericRecord[]>; customColumns: CustomColumn[]; pastTrips: GenericRecord[];
  me?: User;
}

const USER_SYNC_KEYS = ['name', 'email', 'title', 'phone', 'avatar', 'department', 'assignedClasses', 'childIds', 'studentId', 'busId'] as const;

/** Saves new and changed user accounts (and parent-child, student and bus links) to SQLite. */
function syncUsers(prevUsers: User[], nextUsers: User[]) {
  const before = new Map(prevUsers.map((u) => [u.id, u]));
  for (const user of nextUsers) {
    const old = before.get(user.id);
    if (!old) {
      syncWrite('POST', '/app/users/', user);
      continue;
    }
    const patch: Record<string, unknown> = {};
    for (const key of USER_SYNC_KEYS) {
      if (JSON.stringify(old[key] ?? null) !== JSON.stringify(user[key] ?? null)) patch[key] = user[key] ?? null;
    }
    if (user.password && user.password !== old.password) patch.password = user.password;
    if (Object.keys(patch).length) syncWrite('PATCH', `/app/users/${encodeURIComponent(user.id)}/`, patch);
  }
}

/** Saves notifications that a local action just created. */
function persistNotifications(list: AppNotification[]) {
  for (const n of list) syncWrite('POST', '/app/notifications/', n);
}

/** Saves the transport simulation state (trips, boarding rows, scans) of the current school to SQLite. */
function persistTransport() {
  const s = useERP.getState();
  const { tenantId } = actorContext();
  if (tenantId === 'platform') return;
  for (const t of s.trips.filter((x) => x.tenantId === tenantId)) syncWrite('POST', '/app/records/_transport_trips/', t);
  for (const a of s.attendance.filter((x) => x.tenantId === tenantId)) syncWrite('POST', '/app/records/_transport_attendance/', a);
  for (const sc of s.scans.filter((x) => x.tenantId === tenantId)) syncWrite('POST', '/app/records/_transport_scans/', sc);
}

export const useERP = create<ESSState>()((set, get) => ({
      ...baseState(),

      toggleTheme: () => set((s) => ({ settings: { ...s.settings, theme: s.settings.theme === 'light' ? 'dark' : 'light' } })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      toast: (title, tone = 'success', description) => set((s) => ({ toasts: [...s.toasts.slice(-2), { id: nid('toast'), title, tone, description }] })),
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      hydrate: async () => {
        const data = await apiRequest<BootstrapPayload>('GET', '/app/bootstrap/');
        const generic = { ...buildGenericSeed().generic, ...(data.generic ?? {}) } as Record<string, GenericRecord[]>;
        set((s) => ({
          schools: data.schools ?? [],
          users: data.users ?? [],
          students: data.students ?? [],
          teachers: data.teachers ?? [],
          departments: data.departments ?? [],
          buses: data.buses ?? [],
          routes: data.routes ?? [],
          trips: data.trips ?? [],
          attendance: data.attendance ?? [],
          notifications: data.notifications ?? [],
          feeTransactions: data.feeTransactions ?? [],
          auditLogs: data.auditLogs ?? [],
          scans: data.scans ?? [],
          generic,
          customColumns: data.customColumns ?? [],
          pastTrips: data.pastTrips ?? [],
          settings: s.settings,
        }));
        const me = data.me;
        if (!me) return null;
        return {
          id: String(me.id ?? ''), role: me.role, name: String(me.name ?? ''), email: String(me.email ?? ''),
          tenantId: String(me.tenantId ?? ''), title: String(me.title ?? ''),
          avatar: me.avatar, phone: me.phone, studentId: me.studentId, childIds: me.childIds,
          busId: me.busId, department: me.department, assignedClasses: me.assignedClasses,
        } as User;
      },
      resetLocal: () => set({ ...baseState() }),

      addStudent: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const tenantStudents = s.students.filter((x) => x.tenantId === tenantId);
        const seq = 1100 + s.students.length + 1;
        const id = data.id ?? `STU${seq}`;
        const deptCode = data.department.split(' ')[0].toUpperCase();
        const prefix = (s.schools.find((c) => c.id === tenantId)?.code ?? 'EDU').split('-')[0].toUpperCase();
        const rawEmail = (data.email || `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')}@${tenantId}.edu.in`).trim();
        const studentEmail = !data.email && s.users.some((u) => u.email.toLowerCase() === rawEmail.toLowerCase())
          ? `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')}.${id.toLowerCase()}@${tenantId}.edu.in`
          : rawEmail;
        const studentPassword = data.password?.trim() || 'changeme123';
        const parentName = data.parentName?.trim() || '—';
        const parentPhone = data.parentPhone?.trim() || '—';
        const student: Student = {
          id, tenantId, name: data.name, photo: data.photo || `https://i.pravatar.cc/160?img=${(seq % 60) + 1}`,
          rollNo: data.rollNo || `26${deptCode.slice(0, 2)}1A${String(tenantStudents.length + 10).padStart(2, '0')}${String.fromCharCode(65 + (tenantStudents.length % 26))}`,
          admissionNo: `${prefix}/2026/${deptCode}/${String(seq).padStart(4, '0')}`, className: data.className, department: data.department,
          year: data.year ?? 1, semester: data.semester ?? 1, email: studentEmail,
          phone: data.phone || '+91 90000 00000', parentName, parentPhone,
          gender: data.gender ?? 'Male', dob: data.dob || '2006-01-01', bloodGroup: data.bloodGroup || 'O+', address: data.address || 'Warangal, Telangana',
          attendance: 100, cgpa: 0, backlogs: 0, feeTotal: data.feeTotal ?? 92500, feePaid: data.feePaid ?? 0,
          status: 'Active', admissionDate: todayISO(), risk: 'Low', qrToken: `qr_${id.toLowerCase()}_${Math.random().toString(36).slice(2, 6)}`,
          busId: data.busId, routeId: data.routeId, stopIndex: data.stopIndex,
        };
        // Provision the student login and the linked parent login for this tenant.
        const nextUsers = [...s.users];
        if (!nextUsers.some((u) => u.email.toLowerCase() === studentEmail.toLowerCase())) {
          nextUsers.push({
            id: nid('usr'), role: 'student', name: student.name, email: studentEmail, tenantId,
            title: `${student.department} · ${student.className}`, studentId: student.id, phone: student.phone, password: studentPassword,
          });
        }
        if (parentName !== '—') {
          const parentEmail = data.parentEmail?.trim().toLowerCase() || `${parentName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}.parent@${tenantId}.edu.in`;
          const existingParentIdx = nextUsers.findIndex((u) => u.role === 'parent' && u.tenantId === tenantId && (u.email.toLowerCase() === parentEmail || (parentPhone !== '—' && u.phone === parentPhone)));
          if (existingParentIdx >= 0) {
            const existingParent = nextUsers[existingParentIdx];
            if (!existingParent.childIds?.includes(student.id)) {
              nextUsers[existingParentIdx] = { ...existingParent, childIds: [...(existingParent.childIds ?? []), student.id] };
            }
          } else if (!nextUsers.some((u) => u.email.toLowerCase() === parentEmail)) {
            nextUsers.push({
              id: nid('usr'), role: 'parent', name: parentName, email: parentEmail, tenantId,
              title: `Parent · ${student.name}`, childIds: [student.id], phone: parentPhone === '—' ? undefined : parentPhone,
              password: data.parentPassword?.trim() || 'changeme123',
            });
          }
        }
        set((st) => ({
          students: [student, ...st.students],
          users: nextUsers,
          auditLogs: [audit(tenantId, actor, 'Admitted new student', `${student.name} (${student.id}) · ${student.className} · student and parent logins provisioned`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/students/', student);
        syncUsers(s.users, nextUsers);
        return student;
      },
      updateStudent: (id, patch) => {
        set((s) => ({ students: s.students.map((st) => (st.id === id ? { ...st, ...patch } : st)) }));
        syncWrite('PATCH', `/app/students/${encodeURIComponent(id)}/`, patch);
      },

      updateSchool: (id, patch) => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        const school = s.schools.find((c) => c.id === id);
        if (!school) return { ok: false, message: 'School record not found.' };
        if (!user || !['admin', 'superadmin'].includes(user.role ?? '')) return { ok: false, message: 'Only a school admin or platform owner can update school details.' };
        if (user.role === 'admin' && tenantId !== id) return { ok: false, message: 'You can update only your own school.' };
        const name = String(patch.name ?? school.name).trim();
        const shortName = String(patch.shortName ?? school.shortName).trim();
        const city = String(patch.city ?? school.city).trim();
        const state = String(patch.state ?? school.state).trim();
        if (name.length < 3) return { ok: false, message: 'School name must have at least 3 characters.' };
        if (!shortName) return { ok: false, message: 'Short name is required.' };
        if (!city || !state) return { ok: false, message: 'City and state are required.' };
        const updated = { ...school, name, shortName, city, state, color: patch.color ?? school.color };
        set((st) => ({
          schools: st.schools.map((c) => (c.id === id ? updated : c)),
          auditLogs: [audit(id, actor, 'Updated school profile', `${name} (${shortName}) · ${city}, ${state}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { name, shortName, city, state, color: updated.color });
        return { ok: true, message: 'School profile saved.' };
      },

      addUserAccount: (data) => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        if (!user || !['admin', 'principal', 'superadmin'].includes(user.role ?? '')) {
          return { ok: false, message: 'Only a school admin or principal can create staff accounts.' };
        }
        const name = data.name.trim();
        const email = data.email.trim().toLowerCase();
        if (name.length < 2) return { ok: false, message: 'Enter the staff member name.' };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
        if (s.users.some((u) => u.email.toLowerCase() === email)) return { ok: false, message: `The email ${email} is already used by another account.` };
        if (!['principal', 'hod', 'accountant'].includes(data.role)) return { ok: false, message: 'Choose a valid role for this account.' };
        const password = data.password?.trim() || 'changeme123';
        if (password.length < 6) return { ok: false, message: 'Password must have at least 6 characters.' };
        const department = data.department?.trim() || undefined;
        const title = data.role === 'principal' ? 'School Principal' : data.role === 'accountant' ? 'Accounts Officer' : `Head of Department · ${department ?? 'General'}`;
        const newUser = {
          id: nid('usr'), role: data.role, name, email, tenantId, title, password,
          phone: data.phone?.trim() || undefined, department: data.role === 'hod' ? department : undefined,
        };
        set((st) => ({
          users: [...st.users, newUser],
          auditLogs: [audit(tenantId, actor, `Created ${data.role} account`, `${name} · ${email} · ${title}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/users/', newUser);
        return { ok: true, message: `${name} can now sign in as ${title}.`, login: { email, password } };
      },
      updateUserProfile: (userId, patch) => {
        set((s) => {
          const target = s.users.find((u) => u.id === userId);
          if (!target) return {};
          return {
            users: s.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
            students: patch.avatar && target.studentId
              ? s.students.map((x) => (x.id === target.studentId ? { ...x, photo: patch.avatar! } : x))
              : s.students,
            teachers: patch.avatar
              ? s.teachers.map((t) => (t.tenantId === target.tenantId && t.email.toLowerCase() === target.email.toLowerCase() ? { ...t, photo: patch.avatar! } : t))
              : s.teachers,
          };
        });
        const body: Record<string, unknown> = {};
        if (patch.name !== undefined) body.name = patch.name;
        if (patch.phone !== undefined) body.phone = patch.phone;
        if (patch.avatar !== undefined) body.avatar = patch.avatar;
        syncWrite('PATCH', `/app/users/${encodeURIComponent(userId)}/`, body);
      },

      addTeacher: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const seq = s.teachers.length + 1;
        const name = String(data.name ?? 'New Faculty');
        const prefix = (s.schools.find((c) => c.id === tenantId)?.code ?? 'EDU').split('-')[0].toUpperCase();
        const extras = Object.fromEntries(Object.entries(data).filter(([k]) => k.startsWith('custom_')));
        const rawEmailInput = String(data.email ?? '').trim().toLowerCase();
        const slugName = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || `teacher${seq}`;
        let email = rawEmailInput || `${slugName}@${tenantId}.edu.in`;
        if (!rawEmailInput && s.users.some((u) => u.email.toLowerCase() === email)) {
          email = `${slugName}.${seq}@${tenantId}.edu.in`;
        }
        const loginPassword = String(data.password ?? '').trim() || 'changeme123';
        const teacher: Teacher = {
          id: `TCH${String(seq).padStart(3, '0')}`, tenantId, name, photo: `https://i.pravatar.cc/160?img=${(seq * 7) % 60 + 1}`,
          employeeId: `${prefix}/FAC/${String(42 + seq).padStart(3, '0')}`, department: String(data.department ?? 'Primary'), designation: String(data.designation ?? 'Assistant Teacher'),
          email, phone: String(data.phone ?? '+91 98480 00000'),
          subjects: String(data.subjects ?? '').split(',').map((x) => x.trim()).filter(Boolean), classes: String(data.classes ?? '').split(',').map((x) => x.trim()).filter(Boolean),
          experience: Number(data.experience ?? 1), workloadHours: Number(data.workloadHours ?? 12), status: 'Active' as const,
        };
        const collision = s.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && (u.tenantId !== tenantId || u.role !== 'teacher'));
        if (collision) {
          return { ok: false, message: `The email ${email} is already used by another account (${collision.role}). Use a different email.`, teacher, loginEmail: email, loginPassword, accountCreated: false };
        }
        const existing = s.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.tenantId === tenantId && u.role === 'teacher');
        const accountCreated = !existing;
        const nextUsers = existing
          ? s.users.map((u) => (u.id === existing.id ? { ...u, name, title: `${teacher.designation} · ${teacher.department}`, department: teacher.department, assignedClasses: teacher.classes, phone: teacher.phone } : u))
          : [...s.users, { id: nid('usr'), role: 'teacher' as const, name, email, tenantId, title: `${teacher.designation} · ${teacher.department}`, department: teacher.department, assignedClasses: teacher.classes, phone: teacher.phone, password: loginPassword }];
        set((st) => ({
          teachers: [{ ...teacher, ...extras }, ...st.teachers],
          users: nextUsers,
          auditLogs: [audit(tenantId, actor, 'Added faculty member', `${teacher.name} · ${teacher.designation} · ${teacher.department} · login ${email}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/teachers/', teacher);
        syncUsers(s.users, nextUsers);
        return { ok: true, teacher, loginEmail: email, loginPassword, accountCreated };
      },
      updateTeacher: (id, data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const teacher = s.teachers.find((t) => t.id === id && t.tenantId === tenantId);
        if (!teacher) return { ok: false, message: 'Faculty record not found in this school.' };
        const toList = (v: unknown) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
        const name = String(data.name ?? teacher.name).trim() || teacher.name;
        const email = String(data.email ?? teacher.email).trim() || teacher.email;
        const oldEmail = teacher.email.toLowerCase();
        const linked = s.users.find((u) => u.role === 'teacher' && u.tenantId === tenantId && (u.email.toLowerCase() === oldEmail || u.name === teacher.name));
        const clash = s.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== linked?.id);
        if (clash) return { ok: false, message: `The email ${email} is already used by another account.` };
        const updated: Teacher = {
          ...teacher, name, email, department: String(data.department ?? teacher.department),
          designation: String(data.designation ?? teacher.designation), phone: String(data.phone ?? teacher.phone),
          subjects: data.subjects !== undefined ? toList(data.subjects) : teacher.subjects,
          classes: data.classes !== undefined ? toList(data.classes) : teacher.classes,
          experience: data.experience !== undefined ? Number(data.experience) || 0 : teacher.experience,
          workloadHours: data.workloadHours !== undefined ? Number(data.workloadHours) || 0 : teacher.workloadHours,
        };
        const newPassword = String(data.password ?? '').trim();
        const nextUsers = linked
          ? s.users.map((u) => (u.id === linked.id ? { ...u, name, email, title: `${updated.designation} · ${updated.department}`, department: updated.department, assignedClasses: updated.classes, phone: updated.phone, password: newPassword || u.password } : u))
          : [...s.users, { id: nid('usr'), role: 'teacher' as const, name, email, tenantId, title: `${updated.designation} · ${updated.department}`, department: updated.department, assignedClasses: updated.classes, phone: updated.phone, password: newPassword || 'changeme123' }];
        set((st) => ({
          teachers: st.teachers.map((t) => (t.id === id ? updated : t)),
          users: nextUsers,
          auditLogs: [audit(tenantId, actor, 'Updated faculty member', `${updated.name} · ${updated.designation} · ${updated.department} · classes ${updated.classes.join(', ') || 'none'}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('PATCH', `/app/teachers/${encodeURIComponent(id)}/`, updated);
        syncUsers(s.users, nextUsers);
        return { ok: true, message: `${updated.name} updated. Classes: ${updated.classes.join(', ') || 'none'}. Login: ${email}.` };
      },
      addDepartment: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const code = String(data.code ?? 'NEW').toUpperCase();
        const extras = Object.fromEntries(Object.entries(data).filter(([k]) => k.startsWith('custom_')));
        const hodName = String(data.hod ?? '').trim();
        let hodLogin: { name: string; email: string; password: string } | undefined;
        const nextUsers = [...s.users];
        if (hodName && !/^to be appointed$/i.test(hodName)) {
          const email = (String(data.hodEmail ?? '').trim().toLowerCase() || `${hodName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@${tenantId}.edu.in`);
          const password = String(data.hodPassword ?? '').trim() || 'changeme123';
          const existing = nextUsers.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.tenantId === tenantId);
          if (existing) {
            const idx = nextUsers.findIndex((u) => u.id === existing.id);
            nextUsers[idx] = { ...existing, role: 'hod', department: code, title: `Head of Department · ${code}`, password };
          } else {
            nextUsers.push({ id: nid('usr'), role: 'hod', name: hodName, email, tenantId, title: `Head of Department · ${code}`, department: code, password });
          }
          hodLogin = { name: hodName, email, password };
        }
        const deptRecord = { id: nid('dep'), tenantId, name: String(data.name ?? 'New Department'), code, hod: hodName || 'To be appointed', faculty: Number(data.faculty ?? 0), students: 0, placementRate: 0, avgCgpa: 0, attendance: 0, ...extras };
        set((st) => ({
          departments: [deptRecord, ...st.departments],
          users: nextUsers,
          auditLogs: [audit(tenantId, actor, 'Created department', `${data.name} (${code})${hodLogin ? ` · HOD login ${hodLogin.email}` : ''}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/departments/', deptRecord);
        syncUsers(s.users, nextUsers);
        return { code, hodLogin };
      },
      updateDepartment: (id, data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const dept = s.departments.find((d) => d.id === id && d.tenantId === tenantId);
        if (!dept) return { ok: false, message: 'Department not found in this school.' };
        const oldCode = dept.code;
        const code = String(data.code ?? dept.code).trim().toUpperCase() || dept.code;
        const name = String(data.name ?? dept.name).trim() || dept.name;
        const hodName = String(data.hod ?? dept.hod).trim();
        const faculty = data.faculty !== undefined ? Number(data.faculty) || 0 : dept.faculty;
        const updated = { ...dept, name, code, hod: hodName || 'To be appointed', faculty };
        const nextUsers = [...s.users];
        let hodNote = '';
        if (hodName && !/^to be appointed$/i.test(hodName)) {
          const emailInput = String(data.hodEmail ?? '').trim().toLowerCase();
          const passwordInput = String(data.hodPassword ?? '').trim();
          const existingHod = nextUsers.find((u) => u.role === 'hod' && u.tenantId === tenantId && (u.department === oldCode || (emailInput && u.email.toLowerCase() === emailInput)));
          const email = emailInput || existingHod?.email || `${hodName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@${tenantId}.edu.in`;
          const clash = nextUsers.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== existingHod?.id);
          if (clash) return { ok: false, message: `The email ${email} is already used by another account.` };
          if (existingHod) {
            const idx = nextUsers.findIndex((u) => u.id === existingHod.id);
            nextUsers[idx] = { ...existingHod, name: hodName, email, department: code, title: `Head of Department · ${code}`, password: passwordInput || existingHod.password };
            hodNote = `HOD login: ${email}${passwordInput ? ` · password ${passwordInput}` : ' (password unchanged)'}.`;
          } else {
            const password = passwordInput || 'changeme123';
            nextUsers.push({ id: nid('usr'), role: 'hod', name: hodName, email, tenantId, title: `Head of Department · ${code}`, department: code, password });
            hodNote = `HOD login: ${email} · password ${password}.`;
          }
        }
        const nextTeachers = code !== oldCode ? s.teachers.map((t) => (t.tenantId === tenantId && t.department === oldCode ? { ...t, department: code } : t)) : s.teachers;
        const nextStudents = code !== oldCode ? s.students.map((x) => (x.tenantId === tenantId && x.department === oldCode ? { ...x, department: code } : x)) : s.students;
        set((st) => ({
          departments: st.departments.map((d) => (d.id === id ? updated : d)),
          teachers: nextTeachers,
          students: nextStudents,
          users: nextUsers,
          auditLogs: [audit(tenantId, actor, 'Updated department', `${name} (${code}) · HOD ${updated.hod}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('PATCH', `/app/departments/${encodeURIComponent(id)}/`, updated);
        syncUsers(s.users, nextUsers);
        return { ok: true, message: `${name} updated.${hodNote ? ` ${hodNote}` : ''}` };
      },
      addDriver: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const name = data.name.trim();
        if (!name) return { ok: false, message: 'Driver name is required.' };
        const email = data.email?.trim().toLowerCase() || `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')}@${tenantId}.edu.in`;
        if (s.users.some((u) => u.email.toLowerCase() === email)) return { ok: false, message: `The email ${email} is already used by another account. Use a different email.` };
        const password = data.password?.trim() || 'changeme123';
        const fallback = transportContext(s, tenantId, null);
        const bus = (data.busId ? s.buses.find((b) => b.id === data.busId && b.tenantId === tenantId) : undefined) ?? fallback.bus;
        const route = (bus ? s.routes.find((r) => r.id === bus.routeId && r.tenantId === tenantId) : undefined) ?? fallback.route;
        const userId = nid('usr');
        const driverUser = { id: userId, role: 'driver' as const, name, email, tenantId, title: `Driver · ${bus?.id ?? 'Transport'}`, password, phone: data.phone?.trim() || undefined, busId: bus?.id };
        const driverRecord: GenericRecord = {
          id: nid('drv'), tenantId, name, phone: data.phone?.trim() || '—', licenceNo: data.licenceNo?.trim() || '—',
          licenceExpiry: data.licenceExpiry || addDays(todayISO(), 365), experience: data.experience?.trim() ? `${data.experience.trim()} years` : '—',
          bus: bus?.id ?? '—', route: route?.shortName ?? '—', status: 'Active', email, userId,
        };
        set((st) => ({
          users: [...st.users, driverUser],
          generic: { ...st.generic, drivers: [driverRecord, ...(st.generic.drivers ?? [])] },
          buses: bus ? st.buses.map((b) => (b.tenantId === tenantId && b.id === bus.id ? { ...b, driverId: userId, driverName: name, driverPhone: data.phone?.trim() || b.driverPhone } : b)) : st.buses,
          auditLogs: [audit(tenantId, actor, 'Added driver', `${name} · ${bus?.id ?? 'no bus'} · login ${email}`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/users/', driverUser);
        syncWrite('POST', '/app/drivers/', driverRecord);
        return { ok: true, message: `Driver ${name} added with login ${email} and password ${password}.`, loginEmail: email, loginPassword: password };
      },

      addBus: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const id = data.id.trim().toUpperCase();
        if (!id) return { ok: false, message: 'Bus name / ID is required (e.g. BUS-01).' };
        if (s.buses.some((b) => b.tenantId === tenantId && b.id.toUpperCase() === id)) {
          return { ok: false, message: `Bus ${id} already exists in this school.` };
        }
        const bus: Bus = {
          id,
          tenantId,
          regNo: data.regNo.trim().toUpperCase() || '—',
          model: data.model.trim() || 'School Bus',
          capacity: Math.max(10, Number(data.capacity) || 40),
          driverId: '',
          driverName: 'Unassigned',
          driverPhone: '—',
          routeId: '',
          status: 'idle',
          speed: 0,
          etaMin: 0,
          lastGpsUpdate: 'just now',
          odometer: 0,
          fuelLevel: 100,
          insuranceExpiry: addDays(todayISO(), 365),
          permitExpiry: addDays(todayISO(), 365),
          fitnessExpiry: addDays(todayISO(), 365),
          gpsEnabled: true,
        };
        set((st) => ({
          buses: [bus, ...st.buses],
          auditLogs: [audit(tenantId, actor, 'Added bus', `${bus.id} · ${bus.regNo} · ${bus.capacity} seats`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/buses/', bus);
        return { ok: true, message: `Bus ${bus.id} added to the fleet.`, bus };
      },

      addRoute: (data) => {
        const s = get();
        const { tenantId, actor } = actorContext();
        const name = data.name.trim();
        const shortName = data.shortName.trim() || name;
        if (!name) return { ok: false, message: 'Route name is required.' };
        if (!data.stops.length) return { ok: false, message: 'Add at least one stop to the route.' };
        const routeId = nid('R').toUpperCase();
        const count = data.stops.length;
        const stops: RouteStop[] = data.stops.map((st, idx) => {
          const t = count === 1 ? 0.5 : idx / (count - 1);
          const x = Math.round(12 + t * 72);
          const y = Math.round(24 + Math.sin(t * Math.PI) * 28);
          return {
            id: `s${idx + 1}`,
            name: st.name.trim(),
            time: st.time || '08:00',
            windowClose: st.windowClose || st.time || '08:05',
            kind: st.kind || (idx === count - 1 ? 'drop' : 'pickup'),
            x,
            y,
          };
        });
        const route: BusRoute = {
          id: routeId,
          tenantId,
          name,
          shortName,
          busId: data.busId,
          distanceKm: Math.max(1, Number(data.distanceKm) || 10),
          path: stops.map((st) => [st.x, st.y] as [number, number]),
          stops,
        };
        set((st) => ({
          routes: [route, ...st.routes],
          buses: data.busId
            ? st.buses.map((b) => (b.tenantId === tenantId && b.id === data.busId ? { ...b, routeId: route.id } : b))
            : st.buses,
          auditLogs: [audit(tenantId, actor, 'Created route', `${route.shortName} · ${route.name} (${stops.length} stops)`, '10.20.1.9'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/routes/', route);
        return { ok: true, message: `Route ${route.shortName} created with ${stops.length} stop(s).`, route };
      },

      addCustomColumn: (data) => {
        const slug = data.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'column';
        const col: CustomColumn = {
          id: nid('col'), tenantId: data.tenantId, module: data.module,
          key: `custom_${slug}_${Date.now().toString(36).slice(-4)}`, label: data.label.trim(), type: data.type,
        };
        set((s) => ({ customColumns: [...(s.customColumns ?? []), col] }));
        syncWrite('POST', '/app/records/_custom_columns/', col);
        return col;
      },

      addGeneric: (collection, data) => {
        const { tenantId } = actorContext();
        const rec: GenericRecord = { id: nid(collection.slice(0, 3)), tenantId, ...data };
        set((s) => ({ generic: { ...s.generic, [collection]: [rec, ...(s.generic[collection] ?? [])] } }));
        syncWrite('POST', `/app/records/${encodeURIComponent(collection)}/`, rec);
        return rec;
      },
      updateGeneric: (collection, id, patch) => {
        set((s) => ({
          generic: { ...s.generic, [collection]: (s.generic[collection] ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)) },
        }));
        syncWrite('PATCH', `/app/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}/`, patch);
      },
      removeGeneric: (collection, id) => {
        set((s) => ({
          generic: { ...s.generic, [collection]: (s.generic[collection] ?? []).filter((r) => r.id !== id) },
        }));
        syncWrite('DELETE', `/app/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}/`);
      },

      payFee: (studentId, amount, method, purpose, actor) => {
        const s = get();
        const student = s.students.find((x) => x.id === studentId);
        if (!student) return { ok: false, message: 'Student record not found.' };
        const due = student.feeTotal - student.feePaid;
        if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: 'Enter a valid amount.' };
        if (amount > due) return { ok: false, message: `Amount exceeds the outstanding balance of ₹${due.toLocaleString('en-IN')}.` };
        const txn: FeeTransaction = {
          id: nid('TXN'), tenantId: student.tenantId, studentId: student.id, studentName: student.name, amount, method, status: 'success',
          date: todayISO(), receiptNo: `SCH/RCPT/26-27/${1843 + s.feeTransactions.length}`, purpose: purpose || 'School fee',
        };
        const newNotifs: AppNotification[] = [];
        const studentUser = s.users.find((u) => u.role === 'student' && u.tenantId === student.tenantId && u.studentId === student.id);
        const parent = s.users.find((u) => u.role === 'parent' && u.tenantId === student.tenantId && u.childIds?.includes(student.id));
        if (studentUser) {
          newNotifs.push(makeNotification({
            tenantId: student.tenantId, recipientRole: 'student', recipientUserId: studentUser.id, studentId: student.id,
            title: `Payment received — ₹${amount.toLocaleString('en-IN')}`,
            message: `Your payment of ₹${amount.toLocaleString('en-IN')} via ${method} was successful. Receipt ${txn.receiptNo}. Outstanding balance: ₹${(due - amount).toLocaleString('en-IN')}.`,
            category: 'fee', severity: 'success', channels: ['inapp', 'email'], link: '/app/student/fees',
          }, s.settings));
        }
        if (parent) {
          newNotifs.push(makeNotification({
            tenantId: student.tenantId, recipientRole: 'parent', recipientUserId: parent.id, studentId: student.id,
            title: `Fee payment received for ${student.name}`,
            message: `₹${amount.toLocaleString('en-IN')} paid via ${method}. Receipt ${txn.receiptNo}. Remaining balance: ₹${(due - amount).toLocaleString('en-IN')}.`,
            category: 'fee', severity: 'success', channels: ['inapp', 'push'], link: '/app/parent/fees',
          }, s.settings));
        }
        set((st) => ({
          students: st.students.map((x) => (x.id === studentId ? { ...x, feePaid: x.feePaid + amount } : x)),
          feeTransactions: [txn, ...st.feeTransactions],
          notifications: [...newNotifs, ...st.notifications],
          auditLogs: [audit(student.tenantId, actor, 'Recorded fee payment (demo gateway)', `${student.name} (${student.id}) · ₹${amount.toLocaleString('en-IN')} via ${method} · ${txn.receiptNo}`, '10.20.2.44'), ...st.auditLogs],
        }));
        syncWrite('POST', '/app/fees/', txn);
        persistNotifications(newNotifs);
        return { ok: true, message: `Payment of ₹${amount.toLocaleString('en-IN')} recorded. Receipt ${txn.receiptNo}.`, txn };
      },

      refundTransaction: (txnId, actor) => {
        const s = get();
        const txn = s.feeTransactions.find((t) => t.id === txnId);
        if (!txn) return { ok: false, message: 'Transaction not found.' };
        if (txn.status !== 'success') return { ok: false, message: 'Only successful payments can be refunded.' };
        set((st) => ({
          feeTransactions: st.feeTransactions.map((t) => (t.id === txnId ? { ...t, status: 'refunded' } : t)),
          students: st.students.map((x) => (x.id === txn.studentId ? { ...x, feePaid: Math.max(0, x.feePaid - txn.amount) } : x)),
          auditLogs: [audit(txn.tenantId, actor, 'Refunded fee payment', `${txn.studentName} (${txn.studentId}) · ${txn.id} · ₹${txn.amount.toLocaleString('en-IN')}`), ...st.auditLogs],
        }));
        syncWrite('PATCH', `/app/fees/${encodeURIComponent(txnId)}/`, { status: 'refunded' });
        return { ok: true, message: `Refund of ₹${txn.amount.toLocaleString('en-IN')} recorded for ${txn.studentName}.` };
      },

      startTrip: () => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        const { bus, route } = transportContext(s, tenantId, user);
        if (!bus || !route) return { ok: false, message: 'No bus or route is set up for this school yet.' };
        const active = s.trips.find((t) => t.busId === bus.id && t.tenantId === tenantId && t.status === 'active');
        if (active) return { ok: false, message: `${bus.id} already has an active trip.` };
        const first = route.stops[0];
        const startMin = Math.max(0, toMinutes(first.windowClose) - 5);
        const hh = String(Math.floor(startMin / 60)).padStart(2, '0');
        const mm = String(startMin % 60).padStart(2, '0');
        const trip: Trip = {
          id: `TRP-${2416 + s.trips.length + s.pastTrips.length}`, tenantId, busId: bus.id, routeId: route.id, driverId: user?.id ?? 'driver', date: todayISO(),
          status: 'active', currentStopIndex: 0, simTime: `${hh}:${mm}`, startedAt: `${hh}:${mm}`, startOdometer: bus.odometer,
        };
        const roster = s.students.filter((x) => x.tenantId === tenantId && x.busId === bus.id);
        const atts: TransportAttendance[] = roster.map((x) => ({
          id: `att-${trip.id}-${x.id}`, tenantId, tripId: trip.id, studentId: x.id, stopIndex: x.stopIndex ?? 0, status: 'EXPECTED',
        }));
        set((st) => ({
          trips: [trip, ...st.trips],
          attendance: [...st.attendance.filter((a) => a.tripId !== trip.id), ...atts],
          buses: st.buses.map((b) => (b.tenantId === tenantId && b.id === bus.id ? { ...b, status: 'on_trip', speed: 0, etaMin: 11, lastGpsUpdate: 'just now' } : b)),
          auditLogs: [audit(tenantId, actor, 'Started trip', `${trip.id} · ${bus.id} · ${route.shortName}`, '10.20.4.18'), ...st.auditLogs],
        }));
        persistTransport();
        return { ok: true, message: `Trip ${trip.id} started at ${clock12(trip.simTime)}.`, tripId: trip.id };
      },

      departToNextStop: () => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        const trip = s.trips.find((t) => t.tenantId === tenantId && t.status === 'active' && (!user?.busId || t.busId === user.busId))
          ?? s.trips.find((t) => t.tenantId === tenantId && t.status === 'active');
        if (!trip) return { ok: false, message: 'No active trip. Start a trip first.' };
        const route = s.routes.find((r) => r.id === trip.routeId && r.tenantId === tenantId);
        if (!route) return { ok: false, message: 'The route for this trip is missing.' };
        const currentStop = route.stops[trip.currentStopIndex];
        const nextIndex = trip.currentStopIndex + 1;
        const nextStop = route.stops[nextIndex];
        if (!nextStop) return { ok: false, message: 'The bus is already at the final stop.' };

        // 1. Close the current pickup window and mark students who did not board.
        const newNotifs: AppNotification[] = [];
        const updatedAttendance = s.attendance.map((a) => {
          if (a.tripId !== trip.id || a.status !== 'EXPECTED' || a.stopIndex !== trip.currentStopIndex) return a;
          const student = s.students.find((x) => x.id === a.studentId);
          if (!student) return a;
          const closed: TransportAttendance = { ...a, status: 'NOT_BOARDED', notificationSentAt: `${trip.simTime}:00`, parentNotified: true };
          const draft = absenceAlerts({ ...s, notifications: [...s.notifications, ...newNotifs] }, trip, closed, student);
          newNotifs.push(...draft);
          return closed;
        });

        // 2. Tell parents of children waiting at the next pickup stop that the bus is approaching.
        const nextIsPickup = nextStop.kind === 'pickup' || nextStop.kind === 'both';
        if (nextIsPickup) {
          const waiting = s.students.filter((x) => x.tenantId === trip.tenantId && x.busId === trip.busId && x.stopIndex === nextIndex);
          for (const child of waiting) {
            const parents = s.users.filter((u) => u.role === 'parent' && u.tenantId === child.tenantId && u.childIds?.includes(child.id));
            for (const p of parents) {
              const key = `approach:${trip.id}:${nextIndex}:${p.id}`;
              if (s.notifications.some((n) => n.dedupeKey === key) || newNotifs.some((n) => n.dedupeKey === key)) continue;
              newNotifs.push(makeNotification({
                tenantId: trip.tenantId, recipientRole: 'parent', recipientUserId: p.id, studentId: child.id,
                title: `${trip.busId} is approaching ${nextStop.name}`,
                message: `${trip.busId} has left ${currentStop.name} and is on the way to ${nextStop.name}. ${child.name.split(' ')[0]}'s pickup window is ${clock12(nextStop.time)}–${clock12(nextStop.windowClose)}.`,
                category: 'transport', severity: 'info', channels: ['inapp', 'push'], dedupeKey: key, link: '/app/parent/transport',
                meta: { busId: trip.busId, stop: nextStop.name },
              }, s.settings));
            }
          }
        }

        const nextTrip: Trip = { ...trip, currentStopIndex: nextIndex, simTime: nextStop.time };
        const finalStop = nextIndex === route.stops.length - 1;
        const eta = finalStop ? 0 : Math.max(4, toMinutes(route.stops[nextIndex + 1].time) - toMinutes(nextStop.time));
        const absentCount = updatedAttendance.filter((a) => a.tripId === trip.id && a.stopIndex === trip.currentStopIndex && a.status === 'NOT_BOARDED').length - s.attendance.filter((a) => a.tripId === trip.id && a.stopIndex === trip.currentStopIndex && a.status === 'NOT_BOARDED').length;

        set((st) => ({
          trips: st.trips.map((t) => (t.id === trip.id ? nextTrip : t)),
          attendance: updatedAttendance,
          notifications: [...newNotifs, ...st.notifications],
          buses: st.buses.map((b) => (b.tenantId === trip.tenantId && b.id === trip.busId ? { ...b, speed: 0, etaMin: eta, lastGpsUpdate: 'just now' } : b)),
          auditLogs: [
            audit(trip.tenantId, actor, 'Departed stop and arrived at next stop', `${currentStop.name} → ${nextStop.name} · ${absentCount > 0 ? `${absentCount} student(s) marked NOT_BOARDED` : 'all expected students accounted for'}`),
            ...st.auditLogs,
          ],
        }));
        persistTransport();
        persistNotifications(newNotifs);
        return { ok: true, message: `Arrived at ${nextStop.name}. ${absentCount > 0 ? `${absentCount} student(s) marked not boarded and alerts sent.` : 'Pickup window closed.'}` };
      },

      endTrip: () => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        const trip = s.trips.find((t) => t.tenantId === tenantId && t.status === 'active' && (!user?.busId || t.busId === user.busId))
          ?? s.trips.find((t) => t.tenantId === tenantId && t.status === 'active');
        if (!trip) return { ok: false, message: 'No active trip to end.' };
        const route = s.routes.find((r) => r.id === trip.routeId && r.tenantId === tenantId);
        if (!route) return { ok: false, message: 'The route for this trip is missing.' };
        if (trip.currentStopIndex < route.stops.length - 1) return { ok: false, message: 'Reach the final stop before ending the trip.' };
        const undropped = s.attendance.filter((a) => a.tripId === trip.id && a.status === 'BOARDED');
        if (undropped.length > 0) return { ok: false, message: `${undropped.length} boarded student(s) still need a drop-off scan.` };
        set((st) => ({
          trips: st.trips.map((t) => (t.id === trip.id ? { ...t, status: 'completed', endedAt: trip.simTime } : t)),
          buses: st.buses.map((b) => (b.tenantId === trip.tenantId && b.id === trip.busId ? { ...b, status: 'idle', speed: 0, etaMin: 0, odometer: b.odometer + 18, lastGpsUpdate: 'just now' } : b)),
          auditLogs: [audit(trip.tenantId, actor, 'Ended trip', `${trip.id} · ${trip.busId} · all drop-offs verified`, '10.20.4.18'), ...st.auditLogs],
        }));
        persistTransport();
        return { ok: true, message: `Trip ${trip.id} completed. ${trip.busId} is back at the depot.` };
      },

      scanStudent: (input, mode, offline = false) => {
        const s = get();
        const { tenantId, actor, user } = actorContext();
        const { bus: contextBus } = transportContext(s, tenantId, user);
        const trip = s.trips.find((t) => t.tenantId === tenantId && t.status === 'active' && (!user?.busId || t.busId === user.busId))
          ?? s.trips.find((t) => t.tenantId === tenantId && t.status === 'active');
        const scanDriverId = user?.id ?? trip?.driverId ?? 'driver';
        const raw = input.trim();
        const reject = (code: ScanResult['code'], title: string, message: string, student?: Student): ScanResult => {
          const rec: ScanRecord = {
            id: nid('scn'), tenantId, tripId: trip?.id ?? '—', studentId: student?.id ?? '—', studentName: student?.name ?? 'Unknown',
            mode, result: 'rejected', message, at: trip?.simTime ?? nowISO().slice(11, 19), driverId: scanDriverId, busId: trip?.busId ?? contextBus?.id ?? '—',
          };
          set((st) => ({ scans: [rec, ...st.scans] }));
          return { ok: false, code, title, message, student };
        };
        if (!trip) return reject('NO_TRIP', 'No active trip', 'Start the assigned trip before scanning student ID cards.');
        const route = s.routes.find((r) => r.id === trip.routeId && r.tenantId === tenantId) ?? s.routes.find((r) => r.tenantId === tenantId);
        const bus = s.buses.find((b) => b.id === trip.busId && b.tenantId === tenantId) ?? contextBus;
        if (!route || !bus) return reject('NO_TRIP', 'Transport not configured', 'This school has no bus route set up. Ask the school admin to set up transport.');
        const schoolCode = (s.schools.find((c) => c.id === tenantId)?.code ?? tenantId).toUpperCase();

        let studentId = raw;
        if (raw.startsWith('EDUSPHERE:')) {
          const parts = raw.split(':');
          if (parts.length !== 4 || !parts[1] || !parts[2] || !parts[3]) return reject('INVALID_QR', 'Invalid QR code', 'This is not a valid EduSphere student ID card.');
          const [, code, sid, token] = parts;
          if (code.toUpperCase() !== schoolCode) return reject('WRONG_TENANT', 'Different institution', `This ID card belongs to ${code}. It cannot be used on a ${schoolCode} bus.`);
          studentId = sid;
          const candidate = s.students.find((x) => x.id === sid && x.tenantId === trip.tenantId);
          if (!candidate || candidate.qrToken !== token) return reject('INVALID_QR', 'ID card could not be verified', 'The card token is invalid or has been revoked. Use manual verification at the transport office.', candidate);
        }
        const student = s.students.find((x) => x.id === studentId && x.tenantId === trip.tenantId);
        if (!student) return reject('NOT_FOUND', 'Student not found', `No student with ID “${raw.slice(0, 40)}” exists in this school.`);
        if (student.busId !== trip.busId) {
          return reject('WRONG_BUS', 'Wrong bus', `${student.name} (${student.id}) is assigned to ${student.busId ?? 'no bus'}${student.routeId ? ` · Route ${student.routeId.replace('R', '')}` : ''}, not ${trip.busId}. Do not mark attendance.`, student);
        }
        const att = s.attendance.find((a) => a.tripId === trip.id && a.studentId === student.id);
        if (!att) return reject('NOT_FOUND', 'No transport allocation', `${student.name} is not on today's roster for ${trip.busId}.`, student);

        const stamp = `${trip.simTime}:${String(10 + (s.scans.length % 45)).padStart(2, '0')}`;
        const method: TransportAttendance['boardMethod'] = offline ? 'Manual (offline)' : /^STU\d+$/i.test(raw) ? 'Manual' : 'QR';

        if (mode === 'BOARD') {
          if (att.status === 'BOARDED' || att.status === 'DROPPED') {
            return reject('DUPLICATE', 'Duplicate boarding scan', `${student.name} already boarded ${trip.busId} at ${clock12(att.boardTime ?? trip.simTime)} via ${att.boardMethod}. The original record was kept.`, student);
          }
          if (att.status === 'EXCUSED') {
            return reject('EXCUSED', 'Approved absence on record', `${student.name} has an approved absence for this trip (${att.absenceReason ?? 'reported by parent'}). Ask the transport coordinator to override if the student is present.`, student);
          }
          if (att.status === 'NOT_BOARDED') {
            const stop0 = route.stops[att.stopIndex];
            return reject('NOT_BOARDED', 'Pickup window already closed', `${student.name} was marked not boarded at ${stop0.name} (window closed ${clock12(stop0.windowClose)}). The transport coordinator must authorize a late boarding.`, student);
          }
          const stop = route.stops[att.stopIndex];
          if (att.stopIndex !== trip.currentStopIndex) {
            const where = att.stopIndex > trip.currentStopIndex ? 'has not reached' : 'has already left';
            return reject('WRONG_STOP', 'Wrong pickup stop', `${student.name}'s assigned stop is ${stop.name} (${clock12(stop.time)}). The bus ${where} this stop.`, student);
          }
          if (trip.simTime > stop.windowClose) {
            return reject('WINDOW_CLOSED', 'Pickup window closed', `${stop.name} pickup closed at ${clock12(stop.windowClose)}. Contact the transport coordinator to record a late boarding.`, student);
          }
          const updated: TransportAttendance = {
            ...att, status: 'BOARDED', boardTime: stamp, boardMethod: method, boardStopIndex: trip.currentStopIndex,
          };
          const parents = s.users.filter((u) => u.role === 'parent' && u.tenantId === student.tenantId && u.childIds?.includes(student.id));
          const notifs = parents.map((p) => makeNotification({
            tenantId: trip.tenantId, recipientRole: 'parent', recipientUserId: p.id, studentId: student.id,
            title: `${student.name} boarded ${trip.busId}`,
            message: `${student.name} (${student.id}) boarded ${trip.busId} at ${stop.name} at ${clock12(stamp)}. Verified by ${method === 'QR' ? 'QR ID card scan' : 'manual ID verification'} · Driver ${bus.driverName} · ${bus.regNo}.`,
            category: 'transport', severity: 'success', channels: ['inapp', 'push'], dedupeKey: `board:${trip.id}:${student.id}:${messagingKey(stamp)}`, link: '/app/parent/transport',
            meta: { studentId: student.id, busId: trip.busId, stop: stop.name, time: clock12(stamp) },
          }, s.settings));
          const rec: ScanRecord = { id: nid('scn'), tenantId: trip.tenantId, tripId: trip.id, studentId: student.id, studentName: student.name, mode, result: 'success', message: `Boarded at ${stop.name} · ${method}`, at: stamp, driverId: scanDriverId, busId: trip.busId };
          set((st) => ({
            attendance: st.attendance.map((a) => (a.id === att.id ? updated : a)),
            notifications: [...notifs, ...st.notifications],
            scans: [rec, ...st.scans],
            auditLogs: [audit(trip.tenantId, actor, `Boarded student via ${method}`, `${student.name} (${student.id}) · ${trip.busId} · ${stop.name}`, '10.20.4.18'), ...st.auditLogs],
          }));
          persistTransport();
          persistNotifications(notifs);
          return { ok: true, code: 'VALID', title: 'Boarding verified', message: `${student.name} boarded ${trip.busId} at ${stop.name}. Parent notification sent.`, student, attendance: updated, action: 'boarded' };
        }

        // DROP-OFF verification
        const finalIndex = route.stops.length - 1;
        if (att.status === 'DROPPED') return reject('DUPLICATE', 'Duplicate drop-off scan', `${student.name} was already marked dropped at ${clock12(att.dropTime ?? trip.simTime)} at ${route.stops[att.dropStopIndex ?? finalIndex].name}.`, student);
        if (att.status !== 'BOARDED') return reject('NO_BOARDING_RECORD', 'No valid boarding record', `${student.name} cannot be marked dropped off without a valid boarding scan today. Contact the transport coordinator to record an authorized correction.`, student);
        if (trip.currentStopIndex !== finalIndex) return reject('NOT_AT_DESTINATION', 'Drop-off not open yet', `Drop-off verification opens at ${route.stops[finalIndex].name}. The bus is currently at ${route.stops[trip.currentStopIndex].name}.`, student);
        const finalStop = route.stops[finalIndex];
        const updated: TransportAttendance = { ...att, status: 'DROPPED', dropTime: stamp, dropMethod: method, dropStopIndex: finalIndex };
        const parents = s.users.filter((u) => u.role === 'parent' && u.tenantId === student.tenantId && u.childIds?.includes(student.id));
        const notifs = parents.map((p) => makeNotification({
          tenantId: trip.tenantId, recipientRole: 'parent', recipientUserId: p.id, studentId: student.id,
          title: `${student.name} dropped off safely at ${finalStop.name}`,
          message: `${student.name} (${student.id}) got down from ${trip.busId} at ${finalStop.name} at ${clock12(stamp)}. Drop-off verified by ${method === 'QR' ? 'QR ID card scan' : 'manual ID verification'} · Driver ${bus.driverName} · ${bus.regNo}.`,
          category: 'transport', severity: 'success', channels: ['inapp', 'push'], dedupeKey: `drop:${trip.id}:${student.id}`, link: '/app/parent/transport',
          meta: { studentId: student.id, busId: trip.busId, stop: finalStop.name, time: clock12(stamp) },
        }, s.settings));
        const rec: ScanRecord = { id: nid('scn'), tenantId: trip.tenantId, tripId: trip.id, studentId: student.id, studentName: student.name, mode, result: 'success', message: `Dropped at ${finalStop.name} · ${method}`, at: stamp, driverId: scanDriverId, busId: trip.busId };
        set((st) => ({
          attendance: st.attendance.map((a) => (a.id === att.id ? updated : a)),
          notifications: [...notifs, ...st.notifications],
          scans: [rec, ...st.scans],
          auditLogs: [audit(trip.tenantId, actor, `Dropped student via ${method}`, `${student.name} (${student.id}) · ${trip.busId} · ${finalStop.name}`, '10.20.4.18'), ...st.auditLogs],
        }));
        persistTransport();
        persistNotifications(notifs);
        return { ok: true, code: 'VALID', title: 'Drop-off verified', message: `${student.name} dropped off at ${finalStop.name}. Parent notification sent.`, student, attendance: updated, action: 'dropped' };
      },

      overrideLateBoarding: (studentId, note, actor) => {
        const s = get();
        const { tenantId } = actorContext();
        const trip = s.trips.find((t) => t.tenantId === tenantId && t.status === 'active');
        if (!trip) return { ok: false, message: 'There is no active trip to correct.' };
        const att = s.attendance.find((a) => a.tripId === trip.id && a.studentId === studentId);
        const student = s.students.find((x) => x.id === studentId && x.tenantId === tenantId);
        if (!att || !student) return { ok: false, message: 'Transport record not found.' };
        if (att.status !== 'NOT_BOARDED' && att.status !== 'EXCUSED') return { ok: false, message: `${student.name} is already marked ${att.status}.` };
        if (!note.trim()) return { ok: false, message: 'A correction reason is required for the audit trail.' };
        const stamp = `${trip.simTime}:${String(10 + (s.scans.length % 45)).padStart(2, '0')}`;
        const route = s.routes.find((r) => r.id === trip.routeId && r.tenantId === tenantId);
        if (!route) return { ok: false, message: 'The route for this trip is missing.' };
        const stop = route.stops[trip.currentStopIndex];
        const updated: TransportAttendance = {
          ...att, status: 'BOARDED', boardTime: stamp, boardMethod: 'Manual', boardStopIndex: trip.currentStopIndex,
          overrideBy: actor, overrideNote: note.trim(),
        };
        const parents = s.users.filter((u) => u.role === 'parent' && u.tenantId === student.tenantId && u.childIds?.includes(student.id));
        const notifs = parents.map((p) => makeNotification({
          tenantId: trip.tenantId, recipientRole: 'parent', recipientUserId: p.id, studentId: student.id,
          title: `Correction: ${student.name} marked boarded on ${trip.busId}`,
          message: `The transport office corrected today's attendance for ${student.name} (${student.id}). Reason: ${note.trim()}. Correction by ${actor} at ${clock12(stamp)}.`,
          category: 'transport', severity: 'info', channels: ['inapp', 'push', 'sms'], dedupeKey: `override:${trip.id}:${student.id}:${Date.now()}`, link: '/app/parent/transport',
        }, s.settings));
        set((st) => ({
          attendance: st.attendance.map((a) => (a.id === att.id ? updated : a)),
          notifications: [...notifs, ...st.notifications],
          auditLogs: [audit(trip.tenantId, actor, 'Authorized late boarding correction', `${student.name} (${student.id}) · ${trip.busId} · at ${stop.name} · reason: ${note.trim()}`, '10.20.1.9'), ...st.auditLogs],
        }));
        persistTransport();
        persistNotifications(notifs);
        return { ok: true, message: `${student.name} marked boarded with an audit note. Parent notified.` };
      },

      markExcused: (studentId, reason, actor) => {
        const s = get();
        const { tenantId } = actorContext();
        const trip = [...s.trips].reverse().find((t) => t.tenantId === tenantId && t.status === 'active')
          ?? [...s.trips].reverse().find((t) => t.tenantId === tenantId);
        if (!trip) return { ok: false, message: 'No trip found.' };
        const att = s.attendance.find((a) => a.tripId === trip.id && a.studentId === studentId);
        const student = s.students.find((x) => x.id === studentId && x.tenantId === tenantId);
        if (!att || !student) return { ok: false, message: 'Transport record not found.' };
        if (att.status === 'BOARDED' || att.status === 'DROPPED') return { ok: false, message: `${student.name} has already boarded today. Contact the transport office instead.` };
        if (!reason.trim()) return { ok: false, message: 'Tell the school why the student will not travel.' };
        const updated: TransportAttendance = { ...att, status: 'EXCUSED', absenceReason: reason.trim(), parentNotified: false };
        const teachers = s.users.filter((u) => u.role === 'teacher' && u.tenantId === student.tenantId && u.assignedClasses?.includes(student.className));
        const teacherTargets = teachers.length ? teachers : [{ id: undefined as string | undefined }];
        const excNotifs = teacherTargets.map((t) => makeNotification({
          tenantId: student.tenantId, recipientRole: 'teacher', recipientUserId: t.id, studentId,
          title: `Planned absence reported: ${student.name}`,
          message: `${student.name} (${student.id}), Class ${student.className}, will not travel on ${trip.busId} today. Reason: ${reason.trim()}. Reported by ${actor}. No transport absence alert will be raised for this student.`,
          category: 'transport', severity: 'info', channels: ['inapp'], dedupeKey: `excused:${trip.id}:${student.id}:${t.id ?? 'all'}`, link: '/app/teacher/transport',
        }, s.settings));
        set((st) => ({
          attendance: st.attendance.map((a) => (a.id === att.id ? updated : a)),
          notifications: [...excNotifs, ...st.notifications],
          auditLogs: [audit(student.tenantId, actor, 'Recorded planned transport absence', `${student.name} (${student.id}) · ${trip.id} · ${reason.trim()}`), ...st.auditLogs],
        }));
        persistTransport();
        persistNotifications(excNotifs);
        return { ok: true, message: `${student.name} is now marked excused for today's trip. Class teacher notified.` };
      },

      markAllNotificationsRead: (tenantId, role, userId) => {
        set((s) => ({
          notifications: s.notifications.map((n) => (
            n.tenantId === tenantId && n.recipientRole === role && (!n.recipientUserId || n.recipientUserId === userId) ? { ...n, read: true } : n
          )),
        }));
        syncWrite('POST', '/app/notifications/read-all/', {});
      },
      markNotificationRead: (id) => {
        set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
        syncWrite('PATCH', `/app/notifications/${encodeURIComponent(id)}/`, { read: true });
      },
      retryNotification: (id) => {
        const s = get();
        const n = s.notifications.find((x) => x.id === id);
        if (!n) return;
        const delivery = { ...n.delivery };
        if (delivery.push === 'failed') delivery.push = s.settings.pushEnabled ? 'delivered' : 'failed';
        if (delivery.sms === 'failed' && s.settings.smsFallback) delivery.sms = 'delivered';
        if (delivery.email === 'failed' && s.settings.emailEnabled) delivery.email = 'delivered';
        const retries = (n.retries ?? 0) + 1;
        set((st) => ({
          notifications: st.notifications.map((x) => (x.id === id ? { ...x, delivery, retries } : x)),
          auditLogs: [audit(n.tenantId, 'System · Notification worker', 'Retried failed notification delivery', `${n.title} · ${n.id}`, 'worker-02'), ...st.auditLogs],
        }));
        syncWrite('PATCH', `/app/notifications/${encodeURIComponent(id)}/`, { delivery, retries });
      },
      sendNotification: (partial) => {
        const s = get();
        if (partial.dedupeKey && s.notifications.some((n) => n.dedupeKey === partial.dedupeKey)) return;
        const notification = makeNotification(partial, s.settings);
        set((st) => ({ notifications: [notification, ...st.notifications] }));
        syncWrite('POST', '/app/notifications/', notification);
      },

      verifySchool: (id, actor) => {
        const target = get().schools.find((c) => c.id === id);
        const row = { id: nid('audp'), tenantId: 'platform', actor, action: 'Verified school', target: `${target?.name ?? id} · KYC and affiliation documents approved`, time: nowISO(), ip: '103.21.44.2' };
        set((s) => ({
          schools: s.schools.map((c) => (c.id === id ? { ...c, verified: true } : c)),
          generic: { ...s.generic, auditLogsPlatform: [row, ...(s.generic.auditLogsPlatform ?? [])] },
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { verified: true });
        syncWrite('POST', '/app/records/auditLogsPlatform/', row);
      },
      setSchoolStatus: (id, status, actor, reason) => {
        const c = get().schools.find((x) => x.id === id);
        if (!c) return;
        const mrr = status === 'active' || status === 'trial' ? (status === 'trial' ? 0 : planAmount(c.plan, c.billingCycle) / (c.billingCycle === 'yearly' ? 12 : 1) + (c.addons.includes('GPS Tracking') ? 4500 : 0)) : 0;
        const row = { id: nid('audp'), tenantId: 'platform', actor, action: `Changed school status to ${status}`, target: `${c.name} (${c.code})${reason ? ` · ${reason}` : ''}`, time: nowISO(), ip: '103.21.44.2' };
        set((s) => ({
          schools: s.schools.map((x) => (x.id === id ? { ...x, status, mrr } : x)),
          generic: { ...s.generic, auditLogsPlatform: [row, ...(s.generic.auditLogsPlatform ?? [])] },
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { status, mrr });
        syncWrite('POST', '/app/records/auditLogsPlatform/', row);
      },
      renewSchool: (id, actor) => {
        const s = get();
        const c = s.schools.find((x) => x.id === id);
        if (!c) return;
        const months = c.billingCycle === 'yearly' ? 12 : 1;
        const amount = planAmount(c.plan, c.billingCycle) + (c.addons.includes('GPS Tracking') ? 4500 * months : 0);
        const renewalAt = addMonths(c.renewalAt < todayISO() ? todayISO() : c.renewalAt, months);
        const paid = ['active', 'trial'].includes(c.status);
        const invoiceRow = { id: nid('inv'), tenantId: 'platform', invoiceNo: `INV-2026-${1285 + (s.generic.invoices?.length ?? 0)}`, school: c.name, plan: `${c.plan[0].toUpperCase()}${c.plan.slice(1)} · ${c.billingCycle}`, amount, issued: todayISO(), due: todayISO(), status: paid ? 'Paid' : 'Overdue' };
        const paymentRow = { id: nid('ppay'), tenantId: 'platform', school: c.name, invoice: invoiceRow.invoiceNo, amount, method: 'UPI', gateway: 'Razorpay', date: todayISO(), status: paid ? 'Success' : 'Failed' };
        const auditRow = { id: nid('audp'), tenantId: 'platform', actor, action: 'Processed subscription renewal', target: `${c.name} · renewed to ${renewalAt}`, time: nowISO(), ip: '103.21.44.2' };
        set((st) => ({
          schools: st.schools.map((x) => (x.id === id ? { ...x, renewalAt, status: paid ? 'active' : x.status } : x)),
          generic: {
            ...st.generic,
            invoices: [invoiceRow, ...(st.generic.invoices ?? [])],
            platformPayments: [paymentRow, ...(st.generic.platformPayments ?? [])],
            auditLogsPlatform: [auditRow, ...(st.generic.auditLogsPlatform ?? [])],
          },
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { renewalAt, status: paid ? 'active' : c.status });
        syncWrite('POST', '/app/records/invoices/', invoiceRow);
        syncWrite('POST', '/app/records/platformPayments/', paymentRow);
        syncWrite('POST', '/app/records/auditLogsPlatform/', auditRow);
      },
      extendTrial: (id, days, actor) => {
        const c = get().schools.find((x) => x.id === id) as (School & { trialEndsAt?: string }) | undefined;
        if (!c) return;
        const base = c.trialEndsAt && c.trialEndsAt > todayISO() ? c.trialEndsAt : todayISO();
        const trialEndsAt = addDays(base, days);
        const row = { id: nid('audp'), tenantId: 'platform', actor, action: 'Extended free trial', target: `${c.name} · trial now ends ${trialEndsAt}`, time: nowISO(), ip: '103.21.44.2' };
        set((s) => ({
          schools: s.schools.map((x) => (x.id === id ? ({ ...x, status: 'trial', trialEndsAt, renewalAt: trialEndsAt } as School) : x)),
          generic: { ...s.generic, auditLogsPlatform: [row, ...(s.generic.auditLogsPlatform ?? [])] },
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { status: 'trial', trialEndsAt, renewalAt: trialEndsAt });
        syncWrite('POST', '/app/records/auditLogsPlatform/', row);
      },
      changeSchoolPlan: (id, plan, cycle, actor) => {
        const c = get().schools.find((x) => x.id === id);
        if (!c) return;
        const monthly = planAmount(plan, cycle) / (cycle === 'yearly' ? 12 : 1) + (c.addons.includes('GPS Tracking') && plan !== 'starter' ? 4500 : 0);
        const mrr = c.status === 'active' ? Math.round(monthly) : 0;
        const renewalAt = addMonths(todayISO(), cycle === 'yearly' ? 12 : 1);
        const row = { id: nid('audp'), tenantId: 'platform', actor, action: 'Changed subscription plan', target: `${c.name} · ${c.plan} → ${plan} (${cycle})`, time: nowISO(), ip: '103.21.44.2' };
        set((s) => ({
          schools: s.schools.map((x) => (x.id === id ? { ...x, plan, billingCycle: cycle, mrr, renewalAt } : x)),
          generic: { ...s.generic, auditLogsPlatform: [row, ...(s.generic.auditLogsPlatform ?? [])] },
        }));
        syncWrite('PATCH', `/app/schools/${encodeURIComponent(id)}/`, { plan, billingCycle: cycle, mrr, renewalAt });
        syncWrite('POST', '/app/records/auditLogsPlatform/', row);
      },
      addSchool: (data) => {
        const s = get();
        const school: School = {
          id: data.code.toLowerCase().replace(/[^a-z0-9]/g, ''), code: data.code, name: data.name, shortName: data.name.split(' ').slice(0, 2).join(' '), city: data.city, state: data.state,
          plan: data.plan, billingCycle: 'monthly', status: 'trial', verified: false, students: 0, teachers: 0, mrr: 0,
          joinedAt: todayISO(), renewalAt: addDays(todayISO(), 30), trialEndsAt: addDays(todayISO(), 30), adminName: data.adminName, adminEmail: data.adminEmail, adminPassword: data.adminPassword,
          modules: ['students', 'teachers', 'attendance', 'fees'], color: ['#356AE6', '#2B5CC9', '#9c5f1b', '#356AE6', '#c43838'][s.schools.length % 5], addons: [],
        };
        const adminUser = { id: `admin-${school.id}`, role: 'admin' as const, name: data.adminName, email: data.adminEmail, tenantId: school.id, title: 'School Administrator', password: data.adminPassword };
        const { actor } = actorContext();
        const classRows = defaultClassSections(school.id);
        const auditRow = { id: nid('audp'), tenantId: 'platform', actor, action: 'Provisioned new tenant', target: `${school.name} (${school.code}) · 30-day trial · ${school.plan} plan · admin ${school.adminEmail}`, time: nowISO(), ip: '103.21.44.2' };
        const { bus: defaultBus, route: defaultRoute } = defaultTenantTransport(school.id);
        set((st) => ({
          schools: [school, ...st.schools],
          users: [...st.users, adminUser],
          buses: [defaultBus, ...st.buses.filter((b) => b.tenantId !== school.id)],
          routes: [defaultRoute, ...st.routes.filter((r) => r.tenantId !== school.id)],
          generic: {
            ...st.generic,
            classes: [...classRows, ...(st.generic.classes ?? []).filter((r) => r.tenantId !== school.id)],
            auditLogsPlatform: [auditRow, ...(st.generic.auditLogsPlatform ?? [])],
          },
        }));
        // Save the new school (and its admin login), starter transport and class sections to SQLite.
        syncWrite('POST', '/app/schools/', school);
        syncWrite('POST', '/app/buses/', defaultBus);
        syncWrite('POST', '/app/routes/', defaultRoute);
        for (const row of classRows) syncWrite('POST', '/app/records/classes/', row);
        syncWrite('POST', '/app/records/auditLogsPlatform/', auditRow);
        return school;
      },

      // Reloads the workspace from SQLite. It never deletes database records.
      resetDemo: () => {
        set({ ...baseState() });
        void get().hydrate();
      },
    }));

function messagingKey(stamp: string) {
  return stamp.replace(/[^0-9]/g, '');
}

/** Active tenant data selectors. Always filter by tenantId to enforce isolation in the client demo. */
export function useTenant(tenantId: string) {
  const s = useERP();
  return {
    ...s,
    tenantStudents: s.students.filter((x) => x.tenantId === tenantId),
    tenantTeachers: s.teachers.filter((x) => x.tenantId === tenantId),
    tenantDepartments: s.departments.filter((x) => x.tenantId === tenantId),
    tenantBuses: s.buses.filter((x) => x.tenantId === tenantId),
    tenantRoutes: s.routes.filter((x) => x.tenantId === tenantId),
    tenantTrips: s.trips.filter((x) => x.tenantId === tenantId),
    tenantAttendance: s.attendance.filter((x) => x.tenantId === tenantId),
    tenantFees: s.feeTransactions.filter((x) => x.tenantId === tenantId),
    tenantAudit: s.auditLogs.filter((x) => x.tenantId === tenantId),
    tenantScans: s.scans.filter((x) => x.tenantId === tenantId),
    activeTrip: s.trips.find((x) => x.tenantId === tenantId && x.status === 'active'),
    latestTrip: s.trips.find((x) => x.tenantId === tenantId && x.busId === 'BUS-04') ?? s.trips.find((x) => x.tenantId === tenantId),
    stopLabel: (idx: number) => (s.routes.find((r) => r.tenantId === tenantId && r.id === 'R4') ?? s.routes.find((r) => r.tenantId === tenantId))?.stops[idx]?.name ?? '—',
    attendanceFor: (tripId: string | undefined, studentId: string) => s.attendance.find((a) => a.tripId === tripId && a.studentId === studentId),
  };
}

export function useRoleNotifications(tenantId: string, role: Role, userId: string) {
  return useERP((s) => s.notifications).filter(
    (n) => n.tenantId === tenantId && n.recipientRole === role && (!n.recipientUserId || n.recipientUserId === userId),
  );
}

export type { TransportAttendance, Trip, BoardingStatus };
