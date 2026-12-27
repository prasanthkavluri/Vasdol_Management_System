import type { GenericRecord } from '../types';

const EMPTY_COLLECTIONS = [
  'admissions',
  'timetable',
  'examSchedule',
  'results',
  'marks',
  'assignments',
  'certificates',
  'events',
  'library',
  'hostel',
  'inventory',
  'placements',
  'parents',
  'leaveRequests',
  'courses',
  'subjects',
  'academicYears',
  'classes',
  'hrPayroll',
  'drivers',
  'transportExpenses',
  'transportMaintenance',
  'feeStructures',
  'studyMaterials',
  'onlineTests',
  'meetings',
  'helpdesk',
  'announcements',
  'semesters',
  'attendanceSessions',
  'studentLeaves',
  'feeInvoices',
  'expenses',
  'recruitment',
  'ngsAdmissions',
  'platformPayments',
  'invoices',
  'tickets',
  'apiKeys',
  'backups',
  'roles',
  'featureFlags',
  'securityEvents',
  'auditLogsPlatform',
  'platformReports',
  'messages',
  'globalNotifications',
  'reconciliations',
  'usage',
] as const;

export function buildGenericSeed(): { generic: Record<string, GenericRecord[]> } {
  const generic: Record<string, GenericRecord[]> = {};
  for (const key of EMPTY_COLLECTIONS) {
    generic[key] = [];
  }
  return { generic };
}
