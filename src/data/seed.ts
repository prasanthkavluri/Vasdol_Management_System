import type {
  AppNotification, AppSettings, AuditEntry, Bus, BusRoute, School, Department, FeeTransaction,
  GenericRecord, Plan, ScanRecord, Student, Teacher, TransportAttendance, User,
} from '../types';
import { buildGenericSeed } from './seedGeneric';

export const PLATFORM_TENANT = 'platform';
export const SUPERADMIN_EMAIL = 'superradmin@gmail.com';
export const SUPERADMIN_PASSWORD = 'superadmin@2003';

export const PLANS: Plan[] = [
  {
    id: 'starter', name: 'Starter', tagline: 'For growing schools from Pre-KG to Class 10.',
    monthly: 15000, yearly: 150000, studentLimit: 800, teacherLimit: 60,
    modules: ['Student & teacher records', 'Attendance & timetable', 'Fee collection', 'Parent portal', 'Email support'],
  },
  {
    id: 'professional', name: 'Professional', tagline: 'For schools that need the full academic and transport stack.',
    monthly: 35000, yearly: 350000, studentLimit: 3500, teacherLimit: 250, popular: true,
    modules: ['Everything in Starter', 'Smart transport & QR attendance', 'Exams, results & gradebook', 'Placements & HR payroll', 'AI teaching assistants', 'Priority support'],
  },
  {
    id: 'enterprise', name: 'Enterprise', tagline: 'For multi-campus institutions with custom needs.',
    monthly: 85000, yearly: 850000, studentLimit: 15000, teacherLimit: 1200,
    modules: ['Everything in Professional', 'Unlimited campuses', 'SSO & advanced audit logs', 'Custom roles & API access', 'Dedicated success manager', '99.9% uptime SLA'],
  },
];

export const SCHOOLS: School[] = [];

export const USERS: User[] = [
  {
    id: 'super-1',
    role: 'superadmin',
    name: 'Super Admin',
    email: SUPERADMIN_EMAIL,
    tenantId: PLATFORM_TENANT,
    title: 'Platform Owner',
    password: SUPERADMIN_PASSWORD,
  },
];

export const STUDENTS: Student[] = [];
export const TEACHERS: Teacher[] = [];
export const DEPARTMENTS: Department[] = [];
export const ROUTES: BusRoute[] = [];
export const BUSES: Bus[] = [];
export const INITIAL_ATTENDANCE: TransportAttendance[] = [];
export const INITIAL_NOTIFICATIONS: AppNotification[] = [];
export const FEE_TRANSACTIONS: FeeTransaction[] = [];
export const AUDIT_LOGS: AuditEntry[] = [];
export const INITIAL_SCANS: ScanRecord[] = [];
export const PAST_TRIPS: GenericRecord[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  attendanceThreshold: 75,
  pickupGraceMinutes: 1,
  pushEnabled: true,
  smsFallback: true,
  emailEnabled: true,
  transportCoordinator: '',
};

export interface SeedCollections {
  generic: Record<string, GenericRecord[]>;
}

export function buildSeed() {
  const extra = buildGenericSeed();
  return { ...extra };
}

export const INITIAL_GENERIC = buildSeed().generic;
