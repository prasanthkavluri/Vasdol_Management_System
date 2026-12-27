import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, ArrowRight, BadgeCheck, BusFront, CalendarDays, CheckCircle2, CreditCard, Download, FileText, Fuel, GraduationCap,
  IndianRupee, Layers, MapPin, Plus, Printer, Route as RouteIcon, Search, ShieldAlert, ShieldCheck, Sparkles, Trash2, TrendingDown, TrendingUp, Upload,
  UserPlus, Users, Wallet, Wrench,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { BusMap } from '../../components/BusMap';
import { StudentIDCard } from '../../components/StudentIDCard';
import { Badge, Button, Callout, Card, Drawer, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill, Textarea } from '../../components/ui';
import { CHART_COLORS, clock12, cn, downloadCSV, fmtDate, inr, num, pct, timeAgo } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useTenant } from '../../store/erp';
import { SCHOOL_CLASS_NAMES, classLabel, classSectionOptions, classStage, tenantClassOptions } from '../../lib/school';
import type { Student, TransportAttendance } from '../../types';

/* ------------------------------ Admin Dashboard ---------------------------- */
export function AdminOverview() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const { tenantStudents, tenantTeachers, tenantDepartments, tenantFees, tenantAudit, tenantScans, activeTrip, latestTrip, tenantAttendance, tenantBuses, tenantRoutes } = useTenant(user.tenantId);
  const store = useERP();
  const exams = (store.generic.examSchedule ?? []).filter((e) => e.tenantId === user.tenantId && e.status === 'Scheduled');
  const admissions = (store.generic.admissions ?? []).filter((a) => a.tenantId === user.tenantId && a.status === 'Under Review');
  const leaves = (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId && l.status === 'Pending');
  const lowAttendance = tenantStudents.filter((s) => s.attendance < 75);
  const dueStudents = tenantStudents.filter((s) => s.feeTotal - s.feePaid > 0);
  const route = tenantRoutes.find((r) => r.id === 'R4') ?? tenantRoutes[0];
  const bus = tenantBuses.find((b) => b.id === 'BUS-04') ?? tenantBuses.find((b) => b.id === route?.busId) ?? tenantBuses[0];
  const school = store.schools.find((c) => c.id === user.tenantId);
  const trip = activeTrip ?? latestTrip;
  const absentToday = trip ? tenantAttendance.filter((a) => a.tripId === trip.id && a.status === 'NOT_BOARDED') : [];
  const totalStudents = tenantDepartments.reduce((a, d) => a + d.students, 0) || tenantStudents.length;
  const totalFaculty = tenantDepartments.reduce((a, d) => a + d.faculty, 0) || tenantTeachers.length;
  const hasStudents = tenantStudents.length > 0;
  const avgAttendance = hasStudents ? Math.round(tenantStudents.reduce((a, s) => a + s.attendance, 0) / tenantStudents.length) : 0;
  const attendanceTrend = tenantDepartments.length
    ? tenantDepartments.map((d) => ({ month: d.code, value: d.attendance }))
    : hasStudents ? [{ month: 'Overall', value: avgAttendance }] : [];
  const feeDemand = tenantStudents.reduce((a, s) => a + s.feeTotal, 0);
  const feeCollected = tenantStudents.reduce((a, s) => a + s.feePaid, 0);
  const feePct = feeDemand ? Math.round((feeCollected / feeDemand) * 100) : 0;
  const feeByDept = Array.from(new Set(tenantStudents.map((s) => s.department))).map((dept) => {
    const list = tenantStudents.filter((s) => s.department === dept);
    const total = list.reduce((a, s) => a + s.feeTotal, 0);
    const paid = list.reduce((a, s) => a + s.feePaid, 0);
    return { dept, collected: total ? Math.round((paid / total) * 100) : 0 };
  });
  const placementDepts = tenantDepartments.filter((d) => d.placementRate > 0);
  const placementRate = placementDepts.length ? Math.round(placementDepts.reduce((a, d) => a + d.placementRate, 0) / placementDepts.length) : null;
  const recentAudit = tenantAudit.slice(0, 5);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      <PageHeader
        eyebrow={`${school?.name ?? 'Your school'} · ${fmtDate(new Date().toISOString())}`}
        title={`${greeting}, ${user.name}`}
        subtitle="Here is the institution at a glance: enrolment, attendance, fee collection, transport operations and items that need your decision."
        actions={<><Button variant="secondary" onClick={() => navigate('/app/admin/analytics')}><TrendingUp className="h-4 w-4" />Reports &amp; analytics</Button><Button onClick={() => navigate('/app/admin/transport')}><BusFront className="h-4 w-4" />Transport command</Button></>}
      />

      {absentToday.length > 0 && trip?.status === 'active' && (
        <Callout tone="red" title={`${absentToday.length} student did not board ${bus?.id ?? 'the school bus'} today`} action={<Button size="sm" variant="secondary" onClick={() => navigate('/app/admin/transport')}>Open transport command <ArrowRight className="h-3.5 w-3.5" /></Button>}>
          {absentToday.map((a) => tenantStudents.find((s) => s.id === a.studentId)?.name).filter(Boolean).join(', ')} missed the pickup window. Parent notifications were sent and the class teacher was alerted.
        </Callout>
      )}

      <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-4', absentToday.length > 0 && 'mt-5')}>
        {[
          { label: 'Total students', value: num(totalStudents), sub: `${tenantStudents.length} records in demo workspace`, icon: GraduationCap, trend: hasStudents ? 'Active enrolment' : 'No students yet' },
          { label: 'Faculty & staff', value: String(totalFaculty), sub: `${tenantTeachers.length} faculty profiles in demo`, icon: Users, trend: totalFaculty ? 'Active faculty' : 'No faculty yet' },
          { label: 'Fee collection · YTD', value: inr(feeCollected, true), sub: feeDemand ? `${feePct}% of ${inr(feeDemand, true)} demand` : 'No fee records yet', icon: IndianRupee, trend: feeDemand ? 'From student fee records' : 'Add students to collect fees', accent: true },
          { label: 'Placement rate · 2026', value: placementRate !== null ? `${placementRate}%` : '—', sub: placementDepts.length ? `${placementDepts.length} departments with placement data` : 'No placement data yet', icon: TrendingUp, trend: placementDepts.length ? 'From department records' : 'Add departments to track' },
        ].map((k) => (
          <Card key={k.label} className={cn('!p-4', k.accent && 'border-brand-600/25 bg-[#142B4A] text-white dark:border-brand-500/30')}>
            <div className="flex items-start justify-between"><div className={cn('text-[11.5px] font-semibold uppercase tracking-wider', k.accent ? 'text-white/45' : 'text-muted')}>{k.label}</div><k.icon className={cn('h-4 w-4', k.accent ? 'text-brand-300' : 'text-muted')} /></div>
            <div className="mt-1.5 font-display text-[27px] font-extrabold tracking-tight">{k.value}</div>
            <div className={cn('mt-0.5 text-[11.5px]', k.accent ? 'text-white/45' : 'text-muted')}>{k.sub}</div>
            <div className={cn('mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold', k.accent ? 'bg-brand-400/15 text-brand-200' : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300')}><TrendingUp className="h-3 w-3" />{k.trend}</div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex items-start justify-between"><div><h3 className="font-display text-[15px] font-bold">Attendance by department</h3><p className="mt-0.5 text-xs text-muted">{tenantDepartments.length ? 'Average attendance by department · current term' : 'Overall average attendance · current term'}</p></div><Badge tone="green">Target 85%</Badge></div>
          <div className="mt-4 h-[250px]">
            {attendanceTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No attendance data yet. Add students and departments to see attendance here.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={attendanceTrend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356AE6" stopOpacity={0.26} /><stop offset="100%" stopColor="#356AE6" stopOpacity={0.02} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Attendance']} />
                  <Area type="monotone" dataKey="value" stroke="#356AE6" strokeWidth={2.4} fill="url(#attFill)" activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <div className="flex items-start justify-between"><div><h3 className="font-display text-[15px] font-bold">Fee collection by department</h3><p className="mt-0.5 text-xs text-muted">Share of demand collected · institution snapshot</p></div><Wallet className="h-4 w-4 text-muted" /></div>
          <div className="mt-4 space-y-4">
            {feeByDept.length === 0 ? (
              <div className="flex h-[120px] items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No fee records yet. Add students to see collection by department.</div>
            ) : feeByDept.map((d) => <div key={d.dept}><div className="mb-1.5 flex items-center justify-between text-[12.5px]"><span className="font-semibold text-ink">{d.dept}</span><span className="font-bold tabular-nums">{d.collected}%</span></div><Progress value={d.collected} tone={d.collected >= 85 ? 'brand' : d.collected >= 78 ? 'blue' : 'amber'} className="!h-2" /></div>)}
          </div>
          <div className="mt-5 rounded-xl border border-line bg-elevated p-3.5">
            <div className="flex items-center justify-between"><div><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Outstanding in demo ledger</div><div className="mt-1 font-display text-[19px] font-extrabold">{inr(dueStudents.reduce((a, s) => a + (s.feeTotal - s.feePaid), 0), true)}</div><div className="text-[11px] text-muted">{dueStudents.length} of {tenantStudents.length} sampled students have a balance</div></div><Button size="sm" variant="secondary" onClick={() => navigate('/app/admin/fees')}>Collect</Button></div>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Department performance</h3><p className="mt-0.5 text-xs text-muted">Enrolment, attendance, results and placements by department</p></div><button onClick={() => navigate('/app/admin/departments')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Details</button></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Department</th><th className="border-b border-line px-5 py-3">Students</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">Avg CGPA</th><th className="border-b border-line px-5 py-3">Placement</th></tr></thead>
              <tbody>
                {tenantDepartments.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-[12.5px] text-muted">No departments yet. Add departments to see performance here.</td></tr> : tenantDepartments.map((d) => <tr key={d.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3.5"><div className="text-[12.5px] font-semibold text-ink">{d.name}</div><div className="font-mono text-[10.5px] text-muted">{d.code} · {d.faculty} faculty · HOD {d.hod}</div></td><td className="px-5 py-3.5 text-[12.5px] font-semibold tabular-nums">{num(d.students)}</td><td className="px-5 py-3.5"><div className="flex items-center gap-2"><Progress value={d.attendance} tone={d.attendance >= 85 ? 'brand' : 'amber'} className="w-16" /><span className="text-[12px] font-semibold tabular-nums">{d.attendance}%</span></div></td><td className="px-5 py-3.5 text-[12.5px] font-semibold tabular-nums">{d.avgCgpa.toFixed(1)}</td><td className="px-5 py-3.5">{d.placementRate ? <Badge tone={d.placementRate >= 85 ? 'green' : d.placementRate >= 75 ? 'amber' : 'gray'}>{d.placementRate}%</Badge> : <span className="text-[11.5px] text-muted">First year</span>}</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <div className="mb-3 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Live transport{bus ? ` · ${bus.id}` : ''}</h3><p className="mt-0.5 text-xs text-muted">{trip?.status === 'active' ? `Trip ${trip.id} · ${trip.simTime ? clock12(trip.simTime) : ''}` : 'No active trip right now'}</p></div><StatusPill status={trip?.status === 'active' ? 'On Trip' : trip?.status === 'completed' ? 'Completed' : 'Idle'} /></div>
            {route && bus ? (
              <BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[190px]" speed={0} etaMin={bus.etaMin} showLabels={false} />
            ) : (
              <div className="flex h-[190px] items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No bus or route is set up for this school yet. Add a bus and a route in Transport to see live tracking.</div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[['Boarded', tenantAttendance.filter((a) => a.tripId === trip?.id && ['BOARDED', 'DROPPED'].includes(a.status)).length], ['Not boarded', absentToday.length], ['Roster', tenantStudents.filter((s) => s.busId === bus?.id).length]].map(([k, v]) => <div key={String(k)} className="rounded-xl border border-line bg-elevated py-2.5"><div className="font-display text-[19px] font-extrabold">{v}</div><div className="text-[10.5px] font-medium text-muted">{k}</div></div>)}
            </div>
          </Card>
          <Card>
            <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Needs attention</h3><Badge tone={lowAttendance.length ? 'amber' : 'green'}>{lowAttendance.length + admissions.length + leaves.length + exams.slice(0, 1).length} items</Badge></div>
            <div className="space-y-2.5">
              {lowAttendance.length > 0 && <button onClick={() => navigate('/app/admin/students')} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left transition hover:border-amber-300 hover:bg-elevated"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><AlertTriangle className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{lowAttendance.length} students below 75% attendance</div><div className="mt-0.5 truncate text-[11.5px] text-muted">{lowAttendance.map((s) => s.name).join(', ')} · exam eligibility at risk</div></div><ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" /></button>}
              {dueStudents.length > 0 && <button onClick={() => navigate('/app/admin/fees')} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left transition hover:border-amber-300 hover:bg-elevated"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><IndianRupee className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{inr(dueStudents.reduce((a, s) => a + (s.feeTotal - s.feePaid), 0), true)} pending across {dueStudents.length} sampled students</div><div className="mt-0.5 text-[11.5px] text-muted">Fee due date: 28 Dec 2026 · send reminders from Fee Collection</div></div><ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" /></button>}
              {admissions.length > 0 && <button onClick={() => navigate('/app/admin/admissions')} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand-300 hover:bg-elevated"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><UserPlus className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{admissions.length} admission applications under review</div><div className="mt-0.5 text-[11.5px] text-muted">Next admission committee meeting: 22 Dec 2026</div></div><ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" /></button>}
              {leaves.length > 0 && <button onClick={() => navigate('/app/admin/hods')} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand-300 hover:bg-elevated"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><CalendarDays className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{leaves.length} staff leave requests pending with HODs</div><div className="mt-0.5 text-[11.5px] text-muted">Rajesh Verma, Neha Kulkarni, Ananya Sharma and others</div></div><ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" /></button>}
              {lowAttendance.length === 0 && dueStudents.length === 0 && admissions.length === 0 && leaves.length === 0 && <div className="rounded-xl border border-dashed border-line p-4 text-center text-[12px] text-muted">Nothing needs attention right now.</div>}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Upcoming examinations</h3><p className="mt-0.5 text-xs text-muted">Next scheduled papers</p></div><button onClick={() => navigate('/app/admin/exams')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Timetable</button></div>
          <div className="divide-y divide-line">{exams.length === 0 ? <div className="px-5 py-8 text-center text-[12.5px] text-muted">No exams scheduled yet.</div> : exams.slice(0, 4).map((e) => <div key={e.id} className="flex items-center gap-3 px-5 py-3"><div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-elevated"><span className="text-[9px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span><span className="font-display text-[14px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span></div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.subject)} · {String(e.className)}</div><div className="mt-0.5 text-[11.5px] text-muted">{String(e.exam)} · {String(e.time)} · {String(e.room)}</div></div><StatusPill status={String(e.status)} /></div>)}</div>
        </Card>
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Recent activity</h3><p className="mt-0.5 text-xs text-muted">Audit trail for this school</p></div><button onClick={() => navigate('/app/super/audit-logs')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Audit log</button></div>
          <div className="divide-y divide-line">{recentAudit.length === 0 ? <div className="px-5 py-8 text-center text-[12.5px] text-muted">No activity yet for this school.</div> : recentAudit.map((a) => <div key={a.id} className="flex items-start gap-3 px-5 py-3"><div className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /><div className="min-w-0 flex-1"><div className="text-[12.5px] text-ink"><span className="font-semibold">{a.actor}</span> <span className="text-muted">{a.action.toLowerCase()}</span> · <span className="font-medium">{a.target}</span></div><div className="mt-0.5 text-[11px] text-muted">{timeAgo(a.time)}</div></div></div>)}</div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------ Student Management ------------------------- */
const CLASS_OPTIONS = classSectionOptions();
const deptForClass = (label: string) => classStage(label);

export function AdminStudentsPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addStudent, toast } = store;
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Student | null>(null);
  const [drawerTab, setDrawerTab] = useState<'profile' | 'id'>('profile');
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('name,className,email,phone,parentName,parentPhone\nKeerthana Rao,Class 1-A,keerthana.rao@greenfield.edu.in,+91 97012 44810,Lakshmi Rao,+91 97012 44810\nMohit Agarwal,Class 3-A,mohit.agarwal@greenfield.edu.in,+91 98490 71230,Rakesh Agarwal,+91 98490 71230\nFarheen Begum,Class 5-B,farheen.begum@greenfield.edu.in,+91 90101 89042,Imtiaz Begum,+91 90101 89042');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', className: 'Class 1-A', email: '', password: '', phone: '', parentName: '', parentPhone: '', parentEmail: '', parentPassword: '', gender: 'Male', feeTotal: '92500', busId: '', stopIndex: '0' });

  const students = store.students.filter((s) => s.tenantId === user.tenantId);
  const classOptions = useMemo(() => tenantClassOptions(store.generic.classes ?? [], user.tenantId), [store.generic.classes, user.tenantId]);
  const school = store.schools.find((c) => c.id === user.tenantId);
  const filtered = students.filter((s) => {
    if (classFilter !== 'all' && s.className !== classFilter) return false;
    if (riskFilter !== 'all' && s.risk !== riskFilter) return false;
    if (search.trim() && !`${s.name} ${s.id} ${s.rollNo} ${s.email} ${s.parentName}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((Math.min(page, pages) - 1) * pageSize, Math.min(page, pages) * pageSize);
  useEffect(() => { setPage(1); }, [search, classFilter, riskFilter]);

  const selectedLive = selected ? store.students.find((s) => s.id === selected.id) ?? selected : null;
  const tenantBuses = store.buses.filter((b) => b.tenantId === user.tenantId);
  const tenantRoutes = store.routes.filter((r) => r.tenantId === user.tenantId);
  const route = tenantRoutes.find((r) => r.busId === form.busId) ?? tenantRoutes[0];

  const openAdd = () => { setForm({ name: '', className: 'Class 1-A', email: '', password: '', phone: '', parentName: '', parentPhone: '', parentEmail: '', parentPassword: '', gender: 'Male', feeTotal: '92500', busId: '', stopIndex: '0' }); setError(''); setAddOpen(true); };

  const submitAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Student name is required.'); return; }
    const emailLower = form.email.trim().toLowerCase();
    if (emailLower && store.users.some((u) => u.email.toLowerCase() === emailLower)) { setError(`The student email ${emailLower} is already used by another account. Use a different email.`); return; }
    const parentEmailLower = form.parentEmail.trim().toLowerCase();
    if (parentEmailLower && store.users.some((u) => u.email.toLowerCase() === parentEmailLower)) { setError(`The parent email ${parentEmailLower} is already used by another account. Use a different email.`); return; }
    const s = addStudent({ name: form.name.trim(), className: form.className, department: deptForClass(form.className), year: 1, semester: 1, email: form.email.trim() || undefined, password: form.password.trim() || undefined, phone: form.phone.trim() || undefined, parentName: form.parentName.trim() || undefined, parentPhone: form.parentPhone.trim() || undefined, parentEmail: form.parentEmail.trim() || undefined, parentPassword: form.parentPassword.trim() || undefined, gender: form.gender as 'Male' | 'Female', feeTotal: Number(form.feeTotal) || 92500, busId: form.busId || undefined, routeId: form.busId ? route?.id : undefined, stopIndex: form.busId ? Number(form.stopIndex) : undefined });
    const live = useERP.getState();
    const studentAcc = live.users.find((u) => u.role === 'student' && u.tenantId === user.tenantId && u.studentId === s.id);
    const parentAcc = live.users.find((u) => u.role === 'parent' && u.tenantId === user.tenantId && u.childIds?.includes(s.id));
    toast('Student admitted', 'success', `${s.name} added as ${s.id}. Student login: ${studentAcc?.email ?? s.email}. ${parentAcc ? `Parent login: ${parentAcc.email}.` : 'No parent login was created because no parent name was given.'}`);
    setAddOpen(false); setSelected(s); setDrawerTab('id');
  };

  const runImport = () => {
    const lines = importText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) { setError('Add a header row and at least one student row.'); return; }
    const headers = lines[0].split(',').map((h) => h.trim());
    if (!headers.includes('name') || !headers.includes('className')) { setError('Header must include name and className.'); return; }
    let imported = 0; const skipped: string[] = [];
    lines.slice(1).forEach((line, idx) => {
      const cells = line.split(',').map((c) => c.trim());
      const rec: Record<string, string> = {};
      headers.forEach((h, i) => { rec[h] = cells[i] ?? ''; });
      if (!rec.name || !CLASS_OPTIONS.includes(rec.className)) { skipped.push(`Row ${idx + 2}: invalid name or class`); return; }
      if (rec.email && useERP.getState().users.some((u) => u.email.toLowerCase() === rec.email.toLowerCase())) { skipped.push(`Row ${idx + 2}: email already exists`); return; }
      addStudent({ name: rec.name, className: rec.className, department: deptForClass(rec.className), email: rec.email || undefined, phone: rec.phone || undefined, parentName: rec.parentName || undefined, parentPhone: rec.parentPhone || undefined, year: 1, semester: 1 });
      imported += 1;
    });
    toast(imported ? 'Bulk import finished' : 'No rows imported', imported ? 'success' : 'error', `${imported} student(s) added with auto-generated admission numbers and QR tokens.${skipped.length ? ` ${skipped.length} row(s) skipped: ${skipped.join('; ')}.` : ''}`);
    if (imported) setImportOpen(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Academics · student records" title="Student Management" subtitle="Search, filter and manage admitted students. Add one student or bulk import a CSV list. Admission numbers and QR ID tokens are generated automatically."
        actions={<><Button variant="secondary" onClick={() => { setImportOpen(true); setError(''); }}><Upload className="h-4 w-4" />Bulk import</Button><Button onClick={openAdd}><Plus className="h-4 w-4" />Add student</Button></>}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Students in workspace', value: String(students.length), hint: `Records for ${school?.name ?? 'this school'}` },
          { label: 'Below 75% attendance', value: String(students.filter((s) => s.attendance < 75).length), hint: 'Not eligible for exams without condonation', tone: 'amber' },
          { label: 'High academic risk', value: String(students.filter((s) => s.risk === 'High').length), hint: 'Backlogs or attendance shortage', tone: 'red' },
          { label: 'Fee balance outstanding', value: inr(students.reduce((a, s) => a + (s.feeTotal - s.feePaid), 0), true), hint: 'Across this sample workspace', tone: 'blue' },
        ].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[25px] font-extrabold', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'blue' && 'text-sky-700 dark:text-sky-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{k.hint}</div></Card>)}
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 md:flex-row md:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, ID, roll number, parent…" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="sm:w-[140px]"><option value="all">All classes</option>{classOptions.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
            <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="sm:w-[150px]"><option value="all">All risk levels</option>{['Low', 'Medium', 'High'].map((r) => <option key={r} value={r}>{r} risk</option>)}</Select>
            <Button variant="secondary" onClick={() => downloadCSV(`${user.tenantId}-students.csv`, filtered.map((s) => ({ ID: s.id, Name: s.name, Roll: s.rollNo, Class: s.className, Department: s.department, Attendance: s.attendance, CGPA: s.cgpa, Backlogs: s.backlogs, FeeDue: s.feeTotal - s.feePaid, Risk: s.risk, Phone: s.phone, Parent: s.parentName })))}><Download className="h-4 w-4" /><span className="hidden sm:inline">Export</span></Button>
          </div>
        </div>
        {paged.length === 0 ? <EmptyState icon={GraduationCap} title="No students match" description="Try another search or clear the filters. New admissions will appear here." action={<Button variant="secondary" onClick={() => { setSearch(''); setClassFilter('all'); setRiskFilter('all'); }}>Clear filters</Button>} /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th><th className="border-b border-line px-4 py-3">Attendance</th><th className="border-b border-line px-4 py-3">CGPA</th><th className="border-b border-line px-4 py-3">Backlogs</th><th className="border-b border-line px-4 py-3">Fee balance</th><th className="border-b border-line px-4 py-3">Risk</th><th className="border-b border-line px-4 py-3 text-right">Action</th></tr></thead>
                <tbody>
                  {paged.map((s) => {
                    const due = s.feeTotal - s.feePaid;
                    return (
                      <tr key={s.id} onClick={() => { setSelected(s); setDrawerTab('profile'); }} className="cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-canvas/70">
                        <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id} · {s.rollNo}</div></div></div></td>
                        <td className="px-4 py-3"><div className="text-[12.5px] text-ink/80">{s.className}</div><div className="text-[10.5px] text-muted">{s.department}</div></td>
                        <td className="px-4 py-3"><div className="flex items-center gap-2"><Progress value={s.attendance} tone={s.attendance >= 85 ? 'brand' : s.attendance >= 75 ? 'amber' : 'red'} className="w-14" /><span className={cn('text-[12px] font-semibold tabular-nums', s.attendance < 75 && 'text-rose-600 dark:text-rose-300')}>{s.attendance}%</span></div></td>
                        <td className="px-4 py-3 text-[12.5px] font-semibold tabular-nums">{s.cgpa.toFixed(1)}</td>
                        <td className="px-4 py-3 text-[12.5px] tabular-nums">{s.backlogs ? <span className="font-semibold text-rose-600 dark:text-rose-300">{s.backlogs}</span> : <span className="text-muted">0</span>}</td>
                        <td className={cn('px-4 py-3 text-[12.5px] font-semibold tabular-nums', due > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300')}>{due > 0 ? inr(due) : 'Cleared'}</td>
                        <td className="px-4 py-3"><Badge tone={s.risk === 'High' ? 'red' : s.risk === 'Medium' ? 'amber' : 'green'} dot>{s.risk}</Badge></td>
                        <td className="px-4 py-3 text-right"><Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setSelected(s); setDrawerTab('profile'); }}>View</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-line px-4 py-3">
              <div className="text-[12px] text-muted">Showing {Math.min(page, pages) * pageSize - pageSize + 1}–{Math.min(Math.min(page, pages) * pageSize, filtered.length)} of {filtered.length}</div>
              <div className="flex gap-1"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button></div>
            </div>
          </>
        )}
      </Card>

      {/* Student detail drawer */}
      <Drawer open={!!selectedLive} onClose={() => setSelected(null)} title={selectedLive?.name} description={selectedLive ? `${selectedLive.id} · ${selectedLive.className} · ${selectedLive.department}` : ''} width="max-w-xl"
        footer={selectedLive && <><Button variant="secondary" onClick={() => setDrawerTab(drawerTab === 'id' ? 'profile' : 'id')}>{drawerTab === 'id' ? 'View profile' : 'View digital ID card'}</Button>{drawerTab === 'id' && <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print ID card</Button>}</>}
      >
        {selectedLive && (drawerTab === 'id' ? (
          <div className="flex flex-col items-center gap-4">
            <StudentIDCard student={selectedLive} schoolName={school?.name ?? 'EduSphere School'} schoolCode={school?.code ?? '—'} />
            <p className="max-w-sm text-center text-[11.5px] leading-relaxed text-muted">Printable digital ID card with a signed QR payload. In production, the QR signature is verified by the driver app through the transport scan API before boarding is marked.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-elevated p-4"><Avatar name={selectedLive.name} src={selectedLive.photo} size="xl" /><div className="min-w-0"><div className="font-display text-[17px] font-bold">{selectedLive.name}</div><div className="mt-0.5 text-[12px] text-muted">{selectedLive.email}</div><div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={selectedLive.risk === 'High' ? 'red' : selectedLive.risk === 'Medium' ? 'amber' : 'green'}>{selectedLive.risk} risk</Badge><StatusPill status={selectedLive.status} /><Badge tone="gray">Adm. {selectedLive.admissionNo.split('/').pop()}</Badge></div></div></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Attendance', `${selectedLive.attendance}%`], ['CGPA', selectedLive.cgpa.toFixed(1)], ['Backlogs', String(selectedLive.backlogs)], ['Fee due', inr(selectedLive.feeTotal - selectedLive.feePaid, true)]].map(([k, v]) => <div key={k} className="rounded-xl border border-line bg-surface p-3"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="mt-1 text-[15px] font-bold text-ink">{v}</div></div>)}</div>
            <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-line bg-surface p-4 text-[13px] sm:grid-cols-2">{[['Roll number', selectedLive.rollNo], ['Admission number', selectedLive.admissionNo], ['Department', selectedLive.department], ['Date of birth', fmtDate(selectedLive.dob)], ['Blood group', selectedLive.bloodGroup], ['Phone', selectedLive.phone], ['Parent / guardian', selectedLive.parentName], ['Parent phone', selectedLive.parentPhone], ['Address', selectedLive.address], ['Admitted on', fmtDate(selectedLive.admissionDate)]].map(([k, v]) => <div key={k}><dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{k}</dt><dd className="mt-0.5 font-medium text-ink">{v}</dd></div>)}</dl>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between"><div className="text-[12px] font-bold uppercase tracking-wider text-muted">Transport allocation</div>{selectedLive.busId ? <Badge tone="green">{selectedLive.busId}</Badge> : <Badge tone="gray">School transport not used</Badge>}</div>
              {selectedLive.busId && route ? <div className="mt-2 text-[12.5px] leading-relaxed text-muted">Route {selectedLive.routeId?.replace('R', '')} · {route.name}<br />Pickup stop: <span className="font-semibold text-ink">{route.stops[selectedLive.stopIndex ?? 0]?.name}</span> · expected {clock12(route.stops[selectedLive.stopIndex ?? 0]?.time ?? '')}</div> : <p className="mt-1.5 text-[12.5px] text-muted">This student is not assigned to a school bus. Update the allocation from the Transport Command centre.</p>}
            </div>
            {selectedLive.attendance < 75 && <Callout tone="amber" title="Attendance shortage — advisory"><span>{selectedLive.name.split(' ')[0]} is below the 75% threshold. Notify the parent and schedule a mentor meeting before the mid-term exams. Any condonation decision needs the academic committee.</span></Callout>}
          </div>
        ))}
      </Drawer>

      {/* Add student modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Admit a new student" description="An admission number, roll number and QR ID token are generated automatically for this school." size="lg"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" form="admin-add-student"><Plus className="h-4 w-4" />Admit student</Button></>}
      >
        <form id="admin-add-student" onSubmit={submitAdd} className="grid gap-4 sm:grid-cols-2">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 sm:col-span-2 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div className="sm:col-span-2"><label className="label">Full name</label><input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Keerthana Rao" /></div>
          <div><label className="label">Class &amp; section</label><Select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>{classOptions.map((c) => <option key={c} value={c}>{c}</option>)}</Select></div>
          <div><label className="label">Gender</label><Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>Male</option><option>Female</option></Select></div>
          <div><label className="label">Student email</label><input className="field" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Auto-generated if blank" /></div>
          <div><label className="label">Student phone</label><input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91" /></div>
          <div><label className="label">Student login password</label><input className="field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Set initial password" /></div>
          <div><label className="label">Parent / guardian name</label><input className="field" value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} /></div>
          <div><label className="label">Parent phone</label><input className="field" value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} placeholder="+91" /></div>
          <div><label className="label">Parent email (login)</label><input className="field" type="email" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} placeholder="Auto-generated if blank" /></div>
          <div><label className="label">Parent login password</label><input className="field" value={form.parentPassword} onChange={(e) => setForm({ ...form, parentPassword: e.target.value })} placeholder="Set initial password" /></div>
          <div><label className="label">Annual fee (₹)</label><input className="field" type="number" value={form.feeTotal} onChange={(e) => setForm({ ...form, feeTotal: e.target.value })} /></div>
          <div><label className="label">School bus (optional)</label><Select value={form.busId} onChange={(e) => setForm({ ...form, busId: e.target.value, stopIndex: '0' })}><option value="">No transport</option>{tenantBuses.map((b) => <option key={b.id} value={b.id}>{b.id} · {tenantRoutes.find((r) => r.id === b.routeId)?.shortName ?? b.routeId}</option>)}</Select></div>
          {form.busId && route && <div className="sm:col-span-2"><label className="label">Pickup stop · {route.shortName}</label><Select value={form.stopIndex} onChange={(e) => setForm({ ...form, stopIndex: e.target.value })}>{route.stops.map((s, i) => ({ s, i })).filter(({ s }) => s.kind !== 'drop').map(({ s, i }) => <option key={s.id} value={String(i)}>{s.name} · {clock12(s.time)}</option>)}</Select></div>}
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted sm:col-span-2">On admission, the student receives a digital ID card and appears in the class roster, fee ledger and bus roster (if transport is selected). A student login and a parent login are created for this school. The student sees the class teachers of their classes. The parent login is linked to this student only.</div>
        </form>
      </Modal>

      {/* Bulk import modal */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Bulk import students" description="Paste CSV rows. Valid rows are admitted with auto-generated IDs and QR tokens. Invalid rows are skipped with a reason." size="lg"
        footer={<><Button variant="secondary" onClick={() => downloadCSV('student-import-template.csv', [{ name: 'Keerthana Rao', className: 'Class 1-A', email: 'keerthana.rao@greenfield.edu.in', phone: '+91 97012 44810', parentName: 'Lakshmi Rao', parentPhone: '+91 97012 44810' }])}><Download className="h-4 w-4" />Download template</Button><Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button><Button onClick={runImport}><Upload className="h-4 w-4" />Import students</Button></>}
      >
        {error && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
        <label className="label">CSV data</label>
        <Textarea rows={9} value={importText} onChange={(e) => setImportText(e.target.value)} className="font-mono text-[12px] leading-relaxed" />
        <div className="mt-3 flex flex-wrap gap-2 text-[11.5px] text-muted"><Badge tone="green">name · required</Badge><Badge tone="green">className · Pre-KG-A to Class 10-B</Badge><Badge tone="gray">email, phone, parentName, parentPhone · optional</Badge></div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted">This demo parses pasted CSV text in the browser. In production, large files are uploaded to secure object storage, validated row by row by a Celery job and reported back with an error file.</p>
      </Modal>
    </div>
  );
}

/* --------------------------- Transport Command Centre ---------------------- */
export function AdminTransportPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { overrideLateBoarding, toast } = store;
  const { tenantStudents, tenantBuses, tenantRoutes, tenantAttendance, tenantScans, activeTrip, latestTrip, tenantFees } = useTenant(user.tenantId);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes[0];
  const bus = tenantBuses.find((b) => b.routeId === route?.id) ?? tenantBuses[0];
  const [overrideFor, setOverrideFor] = useState<Student | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [rosterFilter, setRosterFilter] = useState('all');
  const [search, setSearch] = useState('');

  if (!route || !bus) {
    return <EmptyState icon={BusFront} title="No transport set up yet" description="This school does not have a bus or route yet. Add a bus and a route to start live tracking, QR boarding and absence alerts." />;
  }

  const roster = tenantStudents.filter((s) => s.busId === bus.id).map((s) => ({ student: s, att: tenantAttendance.find((a) => a.tripId === trip?.id && a.studentId === s.id) }));
  const filteredRoster = roster.filter(({ student, att }) => (rosterFilter === 'all' || att?.status === rosterFilter) && (!search.trim() || `${student.name} ${student.id} ${student.className}`.toLowerCase().includes(search.toLowerCase())));
  const boarded = roster.filter((r) => ['BOARDED', 'DROPPED'].includes(r.att?.status ?? '')).length;
  const absent = roster.filter((r) => r.att?.status === 'NOT_BOARDED').length;
  const expected = roster.length;
  const activeCount = tenantBuses.filter((b) => b.status === 'on_trip').length;
  const transportAlerts = store.notifications.filter((n) => n.tenantId === user.tenantId && n.category === 'transport' && n.recipientRole === 'admin').slice(0, 6);
  const activeTripNow = activeTrip && trip?.id === activeTrip.id;
  const stopIndex = trip?.currentStopIndex ?? 0;
  const currentStop = route.stops[stopIndex];
  const expiring = (date: string) => {
    const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
    return days;
  };

  const submitOverride = () => {
    if (!overrideFor) return;
    if (!note.trim()) { setError('Add a reason for the correction. It is stored in the audit trail.'); return; }
    const res = overrideLateBoarding(overrideFor.id, note, `${user.name} (School Admin)`);
    toast(res.ok ? 'Correction recorded' : 'Correction failed', res.ok ? 'success' : 'error', res.message);
    if (res.ok) { setOverrideFor(null); setNote(''); setError(''); }
  };

  return (
    <div>
      <PageHeader eyebrow="Transport operations" title="Transport Command Centre" subtitle="Live fleet view, smart boarding attendance, absence exceptions and a complete scan history for your school buses."
        actions={<><Button variant="secondary" onClick={() => window.location.assign('/app/admin/routes')}><RouteIcon className="h-4 w-4" />Routes &amp; stops</Button><Button variant="secondary" onClick={() => window.location.assign('/app/admin/fleet')}><BusFront className="h-4 w-4" />Fleet</Button></>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Buses on trip', value: `${activeCount} / ${tenantBuses.length}`, hint: `${tenantBuses.filter((b) => b.status === 'maintenance').length} in maintenance · ${tenantBuses.filter((b) => b.status === 'idle').length} idle` },
          { label: `${bus.id} boarded`, value: `${boarded} / ${expected}`, hint: trip?.status === 'active' ? `Trip ${trip.id} · at ${currentStop.name}` : 'No active trip right now', tone: 'green' },
          { label: 'Not boarded', value: String(absent), hint: absent ? 'Parent + class teacher notified' : 'No absences recorded today', tone: absent ? 'red' : 'green' },
          { label: 'Vehicle documents due ≤ 45 days', value: String(tenantBuses.filter((b) => [b.insuranceExpiry, b.permitExpiry, b.fitnessExpiry].some((d) => expiring(d) <= 45)).length), hint: 'Insurance, permit or fitness expiring', tone: 'amber' },
        ].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[25px] font-extrabold', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{k.hint}</div></Card>)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div><h3 className="font-display text-[15px] font-bold">Live fleet map · {bus.id}</h3><p className="mt-0.5 text-xs text-muted">{route.shortName} · {route.name} · {route.distanceKm} km · {route.stops.length} stops</p></div>
            <div className="flex items-center gap-2">{trip?.status === 'active' ? <Badge tone="green" dot>On trip · {trip.simTime ? clock12(trip.simTime) : ''}</Badge> : <Badge tone="gray" dot>{trip?.status === 'completed' ? 'Trip completed' : 'Idle'}</Badge>}</div>
          </div>
          <div className="p-4">
            <BusMap route={route} stopIndex={stopIndex} height="h-[300px]" speed={0} etaMin={trip?.status === 'active' ? bus.etaMin : 0} lastUpdate={bus.lastGpsUpdate} />
            <div className="mt-4 grid gap-2 sm:grid-cols-4">
              {route.stops.map((s, i) => {
                const done = i < stopIndex; const current = i === stopIndex && trip?.status === 'active';
                return <div key={s.id} className={cn('rounded-xl border p-3', current ? 'border-amber-300 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-line bg-surface')}><div className="flex items-center justify-between"><span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Stop {i + 1} · {s.kind}</span>{done ? <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" /> : current ? <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> : null}</div><div className="mt-1 text-[12.5px] font-semibold text-ink">{s.name}</div><div className="mt-0.5 text-[11px] text-muted">{clock12(s.time)}–{clock12(s.windowClose)}</div></div>;
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-600" />Reached</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" />Current stop / active</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border border-brand-600 bg-white" />Ahead</span><span className="ml-auto">Geofence radius: 150 m · GPS device: {bus.gpsEnabled ? 'online' : 'not reporting'} (simulated feed)</span></div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <div className="mb-3 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Transport alerts</h3><p className="mt-0.5 text-xs text-muted">Absences, delays and document reminders</p></div><Badge tone={absent ? 'red' : 'gray'}>{transportAlerts.length} recent</Badge></div>
            <div className="space-y-2.5">
              {absent > 0 && trip && <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-500/25 dark:bg-rose-500/10"><div className="flex items-start gap-2.5"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" /><div><div className="text-[12.5px] font-bold text-rose-900 dark:text-rose-100">{absent} student did not board at {roster.find((r) => r.att?.status === 'NOT_BOARDED')?.student ? route.stops[roster.find((r) => r.att?.status === 'NOT_BOARDED')!.student.stopIndex ?? 0].name : 'a pickup stop'}</div><div className="mt-1 text-[11.5px] leading-relaxed text-rose-800/80 dark:text-rose-200/70">Marked NOT_BOARDED only after the pickup window closed. Parent notified · class teacher alerted · no duplicate alerts created.</div></div></div></div>}
              {transportAlerts.filter((n) => n.severity !== 'warning' || !n.title.startsWith('Absent')).slice(0, 3).map((n) => <div key={n.id} className="rounded-xl border border-line p-3"><div className="text-[12.5px] font-semibold text-ink">{n.title}</div><div className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted">{n.message}</div><div className="mt-1 text-[10.5px] text-muted/80">{timeAgo(n.createdAt)}</div></div>)}
              {tenantBuses.flatMap((b) => [[b.id, 'Insurance', b.insuranceExpiry], [b.id, 'Permit', b.permitExpiry], [b.id, 'Fitness', b.fitnessExpiry]] as [string, string, string][]).filter(([, , d]) => expiring(d) <= 45).slice(0, 3).map(([b, type, d]) => <div key={`${b}-${type}`} className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-500/25 dark:bg-amber-500/10"><div className="text-[12px]"><span className="font-bold text-ink">{b} {type}</span><span className="ml-1.5 text-muted">expires {fmtDate(d)}</span></div><Badge tone={expiring(d) < 14 ? 'red' : 'amber'}>{expiring(d) < 0 ? 'Expired' : `${expiring(d)}d left`}</Badge></div>)}
            </div>
          </Card>
          <Card>
            <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Trip summary</h3><Badge tone="gray">{trip?.id ?? '—'}</Badge></div>
            <dl className="space-y-2.5 text-[12.5px]">{[['Driver', `${bus.driverName} · ${bus.driverPhone}`], ['Vehicle', `${bus.regNo} · ${bus.model}`], ['Capacity', `${expected} students allocated of ${bus.capacity} seats`], ['Started', trip?.startedAt ? clock12(trip.startedAt) : '—'], ['Current stop', trip?.status === 'completed' ? 'Trip completed' : `${currentStop?.name} · ${clock12(trip?.simTime ?? '')}`], ['Parent notification delivery', 'In-app live · push/SMS simulated in demo']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="max-w-[62%] text-right font-medium text-ink">{v}</dd></div>)}</dl>
          </Card>
        </div>
      </div>

      <Card padded={false} className="mt-5 overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="mr-auto"><h3 className="font-display text-[15px] font-bold">Student boarding roster · {bus.id}</h3><p className="mt-0.5 text-xs text-muted">{trip?.status === 'active' ? `Active trip ${trip.id} · corrections are allowed with a mandatory reason and audit entry` : trip?.status === 'completed' ? `Trip ${trip.id} completed · read-only history` : 'No trip started yet'}</p></div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search roster…" className="lg:max-w-[210px]" />
          <Select value={rosterFilter} onChange={(e) => setRosterFilter(e.target.value)} className="lg:w-[160px]"><option value="all">All statuses</option>{['EXPECTED', 'BOARDED', 'DROPPED', 'NOT_BOARDED', 'EXCUSED'].map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}</Select>
        </div>
        {filteredRoster.length === 0 ? <EmptyState icon={BusFront} title="No students match" description="Change the status filter or search." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th><th className="border-b border-line px-4 py-3">Pickup stop</th><th className="border-b border-line px-4 py-3">Expected</th><th className="border-b border-line px-4 py-3">Status</th><th className="border-b border-line px-4 py-3">Boarded / dropped</th><th className="border-b border-line px-4 py-3">Parent notified</th><th className="border-b border-line px-4 py-3 text-right">Correction</th></tr></thead>
              <tbody>
                {filteredRoster.map(({ student, att }) => {
                  const stop = route.stops[student.stopIndex ?? 0];
                  return (
                    <tr key={student.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={student.name} src={student.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{student.name}</div><div className="font-mono text-[10.5px] text-muted">{student.id}</div></div></div></td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">{student.className}</td>
                      <td className="px-4 py-3 text-[12.5px] text-ink/80">{stop?.name}<div className="text-[10.5px] text-muted">Stop {(student.stopIndex ?? 0) + 1} · {stop?.kind}</div></td>
                      <td className="px-4 py-3 font-mono text-[11.5px] text-muted">{stop?.time ? clock12(stop.time) : '—'}</td>
                      <td className="px-4 py-3"><StatusPill status={att?.status ?? 'EXPECTED'} />{att?.absenceReason && <div className="mt-1 max-w-[150px] text-[10.5px] text-muted">{att.absenceReason}</div>}</td>
                      <td className="px-4 py-3 text-[12px] text-ink/75">{att?.boardTime ? <div>Board {clock12(att.boardTime)} <span className="text-[10.5px] text-muted">({att.boardMethod})</span></div> : <span className="text-muted">—</span>}{att?.dropTime && <div>Drop {clock12(att.dropTime)}</div>}</td>
                      <td className="px-4 py-3">{att?.status === 'NOT_BOARDED' ? <Badge tone="red">Notified</Badge> : att?.status === 'EXCUSED' ? <Badge tone="gray">Not required</Badge> : ['BOARDED', 'DROPPED'].includes(att?.status ?? '') ? <Badge tone="green">Notified</Badge> : <span className="text-[11.5px] text-muted">—</span>}</td>
                      <td className="px-4 py-3 text-right">
                        {activeTripNow && (att?.status === 'NOT_BOARDED' || att?.status === 'EXCUSED') ? <Button size="sm" variant="secondary" onClick={() => { setOverrideFor(student); setNote(''); setError(''); }}>Authorize late boarding</Button> : att?.overrideBy ? <div className="text-right text-[10.5px] text-muted"><div className="font-semibold text-ink">Corrected by {att.overrideBy}</div><div className="mt-0.5 max-w-[180px] truncate">{att.overrideNote}</div></div> : <span className="text-[11px] text-muted">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated px-4 py-3 text-[11.5px] text-muted"><span>Absence rule: a student is marked NOT_BOARDED only after the pickup window closes. Planned leave is marked EXCUSED and raises no alert.</span><span className="font-semibold text-ink">Boarded {boarded} · Absent {absent} · Excused {roster.filter((r) => r.att?.status === 'EXCUSED').length} · Expected {roster.filter((r) => r.att?.status === 'EXPECTED').length}</span></div>
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Scan history</h3><p className="mt-0.5 text-xs text-muted">Every boarding, drop-off and rejected verification attempt · driver {bus.driverName} · {bus.id}</p></div><Badge tone="gray">{tenantScans.length} events</Badge></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Time</th><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Mode</th><th className="border-b border-line px-5 py-3">Result</th><th className="border-b border-line px-5 py-3">Message</th></tr></thead>
              <tbody>
                {tenantScans.slice(0, 12).map((s) => <tr key={s.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3 font-mono text-[11.5px] text-muted">{s.at}</td><td className="px-5 py-3 text-[12.5px]"><div className="font-semibold text-ink">{s.studentName}</div><div className="font-mono text-[10.5px] text-muted">{s.studentId}</div></td><td className="px-5 py-3 text-[12px] text-muted">{s.mode === 'BOARD' ? 'Boarding' : 'Drop-off'}</td><td className="px-5 py-3"><StatusPill status={s.result === 'success' ? 'Valid' : 'Rejected'} /></td><td className="px-5 py-3 text-[12px] text-muted">{s.message}</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Audit trail · transport</h3><p className="mt-0.5 text-xs text-muted">System, driver and admin actions</p></div><ShieldCheck className="h-4 w-4 text-muted" /></div>
          <div className="divide-y divide-line">
            {store.auditLogs.filter((a) => a.tenantId === user.tenantId && /transport|board|trip|drop|student|stop|absent/i.test(`${a.action} ${a.target}`)).slice(0, 6).map((a) => <div key={a.id} className="px-5 py-3"><div className="text-[12.5px] text-ink"><span className="font-semibold">{a.actor}</span> · {a.action}</div><div className="mt-0.5 text-[11.5px] text-muted">{a.target}</div><div className="mt-0.5 text-[10.5px] text-muted/80">{timeAgo(a.time)} · {a.ip}</div></div>)}
          </div>
        </Card>
      </div>

      <Modal open={!!overrideFor} onClose={() => setOverrideFor(null)} title="Authorize late boarding" description={overrideFor ? `${overrideFor.name} (${overrideFor.id}) · ${overrideFor.className} · currently marked NOT_BOARDED or EXCUSED` : ''} size="md"
        footer={<><Button variant="secondary" onClick={() => setOverrideFor(null)}>Cancel</Button><Button onClick={submitOverride}>Record correction</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <Callout tone="amber" title="This is an audited correction"><span>The student will be marked BOARDED with method “Manual”, your name and this reason are stored on the record and in the audit trail, and the parent receives a correction notice. Only use this when the student is physically on the bus.</span></Callout>
          <div><label className="label">Reason for correction</label><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Student boarded at Kazipet after the Hanamkonda window closed due to a verified medical appointment; verified by transport coordinator." /></div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">The original absence notification is not deleted. The correction is appended so parents, teachers and auditors can see the full sequence of events.</div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------- Fleet ---------------------------------- */
export function AdminFleetPage() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const store = useERP();
  const buses = store.buses.filter((b) => b.tenantId === user.tenantId);
  const routes = store.routes.filter((r) => r.tenantId === user.tenantId);
  const drivers = (store.generic.drivers ?? []).filter((d) => d.tenantId === user.tenantId);
  const [selected, setSelected] = useState<(typeof buses)[number] | null>(null);
  const daysLeft = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  const [driverOpen, setDriverOpen] = useState(false);
  const [driverError, setDriverError] = useState('');
  const [driverForm, setDriverForm] = useState({ name: '', email: '', password: '', phone: '', licenceNo: '', licenceExpiry: '', experience: '', busId: '' });
  const [busOpen, setBusOpen] = useState(false);
  const [busError, setBusError] = useState('');
  const [busForm, setBusForm] = useState({ id: '', regNo: '', model: '', capacity: '48' });
  const openBus = () => { setBusForm({ id: '', regNo: '', model: '', capacity: '48' }); setBusError(''); setBusOpen(true); };
  const submitBus = (e: FormEvent) => {
    e.preventDefault();
    const res = store.addBus({ id: busForm.id, regNo: busForm.regNo, model: busForm.model, capacity: Number(busForm.capacity) || 48 });
    if (!res.ok) { setBusError(res.message); return; }
    store.toast('Bus added', 'success', res.message);
    setBusOpen(false);
  };
  const openDriver = () => { setDriverForm({ name: '', email: '', password: '', phone: '', licenceNo: '', licenceExpiry: '', experience: '', busId: buses[0]?.id ?? '' }); setDriverError(''); setDriverOpen(true); };
  const submitDriver = (e: FormEvent) => {
    e.preventDefault();
    if (!driverForm.name.trim()) { setDriverError('Driver name is required.'); return; }
    const res = store.addDriver({ ...driverForm, busId: driverForm.busId || undefined });
    if (!res.ok) { setDriverError(res.message); return; }
    store.toast('Driver added', 'success', `Login: ${res.loginEmail} · password: ${res.loginPassword}. Share these with the driver.`);
    setDriverOpen(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Transport operations" title="Fleet & Vehicles" subtitle="Every school bus with driver, route, capacity, live status, fuel level and compliance document expiry." actions={<><Button variant="secondary" onClick={() => navigate('/app/admin/maintenance')}><Wrench className="h-4 w-4" />Maintenance</Button><Button variant="secondary" onClick={() => downloadCSV('fleet.csv', buses.map((b) => ({ Bus: b.id, Registration: b.regNo, Model: b.model, Driver: b.driverName, Route: b.routeId, Status: b.status, Capacity: b.capacity, Fuel: `${b.fuelLevel}%`, Insurance: b.insuranceExpiry, Permit: b.permitExpiry, Fitness: b.fitnessExpiry })))}><Download className="h-4 w-4" />Export</Button><Button onClick={openBus}><Plus className="h-4 w-4" />Add bus</Button></>} />
      {buses.length === 0 ? (
        <Card className="mb-5"><EmptyState icon={BusFront} title="No buses added yet" description="Create your school's first bus to assign drivers, routes, and student transport." action={<Button onClick={openBus}><Plus className="h-4 w-4" />Add bus</Button>} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {buses.map((b) => {
          const route = routes.find((r) => r.id === b.routeId);
          const docs = [[b.insuranceExpiry, 'Insurance'], [b.permitExpiry, 'Permit'], [b.fitnessExpiry, 'Fitness']] as [string, string][];
          const urgent = docs.filter(([d]) => daysLeft(d) <= 45);
          return (
            <Card key={b.id} className="flex flex-col !p-0">
              <div className="flex items-start justify-between gap-3 border-b border-line p-4">
                <div className="flex items-center gap-3"><div className={cn('flex h-11 w-11 items-center justify-center rounded-2xl', b.status === 'on_trip' ? 'bg-brand-600 text-white' : b.status === 'maintenance' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-elevated text-muted ring-1 ring-line')}><BusFront className="h-5 w-5" /></div><div><div className="flex items-center gap-2 font-display text-[16px] font-extrabold">{b.id}<StatusPill status={b.status === 'on_trip' ? 'On Trip' : b.status === 'maintenance' ? 'In Workshop' : 'Idle'} /></div><div className="mt-0.5 text-[11.5px] text-muted">{b.model}</div></div></div>
              </div>
              <div className="flex-1 space-y-3 p-4">
                <div className="flex items-center justify-between text-[12.5px]"><span className="font-mono font-semibold text-ink">{b.regNo}</span><span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] text-muted ring-1 ring-line">{route?.shortName ?? 'No route'}</span></div>
                <div className="grid grid-cols-2 gap-2 text-[12px]"><div className="rounded-lg bg-elevated px-3 py-2"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Driver</div><div className="mt-0.5 font-semibold text-ink">{b.driverName}</div></div><div className="rounded-lg bg-elevated px-3 py-2"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Capacity</div><div className="mt-0.5 font-semibold text-ink">{b.capacity} seats</div></div></div>
                <div><div className="mb-1 flex justify-between text-[11.5px]"><span className="text-muted">Fuel level</span><span className="font-semibold tabular-nums">{b.fuelLevel}%</span></div><Progress value={b.fuelLevel} tone={b.fuelLevel < 35 ? 'red' : b.fuelLevel < 55 ? 'amber' : 'brand'} /></div>
                {urgent.length > 0 ? <div className="flex flex-wrap gap-1.5">{urgent.map(([d, label]) => <Badge key={label} tone={daysLeft(d) < 14 ? 'red' : 'amber'}>{label} · {daysLeft(d) < 0 ? 'expired' : `${daysLeft(d)}d left`}</Badge>)}</div> : <div className="text-[11.5px] text-brand-700 dark:text-brand-300">All compliance documents valid for 45+ days</div>}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3"><span className="text-[11.5px] text-muted">Odometer {num(b.odometer)} km · GPS {b.gpsEnabled ? 'on' : 'off'}</span><Button size="sm" variant="secondary" onClick={() => setSelected(b)}>View vehicle</Button></div>
            </Card>
          );
        })}
        </div>
      )}

      <Card padded={false} className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Drivers & licences</h3><p className="mt-0.5 text-xs text-muted">Assigned drivers, licence validity and duty status</p></div><div className="flex items-center gap-2"><Badge tone="gray">{drivers.length} drivers</Badge><Button size="sm" onClick={openDriver}><UserPlus className="h-4 w-4" />Add driver</Button></div></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Driver</th><th className="border-b border-line px-5 py-3">Phone</th><th className="border-b border-line px-5 py-3">Licence</th><th className="border-b border-line px-5 py-3">Valid till</th><th className="border-b border-line px-5 py-3">Bus / route</th><th className="border-b border-line px-5 py-3">Status</th></tr></thead><tbody>{drivers.map((d) => <tr key={d.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3 text-[12.5px] font-semibold text-ink">{String(d.name)}<div className="text-[10.5px] font-normal text-muted">{String(d.experience)} experience</div></td><td className="px-5 py-3 font-mono text-[11.5px] text-muted">{String(d.phone)}</td><td className="px-5 py-3 font-mono text-[11.5px] text-muted">{String(d.licenceNo)}</td><td className="px-5 py-3 text-[12px] text-muted">{fmtDate(String(d.licenceExpiry))}</td><td className="px-5 py-3 text-[12px] text-ink/80">{String(d.bus)} · {String(d.route)}</td><td className="px-5 py-3"><StatusPill status={String(d.status)} /></td></tr>)}</tbody></table></div>
      </Card>

      <Modal open={busOpen} onClose={() => setBusOpen(false)} title="Add a bus" description="Create a new school bus for this school." size="md"
        footer={<><Button variant="secondary" onClick={() => setBusOpen(false)}>Cancel</Button><Button type="submit" form="admin-add-bus"><Plus className="h-4 w-4" />Add bus</Button></>}
      >
        <form id="admin-add-bus" onSubmit={submitBus} className="grid gap-4 sm:grid-cols-2">
          {busError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 sm:col-span-2 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{busError}</div>}
          <div><label className="label">Bus name / ID *</label><input className="field uppercase" value={busForm.id} onChange={(e) => setBusForm({ ...busForm, id: e.target.value })} placeholder="e.g. BUS-01" /></div>
          <div><label className="label">Registration number</label><input className="field uppercase" value={busForm.regNo} onChange={(e) => setBusForm({ ...busForm, regNo: e.target.value })} placeholder="e.g. TS09UA 1234" /></div>
          <div><label className="label">Model</label><input className="field" value={busForm.model} onChange={(e) => setBusForm({ ...busForm, model: e.target.value })} placeholder="e.g. Tata Starbus 40" /></div>
          <div><label className="label">Capacity (seats)</label><input className="field" type="number" min={10} value={busForm.capacity} onChange={(e) => setBusForm({ ...busForm, capacity: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={driverOpen} onClose={() => setDriverOpen(false)} title="Add a driver" description="Creates a driver login for this school and assigns the driver to a bus. The driver can then start trips and scan student ID cards." size="lg"
        footer={<><Button variant="secondary" onClick={() => setDriverOpen(false)}>Cancel</Button><Button type="submit" form="admin-add-driver"><UserPlus className="h-4 w-4" />Add driver</Button></>}
      >
        <form id="admin-add-driver" onSubmit={submitDriver} className="grid gap-4 sm:grid-cols-2">
          {driverError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 sm:col-span-2 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{driverError}</div>}
          <div><label className="label">Driver name *</label><input className="field" value={driverForm.name} onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })} placeholder="e.g. Ravi Kumar" /></div>
          <div><label className="label">Phone</label><input className="field" value={driverForm.phone} onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })} placeholder="+91" /></div>
          <div><label className="label">Login email</label><input className="field" type="email" value={driverForm.email} onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })} placeholder="Auto-generated if blank" /></div>
          <div><label className="label">Login password</label><input className="field" value={driverForm.password} onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })} placeholder="Auto-generated if blank" /></div>
          <div><label className="label">Licence number</label><input className="field" value={driverForm.licenceNo} onChange={(e) => setDriverForm({ ...driverForm, licenceNo: e.target.value })} placeholder="e.g. TS09 20190012345" /></div>
          <div><label className="label">Licence valid till</label><input className="field" type="date" value={driverForm.licenceExpiry} onChange={(e) => setDriverForm({ ...driverForm, licenceExpiry: e.target.value })} /></div>
          <div><label className="label">Experience (years)</label><input className="field" type="number" value={driverForm.experience} onChange={(e) => setDriverForm({ ...driverForm, experience: e.target.value })} placeholder="e.g. 5" /></div>
          <div><label className="label">Assign bus</label><Select value={driverForm.busId} onChange={(e) => setDriverForm({ ...driverForm, busId: e.target.value })}>{buses.map((b) => <option key={b.id} value={b.id}>{b.id} · {routes.find((r) => r.id === b.routeId)?.shortName ?? b.routeId}</option>)}</Select></div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted sm:col-span-2">The driver login is created for this school only. The driver sees only the assigned bus, its route and its student roster.</div>
        </form>
      </Modal>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.id} · ${selected.regNo}` : ''} description={selected?.model} width="max-w-lg">
        {selected && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-elevated p-4"><div className="flex items-center justify-between"><div><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Live status</div><div className="mt-1 font-display text-[18px] font-extrabold">{selected.status === 'on_trip' ? 'On trip' : selected.status === 'maintenance' ? 'In workshop' : 'Idle at depot'}</div></div><BusFront className="h-8 w-8 text-brand-600" /></div><div className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Speed', `${selected.speed} km/h`], ['ETA', `${selected.etaMin} min`], ['Fuel', `${selected.fuelLevel}%`]].map(([k, v]) => <div key={k} className="rounded-xl bg-surface p-2.5 ring-1 ring-line"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="mt-0.5 text-[13px] font-bold">{v}</div></div>)}</div></div>
            <dl className="space-y-2.5 rounded-2xl border border-line bg-surface p-4 text-[13px]">{[['Route', routes.find((r) => r.id === selected.routeId)?.name ?? selected.routeId], ['Driver', `${selected.driverName} · ${selected.driverPhone}`], ['Capacity', `${selected.capacity} seats`], ['Odometer', `${num(selected.odometer)} km`], ['Last GPS update', selected.lastGpsUpdate], ['GPS tracking add-on', selected.gpsEnabled ? 'Active (simulated feed)' : 'Not reporting'], ['Insurance expiry', fmtDate(selected.insuranceExpiry)], ['Permit expiry', fmtDate(selected.permitExpiry)], ['Fitness certificate expiry', fmtDate(selected.fitnessExpiry)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2 text-[12.5px] last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}</dl>
            <Callout tone={[selected.insuranceExpiry, selected.permitExpiry, selected.fitnessExpiry].some((d) => daysLeft(d) <= 45) ? 'amber' : 'green'} title="Compliance monitoring"><span>{[selected.insuranceExpiry, selected.permitExpiry, selected.fitnessExpiry].some((d) => daysLeft(d) <= 45) ? 'One or more documents expire within 45 days. The transport office and admin receive reminders at 45, 30, 15 and 7 days.' : 'All documents are valid for more than 45 days. Reminders will fire automatically as expiry approaches.'}</span></Callout>
            <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => navigate('/app/admin/maintenance')}><Wrench className="h-4 w-4" />Schedule maintenance</Button><Button variant="secondary" onClick={() => navigate('/app/admin/routes')}><MapPin className="h-4 w-4" />View route &amp; stops</Button></div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ----------------------------- Routes and stops --------------------------- */
export function AdminRoutesPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const routes = store.routes.filter((r) => r.tenantId === user.tenantId);
  const buses = store.buses.filter((b) => b.tenantId === user.tenantId);
  const students = store.students.filter((s) => s.tenantId === user.tenantId);
  const classOptions = useMemo(() => tenantClassOptions(store.generic.classes ?? [], user.tenantId), [store.generic.classes, user.tenantId]);
  const [activeId, setActiveId] = useState(routes[0]?.id ?? '');
  const [routeOpen, setRouteOpen] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [routeForm, setRouteForm] = useState({ name: '', shortName: '', busId: buses[0]?.id ?? '', distanceKm: '15' });
  const [stopsDraft, setStopsDraft] = useState<{ name: string; time: string; windowClose: string; kind: 'pickup' | 'drop' | 'both' }[]>([
    { name: '', time: '08:15', windowClose: '08:20', kind: 'pickup' },
    { name: 'School Campus Gate', time: '09:00', windowClose: '09:10', kind: 'drop' },
  ]);
  const openAddRoute = () => {
    setRouteForm({ name: '', shortName: '', busId: buses[0]?.id ?? '', distanceKm: '15' });
    setStopsDraft([
      { name: '', time: '08:15', windowClose: '08:20', kind: 'pickup' },
      { name: 'School Campus Gate', time: '09:00', windowClose: '09:10', kind: 'drop' },
    ]);
    setRouteError('');
    setRouteOpen(true);
  };
  const submitRoute = (e: FormEvent) => {
    e.preventDefault();
    const validStops = stopsDraft.filter((s) => s.name.trim());
    if (!routeForm.name.trim()) { setRouteError('Route name is required.'); return; }
    if (!validStops.length) { setRouteError('Add at least one stop with a name.'); return; }
    const res = store.addRoute({
      name: routeForm.name,
      shortName: routeForm.shortName,
      busId: routeForm.busId,
      distanceKm: Number(routeForm.distanceKm) || 10,
      stops: validStops,
    });
    if (!res.ok) { setRouteError(res.message); return; }
    store.toast('Route created', 'success', res.message);
    if (res.route) setActiveId(res.route.id);
    setRouteOpen(false);
  };
  const route = routes.find((r) => r.id === activeId) ?? routes[0];

  const routeModal = (
    <Modal open={routeOpen} onClose={() => setRouteOpen(false)} title="Create a bus route" description="Define the route, assign a bus, and add pickup/drop stops." size="lg"
      footer={<><Button variant="secondary" onClick={() => setRouteOpen(false)}>Cancel</Button><Button type="submit" form="admin-add-route"><Plus className="h-4 w-4" />Create route</Button></>}
    >
      <form id="admin-add-route" onSubmit={submitRoute} className="space-y-4">
        {routeError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{routeError}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Route name *</label><input className="field" value={routeForm.name} onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })} placeholder="e.g. Main Road – School Campus" /></div>
          <div><label className="label">Short name</label><input className="field" value={routeForm.shortName} onChange={(e) => setRouteForm({ ...routeForm, shortName: e.target.value })} placeholder="e.g. Route 1" /></div>
          <div><label className="label">Assign bus</label><Select value={routeForm.busId} onChange={(e) => setRouteForm({ ...routeForm, busId: e.target.value })}><option value="">Unassigned</option>{buses.map((b) => <option key={b.id} value={b.id}>{b.id} · {b.regNo}</option>)}</Select></div>
          <div><label className="label">Distance (km)</label><input className="field" type="number" min={1} value={routeForm.distanceKm} onChange={(e) => setRouteForm({ ...routeForm, distanceKm: e.target.value })} /></div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><label className="label !mb-0">Stops</label><Button type="button" size="sm" variant="secondary" onClick={() => setStopsDraft([...stopsDraft, { name: '', time: '08:30', windowClose: '08:35', kind: 'pickup' }])}><Plus className="h-3.5 w-3.5" />Add stop</Button></div>
          <div className="space-y-2">
            {stopsDraft.map((st, idx) => (
              <div key={idx} className="grid gap-2 rounded-xl border border-line bg-elevated p-2.5 sm:grid-cols-[1.5fr_0.8fr_0.8fr_0.9fr_auto]">
                <input className="field" placeholder={`Stop ${idx + 1} name`} value={st.name} onChange={(e) => setStopsDraft(stopsDraft.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} />
                <input className="field" type="time" value={st.time} onChange={(e) => setStopsDraft(stopsDraft.map((x, i) => (i === idx ? { ...x, time: e.target.value } : x)))} />
                <input className="field" type="time" value={st.windowClose} onChange={(e) => setStopsDraft(stopsDraft.map((x, i) => (i === idx ? { ...x, windowClose: e.target.value } : x)))} />
                <Select value={st.kind} onChange={(e) => setStopsDraft(stopsDraft.map((x, i) => (i === idx ? { ...x, kind: e.target.value as 'pickup' | 'drop' | 'both' } : x)))}><option value="pickup">Pickup</option><option value="both">Both</option><option value="drop">Drop</option></Select>
                <Button type="button" size="sm" variant="ghost" disabled={stopsDraft.length <= 1} onClick={() => setStopsDraft(stopsDraft.filter((_, i) => i !== idx))}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );

  if (!route) return (
    <div>
      <PageHeader eyebrow="Transport operations" title="Routes & Pickup Stops" subtitle="Create bus routes, stops, pickup windows and student allocations." actions={<Button onClick={openAddRoute}><Plus className="h-4 w-4" />Add route</Button>} />
      <Card><EmptyState icon={RouteIcon} title="No routes configured" description="Create your school's first bus route and pickup stops." action={<Button onClick={openAddRoute}><Plus className="h-4 w-4" />Add route</Button>} /></Card>
      {routeModal}
    </div>
  );

  const bus = buses.find((b) => b.id === route.busId);
  const assigned = students.filter((s) => s.busId === route.busId);
  const trip = store.trips.find((t) => t.tenantId === user.tenantId && t.busId === route.busId && t.status === 'active');

  return (
    <div>
      <PageHeader eyebrow="Transport operations" title="Routes & Pickup Stops" subtitle="Route paths, stop schedules, pickup windows, geofence stops and the students allocated to each bus."
        actions={<><Button variant="secondary" onClick={() => downloadCSV('route-stops.csv', routes.flatMap((r) => r.stops.map((s, i) => ({ Route: r.id, Bus: r.busId, Stop: i + 1, Name: s.name, Scheduled: s.time, WindowCloses: s.windowClose, Type: s.kind }))))}><Download className="h-4 w-4" />Export stops</Button><Button onClick={openAddRoute}><Plus className="h-4 w-4" />Add route</Button></>}
      />
      {routeModal}
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        {routes.map((r) => <button key={r.id} onClick={() => setActiveId(r.id)} className={cn('shrink-0 rounded-xl border px-4 py-2.5 text-left transition', activeId === r.id ? 'border-brand-600 bg-brand-50 shadow-sm dark:bg-brand-500/10' : 'border-line bg-surface hover:bg-elevated')}><div className="text-[12.5px] font-bold text-ink">{r.shortName} <span className="font-mono text-[10.5px] font-normal text-muted">· {r.busId}</span></div><div className="mt-0.5 text-[11px] text-muted">{r.stops.length} stops · {r.distanceKm} km</div></button>)}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">{route.shortName} · {route.name}</h3><p className="mt-0.5 text-xs text-muted">Assigned bus {route.busId} · {bus?.driverName} · {assigned.length} students allocated</p></div>{trip ? <Badge tone="green" dot>On trip · stop {trip.currentStopIndex + 1}</Badge> : <Badge tone="gray" dot>Not on trip</Badge>}</div>
          <div className="p-4"><BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} busId={route.busId} height="h-[330px]" speed={bus?.speed ?? 0} etaMin={bus?.etaMin ?? 0} /></div>
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[640px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">#</th><th className="border-b border-line px-5 py-3">Stop</th><th className="border-b border-line px-5 py-3">Scheduled</th><th className="border-b border-line px-5 py-3">Window closes</th><th className="border-b border-line px-5 py-3">Type</th><th className="border-b border-line px-5 py-3">Students</th><th className="border-b border-line px-5 py-3">Geofence</th></tr></thead>
              <tbody>{route.stops.map((s, i) => <tr key={s.id} className={cn('border-b border-line/70 last:border-0', trip && i === trip.currentStopIndex && 'bg-amber-50/50 dark:bg-amber-500/[0.06]')}><td className="px-5 py-3 font-mono text-[11.5px] text-muted">{String(i + 1).padStart(2, '0')}</td><td className="px-5 py-3 text-[12.5px] font-semibold text-ink">{s.name}</td><td className="px-5 py-3 font-mono text-[11.5px] text-ink/75">{clock12(s.time)}</td><td className="px-5 py-3 font-mono text-[11.5px] text-ink/75">{clock12(s.windowClose)}</td><td className="px-5 py-3"><Badge tone={s.kind === 'pickup' ? 'green' : s.kind === 'drop' ? 'blue' : 'violet'}>{s.kind}</Badge></td><td className="px-5 py-3 text-[12.5px] tabular-nums">{assigned.filter((st) => st.stopIndex === i).length}</td><td className="px-5 py-3 text-[11.5px] text-muted">150 m radius</td></tr>)}</tbody></table>
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Allocation by stop</h3><p className="mt-0.5 text-xs text-muted">Students on {route.busId} · pickup and drop planning</p>
            <div className="mt-4 space-y-3">
              {route.stops.map((s, i) => {
                const count = assigned.filter((st) => st.stopIndex === i).length;
                return <div key={s.id}><div className="mb-1 flex items-center justify-between text-[12.5px]"><span className="font-medium text-ink/85">{s.name}</span><span className="font-semibold tabular-nums">{count} student{count === 1 ? '' : 's'}</span></div><Progress value={assigned.length ? (count / Math.max(...route.stops.map((_, idx) => assigned.filter((st) => st.stopIndex === idx).length), 1)) * 100 : 0} tone={s.kind === 'pickup' ? 'brand' : 'blue'} /></div>;
              })}
            </div>
            <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Pickup windows close at the listed time. The absence engine runs only after the window closes for that stop, so routes with later pickups never mark students absent early.</div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Students on this bus</h3>
            <div className="mt-3 space-y-1.5">
              {assigned.map((s) => <div key={s.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-elevated"><Avatar name={s.name} src={s.photo} size="sm" /><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{s.name}</div><div className="text-[10.5px] text-muted">{s.id} · {s.className} · {route.stops[s.stopIndex ?? 0]?.name}</div></div><span className="font-mono text-[10.5px] text-muted">{route.stops[s.stopIndex ?? 0]?.time}</span></div>)}
              {assigned.length === 0 && <div className="rounded-xl border border-dashed border-line p-5 text-center text-[12px] text-muted">No students are allocated to this bus yet.</div>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Reports & Analytics ----------------------- */
export function AdminAnalyticsPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const students = store.students.filter((s) => s.tenantId === user.tenantId);
  const classOptions = useMemo(() => tenantClassOptions(store.generic.classes ?? [], user.tenantId), [store.generic.classes, user.tenantId]);
  const depts = store.departments.filter((d) => d.tenantId === user.tenantId).map((d) => ({ name: d.code, students: d.students, placement: d.placementRate, attendance: d.attendance, cgpa: d.avgCgpa }));
  const risk = [...students].filter((s) => s.risk !== 'Low').sort((a, b) => (a.risk === 'High' ? -1 : 1) - (b.risk === 'High' ? -1 : 1) || a.attendance - b.attendance);
  const totalStudents = depts.reduce((a, d) => a + d.students, 0) || students.length;
  const avgAttendance = students.length ? Math.round(students.reduce((a, s) => a + s.attendance, 0) / students.length) : 0;
  const placementDepts = depts.filter((d) => d.placement > 0);
  const placementRate = placementDepts.length ? Math.round(placementDepts.reduce((a, d) => a + d.placement, 0) / placementDepts.length) : null;
  const feeDemand = students.reduce((a, s) => a + s.feeTotal, 0);
  const feeCollected = students.reduce((a, s) => a + s.feePaid, 0);
  const feePct = feeDemand ? Math.round((feeCollected / feeDemand) * 100) : 0;
  const [tab, setTab] = useState<'overview' | 'risk'>('overview');

  return (
    <div>
      <PageHeader eyebrow="Institution intelligence" title="Reports & Analytics" subtitle="Enrolment, attendance, academic risk, fee position and placement outcomes. AI risk flags are advisory and require a mentor or committee review before any action."
        actions={<Button variant="secondary" onClick={() => downloadCSV('academic-risk-advisory.csv', risk.map((s) => ({ ID: s.id, Name: s.name, Class: s.className, Attendance: s.attendance, CGPA: s.cgpa, Backlogs: s.backlogs, FeeDue: s.feeTotal - s.feePaid, Risk: s.risk })))}><Download className="h-4 w-4" />Export risk list</Button>}
      />
      <div className="mb-5 flex gap-1 rounded-xl bg-elevated p-1 ring-1 ring-line sm:w-fit">{[['overview', 'Institution overview'], ['risk', `Academic risk · ${risk.length}`]].map(([k, l]) => <button key={k} onClick={() => setTab(k as typeof tab)} className={cn('flex-1 rounded-lg px-4 py-2 text-[12.5px] font-semibold transition sm:flex-none', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>

      {tab === 'overview' ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[['Enrolment', num(totalStudents), students.length ? `${students.length} student records` : 'No students yet'], ['Average attendance', students.length ? `${avgAttendance}%` : '—', students.length ? 'From student attendance records' : 'No attendance data yet'], ['Placement rate 2026', placementRate !== null ? `${placementRate}%` : '—', placementDepts.length ? `${placementDepts.length} departments with data` : 'No placement data yet'], ['Fee collection YTD', inr(feeCollected, true), feeDemand ? `${feePct}% of ${inr(feeDemand, true)} demand` : 'No fee records yet']].map(([k, v, s]) => <Card key={k} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{v}</div><div className="mt-0.5 text-[11.5px] text-brand-700 dark:text-brand-300">{s}</div></Card>)}
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <h3 className="font-display text-[15px] font-bold">Students by department</h3><p className="mt-0.5 text-xs text-muted">Share of total enrolment</p>
              {depts.length === 0 && <div className="mt-4 flex h-[220px] items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No department data yet. Add departments to see enrolment share.</div>}
              <div className={cn('mt-3 flex flex-col items-center gap-5 sm:flex-row', depts.length === 0 && 'hidden')}>
                <div className="h-[220px] w-full sm:w-1/2"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={depts} dataKey="students" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} stroke="none">{depts.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
                <div className="w-full space-y-2.5 sm:w-1/2">{depts.map((d, i) => <div key={d.name} className="flex items-center justify-between text-[12.5px]"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />{d.name}</span><span className="font-semibold tabular-nums">{num(d.students)}</span></div>)}</div>
              </div>
            </Card>
            <Card>
              <h3 className="font-display text-[15px] font-bold">Placement rate by department</h3><p className="mt-0.5 text-xs text-muted">2026 graduating batch · % placed</p>
              {placementDepts.length === 0 && <div className="mt-4 flex h-[230px] items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No placement data yet. Add placement rates to departments to see this chart.</div>}
              <div className={cn('mt-4 h-[230px]', placementDepts.length === 0 && 'hidden')}><ResponsiveContainer width="100%" height="100%"><BarChart data={placementDepts} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="name" tick={{ fontSize: 11.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} /><Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Placed']} /><Bar dataKey="placement" radius={[7, 7, 3, 3]} maxBarSize={46}>{depts.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div>
            </Card>
          </div>
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold">Department scorecard</h3><p className="mt-0.5 text-xs text-muted">Enrolment, attendance, academic average and placement</p></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Department</th><th className="border-b border-line px-5 py-3">Students</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">Avg CGPA</th><th className="border-b border-line px-5 py-3">Placement</th></tr></thead><tbody>{depts.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-[12.5px] text-muted">No department data yet. Add departments to see the scorecard.</td></tr> : depts.map((d) => <tr key={d.name} className="border-b border-line/70 last:border-0"><td className="px-5 py-3.5 text-[13px] font-semibold text-ink">{d.name}</td><td className="px-5 py-3.5 text-[13px] tabular-nums">{num(d.students)}</td><td className="px-5 py-3.5"><div className="flex items-center gap-2"><Progress value={d.attendance} tone={d.attendance >= 85 ? 'brand' : 'amber'} className="w-20" /><span className="text-[12px] font-semibold tabular-nums">{d.attendance}%</span></div></td><td className="px-5 py-3.5 text-[13px] font-semibold tabular-nums">{d.cgpa.toFixed(1)}</td><td className="px-5 py-3.5">{d.placement ? <Badge tone={d.placement >= 85 ? 'green' : 'amber'}>{d.placement}%</Badge> : <span className="text-[12px] text-muted">—</span>}</td></tr>)}</tbody></table></div>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          <Callout tone="amber" title="AI academic risk detection is advisory only" action={<Badge tone="amber"><Sparkles className="h-3 w-3" />Human review required</Badge>}>
            The flags below combine attendance (&lt;75%), backlogs, CGPA and fee arrears from the sample workspace. A mentor or academic committee must review each case before any action such as condonation, probation or parent escalation.
          </Callout>
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Students needing support</h3><p className="mt-0.5 text-xs text-muted">Sample workspace · sorted by risk, then attendance</p></div><div className="flex gap-1.5"><Badge tone="red">{students.filter((s) => s.risk === 'High').length} high</Badge><Badge tone="amber">{students.filter((s) => s.risk === 'Medium').length} medium</Badge></div></div>
            {risk.length === 0 ? <EmptyState icon={CheckCircle2} title="No students at risk" description="Every sampled student is above the attendance and CGPA thresholds." /> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Class</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">CGPA</th><th className="border-b border-line px-5 py-3">Backlogs</th><th className="border-b border-line px-5 py-3">Fee due</th><th className="border-b border-line px-5 py-3">Risk</th><th className="border-b border-line px-5 py-3">Suggested support · advisory</th></tr></thead><tbody>{risk.map((s) => { const flags = [s.attendance < 75 ? 'attendance shortage' : '', s.backlogs >= 2 ? `${s.backlogs} backlogs` : '', s.cgpa < 6.5 ? 'low CGPA' : '', s.feeTotal - s.feePaid > 30000 ? 'fee arrears' : ''].filter(Boolean); return <tr key={s.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3.5"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id}</div></div></div></td><td className="px-5 py-3.5 text-[12.5px] text-muted">{s.className}</td><td className="px-5 py-3.5"><span className={cn('text-[12.5px] font-semibold tabular-nums', s.attendance < 75 && 'text-rose-600 dark:text-rose-300')}>{s.attendance}%</span></td><td className="px-5 py-3.5 text-[12.5px] tabular-nums">{s.cgpa.toFixed(1)}</td><td className="px-5 py-3.5 text-[12.5px] tabular-nums">{s.backlogs}</td><td className="px-5 py-3.5 text-[12.5px] tabular-nums text-amber-700 dark:text-amber-300">{inr(s.feeTotal - s.feePaid)}</td><td className="px-5 py-3.5"><Badge tone={s.risk === 'High' ? 'red' : 'amber'} dot>{s.risk}</Badge></td><td className="px-5 py-3.5"><div className="max-w-[260px] text-[11.5px] leading-relaxed text-muted">{flags.length ? `Flags: ${flags.join(', ')}. ` : ''}Schedule a mentor review and a parent call; offer remedial classes and a weekly study plan.</div></td></tr>; })}</tbody></table></div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Classes & Sections ------------------------- */
export function AdminClassesPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addGeneric, removeGeneric, toast } = store;
  const tenantStudents = store.students.filter((s) => s.tenantId === user.tenantId);
  const classRecords = (store.generic.classes ?? []).filter((r) => r.tenantId === user.tenantId);
  const [search, setSearch] = useState('');
  const [newSections, setNewSections] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const sectionsFor = (className: string) => classRecords
    .filter((r) => String(r.className) === className)
    .sort((a, b) => String(a.section).localeCompare(String(b.section)));

  const studentsIn = (className: string, section: string) =>
    tenantStudents.filter((s) => s.className === classLabel(className, section)).length;

  const shownClasses = SCHOOL_CLASS_NAMES.filter((c) => !search.trim() || c.toLowerCase().includes(search.trim().toLowerCase()));

  const addSection = (className: string) => {
    const raw = (newSections[className] ?? '').trim().toUpperCase();
    if (!raw) { setError(`Enter a section name for ${className}.`); return; }
    if (!/^[A-Z0-9]{1,3}$/.test(raw)) { setError('Section must be 1 to 3 letters or numbers, e.g. A or B1.'); return; }
    if (sectionsFor(className).some((r) => String(r.section).toUpperCase() === raw)) { setError(`Section ${raw} already exists for ${className}.`); return; }
    addGeneric('classes', { className, section: raw, stage: classStage(className), room: '', advisor: '', students: 0 });
    setNewSections((v) => ({ ...v, [className]: '' }));
    setError('');
    toast('Section added', 'success', `${className}-${raw} is ready for students and teachers.`);
  };

  const removeSection = (className: string, section: string, id: string) => {
    const count = studentsIn(className, section);
    if (count > 0) { setError(`Move the ${count} student(s) in ${className}-${section} to another section before removing it.`); return; }
    removeGeneric('classes', id);
    setError('');
    toast('Section removed', 'info', `${className}-${section} was removed.`);
  };

  const allSections = classRecords.length;
  const fullSections = classRecords.filter((r) => studentsIn(String(r.className), String(r.section)) > 0).length;

  return (
    <div>
      <PageHeader
        eyebrow="Academics · school structure"
        title="Classes & Sections"
        subtitle="Class-wise sections from Pre-KG to Class 10. Add or remove sections for a class. Students, teachers, exams and timetables use the same class labels, for example Class 5-A."
      />
      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Classes</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{SCHOOL_CLASS_NAMES.length}</div><div className="mt-0.5 text-[11.5px] text-muted">Pre-KG to Class 10</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Sections</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{allSections}</div><div className="mt-0.5 text-[11.5px] text-muted">{fullSections} with students</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Students placed</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{tenantStudents.length}</div><div className="mt-0.5 text-[11.5px] text-muted">Across all class sections</div></Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search a class, e.g. Class 5…" />
          <div className="text-[11.5px] text-muted">Each class starts with sections A and B. Add more sections when a class grows.</div>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
          {shownClasses.map((className) => {
            const list = sectionsFor(className);
            const total = list.reduce((sum, r) => sum + studentsIn(className, String(r.section)), 0);
            return (
              <div key={className} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-[16px] font-extrabold text-ink">{className}</div>
                    <div className="mt-0.5 text-[11px] text-muted">{classStage(className)} · {list.length} section{list.length === 1 ? '' : 's'}</div>
                  </div>
                  <Badge tone="green">{total} student{total === 1 ? '' : 's'}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {list.map((r) => {
                    const section = String(r.section);
                    return (
                      <span key={r.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] font-semibold text-ink">
                        {className}-{section}
                        <button type="button" onClick={() => removeSection(className, section, r.id)} className="rounded p-0.5 text-muted transition hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove section ${className}-${section}`} title="Remove section"><Trash2 className="h-3.5 w-3.5" /></button>
                      </span>
                    );
                  })}
                  {list.length === 0 && <span className="text-[12px] text-muted">No sections yet. Add the first section below.</span>}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    className="field max-w-[130px]"
                    placeholder="e.g. C"
                    value={newSections[className] ?? ''}
                    onChange={(e) => setNewSections({ ...newSections, [className]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSection(className); } }}
                    aria-label={`New section for ${className}`}
                  />
                  <Button size="sm" variant="secondary" onClick={() => addSection(className)}><Plus className="h-3.5 w-3.5" />Add section</Button>
                </div>
              </div>
            );
          })}
          {shownClasses.length === 0 && <div className="col-span-full py-8 text-center text-[12.5px] text-muted">No class matches “{search}”. Try Class 1 to Class 10, Pre-KG, LKG or UKG.</div>}
        </div>
      </Card>
    </div>
  );
}
