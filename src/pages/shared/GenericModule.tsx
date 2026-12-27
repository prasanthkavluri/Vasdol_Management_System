import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownUp, Download, Plus, SlidersHorizontal, X,
} from 'lucide-react';
import type { GenericRecord, Role } from '../../types';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';
import { Badge, Button, Card, Drawer, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill, TableSkeleton, Textarea } from '../../components/ui';
import { cn, downloadCSV, inr, num } from '../../lib/utils';
import { SCHOOL_CLASS_NAMES, STAGE_OPTIONS, classSectionOptions, tenantClassOptions } from '../../lib/school';

type ColKind = 'status' | 'money' | 'progress' | 'chips' | 'mono' | 'muted' | 'strong';
interface Column { key: string; label: string; kind?: ColKind }
interface Field { key: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea'; options?: string[]; placeholder?: string; required?: boolean; default?: string | number }
export interface ModuleConfig {
  title: string; subtitle: string; collection: string; columns: Column[]; searchKeys: string[];
  filterKey?: string; filterLabel?: string; addFields?: Field[]; addLabel?: string; statusKey?: string;
  statusOptions?: string[]; hideAdd?: boolean; hideEdit?: boolean; approvals?: { approve: string; reject: string };
}

const C = (key: string, label: string, kind?: ColKind): Column => ({ key, label, kind });
const F = (key: string, label: string, type: Field['type'] = 'text', options?: string[], extra?: Partial<Field>): Field => ({ key, label, type, options, ...extra });

const CLASS_OPTS = classSectionOptions();
const DEPT_OPTS = STAGE_OPTIONS;
const ATTN = ['open', 'pending', 'under review', 'overdue', 'low stock', 'high', 'urgent', 'failed', 'document pending', 'requested', 'in progress', 'grading', 'probation', 'draft', 'in workshop', 'scheduled', 'upcoming', 'processing'];

const configs: Record<string, ModuleConfig> = {
  semesters: {
    title: 'Semester Management', subtitle: 'Define semesters, duration and the active academic term.', collection: 'semesters',
    columns: [C('name', 'Semester', 'strong'), C('academicYear', 'Academic year'), C('startDate', 'Starts'), C('endDate', 'Ends'), C('status', 'Status', 'status')],
    searchKeys: ['name', 'academicYear'], filterKey: 'status', statusKey: 'status',
    addFields: [F('name', 'Semester name', 'text', undefined, { required: true, placeholder: 'e.g. Semester 7' }), F('academicYear', 'Academic year', 'select', ['2026–27', '2027–28']), F('startDate', 'Start date', 'date', undefined, { required: true }), F('endDate', 'End date', 'date', undefined, { required: true }), F('status', 'Status', 'select', ['Current', 'Planned', 'Completed'])],
  },
  departments: {
    title: 'Department Management', subtitle: 'Academic departments, HODs, faculty strength and performance.', collection: '@departments',
    columns: [C('code', 'Code', 'mono'), C('name', 'Department', 'strong'), C('hod', 'Head of department'), C('faculty', 'Faculty'), C('students', 'Students'), C('placementRate', 'Placement rate'), C('avgCgpa', 'Avg CGPA'), C('attendance', 'Attendance')],
    searchKeys: ['name', 'code', 'hod'], addLabel: 'Add department',
    addFields: [F('name', 'Department name', 'text', undefined, { required: true }), F('code', 'Short code', 'text', undefined, { required: true, placeholder: 'e.g. CIVIL' }), F('hod', 'Head of department', 'text', undefined, { placeholder: 'To be appointed' }), F('hodEmail', 'HOD email (login)', 'text', undefined, { placeholder: 'Auto-generated if blank' }), F('hodPassword', 'HOD login password', 'text', undefined, { placeholder: 'Set initial password' }), F('faculty', 'Faculty count', 'number', undefined, { default: 12 })],
  },
  faculty: {
    title: 'Faculty Management', subtitle: 'Teaching staff, designations, subjects and workload.', collection: '@faculty',
    columns: [C('name', 'Faculty member', 'strong'), C('employeeId', 'Employee ID', 'mono'), C('department', 'Department'), C('designation', 'Designation'), C('subjects', 'Subjects', 'chips'), C('classes', 'Classes', 'chips'), C('workloadHours', 'Weekly hours'), C('status', 'Status', 'status')],
    searchKeys: ['name', 'employeeId', 'department', 'subjects'], filterKey: 'department', filterLabel: 'Department', addLabel: 'Add faculty',
    addFields: [F('name', 'Full name', 'text', undefined, { required: true }), F('department', 'Department', 'select', DEPT_OPTS), F('designation', 'Designation', 'select', ['Assistant Teacher', 'Senior Teacher', 'Head Teacher', 'Subject Teacher', 'Lab Instructor', 'Assistant Professor', 'Associate Professor', 'Professor']), F('email', 'Email (login)'), F('password', 'Login password', 'text', undefined, { placeholder: 'Set initial password' }), F('phone', 'Phone'), F('subjects', 'Subjects (comma separated)'), F('classes', 'Classes (comma separated)', 'text', undefined, { placeholder: 'Class 1-A, Class 2-B' }), F('experience', 'Experience (years)', 'number', undefined, { default: 1 }), F('workloadHours', 'Weekly teaching hours', 'number', undefined, { default: 12 })],
  },
  hods: {
    title: 'HOD Management', subtitle: 'Heads of department and their department profile.', collection: '@departments',
    columns: [C('code', 'Code', 'mono'), C('name', 'Department', 'strong'), C('hod', 'Head of department'), C('faculty', 'Faculty'), C('students', 'Students'), C('placementRate', '% placed')],
    searchKeys: ['name', 'code', 'hod'], hideAdd: true, hideEdit: true,
  },
  courses: {
    title: 'Course Management', subtitle: 'Programs offered, approved intake and duration.', collection: 'courses',
    columns: [C('code', 'Code', 'mono'), C('name', 'Course', 'strong'), C('department', 'Department'), C('duration', 'Duration'), C('seats', 'Sanctioned seats'), C('status', 'Status', 'status')],
    searchKeys: ['code', 'name', 'department'], filterKey: 'department', filterLabel: 'Department', statusKey: 'status', addLabel: 'Add course',
    addFields: [F('code', 'Course code', 'text', undefined, { required: true, placeholder: 'e.g. BT-AI' }), F('name', 'Course name', 'text', undefined, { required: true }), F('department', 'Department', 'select', DEPT_OPTS), F('duration', 'Duration', 'text', undefined, { default: '4 years' }), F('seats', 'Seats', 'number', undefined, { default: 60 }), F('status', 'Status', 'select', ['Active', 'Draft', 'Archived'])],
  },
  subjects: {
    title: 'Subject Management', subtitle: 'Course subjects, credits, classes and allocated faculty.', collection: 'subjects',
    columns: [C('code', 'Code', 'mono'), C('name', 'Subject', 'strong'), C('department', 'Department'), C('semester', 'Semester'), C('credits', 'Credits'), C('className', 'Class'), C('teacher', 'Faculty')],
    searchKeys: ['code', 'name', 'teacher', 'department'], filterKey: 'department', filterLabel: 'Department', addLabel: 'Add subject',
    addFields: [F('code', 'Subject code', 'text', undefined, { required: true }), F('name', 'Subject name', 'text', undefined, { required: true }), F('department', 'Department', 'select', DEPT_OPTS), F('semester', 'Semester', 'number', undefined, { default: 5 }), F('credits', 'Credits', 'number', undefined, { default: 4 }), F('className', 'Class', 'select', CLASS_OPTS), F('teacher', 'Faculty', 'text', undefined, { placeholder: 'Faculty name' })],
  },
  'academic-years': {
    title: 'Academic Year Management', subtitle: 'Plan academic sessions and control the current year.', collection: 'academicYears',
    columns: [C('year', 'Academic year', 'strong'), C('startDate', 'Start date'), C('endDate', 'End date'), C('status', 'Status', 'status')],
    searchKeys: ['year'], statusKey: 'status', addLabel: 'Add academic year',
    addFields: [F('year', 'Academic year', 'text', undefined, { required: true, placeholder: '2027–28' }), F('startDate', 'Start date', 'date', undefined, { required: true }), F('endDate', 'End date', 'date', undefined, { required: true }), F('status', 'Status', 'select', ['Planned', 'Current', 'Completed'])],
  },
  classes: {
    title: 'Classes & Sections', subtitle: 'Class-wise sections from Pre-KG to Class 10 with rooms and class teachers.', collection: 'classes',
    columns: [C('className', 'Class', 'strong'), C('section', 'Section'), C('stage', 'Stage'), C('room', 'Room', 'mono'), C('students', 'Students'), C('advisor', 'Class teacher')],
    searchKeys: ['className', 'section', 'stage', 'advisor', 'room'], filterKey: 'className', filterLabel: 'Class', addLabel: 'Add section',
    addFields: [F('className', 'Class', 'select', SCHOOL_CLASS_NAMES as unknown as string[]), F('section', 'Section', 'text', undefined, { required: true, default: 'A' }), F('room', 'Room', 'text', undefined, { placeholder: 'e.g. Room 12' }), F('students', 'Class strength', 'number', undefined, { default: 0 }), F('advisor', 'Class teacher', 'text', undefined, { placeholder: 'Class teacher name' })],
  },
  admissions: {
    title: 'Admission Management', subtitle: 'Applications, document checks and admission decisions.', collection: 'admissions',
    columns: [C('applicationNo', 'Application', 'mono'), C('name', 'Applicant', 'strong'), C('program', 'Program'), C('score', 'Score'), C('date', 'Received'), C('status', 'Status', 'status')],
    searchKeys: ['applicationNo', 'name', 'program'], filterKey: 'status', statusKey: 'status', addLabel: 'New application',
    addFields: [F('name', 'Applicant name', 'text', undefined, { required: true }), F('program', 'Class applying for', 'select', classSectionOptions()), F('score', 'Qualifying score', 'text', undefined, { placeholder: 'e.g. 91.2%' }), F('phone', 'Phone'), F('email', 'Email'), F('date', 'Received on', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('status', 'Status', 'select', ['Under Review', 'Document Pending', 'Approved', 'Rejected'])],
  },
  attendance: {
    title: 'Attendance Management', subtitle: 'Class-wise attendance sessions for your authorised classes.', collection: 'attendanceSessions',
    columns: [C('className', 'Class', 'strong'), C('date', 'Date'), C('period', 'Period'), C('subject', 'Subject'), C('teacher', 'Faculty'), C('present', 'Present'), C('absent', 'Absent'), C('percentage', 'Attendance')],
    searchKeys: ['className', 'subject', 'teacher', 'date'], filterKey: 'className', filterLabel: 'Class', addLabel: 'Mark attendance',
    addFields: [F('className', 'Class', 'select', CLASS_OPTS), F('date', 'Date', 'date', undefined, { required: true, default: new Date().toISOString().slice(0, 10) }), F('period', 'Period', 'select', ['09:00 – 09:50', '10:00 – 10:50', '11:10 – 12:00', '02:00 – 02:50']), F('subject', 'Subject', 'text', undefined, { required: true }), F('teacher', 'Faculty', 'text', undefined, { placeholder: 'Faculty name' }), F('present', 'Students present', 'number', undefined, { required: true, default: 45 }), F('absent', 'Students absent', 'number', undefined, { required: true, default: 5 }), F('percentage', 'Attendance %', 'number', undefined, { default: 90 }), F('status', 'Status', 'select', ['Submitted', 'Draft'])],
  },
  timetable: {
    title: 'Timetable', subtitle: 'Weekly class schedule, rooms and faculty allocation.', collection: 'timetable',
    columns: [C('day', 'Day', 'strong'), C('time', 'Time', 'mono'), C('subject', 'Subject'), C('className', 'Class'), C('room', 'Room', 'mono'), C('teacher', 'Faculty')],
    searchKeys: ['subject', 'teacher', 'className', 'room'], filterKey: 'day', filterLabel: 'Day', addLabel: 'Add period',
    addFields: [F('day', 'Day', 'select', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']), F('time', 'Time', 'select', ['09:00 – 09:50', '10:00 – 10:50', '11:10 – 12:00', '02:00 – 02:50']), F('subject', 'Subject', 'text', undefined, { required: true }), F('className', 'Class', 'select', CLASS_OPTS), F('room', 'Room'), F('teacher', 'Faculty', 'text', undefined, { placeholder: 'Faculty name' })],
  },
  exams: {
    title: 'Examination Management', subtitle: 'Examination schedule, rooms and evaluation status.', collection: 'examSchedule',
    columns: [C('exam', 'Examination', 'strong'), C('className', 'Class'), C('subject', 'Subject'), C('date', 'Date'), C('time', 'Time'), C('room', 'Room'), C('status', 'Status', 'status')],
    searchKeys: ['exam', 'subject', 'className', 'room'], filterKey: 'className', filterLabel: 'Class', statusKey: 'status', addLabel: 'Schedule exam',
    addFields: [F('exam', 'Examination', 'text', undefined, { required: true }), F('className', 'Class', 'select', CLASS_OPTS), F('subject', 'Subject', 'text', undefined, { required: true }), F('date', 'Date', 'date', undefined, { required: true }), F('time', 'Time', 'text', undefined, { default: '10:00 AM – 12:00 PM' }), F('room', 'Room / hall'), F('status', 'Status', 'select', ['Scheduled', 'Completed', 'Evaluation'])],
  },
  results: {
    title: 'Results', subtitle: 'Published examination results and grade summaries.', collection: 'results',
    columns: [C('studentName', 'Student', 'strong'), C('rollNo', 'Roll number', 'mono'), C('exam', 'Examination'), C('percentage', 'Percentage'), C('grade', 'Grade'), C('status', 'Status', 'status')],
    searchKeys: ['studentName', 'rollNo', 'exam'], filterKey: 'exam', filterLabel: 'Examination', statusKey: 'status',
    addFields: [F('studentName', 'Student'), F('rollNo', 'Roll number', 'mono' as never), F('exam', 'Examination'), F('percentage', 'Percentage'), F('grade', 'Grade'), F('status', 'Status', 'select', ['Published', 'Pending'])],
  },
  assignments: {
    title: 'Assignments', subtitle: 'Assignments, submission progress and grading status.', collection: 'assignments',
    columns: [C('title', 'Assignment', 'strong'), C('subject', 'Subject'), C('className', 'Class'), C('dueDate', 'Due date'), C('submitted', 'Submitted'), C('total', 'Class size'), C('status', 'Status', 'status')],
    searchKeys: ['title', 'subject', 'className'], filterKey: 'className', filterLabel: 'Class', statusKey: 'status', addLabel: 'Create assignment',
    addFields: [F('title', 'Title', 'text', undefined, { required: true }), F('subject', 'Subject', 'text', undefined, { required: true }), F('className', 'Class', 'select', CLASS_OPTS), F('dueDate', 'Due date', 'date', undefined, { required: true }), F('submitted', 'Submissions received', 'number', undefined, { default: 0 }), F('total', 'Class size', 'number', undefined, { default: 52 }), F('status', 'Status', 'select', ['Open', 'Grading', 'Closed'])],
  },
  certificates: {
    title: 'Certificates', subtitle: 'Bonafide, transfer, fee and course completion certificates.', collection: 'certificates',
    columns: [C('studentName', 'Student', 'strong'), C('rollNo', 'Roll number', 'mono'), C('type', 'Certificate'), C('refNo', 'Reference', 'mono'), C('issuedOn', 'Issued on'), C('status', 'Status', 'status')],
    searchKeys: ['studentName', 'rollNo', 'type', 'refNo'], filterKey: 'status', statusKey: 'status', addLabel: 'Request certificate',
    addFields: [F('studentName', 'Student name', 'text', undefined, { required: true }), F('rollNo', 'Roll number'), F('type', 'Certificate type', 'select', ['Bonafide Certificate', 'Transfer Certificate', 'Fee Paid Certificate', 'Course Completion', 'Conduct Certificate']), F('refNo', 'Reference number', 'text', undefined, { placeholder: 'Auto if blank' }), F('issuedOn', 'Issued on', 'date'), F('status', 'Status', 'select', ['Pending', 'Ready', 'Issued'])],
  },
  events: {
    title: 'Events', subtitle: 'Academic calendar events, fests, drives and campus activities.', collection: 'events',
    columns: [C('title', 'Event', 'strong'), C('date', 'Date'), C('venue', 'Venue'), C('category', 'Category'), C('status', 'Status', 'status')],
    searchKeys: ['title', 'venue', 'category'], filterKey: 'category', filterLabel: 'Category', statusKey: 'status', addLabel: 'Add event',
    addFields: [F('title', 'Event title', 'text', undefined, { required: true }), F('date', 'Date', 'date', undefined, { required: true }), F('venue', 'Venue'), F('category', 'Category', 'select', ['Academic', 'Cultural', 'Placement', 'Sports', 'Festival', 'Social', 'Alumni']), F('status', 'Status', 'select', ['Upcoming', 'Completed'])],
  },
  holidaysEvents: {
    title: 'Holidays & Events', subtitle: 'School calendar: holidays, vacations, annual day, sports day, competitions and campus events.', collection: 'events',
    columns: [C('title', 'Holiday / event', 'strong'), C('date', 'Date'), C('endDate', 'Ends'), C('category', 'Type'), C('venue', 'Venue'), C('status', 'Status', 'status')],
    searchKeys: ['title', 'category', 'venue', 'description'], filterKey: 'category', filterLabel: 'Type', statusKey: 'status', addLabel: 'Add holiday or event',
    addFields: [F('title', 'Title', 'text', undefined, { required: true, placeholder: 'e.g. Annual Day or Sankranti holiday' }), F('category', 'Type', 'select', ['Holiday', 'Vacation', 'Annual Day', 'Sports Day', 'Competition', 'Festival', 'Cultural', 'Academic', 'Placement', 'Social']), F('date', 'Start date', 'date', undefined, { required: true }), F('endDate', 'End date (optional)', 'date'), F('venue', 'Venue', 'text', undefined, { placeholder: 'e.g. School auditorium' }), F('description', 'Details', 'textarea'), F('status', 'Status', 'select', ['Upcoming', 'Completed'])],
  },
  library: {
    title: 'Library Management', subtitle: 'Catalogue, copies and availability across the central library.', collection: 'library',
    columns: [C('title', 'Title', 'strong'), C('author', 'Author'), C('category', 'Category'), C('copies', 'Copies'), C('available', 'Available'), C('isbn', 'ISBN', 'mono')],
    searchKeys: ['title', 'author', 'category', 'isbn'], filterKey: 'category', filterLabel: 'Category', addLabel: 'Add book',
    addFields: [F('title', 'Book title', 'text', undefined, { required: true }), F('author', 'Author'), F('category', 'Category', 'select', ['Computer Science', 'Mathematics', 'Management', 'Electronics', 'Mechanical', 'Software Engineering', 'General']), F('copies', 'Total copies', 'number', undefined, { default: 5 }), F('available', 'Available copies', 'number', undefined, { default: 5 }), F('isbn', 'ISBN')],
  },
  hostel: {
    title: 'Hostel Management', subtitle: 'Blocks, wardens and room occupancy across hostels.', collection: 'hostel',
    columns: [C('block', 'Hostel block', 'strong'), C('warden', 'Warden'), C('rooms', 'Rooms'), C('occupied', 'Occupied beds'), C('capacity', 'Capacity'), C('status', 'Status', 'status')],
    searchKeys: ['block', 'warden'], statusKey: 'status', addLabel: 'Add block',
    addFields: [F('block', 'Block name', 'text', undefined, { required: true }), F('warden', 'Warden'), F('rooms', 'Rooms', 'number', undefined, { default: 50 }), F('occupied', 'Occupied beds', 'number', undefined, { default: 0 }), F('capacity', 'Total capacity', 'number', undefined, { default: 100 }), F('status', 'Status', 'select', ['Active', 'Maintenance'])],
  },
  inventory: {
    title: 'Inventory Management', subtitle: 'Campus stock, reorder levels and storage locations.', collection: 'inventory',
    columns: [C('item', 'Item', 'strong'), C('category', 'Category'), C('quantity', 'Quantity'), C('unit', 'Unit'), C('reorderLevel', 'Reorder at'), C('location', 'Location'), C('status', 'Status', 'status')],
    searchKeys: ['item', 'category', 'location'], filterKey: 'category', filterLabel: 'Category', statusKey: 'status', addLabel: 'Add stock item',
    addFields: [F('item', 'Item name', 'text', undefined, { required: true }), F('category', 'Category', 'select', ['IT Equipment', 'Furniture', 'Stationery', 'Consumables', 'Safety', 'Lab Equipment']), F('quantity', 'Quantity', 'number', undefined, { default: 0 }), F('unit', 'Unit', 'text', undefined, { default: 'units' }), F('reorderLevel', 'Reorder level', 'number', undefined, { default: 10 }), F('location', 'Location'), F('status', 'Status', 'select', ['In Stock', 'Low Stock', 'Out of Stock'])],
  },
  placements: {
    title: 'Placement Management', subtitle: 'Drives, eligible branches, packages and registration counts.', collection: 'placements',
    columns: [C('company', 'Company', 'strong'), C('role', 'Role'), C('package', 'Package'), C('eligible', 'Eligibility'), C('students', 'Registered'), C('date', 'Drive date'), C('status', 'Status', 'status')],
    searchKeys: ['company', 'role', 'eligibility'], filterKey: 'status', statusKey: 'status', addLabel: 'Add placement drive',
    addFields: [F('company', 'Company', 'text', undefined, { required: true }), F('role', 'Role'), F('package', 'Package', 'text', undefined, { placeholder: 'e.g. ₹7.0 LPA' }), F('eligible', 'Eligibility'), F('students', 'Registered students', 'number', undefined, { default: 0 }), F('date', 'Drive date', 'date'), F('status', 'Status', 'select', ['Open', 'Closed'])],
  },
  parents: {
    title: 'Parent Management', subtitle: 'Parent and guardian login accounts linked to students. Parent accounts are created when a student is admitted.', collection: '@parents',
    columns: [C('name', 'Parent / guardian', 'strong'), C('child', 'Children'), C('className', 'Class'), C('phone', 'Phone', 'mono'), C('email', 'Email'), C('occupation', 'Occupation')],
    searchKeys: ['name', 'child', 'phone', 'email'], filterKey: 'className', filterLabel: 'Class', hideAdd: true, hideEdit: true,
  },
  leaveRequests: {
    title: 'Leave Management', subtitle: 'Staff leave requests, reasons and approval status.', collection: 'leaveRequests',
    columns: [C('staffName', 'Staff member', 'strong'), C('role', 'Role'), C('type', 'Leave type'), C('from', 'From'), C('to', 'To'), C('days', 'Days'), C('status', 'Status', 'status')],
    searchKeys: ['staffName', 'role', 'type', 'reason'], filterKey: 'status', statusKey: 'status', addLabel: 'Apply for leave',
    addFields: [F('staffName', 'Staff name', 'text', undefined, { required: true }), F('role', 'Designation & department', 'text', undefined, { placeholder: 'e.g. Assistant Teacher, Primary' }), F('type', 'Leave type', 'select', ['Casual Leave', 'Sick Leave', 'Earned Leave', 'On Duty']), F('from', 'From date', 'date', undefined, { required: true }), F('to', 'To date', 'date', undefined, { required: true }), F('days', 'Number of days', 'number', undefined, { default: 1 }), F('reason', 'Reason', 'textarea', undefined, { required: true }), F('status', 'Status', 'select', ['Pending', 'Approved', 'Rejected'])],
    approvals: { approve: 'Approved', reject: 'Rejected' },
  },
  hrPayroll: {
    title: 'HR & Payroll', subtitle: 'Monthly payroll processing for teaching and non-teaching staff.', collection: 'hrPayroll',
    columns: [C('staffName', 'Staff member', 'strong'), C('role', 'Role'), C('department', 'Department'), C('month', 'Pay period'), C('netPay', 'Net pay', 'money'), C('status', 'Status', 'status')],
    searchKeys: ['staffName', 'role', 'department', 'month'], filterKey: 'status', statusKey: 'status', addLabel: 'Add payroll entry',
    addFields: [F('staffName', 'Staff name', 'text', undefined, { required: true }), F('role', 'Role'), F('department', 'Department', 'select', DEPT_OPTS), F('month', 'Pay period', 'text', undefined, { default: 'December 2026' }), F('netPay', 'Net pay (₹)', 'number', undefined, { required: true }), F('status', 'Status', 'select', ['Processing', 'Paid'])],
    approvals: { approve: 'Paid', reject: 'Processing' },
  },
  transportExpenses: {
    title: 'Transport Expenses', subtitle: 'Fuel, tolls, repairs, insurance and other fleet costs.', collection: 'transportExpenses',
    columns: [C('bus', 'Bus', 'strong'), C('date', 'Date'), C('category', 'Category'), C('amount', 'Amount', 'money'), C('note', 'Note')],
    searchKeys: ['bus', 'category', 'note'], filterKey: 'category', filterLabel: 'Category', addLabel: 'Add expense',
    addFields: [F('bus', 'Bus', 'select', ['BUS-04', 'BUS-01', 'BUS-07', 'BUS-12', 'BUS-19']), F('date', 'Date', 'date', undefined, { required: true, default: new Date().toISOString().slice(0, 10) }), F('category', 'Category', 'select', ['Diesel', 'Repair', 'Toll & Parking', 'Insurance', 'Permit & Fitness', 'Other']), F('amount', 'Amount (₹)', 'number', undefined, { required: true }), F('note', 'Note', 'textarea')],
  },
  transportMaintenance: {
    title: 'Maintenance & Expiry', subtitle: 'Workshop jobs, servicing and compliance documents.', collection: 'transportMaintenance',
    columns: [C('bus', 'Bus', 'strong'), C('type', 'Work / document'), C('garage', 'Garage / vendor'), C('date', 'Date'), C('cost', 'Cost', 'money'), C('status', 'Status', 'status')],
    searchKeys: ['bus', 'type', 'garage'], filterKey: 'status', statusKey: 'status', addLabel: 'Schedule maintenance',
    addFields: [F('bus', 'Bus', 'select', ['BUS-04', 'BUS-01', 'BUS-07', 'BUS-12', 'BUS-19']), F('type', 'Work type', 'text', undefined, { required: true }), F('garage', 'Garage / vendor'), F('date', 'Date', 'date', undefined, { required: true }), F('cost', 'Estimated cost (₹)', 'number', undefined, { default: 0 }), F('status', 'Status', 'select', ['Scheduled', 'In Workshop', 'Completed'])],
  },
  feeStructures: {
    title: 'Fee Structures', subtitle: 'Program and semester fee heads including transport and hostel.', collection: 'feeStructures',
    columns: [C('program', 'Program', 'strong'), C('semester', 'Semester'), C('tuition', 'Tuition', 'money'), C('transport', 'Transport', 'money'), C('hostel', 'Hostel', 'money'), C('total', 'Total', 'money'), C('status', 'Status', 'status')],
    searchKeys: ['program', 'semester'], statusKey: 'status', addLabel: 'Add fee structure',
    addFields: [F('program', 'Class', 'text', undefined, { required: true }), F('semester', 'Term', 'text', undefined, { required: true }), F('tuition', 'Tuition fee (₹)', 'number', undefined, { required: true }), F('transport', 'Transport fee (₹)', 'number', undefined, { default: 0 }), F('hostel', 'Hostel fee (₹)', 'number', undefined, { default: 0 }), F('total', 'Total (₹)', 'number', undefined, { required: true }), F('status', 'Status', 'select', ['Draft', 'Active', 'Archived'])],
  },
  studyMaterials: {
    title: 'Study Materials', subtitle: 'Notes, slides, lab manuals and recorded lectures.', collection: 'studyMaterials',
    columns: [C('title', 'Material', 'strong'), C('subject', 'Subject'), C('className', 'Class'), C('type', 'Type'), C('uploadedOn', 'Uploaded'), C('size', 'Size')],
    searchKeys: ['title', 'subject', 'className'], filterKey: 'className', filterLabel: 'Class', addLabel: 'Add material',
    addFields: [F('title', 'Title', 'text', undefined, { required: true }), F('subject', 'Subject', 'text', undefined, { required: true }), F('className', 'Class', 'select', CLASS_OPTS), F('type', 'Type', 'select', ['PDF', 'Video', 'Link', 'Slides']), F('uploadedOn', 'Uploaded on', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('size', 'File size', 'text', undefined, { default: '1.0 MB' })],
  },
  onlineTests: {
    title: 'Online Tests', subtitle: 'Scheduled quizzes and practice tests for your classes.', collection: 'onlineTests',
    columns: [C('title', 'Test', 'strong'), C('subject', 'Subject'), C('className', 'Class'), C('duration', 'Duration'), C('questions', 'Questions'), C('date', 'Date'), C('time', 'Time'), C('status', 'Status', 'status')],
    searchKeys: ['title', 'subject', 'className'], filterKey: 'className', filterLabel: 'Class', statusKey: 'status', addLabel: 'Create online test',
    addFields: [F('title', 'Test title', 'text', undefined, { required: true }), F('subject', 'Subject', 'text', undefined, { required: true }), F('className', 'Class', 'select', CLASS_OPTS), F('duration', 'Duration', 'text', undefined, { default: '20 min' }), F('questions', 'Number of questions', 'number', undefined, { default: 15 }), F('date', 'Date', 'date', undefined, { required: true }), F('time', 'Start time', 'text', undefined, { default: '04:00 PM' }), F('status', 'Status', 'select', ['Scheduled', 'Completed', 'Draft'])],
  },
  meetings: {
    title: 'Meeting Scheduling', subtitle: 'Parent-teacher meetings with mode, time and confirmation status.', collection: 'meetings',
    columns: [C('parent', 'Parent', 'strong'), C('child', 'Child'), C('teacher', 'Teacher'), C('date', 'Date'), C('time', 'Time'), C('mode', 'Mode'), C('status', 'Status', 'status')],
    searchKeys: ['parent', 'child', 'teacher', 'mode'], filterKey: 'status', statusKey: 'status', addLabel: 'Schedule meeting',
    addFields: [F('parent', 'Parent', 'text', undefined, { required: true }), F('child', 'Child', 'text'), F('teacher', 'Teacher', 'text'), F('date', 'Date', 'date', undefined, { required: true }), F('time', 'Time', 'select', ['09:30 AM', '10:30 AM', '11:15 AM', '02:00 PM', '03:00 PM']), F('mode', 'Mode', 'select', ['In person', 'Video call', 'Phone call']), F('status', 'Status', 'select', ['Requested', 'Confirmed', 'Completed', 'Cancelled'])],
  },
  helpdesk: {
    title: 'Helpdesk', subtitle: 'Raise and track campus support requests.', collection: 'helpdesk',
    columns: [C('subject', 'Request', 'strong'), C('category', 'Category'), C('raisedBy', 'Raised by'), C('date', 'Date'), C('priority', 'Priority', 'status'), C('status', 'Status', 'status')],
    searchKeys: ['subject', 'category', 'raisedBy'], filterKey: 'status', statusKey: 'status', addLabel: 'New request',
    addFields: [F('subject', 'Subject', 'text', undefined, { required: true }), F('category', 'Category', 'select', ['Transport', 'Examination', 'Hostel', 'Accounts', 'Library', 'Academics', 'IT']), F('raisedBy', 'Raised by', 'text'), F('date', 'Date', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('priority', 'Priority', 'select', ['Low', 'Medium', 'High']), F('status', 'Status', 'select', ['Open', 'In Progress', 'Resolved', 'Closed'])],
  },
  announcements: {
    title: 'Announcements', subtitle: 'School notices published to students, parents and staff.', collection: 'announcements',
    columns: [C('title', 'Announcement', 'strong'), C('audience', 'Audience'), C('date', 'Date'), C('status', 'Status', 'status')],
    searchKeys: ['title', 'audience', 'message'], filterKey: 'audience', filterLabel: 'Audience', statusKey: 'status', addLabel: 'New announcement',
    addFields: [F('title', 'Title', 'text', undefined, { required: true, placeholder: 'e.g. Mid-term exam schedule released' }), F('audience', 'Audience', 'select', ['All', 'Students', 'Parents', 'Faculty']), F('date', 'Date', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('message', 'Message', 'textarea', undefined, { placeholder: 'Short, clear notice for the selected audience' }), F('status', 'Status', 'select', ['Published', 'Draft'])],
  },
  expenses: {
    title: 'Expenses', subtitle: 'Institutional expenses across departments and operations.', collection: 'expenses',
    columns: [C('category', 'Category', 'strong'), C('description', 'Description'), C('date', 'Date'), C('amount', 'Amount', 'money'), C('status', 'Status', 'status')],
    searchKeys: ['category', 'description'], filterKey: 'category', filterLabel: 'Category', statusKey: 'status', addLabel: 'Record expense',
    addFields: [F('category', 'Category', 'select', ['Salaries & Wages', 'Transport', 'Lab & Consumables', 'Maintenance', 'Utilities', 'Events', 'IT & Software', 'Other']), F('description', 'Description', 'textarea', undefined, { required: true }), F('date', 'Date', 'date', undefined, { required: true, default: new Date().toISOString().slice(0, 10) }), F('amount', 'Amount (₹)', 'number', undefined, { required: true }), F('status', 'Status', 'select', ['Pending', 'Approved', 'Paid'])],
  },
  feeInvoices: {
    title: 'Invoice Management', subtitle: 'Student fee invoices, due dates and payment status.', collection: 'feeInvoices',
    columns: [C('invoiceNo', 'Invoice', 'mono'), C('studentName', 'Student', 'strong'), C('program', 'Program'), C('amount', 'Amount', 'money'), C('issued', 'Issued'), C('due', 'Due'), C('status', 'Status', 'status')],
    searchKeys: ['invoiceNo', 'studentName', 'program'], filterKey: 'status', statusKey: 'status', addLabel: 'Create invoice',
    addFields: [F('invoiceNo', 'Invoice number', 'text', undefined, { required: true, default: 'FEE/26-27/2846' }), F('studentName', 'Student name', 'text', undefined, { required: true }), F('program', 'Program & semester', 'text', undefined, { required: true }), F('amount', 'Amount (₹)', 'number', undefined, { required: true }), F('issued', 'Issued on', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('due', 'Due date', 'date', undefined, { required: true }), F('status', 'Status', 'select', ['Pending', 'Paid', 'Overdue'])],
  },
  studentLeaves: {
    title: 'Leave Requests', subtitle: 'Planned absences for your children. Approved transport leave prevents false absence alerts.', collection: 'studentLeaves',
    columns: [C('childName', 'Child', 'strong'), C('from', 'From'), C('to', 'To'), C('reason', 'Reason'), C('reportedOn', 'Reported'), C('status', 'Status', 'status')],
    searchKeys: ['childName', 'reason'], filterKey: 'status', statusKey: 'status', addLabel: 'New leave request',
    addFields: [F('childName', 'Child', 'text', undefined, { required: true }), F('from', 'From date', 'date', undefined, { required: true }), F('to', 'To date', 'date', undefined, { required: true }), F('reason', 'Reason', 'textarea', undefined, { required: true }), F('reportedOn', 'Reported on', 'date', undefined, { default: new Date().toISOString().slice(0, 10) }), F('status', 'Status', 'select', ['Pending', 'Approved', 'Rejected'])],
  },
  studentsRoster: {
    title: 'My Students', subtitle: 'Students in your authorised classes.', collection: '@students',
    columns: [C('name', 'Student', 'strong'), C('id', 'Student ID', 'mono'), C('className', 'Class'), C('department', 'Department'), C('parentName', 'Parent / guardian'), C('parentPhone', 'Parent phone', 'mono'), C('attendance', 'Attendance'), C('cgpa', 'CGPA'), C('backlogs', 'Backlogs'), C('risk', 'Risk', 'status')],
    searchKeys: ['name', 'id', 'className', 'department', 'parentName', 'parentPhone'], filterKey: 'className', filterLabel: 'Class', hideAdd: true, hideEdit: true,
  },
  studentsAll: {
    title: 'Student Directory', subtitle: 'All students in this school with class, attendance, fee position and risk.', collection: '@students',
    columns: [C('name', 'Student', 'strong'), C('id', 'Student ID', 'mono'), C('className', 'Class'), C('attendance', 'Attendance'), C('feePaid', 'Paid', 'money'), C('feeTotal', 'Total fee', 'money'), C('risk', 'Risk', 'status')],
    searchKeys: ['name', 'id', 'className'], filterKey: 'className', filterLabel: 'Class', hideAdd: true, hideEdit: true,
  },
  // ---- Platform (super admin) ----
  platformPayments: {
    title: 'Payment Management', subtitle: 'Subscription payments collected from schools through Razorpay.', collection: 'platformPayments',
    columns: [C('school', 'School', 'strong'), C('invoice', 'Invoice', 'mono'), C('amount', 'Amount', 'money'), C('method', 'Method'), C('gateway', 'Gateway'), C('date', 'Date'), C('status', 'Status', 'status')],
    searchKeys: ['school', 'invoice', 'method', 'gateway'], filterKey: 'status', statusKey: 'status', hideAdd: true, hideEdit: true,
  },
  invoices: {
    title: 'Invoice Management', subtitle: 'Subscription invoices issued to schools.', collection: 'invoices',
    columns: [C('invoiceNo', 'Invoice', 'mono'), C('school', 'School', 'strong'), C('plan', 'Plan'), C('amount', 'Amount', 'money'), C('issued', 'Issued'), C('due', 'Due'), C('status', 'Status', 'status')],
    searchKeys: ['invoiceNo', 'school', 'plan'], filterKey: 'status', statusKey: 'status', hideAdd: true,
  },
  tickets: {
    title: 'Support Tickets', subtitle: 'Institution-raised support requests and their resolution status.', collection: 'tickets',
    columns: [C('ticketNo', 'Ticket', 'mono'), C('school', 'School', 'strong'), C('subject', 'Subject'), C('category', 'Category'), C('priority', 'Priority', 'status'), C('assignedTo', 'Owner'), C('updated', 'Updated'), C('status', 'Status', 'status')],
    searchKeys: ['ticketNo', 'school', 'subject', 'assignedTo'], filterKey: 'status', statusKey: 'status', hideAdd: true,
  },
  features: {
    title: 'Feature Access Management', subtitle: 'Plan entitlements, rollout percentages and beta flags per module.', collection: 'featureFlags',
    columns: [C('feature', 'Feature', 'strong'), C('key', 'Flag key', 'mono'), C('plans', 'Plan / add-on'), C('rollout', 'Rollout'), C('status', 'Status', 'status')],
    searchKeys: ['feature', 'key', 'plans'], filterKey: 'status', statusKey: 'status', hideAdd: true, hideEdit: true,
  },
  roles: {
    title: 'Roles & Permissions', subtitle: 'System roles, their data scope and effective permissions.', collection: 'roles',
    columns: [C('role', 'Role', 'strong'), C('scope', 'Data scope'), C('users', 'Users'), C('permissions', 'Permissions'), C('status', 'Type', 'status')],
    searchKeys: ['role', 'scope', 'permissions'], hideAdd: true, hideEdit: true,
  },
  auditLogsPlatform: {
    title: 'Audit Logs', subtitle: 'Immutable trail of administrative and system actions on the platform.', collection: 'auditLogsPlatform',
    columns: [C('time', 'Time', 'mono'), C('actor', 'Actor', 'strong'), C('action', 'Action'), C('target', 'Target'), C('ip', 'Source', 'mono')],
    searchKeys: ['actor', 'action', 'target', 'ip'], hideAdd: true, hideEdit: true,
  },
  security: {
    title: 'Security Monitoring', subtitle: 'Authentication anomalies, rate limits, webhook checks and API usage.', collection: 'securityEvents',
    columns: [C('time', 'Time', 'mono'), C('event', 'Event', 'strong'), C('actor', 'Actor / source'), C('tenant', 'Tenant'), C('severity', 'Severity', 'status'), C('status', 'Resolution')],
    searchKeys: ['event', 'actor', 'tenant', 'status'], filterKey: 'severity', filterLabel: 'Severity', hideAdd: true, hideEdit: true,
  },
  api: {
    title: 'API Management', subtitle: 'API keys for mobile apps and partner integrations, with scopes and last use.', collection: 'apiKeys',
    columns: [C('name', 'Key name', 'strong'), C('keyPreview', 'Key', 'mono'), C('scope', 'Scopes'), C('created', 'Created'), C('lastUsed', 'Last used'), C('status', 'Status', 'status')],
    searchKeys: ['name', 'scope', 'keyPreview'], filterKey: 'status', statusKey: 'status', hideAdd: true,
  },
  backups: {
    title: 'Backup Monitoring', subtitle: 'Nightly logical snapshots and continuous WAL archiving.', collection: 'backups',
    columns: [C('snapshot', 'Snapshot', 'mono'), C('scope', 'Scope'), C('size', 'Size'), C('duration', 'Duration'), C('region', 'Region', 'mono'), C('status', 'Status', 'status')],
    searchKeys: ['snapshot', 'scope', 'region'], hideAdd: true, hideEdit: true,
  },
  platformReports: {
    title: 'Platform Reports', subtitle: 'Board-ready reports on revenue, retention, adoption and tenant health.', collection: 'platformReports',
    columns: [C('report', 'Report', 'strong'), C('period', 'Period'), C('generated', 'Generated'), C('format', 'Format'), C('status', 'Status', 'status')],
    searchKeys: ['report', 'period'], hideAdd: true, hideEdit: true,
  },
};

function toGenericRows(source: GenericRecord[], cols: number) {
  return source;
}

export function GenericModule({ module, onlyClasses, onlyField, hideAdd: hideAddProp, titleOverride }: { module: string; onlyClasses?: string[]; onlyField?: { key: string; values: string[] }; hideAdd?: boolean; titleOverride?: string }) {
  const cfg = configs[module];
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addGeneric, updateGeneric, removeGeneric, addTeacher, updateTeacher, addDepartment, updateDepartment, addCustomColumn, toast } = store;
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<GenericRecord | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [colOpen, setColOpen] = useState(false);
  const [colLabel, setColLabel] = useState('');
  const [colType, setColType] = useState<'text' | 'number'>('text');
  const [colError, setColError] = useState('');

  useEffect(() => {
    setLoading(true);
    setSearch(''); setFilter('all'); setPage(1); setSort(null); setSelected(null);
    const t = setTimeout(() => setLoading(false), 260);
    return () => clearTimeout(t);
  }, [module]);

  const allRows: GenericRecord[] = useMemo(() => {
    if (!cfg) return [];
    if (cfg.collection === '@students') {
      return store.students.filter((s) => s.tenantId === user.tenantId).map((s) => ({ ...s, tenantId: s.tenantId })) as unknown as GenericRecord[];
    }
    if (cfg.collection === '@faculty') {
      return store.teachers.filter((t) => t.tenantId === user.tenantId).map((t) => ({ ...t, subjects: t.subjects.join(', '), classes: t.classes.join(', ') })) as unknown as GenericRecord[];
    }
    if (cfg.collection === '@departments') {
      return store.departments.filter((d) => d.tenantId === user.tenantId) as unknown as GenericRecord[];
    }
    if (cfg.collection === '@parents') {
      return store.users.filter((u) => u.role === 'parent' && u.tenantId === user.tenantId).map((u) => {
        const children = store.students.filter((s) => s.tenantId === user.tenantId && u.childIds?.includes(s.id));
        return {
          id: u.id, name: u.name, phone: u.phone ?? '—', email: u.email, occupation: u.title ?? 'Parent / guardian',
          child: children.map((c) => c.name).join(', ') || '—',
          className: Array.from(new Set(children.map((c) => c.className))).join(', ') || '—',
        } as unknown as GenericRecord;
      });
    }
    return (store.generic[cfg.collection] ?? []).filter((r) => r.tenantId === user.tenantId);
  }, [cfg, store.generic, store.students, store.teachers, store.departments, store.users, user.tenantId]);

  const customCols = useMemo(() => (store.customColumns ?? []).filter((c) => c.tenantId === user.tenantId && c.module === module), [store.customColumns, user.tenantId, module]);
  const dynamicClassOpts = useMemo(() => tenantClassOptions(store.generic.classes ?? [], user.tenantId), [store.generic.classes, user.tenantId]);

  const rows = useMemo(() => {
    if (!cfg) return [];
    let list = allRows;
    if (onlyClasses?.length) list = list.filter((r) => !r.className || onlyClasses.includes(String(r.className)));
    if (onlyField) list = list.filter((r) => onlyField.values.includes(String(r[onlyField.key] ?? '')));
    if (search.trim()) {
      const q = search.toLowerCase();
      const keys = [...cfg.searchKeys, ...customCols.map((c) => c.key)];
      list = list.filter((r) => keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)));
    }
    if (filter !== 'all' && cfg.filterKey) list = list.filter((r) => String(r[cfg.filterKey!]) === filter);
    if (sort) {
      list = [...list].sort((a, b) => {
        const av = a[sort.key]; const bv = b[sort.key];
        const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''));
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [allRows, cfg, customCols, onlyClasses, onlyField, search, filter, sort]);

  const options = useMemo(() => {
    if (!cfg?.filterKey) return [];
    return Array.from(new Set(allRows.map((r) => String(r[cfg.filterKey!] ?? '')).filter(Boolean))).sort();
  }, [allRows, cfg]);

  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = rows.slice((Math.min(page, pages) - 1) * pageSize, Math.min(page, pages) * pageSize);
  const statusValues = rows.map((r) => String(r[cfg?.statusKey ?? 'status'] ?? '').toLowerCase());
  const attention = statusValues.filter((v) => ATTN.includes(v)).length;
  const moneyCol = cfg?.columns.find((c) => c.kind === 'money');
  const moneyTotal = moneyCol ? rows.reduce((sum, r) => sum + Number(r[moneyCol.key] ?? 0), 0) : null;

  if (!cfg) {
    return <EmptyState title="Module not configured" description="This module has no configuration yet." />;
  }

  const columns: Column[] = [...cfg.columns, ...customCols.map((c) => ({ key: c.key, label: c.label }))];
  const customFields: Field[] = customCols.map((c) => ({ key: c.key, label: c.label, type: c.type }));
  const resolvedAddFields: Field[] = (cfg.addFields ?? []).map((f) =>
    f.type === 'select' && f.options === CLASS_OPTS ? { ...f, options: dynamicClassOpts } : f,
  );
  const allAddFields: Field[] = [...resolvedAddFields, ...customFields];

  const attentionLabel = cfg.collection === 'leaveRequests' || module === 'attendance' ? 'Awaiting action' : 'Needs attention';

  const openAdd = () => {
    const initial: Record<string, string> = {};
    allAddFields.forEach((f) => { initial[f.key] = f.default !== undefined ? String(f.default) : f.type === 'select' ? f.options?.[0] ?? '' : ''; });
    setForm(initial); setError(''); setAddOpen(true);
  };

  const submitAdd = (e: FormEvent) => {
    e.preventDefault();
    const missing = allAddFields.filter((f) => f.required && !form[f.key]?.trim());
    if (missing.length) { setError(`Please fill: ${missing.map((m) => m.label).join(', ')}.`); return; }
        const payload: Record<string, string | number | boolean | undefined> = {};
    allAddFields.forEach((f) => { const raw = form[f.key] ?? ''; payload[f.key] = f.type === 'number' ? Number(raw || 0) : raw; });
    const emailKey = cfg.collection === '@faculty' ? 'email' : cfg.collection === '@departments' ? 'hodEmail' : '';
    const emailValue = emailKey ? String(payload[emailKey] ?? '').trim().toLowerCase() : '';
    if (emailValue && store.users.some((u) => u.email.toLowerCase() === emailValue)) {
      setError(`The email ${emailValue} is already used by another account. Use a different email.`); return;
    }
    let note = `${cfg.title}: the new record is saved in the demo workspace.`;
    if (cfg.collection === '@faculty') {
      const res = addTeacher(payload);
      if (!res.ok) { setError(res.message ?? 'Could not add faculty.'); return; }
      note = `Login created: ${res.loginEmail} · password ${res.loginPassword}. Classes: ${res.teacher.classes.join(', ') || 'none'}.`;
    } else if (cfg.collection === '@departments') {
      const res = addDepartment(payload);
      note = res.hodLogin
        ? `Department ${res.code} saved. HOD login: ${res.hodLogin.email} · password ${res.hodLogin.password}.`
        : `Department ${res.code} saved. No HOD login was created because no HOD name was given.`;
    } else {
      addGeneric(cfg.collection, payload);
    }
    setAddOpen(false);
    toast('Record added', 'success', note);
  };

  const submitColumn = () => {
    const label = colLabel.trim();
    if (!label) { setColError('Enter a column name.'); return; }
    if (columns.some((c) => c.label.toLowerCase() === label.toLowerCase())) { setColError('A column with this name already exists.'); return; }
    addCustomColumn({ tenantId: user.tenantId, module, label, type: colType });
    toast('Column added', 'success', `“${label}” was added. The visible column count is now ${customCols.length + 1}.`);
    setColOpen(false);
  };

  const openDetail = (row: GenericRecord) => {
    setSelected(row); setEditing(false); setConfirmDelete(false); setError('');
    const vals: Record<string, string> = {};
    allAddFields.forEach((f) => { vals[f.key] = String(row[f.key] ?? ''); });
    setEditValues(vals);
  };

  const refreshSelected = (id: string) => {
    const fresh = useERP.getState();
    let updated: GenericRecord | undefined;
    if (cfg.collection === '@faculty') updated = fresh.teachers.map((t) => ({ ...t, subjects: t.subjects.join(', '), classes: t.classes.join(', ') })).find((x) => x.id === id) as unknown as GenericRecord | undefined;
    else if (cfg.collection === '@departments') updated = fresh.departments.find((x) => x.id === id) as unknown as GenericRecord | undefined;
    else if (cfg.collection === '@parents') updated = fresh.users.find((u) => u.id === id) as unknown as GenericRecord | undefined;
    setSelected(updated ?? null);
  };

  const setStatus = (status: string) => {
    if (!selected) return;
    if (cfg.collection.startsWith('@')) return;
    updateGeneric(cfg.collection, selected.id, { [cfg.statusKey ?? 'status']: status });
    setSelected({ ...selected, [cfg.statusKey ?? 'status']: status });
    toast('Status updated', 'success', `${String(selected[cfg.columns[0].key] ?? 'Record')} is now marked ${status}.`);
  };

  const saveEdit = () => {
    if (!selected) return;
    const payload: Record<string, string | number | boolean | undefined> = {};
    allAddFields.forEach((f) => { const raw = editValues[f.key] ?? ''; payload[f.key] = f.type === 'number' ? Number(raw || 0) : raw; });
    if (cfg.collection === '@faculty') {
      const res = updateTeacher(selected.id, payload);
      if (!res.ok) { setError(res.message); return; }
      setError(''); setEditing(false); refreshSelected(selected.id); toast('Changes saved', 'success', res.message); return;
    }
    if (cfg.collection === '@departments') {
      const res = updateDepartment(selected.id, payload);
      if (!res.ok) { setError(res.message); return; }
      setError(''); setEditing(false); refreshSelected(selected.id); toast('Changes saved', 'success', res.message); return;
    }
    if (cfg.collection.startsWith('@')) return;
    updateGeneric(cfg.collection, selected.id, payload);
    setSelected({ ...selected, ...payload });
    setEditing(false);
    toast('Changes saved', 'success', 'The record was updated.');
  };

  const doDelete = () => {
    if (!selected || cfg.collection.startsWith('@')) return;
    removeGeneric(cfg.collection, selected.id);
    setSelected(null);
    toast('Record deleted', 'info', 'The record was removed from the demo workspace.');
  };

  const statusCol = cfg.columns.find((c) => c.kind === 'status');
  const statusField = cfg.addFields?.find((f) => f.key === (cfg.statusKey ?? 'status'));
  const currentStatus = selected ? String(selected[cfg.statusKey ?? 'status'] ?? '') : '';
  const statusChoices = cfg.statusOptions ?? statusField?.options ?? [];

  const renderCell = (row: GenericRecord, col: Column, idx: number) => {
    const v = row[col.key];
    if (col.kind === 'status') return <StatusPill status={String(v ?? '—')} />;
    if (col.kind === 'money') return <span className="tabular-nums">{v === undefined || v === '' ? '—' : inr(Number(v))}</span>;
    if (col.kind === 'chips') return <span className="flex flex-wrap gap-1">{(String(v ?? '').split(',').filter(Boolean)).slice(0, 3).map((s) => <span key={s} className="rounded-md bg-canvas px-1.5 py-0.5 text-[10.5px] font-medium text-ink/70 ring-1 ring-line">{s.trim()}</span>)}</span>;
    if (col.kind === 'mono') return <span className="font-mono text-[12px] text-muted">{String(v ?? '—')}</span>;
    if (col.kind === 'progress' || (col.key === 'attendance' && typeof v === 'number') || (col.key === 'placementRate' && typeof v === 'number') || (col.key === 'percentage' && typeof v === 'number')) {
      const n = Number(v ?? 0);
      return <span className="flex min-w-[92px] items-center gap-2"><Progress value={n} tone={n >= 85 ? 'brand' : n >= 75 ? 'amber' : 'red'} className="w-12" /><span className="tabular-nums text-[12px] font-semibold">{n}%</span></span>;
    }
    if (idx === 0) return <span className={cn('font-semibold text-ink', col.kind === 'muted' && 'text-muted')}>{String(v ?? '—')}</span>;
    if (col.key === 'submitted' && row.total !== undefined) return <span className="tabular-nums">{String(v)} <span className="text-muted">/ {String(row.total)}</span></span>;
    return <span className={col.kind === 'muted' ? 'text-muted' : undefined}>{String(v ?? '—')}</span>;
  };

  const exportRows = () => downloadCSV(`${user.tenantId}-${module}.csv`, rows.map((r) => Object.fromEntries(columns.map((c) => [c.label, r[c.key] ?? '']))));

  return (
    <div>
      <PageHeader
        eyebrow={user.role === 'superadmin' ? 'Platform operations' : cfg.collection.startsWith('@') ? 'Live workspace data' : 'Module'}
        title={titleOverride ?? cfg.title} subtitle={cfg.subtitle}
        actions={
          <>
            <Button variant="secondary" size="md" onClick={exportRows} disabled={!rows.length}><Download className="h-4 w-4" />Export CSV</Button>
            {(user.role === 'admin' || user.role === 'superadmin') && <Button variant="secondary" size="md" onClick={() => { setColLabel(''); setColType('text'); setColError(''); setColOpen(true); }}><Plus className="h-4 w-4" />Add column</Button>}
            {!cfg.hideAdd && !hideAddProp && cfg.addFields && <Button onClick={openAdd}><Plus className="h-4 w-4" />{cfg.addLabel ?? `Add ${cfg.title.split(' ')[0].toLowerCase()}`}</Button>}
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Total records</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{num(rows.length)}</div><div className="mt-0.5 text-[11.5px] text-muted">{allRows.length !== rows.length ? `${allRows.length - rows.length} hidden by your role or filters` : 'In your authorised scope'}</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{attentionLabel}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', attention > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-ink')}>{attention}</div><div className="mt-0.5 text-[11.5px] text-muted">{attention > 0 ? 'Open the row to take action' : 'Nothing pending right now'}</div></Card>
        {moneyTotal !== null ? (
          <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{moneyCol?.label} · total</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{inr(moneyTotal, true)}</div><div className="mt-0.5 text-[11.5px] text-muted">Across the current filtered view</div></Card>
        ) : (
          <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Visible columns</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{customCols.length}</div><div className="mt-0.5 text-[11.5px] text-muted">{customCols.length ? 'Columns added by your admin' : 'No admin-added columns yet'}</div></Card>
        )}
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Data scope</div><div className="mt-2 flex flex-wrap gap-1.5">{onlyClasses?.length ? onlyClasses.map((c) => <Badge key={c} tone="green">{c}</Badge>) : <Badge tone="green">{user.role === 'superadmin' ? 'Platform-wide' : 'Own school only'}</Badge>}{onlyField && <Badge tone="blue">{onlyField.values.join(', ')}</Badge>}</div><div className="mt-1.5 text-[11.5px] text-muted">Tenant-scoped and permission-filtered</div></Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={`Search ${cfg.title.toLowerCase()}…`} />
          {cfg.filterKey && (
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted" />
              <Select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} className="w-full min-w-[150px] sm:w-[180px]" aria-label={cfg.filterLabel ?? 'Filter'}>
                <option value="all">All {cfg.filterLabel === 'Class' ? 'classes' : (cfg.filterLabel ?? 'values').toLowerCase()}s</option>
                {options.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            </div>
          )}
          {(search || filter !== 'all') && <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setFilter('all'); setPage(1); }}><X className="h-3.5 w-3.5" />Clear</Button>}
        </div>

        {loading ? <TableSkeleton rows={6} cols={Math.min(columns.length, 6)} /> : current.length === 0 ? (
          <EmptyState
            title={allRows.length === 0 ? 'No records yet' : 'No matching records'}
            description={allRows.length === 0 ? 'Add the first record to see it here. Every entry is saved in the demo workspace and scoped to this school.' : 'Try a different search term or clear the filters to see all records in your scope.'}
            action={allRows.length === 0 && !cfg.hideAdd && cfg.addFields ? <Button onClick={openAdd}><Plus className="h-4 w-4" />{cfg.addLabel ?? 'Add record'}</Button> : <Button variant="secondary" onClick={() => { setSearch(''); setFilter('all'); }}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="table-head">
                    {columns.map((col) => (
                      <th key={col.key} className="whitespace-nowrap border-b border-line px-4 py-3">
                        <button onClick={() => setSort((s) => s?.key === col.key ? { key: col.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: col.key, dir: 'asc' })} className="inline-flex items-center gap-1 uppercase transition hover:text-ink">
                          {col.label}<ArrowDownUp className={cn('h-3 w-3', sort?.key === col.key ? 'text-brand-600' : 'opacity-30')} />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {current.map((row) => (
                    <tr key={row.id} onClick={() => openDetail(row)} className="cursor-pointer border-b border-line/70 transition-colors last:border-0 hover:bg-canvas/70">
                      {columns.map((col, idx) => <td key={col.key} className="whitespace-nowrap px-4 py-3 text-[13px] text-ink/75">{renderCell(row, col, idx)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
              <div className="text-[12px] text-muted">Showing <span className="font-semibold text-ink">{rows.length ? (Math.min(page, pages) - 1) * pageSize + 1 : 0}–{Math.min(Math.min(page, pages) * pageSize, rows.length)}</span> of {rows.length}</div>
              <div className="flex items-center gap-1">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                {Array.from({ length: pages }).slice(0, 5).map((_, i) => <button key={i} onClick={() => setPage(i + 1)} className={cn('h-8 min-w-8 rounded-lg px-2 text-[12px] font-semibold transition', Math.min(page, pages) === i + 1 ? 'bg-ink text-canvas' : 'text-muted hover:bg-canvas')}>{i + 1}</button>)}
                {pages > 5 && <span className="px-1 text-muted">…</span>}
                <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Add modal */}
      <Drawer open={addOpen} onClose={() => setAddOpen(false)} title={cfg.addLabel ?? 'Add record'} description="Saved to this school's workspace only." width="max-w-xl"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" form="generic-add-form">Save record</Button></>}
      >
        <form id="generic-add-form" onSubmit={submitAdd} className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            {allAddFields.map((f) => (
              <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <label className="label" htmlFor={`add-${f.key}`}>{f.label}{f.required && <span className="ml-0.5 text-rose-500">*</span>}</label>
                {f.type === 'select' ? (
                  <Select id={`add-${f.key}`} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}>{(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}</Select>
                ) : f.type === 'textarea' ? (
                  <Textarea id={`add-${f.key}`} rows={3} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.placeholder} />
                ) : (
                  <input id={`add-${f.key}`} type={f.type ?? 'text'} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.placeholder} className="field" />
                )}
              </div>
            ))}
          </div>
        </form>
      </Drawer>

      {/* Detail drawer */}
      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected ? String(selected[columns[0].key] ?? 'Record details') : ''} description={selected ? `${cfg.title} · record ${selected.id}` : ''} width="max-w-xl"
        footer={selected && (
          <>
            {!cfg.hideEdit && cfg.addFields && (cfg.collection.startsWith('@') ? (
              !['@faculty', '@departments'].includes(cfg.collection) ? null : editing ? (
                <><Button variant="secondary" onClick={() => { setEditing(false); setError(''); }}>Cancel edit</Button><Button onClick={saveEdit}>Save changes</Button></>
              ) : (
                <Button variant="secondary" onClick={() => { setError(''); setEditing(true); }}>Edit fields</Button>
              )
            ) : (
              confirmDelete ? (
                <><Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="danger" onClick={doDelete}>Confirm delete</Button></>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="mr-auto text-rose-600 hover:bg-rose-50 dark:text-rose-300">Delete</Button>
                  {editing ? <><Button variant="secondary" onClick={() => { setEditing(false); setError(''); }}>Cancel edit</Button><Button onClick={saveEdit}>Save changes</Button></> : <Button variant="secondary" onClick={() => setEditing(true)}>Edit fields</Button>}
                </>
              )
            ))}
          </>
        )}
      >
        {selected && (
          <div className="space-y-5">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
            {editing && cfg.addFields ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {allAddFields.map((f) => (
                  <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                    <label className="label">{f.label}</label>
                    {f.type === 'select' ? (
                      <Select value={editValues[f.key] ?? ''} onChange={(e) => setEditValues({ ...editValues, [f.key]: e.target.value })}><option value="">—</option>{(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}</Select>
                    ) : f.type === 'textarea' ? (
                      <Textarea rows={3} value={editValues[f.key] ?? ''} onChange={(e) => setEditValues({ ...editValues, [f.key]: e.target.value })} />
                    ) : (
                      <input type={f.type ?? 'text'} value={editValues[f.key] ?? ''} onChange={(e) => setEditValues({ ...editValues, [f.key]: e.target.value })} className="field" />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-line bg-elevated p-4">
                  <div className="mb-3 flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-muted">Record summary</span><StatusPill status={statusCol ? String(selected[statusCol.key] ?? '—') : cfg.collection.startsWith('@') && selected.risk ? String(selected.risk) : 'Active'} /></div>
                  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {allAddFields.map((f) => (
                      <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                        <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{f.label}</dt>
                        <dd className="mt-0.5 text-[13px] font-medium text-ink">{selected[f.key] === '' || selected[f.key] === undefined ? '—' : f.type === 'number' && /amount|pay|cost|tuition|total|hostel|transport|fee/i.test(f.key) ? inr(Number(selected[f.key])) : String(selected[f.key])}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {statusChoices.length > 0 && !cfg.collection.startsWith('@') && (
                  <div className="rounded-2xl border border-line bg-surface p-4">
                    <div className="text-[12.5px] font-bold text-ink">{cfg.approvals ? 'Approval action' : 'Change status'}</div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{cfg.approvals ? 'This action is recorded against your account in the audit trail.' : 'The new status is saved immediately for this record.'}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {cfg.approvals ? (
                        <>
                          <Button size="sm" onClick={() => setStatus(cfg.approvals!.approve)} disabled={currentStatus === cfg.approvals.approve}>{cfg.approvals.approve === 'Approved' ? 'Approve request' : `Mark ${cfg.approvals.approve.toLowerCase()}`}</Button>
                          <Button size="sm" variant="secondary" onClick={() => setStatus(cfg.approvals!.reject)} disabled={currentStatus === cfg.approvals.reject}>{cfg.approvals.reject === 'Rejected' ? 'Reject request' : `Move to ${cfg.approvals.reject.toLowerCase()}`}</Button>
                          {currentStatus !== 'Pending' && currentStatus !== cfg.approvals.reject && <span className="self-center text-[11.5px] text-muted">Current: {currentStatus}</span>}
                        </>
                      ) : (
                        <>
                          {statusChoices.map((s) => <Button key={s} size="sm" variant={s === currentStatus ? 'primary' : 'secondary'} onClick={() => setStatus(s)}>{s}</Button>)}
                        </>
                      )}
                    </div>
                    {currentStatus && cfg.approvals && <div className="mt-2 text-[11.5px] text-muted">Current status: <span className="font-semibold text-ink">{currentStatus}</span></div>}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Drawer>

      {/* Add column modal */}
      <Modal open={colOpen} onClose={() => setColOpen(false)} title="Add a column" description={`Add a custom column to ${cfg.title}. It is visible only to this school.`} size="md"
        footer={<><Button variant="secondary" onClick={() => setColOpen(false)}>Cancel</Button><Button onClick={submitColumn}><Plus className="h-4 w-4" />Add column</Button></>}
      >
        <div className="space-y-4">
          {colError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{colError}</div>}
          <div><label className="label" htmlFor="custom-column-label">Column name</label><input id="custom-column-label" className="field" value={colLabel} onChange={(e) => setColLabel(e.target.value)} placeholder="e.g. NAAC grade" /></div>
          <div><label className="label" htmlFor="custom-column-type">Column type</label><Select id="custom-column-type" value={colType} onChange={(e) => setColType(e.target.value as 'text' | 'number')}><option value="text">Text</option><option value="number">Number</option></Select></div>
          <p className="text-[11.5px] leading-relaxed text-muted">Default columns are not counted. The visible column count goes up by 1 for each column your admin adds.</p>
        </div>
      </Modal>
    </div>
  );
}

export function moduleTitle(module: string) {
  return configs[module]?.title ?? module;
}
