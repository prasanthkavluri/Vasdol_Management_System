export type Role =
  | 'superadmin'
  | 'admin'
  | 'principal'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'driver'
  | 'hod'
  | 'accountant';

export type PlanId = 'starter' | 'professional' | 'enterprise';
export type SchoolStatus = 'active' | 'trial' | 'expired' | 'suspended';

export interface School {
  id: string;
  code: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  plan: PlanId;
  billingCycle: 'monthly' | 'yearly';
  status: SchoolStatus;
  verified: boolean;
  students: number;
  teachers: number;
  mrr: number;
  joinedAt: string;
  renewalAt: string;
  adminName: string;
  adminEmail: string;
  /** Demo-only: first sign-in password chosen by the Super Admin. Production hashes passwords on the backend. */
  adminPassword?: string;
  modules: string[];
  color: string;
  addons: string[];
  trialEndsAt?: string;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  monthly: number;
  yearly: number;
  studentLimit: number;
  teacherLimit: number;
  modules: string[];
  popular?: boolean;
}

export interface User {
  id: string;
  role: Role;
  name: string;
  email: string;
  tenantId: string;
  title: string;
  avatar?: string;
  phone?: string;
  studentId?: string;
  childIds?: string[];
  /** Demo-only password for accounts created inside the workspace. Production hashes passwords on the backend. */
  password?: string;
  busId?: string;
  department?: string;
  assignedClasses?: string[];
}

export interface Student {
  id: string;
  tenantId: string;
  name: string;
  photo: string;
  rollNo: string;
  admissionNo: string;
  className: string;
  department: string;
  year: number;
  semester: number;
  email: string;
  phone: string;
  parentName: string;
  parentPhone: string;
  gender: 'Male' | 'Female';
  dob: string;
  bloodGroup: string;
  address: string;
  attendance: number;
  cgpa: number;
  backlogs: number;
  feeTotal: number;
  feePaid: number;
  status: 'Active' | 'Probation' | 'Inactive';
  admissionDate: string;
  risk: 'Low' | 'Medium' | 'High';
  qrToken: string;
  busId?: string;
  routeId?: string;
  stopIndex?: number;
}

export interface Teacher {
  id: string;
  tenantId: string;
  name: string;
  photo: string;
  employeeId: string;
  department: string;
  designation: string;
  email: string;
  phone: string;
  subjects: string[];
  classes: string[];
  experience: number;
  workloadHours: number;
  status: 'Active' | 'On Leave';
}

export interface Department {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  hod: string;
  faculty: number;
  students: number;
  placementRate: number;
  avgCgpa: number;
  attendance: number;
}

export interface RouteStop {
  id: string;
  name: string;
  time: string;
  windowClose: string;
  kind: 'pickup' | 'drop' | 'both';
  x: number;
  y: number;
}

export interface BusRoute {
  id: string;
  tenantId: string;
  name: string;
  shortName: string;
  busId: string;
  distanceKm: number;
  path: [number, number][];
  stops: RouteStop[];
}

export type BusStatus = 'on_trip' | 'idle' | 'maintenance';

export interface Bus {
  id: string;
  tenantId: string;
  regNo: string;
  model: string;
  capacity: number;
  driverId: string;
  driverName: string;
  driverPhone: string;
  routeId: string;
  status: BusStatus;
  speed: number;
  etaMin: number;
  lastGpsUpdate: string;
  odometer: number;
  fuelLevel: number;
  insuranceExpiry: string;
  permitExpiry: string;
  fitnessExpiry: string;
  gpsEnabled: boolean;
}

export type BoardingStatus = 'EXPECTED' | 'BOARDED' | 'DROPPED' | 'NOT_BOARDED' | 'EXCUSED';

export interface TransportAttendance {
  id: string;
  tenantId: string;
  tripId: string;
  studentId: string;
  stopIndex: number;
  status: BoardingStatus;
  boardTime?: string;
  boardMethod?: 'QR' | 'Manual' | 'Manual (offline)';
  boardStopIndex?: number;
  dropTime?: string;
  dropMethod?: 'QR' | 'Manual' | 'Manual (offline)';
  dropStopIndex?: number;
  absenceReason?: string;
  notificationSentAt?: string;
  parentNotified?: boolean;
  overrideBy?: string;
  overrideNote?: string;
}

export interface Trip {
  id: string;
  tenantId: string;
  busId: string;
  routeId: string;
  driverId: string;
  date: string;
  status: 'scheduled' | 'active' | 'completed';
  currentStopIndex: number;
  simTime: string;
  startedAt?: string;
  endedAt?: string;
  startOdometer?: number;
}

export type Channel = 'inapp' | 'push' | 'sms' | 'email';
export type DeliveryState = 'delivered' | 'queued' | 'failed' | 'not_connected';

export interface AppNotification {
  id: string;
  tenantId: string;
  recipientRole: Role | 'all';
  recipientUserId?: string;
  studentId?: string;
  title: string;
  message: string;
  category: 'transport' | 'fee' | 'academic' | 'exam' | 'system' | 'emergency' | 'announcement';
  severity: 'info' | 'success' | 'warning' | 'critical';
  channels: Channel[];
  delivery: Partial<Record<Channel, DeliveryState>>;
  read: boolean;
  createdAt: string;
  dedupeKey?: string;
  retries?: number;
  link?: string;
  meta?: Record<string, string>;
}

export interface FeeTransaction {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  amount: number;
  method: 'UPI' | 'Card' | 'Net Banking' | 'Cash' | 'Bank Transfer';
  status: 'success' | 'pending' | 'failed' | 'refunded';
  date: string;
  receiptNo: string;
  purpose: string;
}

export interface AuditEntry {
  id: string;
  tenantId: string;
  actor: string;
  action: string;
  target: string;
  time: string;
  ip: string;
}

export interface ScanRecord {
  id: string;
  tenantId: string;
  tripId: string;
  studentId: string;
  studentName: string;
  mode: 'BOARD' | 'DROP';
  result: 'success' | 'rejected';
  message: string;
  at: string;
  driverId: string;
  busId: string;
}

export type GenericRecord = Record<string, string | number | boolean | undefined> & {
  id: string;
  tenantId: string;
};

export interface CustomColumn {
  id: string;
  tenantId: string;
  module: string;
  key: string;
  label: string;
  type: 'text' | 'number';
}

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info' | 'warning';
}

export interface AppSettings {
  theme: 'light' | 'dark';
  attendanceThreshold: number;
  pickupGraceMinutes: number;
  pushEnabled: boolean;
  smsFallback: boolean;
  emailEnabled: boolean;
  transportCoordinator: string;
}
