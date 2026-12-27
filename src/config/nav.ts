import type { LucideIcon } from 'lucide-react';
import {
  Activity, AlertTriangle, Award, BadgeCheck, BarChart3, BedDouble, BellRing, BookOpen, Boxes, Briefcase, Building2,
  Bus, BusFront, CalendarCheck, CalendarClock, CalendarDays, CalendarRange, CheckSquare, ClipboardList, CreditCard,
  DatabaseBackup, FileBarChart, FileQuestion, FileText, Fuel, GraduationCap, HandCoins, History, Home, IndianRupee,
  KeyRound, Landmark, Layers, LayoutDashboard, Library, LifeBuoy, LineChart, MapPin, Megaphone, MessageSquare,
  NotebookPen, PenLine, QrCode, ReceiptText, RefreshCw, Route, Scale, ScrollText, Settings, ShieldAlert, ShieldCheck,
  Siren, Sparkles, Star, Ticket, UserCheck, UserCog, UserRound, Users, UsersRound, Wallet, Wrench,
} from 'lucide-react';
import type { Role } from '../types';

export interface NavItem {
  label: string;
  /** Short label used in the mobile bottom navigation. */
  short?: string;
  path: string;
  icon: LucideIcon;
  badge?: 'unread' | 'transport' | 'approvals';
  mobile?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface PortalConfig {
  role: Role;
  portal: string;
  name: string;
  portalLabel: string;
  tagline: string;
  sections: NavSection[];
}

export const PORTALS: Record<string, PortalConfig> = {
  super: {
    role: 'superadmin', portal: 'super', name: 'Platform Console', portalLabel: 'Super Admin', tagline: 'Run EduSphere across every school',
    sections: [
      { title: 'Platform', items: [
        { label: 'Platform Overview', short: 'Home', path: 'overview', icon: LayoutDashboard, mobile: true },
        { label: 'School Management', short: 'Schools', path: 'schools', icon: Building2, mobile: true },
        { label: 'Verification', path: 'verification', icon: BadgeCheck },
        { label: 'User Management', short: 'Users', path: 'users', icon: Users, mobile: true },
      ] },
      { title: 'Revenue', items: [
        { label: 'Subscriptions', short: 'Billing', path: 'subscriptions', icon: RefreshCw, mobile: true },
        { label: 'Plans & Add-ons', path: 'plans', icon: Layers },
        { label: 'Trials', path: 'trials', icon: Star },
        { label: 'Payments', path: 'payments', icon: CreditCard, mobile: true },
        { label: 'Invoices', path: 'invoices', icon: ReceiptText },
        { label: 'Revenue Analytics', path: 'revenue', icon: LineChart },
      ] },
      { title: 'Operations', items: [
        { label: 'Support Tickets', path: 'tickets', icon: Ticket, badge: 'unread' },
        { label: 'Global Notifications', path: 'global-notifications', icon: Megaphone },
        { label: 'Feature Access', path: 'features', icon: ShieldCheck },
        { label: 'Roles & Permissions', path: 'roles', icon: UsersRound },
      ] },
      { title: 'Governance', items: [
        { label: 'Audit Logs', path: 'audit-logs', icon: ScrollText },
        { label: 'Security Monitoring', path: 'security', icon: ShieldAlert },
        { label: 'API Management', path: 'api', icon: KeyRound },
        { label: 'Backup Monitoring', path: 'backups', icon: DatabaseBackup },
        { label: 'Platform Reports', path: 'reports', icon: FileBarChart },
        { label: 'Settings', path: 'settings', icon: Settings },
      ] },
    ],
  },
  admin: {
    role: 'admin', portal: 'admin', name: 'School Workspace', portalLabel: 'School Admin', tagline: 'Run your school end to end',
    sections: [
      { title: 'Overview', items: [
        { label: 'Dashboard', path: 'overview', icon: LayoutDashboard, mobile: true },
      ] },
      { title: 'School Setup', items: [
        { label: 'School Management', path: 'school', icon: Building2 },
        { label: 'User Management', path: 'users', icon: UserCog },
        { label: 'Academic Years', path: 'academic-years', icon: CalendarRange },
        { label: 'Semesters', path: 'semesters', icon: CalendarDays },
        { label: 'Departments', path: 'departments', icon: Landmark },
        { label: 'HOD Management', path: 'hods', icon: UserCheck },
        { label: 'Courses', path: 'courses', icon: BookOpen },
        { label: 'Settings', path: 'settings', icon: Settings },
      ] },
      { title: 'People', items: [
        { label: 'Students', path: 'students', icon: GraduationCap },
        { label: 'Parents', path: 'parents', icon: UsersRound },
        { label: 'Teachers', path: 'teachers', icon: Users },
        { label: 'Admissions', path: 'admissions', icon: ClipboardList },
      ] },
      { title: 'Academics', items: [
        { label: 'Classes & Sections', path: 'classes', icon: Layers },
        { label: 'Subjects', path: 'subjects', icon: NotebookPen },
        { label: 'Attendance', path: 'attendance', icon: CalendarCheck },
        { label: 'Timetable', path: 'timetable', icon: CalendarDays },
        { label: 'Examinations', path: 'exams', icon: FileQuestion },
        { label: 'Results', path: 'results', icon: Award },
        { label: 'Assignments', path: 'assignments', icon: PenLine },
      ] },
      { title: 'Finance', items: [
        { label: 'Fee Management', path: 'fees', icon: Wallet },
        { label: 'Online Payments', path: 'payments', icon: IndianRupee },
        { label: 'HR & Payroll', path: 'hr-payroll', icon: HandCoins },
      ] },
      { title: 'Communication', items: [
        { label: 'Leave Management', short: 'Leave', path: 'leave', icon: CalendarRange, badge: 'approvals' },
        { label: 'Holidays & Events', path: 'events', icon: CalendarDays },
        { label: 'Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Notifications', path: 'notifications', icon: BellRing, badge: 'unread' },
        { label: 'Messages', path: 'communication', icon: MessageSquare },
      ] },
      { title: 'Operations', items: [
        { label: 'Transport Command', path: 'transport', icon: BusFront, badge: 'transport' },
        { label: 'Fleet & Drivers', path: 'fleet', icon: Bus },
        { label: 'Routes & Stops', path: 'routes', icon: Route },
        { label: 'Maintenance & Expiry', path: 'maintenance', icon: Wrench },
        { label: 'Transport Expenses', path: 'transport-expenses', icon: Fuel },
        { label: 'Library', path: 'library', icon: Library },
        { label: 'Hostel', path: 'hostel', icon: BedDouble },
        { label: 'Inventory', path: 'inventory', icon: Boxes },
        { label: 'Certificates', path: 'certificates', icon: BadgeCheck },
        { label: 'Placements', path: 'placements', icon: Briefcase },
      ] },
      { title: 'Insights', items: [
        { label: 'Reports', path: 'reports', icon: FileBarChart },
        { label: 'Analytics', path: 'analytics', icon: BarChart3 },
      ] },
      { title: 'Account', items: [
        { label: 'My Profile', path: 'profile', icon: UserRound },
      ] },
    ],
  },
  principal: {
    role: 'principal', portal: 'principal', name: 'Principal Office', portalLabel: 'Principal', tagline: 'School performance at a glance',
    sections: [
      { title: 'Overview', items: [
        { label: 'Dashboard', path: 'overview', icon: LayoutDashboard, mobile: true },
      ] },
      { title: 'Academics', items: [
        { label: 'Students', short: 'Students', path: 'students', icon: GraduationCap, mobile: true },
        { label: 'Teachers', path: 'teachers', icon: Users },
        { label: 'Classes & Sections', path: 'classes', icon: Layers },
        { label: 'Attendance', short: 'Attendance', path: 'attendance', icon: CalendarCheck, mobile: true },
        { label: 'Timetable', path: 'timetable', icon: CalendarDays },
        { label: 'Examinations', path: 'exams', icon: FileQuestion },
        { label: 'Results', path: 'results', icon: Award },
      ] },
      { title: 'School', items: [
        { label: 'Leave Approvals', short: 'Approvals', path: 'leave', icon: CalendarRange, badge: 'approvals', mobile: true },
        { label: 'Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Holidays & Events', path: 'events', icon: CalendarDays },
        { label: 'Notifications', path: 'notifications', icon: BellRing, badge: 'unread' },
        { label: 'Reports', path: 'reports', icon: FileBarChart },
        { label: 'My Profile', path: 'profile', icon: UserRound },
      ] },
    ],
  },
  teacher: {
    role: 'teacher', portal: 'teacher', name: 'Faculty Workspace', portalLabel: 'Teacher', tagline: 'Plan, teach and assess',
    sections: [
      { title: 'Today', items: [
        { label: 'Teacher Dashboard', short: 'Home', path: 'overview', icon: LayoutDashboard, mobile: true },
        { label: 'Class Teacher', path: 'class-teacher', icon: UserCheck },
        { label: 'My Classes', short: 'Classes', path: 'classes', icon: Users, mobile: true },
        { label: 'My Students', path: 'students', icon: GraduationCap },
        { label: 'Transport Monitoring', path: 'transport', icon: BusFront, badge: 'transport' },
      ] },
      { title: 'Teaching', items: [
        { label: 'Attendance', short: 'Attendance', path: 'attendance', icon: CalendarCheck, mobile: true },
        { label: 'Timetable', path: 'timetable', icon: CalendarDays },
        { label: 'My Subjects', path: 'subjects', icon: BookOpen },
        { label: 'Study Materials', path: 'materials', icon: Library },
        { label: 'Assignments', path: 'assignments', icon: PenLine },
        { label: 'Online Tests', path: 'tests', icon: FileQuestion },
      ] },
      { title: 'Assessment', items: [
        { label: 'Examinations', path: 'exams', icon: ClipboardList },
        { label: 'Marks Entry', short: 'Marks', path: 'marks', icon: PenLine, mobile: true },
        { label: 'Gradebook', path: 'gradebook', icon: FileBarChart },
        { label: 'Student Performance', path: 'performance', icon: LineChart },
      ] },
      { title: 'Connect', items: [
        { label: 'Class Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Parent Communication', path: 'communication', icon: MessageSquare },
        { label: 'Meetings', path: 'meetings', icon: CalendarClock },
        { label: 'Leave Management', short: 'Leave', path: 'leave', icon: CalendarRange, mobile: true },
        { label: 'Notifications', path: 'notifications', icon: BellRing, badge: 'unread' },
        { label: 'My Profile', path: 'profile', icon: UserRound },
      ] },
    ],
  },
  student: {
    role: 'student', portal: 'student', name: 'Student Hub', portalLabel: 'Student', tagline: 'Your classes, results and school day',
    sections: [
      { title: 'Home', items: [
        { label: 'My Dashboard', short: 'Home', path: 'overview', icon: Home, mobile: true },
        { label: 'Timetable', short: 'Timetable', path: 'timetable', icon: CalendarDays, mobile: true },
        { label: 'Attendance', short: 'Attendance', path: 'attendance', icon: CalendarCheck, mobile: true },
        { label: 'Results', short: 'Results', path: 'results', icon: Award, mobile: true },
        { label: 'Fee Management', short: 'Fees', path: 'fees', icon: Wallet, mobile: true },
      ] },
      { title: 'Academics', items: [
        { label: 'Examination Schedule', path: 'exams', icon: FileQuestion },
        { label: 'Online Tests', path: 'tests', icon: ClipboardList },
        { label: 'Assignments', path: 'assignments', icon: PenLine },
        { label: 'Gradebook', path: 'gradebook', icon: FileBarChart },
        { label: 'Courses', path: 'courses', icon: BookOpen },
        { label: 'Study Materials', path: 'materials', icon: Library },
        { label: 'Digital ID Card', path: 'id-card', icon: CreditCard },
        { label: 'My Profile', path: 'profile', icon: UserRound },
      ] },
      { title: 'School Life', items: [
        { label: 'Holidays & Events', path: 'events', icon: CalendarDays },
        { label: 'Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Academic Calendar', path: 'calendar', icon: CalendarRange },
        { label: 'Transport Details', path: 'transport', icon: Bus },
        { label: 'Live Bus Tracking', path: 'transport/live', icon: MapPin },
        { label: 'Library', path: 'library', icon: Library },
        { label: 'Hostel', path: 'hostel', icon: BedDouble },
        { label: 'Certificates', path: 'certificates', icon: BadgeCheck },
        { label: 'Placement Portal', path: 'placements', icon: Briefcase },
      ] },
      { title: 'Support', items: [
        { label: 'AI Study Assistant', path: 'ai-assistant', icon: Sparkles },
        { label: 'Notifications', path: 'notifications', icon: BellRing, badge: 'unread' },
        { label: 'Helpdesk', path: 'helpdesk', icon: LifeBuoy },
      ] },
    ],
  },
  parent: {
    role: 'parent', portal: 'parent', name: 'Parent Hub', portalLabel: 'Parent', tagline: 'Follow your child every school day',
    sections: [
      { title: 'Home', items: [
        { label: 'Parent Dashboard', short: 'Home', path: 'overview', icon: Home, mobile: true },
        { label: 'Child Profile', path: 'children', icon: Users },
        { label: 'Attendance', short: 'Attendance', path: 'attendance', icon: CalendarCheck, mobile: true },
        { label: 'Fee Management', short: 'Fees', path: 'fees', icon: Wallet, mobile: true },
        { label: 'Timetable', path: 'timetable', icon: CalendarDays },
      ] },
      { title: 'Progress', items: [
        { label: 'Academic Results', short: 'Results', path: 'results', icon: Award, mobile: true },
        { label: 'Performance Analytics', path: 'performance', icon: LineChart },
        { label: 'Assignments', path: 'assignments', icon: PenLine },
        { label: 'Certificates', path: 'certificates', icon: BadgeCheck },
      ] },
      { title: 'School', items: [
        { label: 'Leave Application', short: 'Leave', path: 'leave', icon: CalendarRange, mobile: true },
        { label: 'Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Holidays & Events', path: 'events', icon: CalendarDays },
        { label: 'Teacher Communication', path: 'communication', icon: MessageSquare },
        { label: 'Parent-Teacher Meetings', path: 'meetings', icon: CalendarClock },
        { label: 'Notifications', path: 'notifications', icon: BellRing, badge: 'unread' },
        { label: 'My Profile', path: 'profile', icon: UserRound },
      ] },
      { title: 'Transport', items: [
        { label: 'Live Bus Tracking', path: 'transport', icon: MapPin, badge: 'transport', mobile: true },
        { label: 'Transport Alerts', path: 'transport-notifications', icon: BellRing },
      ] },
    ],
  },
  driver: {
    role: 'driver', portal: 'driver', name: 'Driver Console', portalLabel: 'Driver', tagline: 'Trips, scans and student safety',
    sections: [
      { title: 'Trip', items: [
        { label: 'Dashboard', short: 'Home', path: 'overview', icon: Home, mobile: true },
        { label: 'Active Trip', short: 'Trip', path: 'trip', icon: Route, mobile: true },
        { label: 'QR Scanner', short: 'Scan', path: 'scan', icon: QrCode, mobile: true },
      ] },
      { title: 'Route', items: [
        { label: 'My Students', short: 'Students', path: 'students', icon: Users, mobile: true },
        { label: 'Trip History', path: 'history', icon: History },
        { label: 'SOS & Breakdown', path: 'sos', icon: Siren },
        { label: 'My Profile', short: 'Profile', path: 'profile', icon: UserRound, mobile: true },
      ] },
    ],
  },
  hod: {
    role: 'hod', portal: 'hod', name: 'Department Office', portalLabel: 'HOD', tagline: 'Lead your department',
    sections: [
      { title: 'Department', items: [
        { label: 'HOD Dashboard', short: 'Home', path: 'overview', icon: LayoutDashboard, mobile: true },
        { label: 'Department Overview', path: 'department', icon: Landmark },
        { label: 'Faculty Management', path: 'faculty', icon: Users, mobile: true },
        { label: 'Subject Allocation', path: 'subjects', icon: BookOpen },
        { label: 'Faculty Workload', path: 'workload', icon: BarChart3 },
      ] },
      { title: 'Academics', items: [
        { label: 'Timetable Approval', path: 'timetable', icon: CalendarDays },
        { label: 'Student Performance', path: 'performance', icon: LineChart, mobile: true },
        { label: 'Attendance Reports', short: 'Attendance', path: 'attendance', icon: CalendarCheck, mobile: true },
        { label: 'Examination Reports', path: 'exams', icon: Award },
      ] },
      { title: 'Administration', items: [
        { label: 'Leave Approvals', short: 'Leave', path: 'leave', icon: CheckSquare, badge: 'approvals', mobile: true },
        { label: 'Academic Announcements', path: 'announcements', icon: Megaphone },
        { label: 'Department Analytics', path: 'analytics', icon: Activity },
      ] },
    ],
  },
  accountant: {
    role: 'accountant', portal: 'accountant', name: 'Finance Office', portalLabel: 'Accountant', tagline: 'Fees, collections and reconciliation',
    sections: [
      { title: 'Collections', items: [
        { label: 'Finance Dashboard', short: 'Home', path: 'overview', icon: LayoutDashboard, mobile: true },
        { label: 'Fee Collection', short: 'Collect', path: 'collect', icon: IndianRupee, mobile: true },
        { label: 'Student Fee Records', short: 'Records', path: 'fee-records', icon: GraduationCap, mobile: true },
        { label: 'Pending Payments', short: 'Pending', path: 'pending', icon: AlertTriangle, mobile: true },
        { label: 'Online Transactions', path: 'transactions', icon: CreditCard, mobile: true },
      ] },
      { title: 'Accounts', items: [
        { label: 'Fee Structures', path: 'fee-structures', icon: Layers },
        { label: 'Receipts', path: 'receipts', icon: ReceiptText },
        { label: 'Refunds', path: 'refunds', icon: RefreshCw },
        { label: 'Expenses', path: 'expenses', icon: Wallet },
        { label: 'Reconciliation', path: 'reconciliation', icon: Scale },
        { label: 'Invoices', path: 'invoices', icon: FileText },
        { label: 'Financial Reports', path: 'reports', icon: FileBarChart },
      ] },
    ],
  },
};

export function portalConfigFor(role: Role): PortalConfig {
  return Object.values(PORTALS).find((p) => p.role === role) ?? PORTALS.admin;
}

export function allNavItems(portal: PortalConfig): NavItem[] {
  return portal.sections.flatMap((s) => s.items);
}
