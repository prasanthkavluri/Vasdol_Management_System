import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity, AlertTriangle, ArrowRight, Award, BarChart3, BookOpen, CalendarDays, CheckCircle2, CheckSquare, Clock, GraduationCap,
  LineChart, RefreshCw, Sparkles, Users, XCircle,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Badge, Button, Callout, Card, EmptyState, PageHeader, Progress, StatusPill } from '../../components/ui';
import { CHART_COLORS, cn, fmtDate, todayISO } from '../../lib/utils';
import { matchesDepartment } from '../../lib/school';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';
import { GenericModule } from '../shared/GenericModule';

const tooltipStyle = { borderRadius: 12, border: '1px solid rgba(120,130,120,0.25)', background: '#fff', fontSize: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

function useCse() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const deptCode = user.department || 'High School';
  const dept = store.departments.find((d) => d.tenantId === user.tenantId && (d.code.toLowerCase() === deptCode.toLowerCase() || d.name.toLowerCase() === deptCode.toLowerCase()));
  const students = store.students.filter((s) => s.tenantId === user.tenantId && matchesDepartment(s.department, deptCode, dept?.name));
  const teachers = store.teachers.filter((t) => t.tenantId === user.tenantId && matchesDepartment(t.department, deptCode, dept?.name));
  const classes = Array.from(new Set([...teachers.flatMap((t) => t.classes), ...students.map((s) => s.className)])).filter(Boolean);
  const teacherName = user.name;
  return { user, store, deptCode, classes, students, teachers, teacherName };
}

/* --------------------------- Subject Allocation ---------------------------- */
export function SubjectAllocationPage() {
  const { store, students, user, deptCode } = useCse();
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === user.tenantId && s.department === deptCode);
  const byTeacher = useMemo(() => {
    const map: Record<string, { name: string; subjects: number; credits: number }> = {};
    subjects.forEach((s) => { const t = String(s.teacher ?? 'Unallocated'); map[t] = map[t] ?? { name: t, subjects: 0, credits: 0 }; map[t].subjects += 1; map[t].credits += Number(s.credits ?? 0); });
    return Object.values(map);
  }, [subjects]);
  return (
    <div>
      <GenericModule module="subjects" onlyField={{ key: 'department', values: [deptCode] }} titleOverride="Subject Allocation" />
      <Card className="mt-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">Allocation summary · {deptCode}</h3><p className="mt-0.5 text-xs text-muted">{subjects.length} subjects allocated across {byTeacher.length} faculty for the current semester · {students.length} students in the demo cohort</p></div><Badge tone="green">Department-scoped view</Badge></div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{byTeacher.map((t) => <div key={t.name} className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[12.5px] font-bold text-ink">{t.name}</div><div className="mt-1 text-[11.5px] text-muted">{t.subjects} subject{t.subjects > 1 ? 's' : ''} · {t.credits} credits this semester</div><Progress value={Math.min(100, t.credits * 8)} tone={t.credits > 10 ? 'amber' : 'brand'} className="mt-2" /></div>)}</div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted">Open a subject row to edit the allocated faculty, credits or section. Only subjects belonging to {deptCode} are shown; other departments are outside your data scope.</p>
      </Card>
    </div>
  );
}

/* ------------------------------ Faculty Workload --------------------------- */
export function HodWorkloadPage() {
  const navigate = useNavigate();
  const { store, teachers, user, deptCode } = useCse();
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === user.tenantId && s.department === deptCode);
  const rows = teachers.map((t) => ({
    ...t,
    subjectCount: subjects.filter((s) => s.teacher === t.name).length,
    slots: (store.generic.timetable ?? []).filter((x) => x.tenantId === user.tenantId && x.teacher === t.name).length,
  }));
  const totalHours = rows.reduce((a, t) => a + t.workloadHours, 0);
  const overloaded = rows.filter((t) => t.workloadHours > 18);
  const under = rows.filter((t) => t.workloadHours < 12);
  const chart = rows.map((t) => ({ name: t.name.replace(/^(Dr\.|Prof\.)\s*/, '').split(' ')[0], Hours: t.workloadHours, limit: 18 }));

  return (
    <div>
      <PageHeader eyebrow="Department office · workload" title="Faculty Workload" subtitle={`Weekly teaching load for every ${deptCode} faculty member against the 18-hour guideline. Use this to balance subject allocation before the next semester.`} actions={<Button onClick={() => navigate('/app/hod/subjects')}><BookOpen className="h-4 w-4" />Subject allocation</Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Total weekly teaching hours</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{totalHours} <span className="text-[13px] font-semibold text-muted">hrs</span></div><div className="text-[11.5px] text-muted">Across {rows.length} {deptCode} faculty · average {rows.length ? (totalHours / rows.length).toFixed(1) : '0'} hrs</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Above guideline</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', overloaded.length ? 'text-amber-600 dark:text-amber-300' : '')}>{overloaded.length}</div><div className="text-[11.5px] text-muted">{overloaded.length ? overloaded.map((t) => t.name).join(', ') : 'Every faculty member is within 18 hrs'}</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">With spare capacity</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-brand-700 dark:text-brand-300">{under.length}</div><div className="text-[11.5px] text-muted">{under.length ? under.map((t) => t.name).join(', ') : 'No faculty below 12 hrs'}</div></Card>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold">Workload by faculty</h3><p className="mt-0.5 text-xs text-muted">Hours per week · guideline 12–18 hours</p></div>
          <div className="space-y-1 divide-y divide-line">
            {rows.map((t) => (
              <div key={t.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3"><Avatar name={t.name} src={t.photo} size="md" /><div className="min-w-0"><div className="truncate text-[13px] font-semibold text-ink">{t.name} <span className="font-normal text-muted">· {t.designation.replace('Assistant ', 'Asst. ').replace('Associate ', 'Assoc. ')}</span></div><div className="mt-0.5 text-[11px] text-muted">{t.subjects.join(', ') || 'No subjects listed'} · {t.subjectCount} allocated subject(s) · {t.slots} timetable slot(s)</div></div></div>
                <div className="w-full shrink-0 sm:w-48"><div className="flex items-center justify-between text-[11.5px]"><span className="text-muted">Weekly load</span><span className={cn('font-bold tabular-nums', t.workloadHours > 18 ? 'text-amber-600 dark:text-amber-300' : t.workloadHours < 12 ? 'text-sky-600 dark:text-sky-300' : 'text-brand-700 dark:text-brand-300')}>{t.workloadHours} hrs</span></div><Progress value={(t.workloadHours / 18) * 100} tone={t.workloadHours > 18 ? 'amber' : t.workloadHours < 12 ? 'blue' : 'brand'} className="mt-1.5" /><div className="mt-1 text-[10px] text-muted">{t.workloadHours > 18 ? 'Above guideline' : t.workloadHours < 12 ? 'Spare capacity' : 'Balanced'}</div></div>
              </div>
            ))}
            {rows.length === 0 && <EmptyState icon={Users} title={`No ${deptCode} faculty yet`} description="Add faculty from Faculty Management to see the workload." />}
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Weekly hours at a glance</h3>
            <div className="mt-3 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="Hours" radius={[6, 6, 0, 0]} barSize={26}>{chart.map((c, i) => <Cell key={i} fill={c.Hours > 18 ? '#16A6A1' : c.Hours < 12 ? '#356AE6' : '#356AE6'} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#356AE6]" />Balanced 12–18 hrs</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#16A6A1]" />Above 18 hrs</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#356AE6]" />Below 12 hrs</span></div>
          </Card>
          <Card className="!bg-elevated">
            <div className="flex items-start gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-line dark:bg-brand-500/15 dark:text-brand-300"><Sparkles className="h-4 w-4" /></div><div><h3 className="font-display text-[14px] font-bold">AI workload suggestion <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Advisory</span></h3><p className="mt-1 text-[12px] leading-relaxed text-muted">{overloaded.length > 0 ? `${overloaded[0].name} is carrying ${overloaded[0].workloadHours} hours per week. ${under.length ? `Consider moving one section to ${under[0].name} who has ${under[0].workloadHours} hours.` : 'Consider a visiting faculty member or adjusting lab batches.'}` : 'Teaching load is balanced within the 12–18 hour guideline across the department.'} This is a rule-based suggestion; the HOD makes the final allocation decision.</p></div></div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Timetable Approval --------------------------- */
export function HodTimetablePage() {
  const navigate = useNavigate();
  const { store, user, deptCode, classes } = useCse();
  const [day, setDay] = useState('all');
  const [status, setStatus] = useState('all');
  const allSlots = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && classes.includes(String(t.className ?? '')));
  const approvals = (store.generic.timetableApprovals ?? []).filter((a) => a.tenantId === user.tenantId);
  const rows = allSlots.map((slot) => ({ slot, approval: approvals.find((a) => a.slotId === slot.id) })).filter(({ slot, approval }) => (day === 'all' || slot.day === day) && (status === 'all' || (status === 'approved' ? !!approval : !approval)));
  const approvedCount = allSlots.filter((s) => approvals.some((a) => a.slotId === s.id)).length;
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const pending = allSlots.length - approvedCount;

  const approve = (slotId: string) => {
    const slot = allSlots.find((s) => s.id === slotId);
    if (!slot) return;
    store.addGeneric('timetableApprovals', { slotId, subject: String(slot.subject), className: String(slot.className), day: String(slot.day), time: String(slot.time), teacher: String(slot.teacher), room: String(slot.room), status: 'Approved', approvedBy: user.name, approvedOn: todayISO() });
    store.toast('Timetable slot approved', 'success', `${slot.subject} · ${slot.className} · ${slot.day} ${slot.time} approved by ${user.name}.`);
  };
  const approveAll = () => {
    const todo = allSlots.filter((s) => !approvals.some((a) => a.slotId === s.id));
    todo.forEach((slot) => store.addGeneric('timetableApprovals', { slotId: slot.id, subject: String(slot.subject), className: String(slot.className), day: String(slot.day), time: String(slot.time), teacher: String(slot.teacher), room: String(slot.room), status: 'Approved', approvedBy: user.name, approvedOn: todayISO() }));
    store.toast(`All ${deptCode} slots approved`, 'success', `${todo.length} timetable slot(s) approved.`);
  };
  const revoke = (slotId: string, approvalId: string) => {
    store.removeGeneric('timetableApprovals', approvalId);
    store.toast('Approval revoked', 'info', 'The slot is back in the pending review queue.');
  };

  return (
    <div>
      <PageHeader eyebrow="Department office · timetable" title="Timetable Approval" subtitle={`Review and approve the weekly ${deptCode} timetable before it is published to students and faculty. Only slots for ${classes.join(', ') || 'this department'} are visible to you.`} actions={<><Button variant="secondary" onClick={() => navigate('/app/hod/subjects')}><BookOpen className="h-4 w-4" />Subject allocation</Button><Button onClick={approveAll} disabled={pending === 0}><CheckSquare className="h-4 w-4" />Approve all pending{pending ? ` (${pending})` : ''}</Button></>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">{deptCode} slots this week</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{allSlots.length}</div><div className="text-[11.5px] text-muted">Across {classes.join(', ') || deptCode}</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Approved</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-brand-700 dark:text-brand-300">{approvedCount}</div><div className="text-[11.5px] text-muted">Ready to publish</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Pending review</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', pending ? 'text-amber-600 dark:text-amber-300' : '')}>{pending}</div><div className="text-[11.5px] text-muted">Awaiting HOD approval</div></Card>
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-canvas p-1">{[['all', 'All days'], ['approved', 'Approved'], ['pending', 'Pending']].map(([k, l]) => <button key={k} onClick={() => setStatus(k)} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition', status === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
          <div className="ml-auto flex gap-1.5"><button onClick={() => setDay('all')} className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', day === 'all' ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:text-ink')}>All</button>{days.map((d) => <button key={d} onClick={() => setDay(d)} className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', day === d ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:text-ink')}>{d.slice(0, 3)}</button>)}</div>
        </div>
        {rows.length === 0 ? <EmptyState icon={CalendarDays} title={status === 'pending' ? 'Nothing pending' : 'No timetable slots here'} description="Try another day or status filter." /> : (
          <div className="divide-y divide-line">{rows.map(({ slot, approval }) => (
            <div key={slot.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-elevated text-center ring-1 ring-line"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">{String(slot.day).slice(0, 3)}</span><span className="mt-0.5 text-[11px] font-extrabold leading-none text-ink">{String(slot.time).split(' – ')[0]}</span></div>
                <div><div className="flex flex-wrap items-center gap-2"><span className="text-[13.5px] font-bold text-ink">{String(slot.subject)}</span><Badge tone="green">{String(slot.className)}</Badge>{approval ? <StatusPill status="Approved" /> : <StatusPill status="Pending" />}</div><div className="mt-1 text-[11.5px] text-muted">{String(slot.time)} · {String(slot.room)} · {String(slot.teacher)}</div>{approval && <div className="mt-1 text-[10.5px] text-brand-700 dark:text-brand-300">Approved by {String(approval.approvedBy)} on {fmtDate(String(approval.approvedOn))}</div>}</div>
              </div>
              {approval ? <Button size="sm" variant="secondary" className="shrink-0" onClick={() => revoke(String(slot.id), String(approval.id))}><RefreshCw className="h-3.5 w-3.5" />Revoke approval</Button> : <Button size="sm" className="shrink-0" onClick={() => approve(String(slot.id))}><CheckCircle2 className="h-3.5 w-3.5" />Approve slot</Button>}
            </div>
          ))}</div>
        )}
        <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] leading-relaxed text-muted sm:px-5">Approvals are recorded with your name and date. Once all slots are approved, the school admin can publish the timetable from the school workspace. Editing the master timetable requires the admin to resubmit the changed slots for review.</div>
      </Card>
    </div>
  );
}

/* ------------------------------ Leave Approvals ---------------------------- */
export function HodLeaveApprovals() {
  const { store, user, teachers, deptCode } = useCse();
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const all = (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId && String(l.role ?? '').toUpperCase().includes(deptCode.toUpperCase()));
  const pendingCount = all.filter((l) => l.status === 'Pending').length;
  const rows = tab === 'pending' ? all.filter((l) => l.status === 'Pending') : all;
  const approvedCount = all.filter((l) => l.status === 'Approved').length;
  const rejectedCount = all.filter((l) => l.status === 'Rejected').length;

  const decide = (id: string, decision: 'Approved' | 'Rejected') => {
    const row = all.find((l) => l.id === id);
    if (!row) return;
    store.updateGeneric('leaveRequests', id, { status: decision, decidedBy: user.name, decidedOn: todayISO() });
    const staff = store.users.find((u) => u.role === 'teacher' && u.tenantId === user.tenantId && u.name === row.staffName);
    if (staff) {
      store.sendNotification({ tenantId: user.tenantId, recipientRole: 'teacher', recipientUserId: staff.id, title: `Leave request ${decision.toLowerCase()}`, message: `Your ${String(row.type).toLowerCase()} request for ${fmtDate(String(row.from))}${row.from !== row.to ? ` – ${fmtDate(String(row.to))}` : ''} was ${decision.toLowerCase()} by ${user.name} (HOD).`, category: 'system', severity: decision === 'Approved' ? 'success' : 'warning', channels: ['inapp', 'email'], link: '/app/teacher/leave' });
    }
    store.toast(`Leave ${decision.toLowerCase()}`, decision === 'Approved' ? 'success' : 'info', `${String(row.staffName)} · ${String(row.type)} · ${fmtDate(String(row.from))}${row.from !== row.to ? ` – ${fmtDate(String(row.to))}` : ''}.`);
  };

  return (
    <div>
      <PageHeader eyebrow="Department office · approvals" title="Leave Approvals" subtitle={`Approve or reject staff leave requests for ${deptCode} faculty. Decisions are recorded with your name and shared with the staff member and the school admin.`} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Pending your decision</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', pendingCount ? 'text-amber-600 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300')}>{pendingCount}</div><div className="text-[11.5px] text-muted">{deptCode} staff leave requests</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Approved this cycle</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{approvedCount}</div><div className="text-[11.5px] text-muted">Staff informed automatically</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Rejected</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{rejectedCount}</div><div className="text-[11.5px] text-muted">Reason visible to the staff member</div></Card>
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
          <div className="flex gap-1 rounded-xl bg-canvas p-1">{[['pending', `Pending${pendingCount ? ` · ${pendingCount}` : ''}`], ['all', 'All requests']].map(([k, l]) => <button key={k} onClick={() => setTab(k as 'pending' | 'all')} className={cn('rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{k === 'all' ? `All ${deptCode} requests` : l}</button>)}</div>
          <Badge tone="gray">Scope: {deptCode} department</Badge>
        </div>
        {rows.length === 0 ? <EmptyState icon={CheckCircle2} title={tab === 'pending' ? 'No pending leave requests' : 'No leave requests yet'} description={tab === 'pending' ? `Every ${deptCode} request has been reviewed. New requests will appear here for approval.` : `${deptCode} faculty leave requests will appear here.`} /> : (
          <div className="divide-y divide-line">{rows.map((l) => {
            const t = teachers.find((x) => x.name === l.staffName);
            return (
              <div key={l.id} className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <Avatar name={String(l.staffName)} src={t?.photo} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><span className="text-[14px] font-bold text-ink">{String(l.staffName)}</span><Badge tone="gray">{String(l.role)}</Badge><StatusPill status={String(l.status)} /></div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</span><span>{String(l.days)} day(s)</span><span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{String(l.type)}</span></div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/75"><span className="font-semibold text-muted">Reason:</span> {String(l.reason)}</p>
                    {l.decidedBy && <div className="mt-1 text-[10.5px] text-muted">{String(l.status)} by {String(l.decidedBy)} on {fmtDate(String(l.decidedOn))}</div>}
                  </div>
                </div>
                {l.status === 'Pending' && <div className="flex shrink-0 gap-2"><Button size="sm" variant="secondary" className="text-rose-600 dark:text-rose-300" onClick={() => decide(String(l.id), 'Rejected')}><XCircle className="h-3.5 w-3.5" />Reject</Button><Button size="sm" onClick={() => decide(String(l.id), 'Approved')}><CheckCircle2 className="h-3.5 w-3.5" />Approve</Button></div>}
              </div>
            );
          })}</div>
        )}
        <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] leading-relaxed text-muted sm:px-5">Only requests from {deptCode} faculty are visible here. Leave for other departments is routed to their own HOD or to the school admin. Approval updates the staff member's leave balance summary in the HR module (demo ledger).</div>
      </Card>
    </div>
  );
}

/* ----------------------------- Department Analytics ------------------------ */
export function HodAnalyticsPage() {
  const navigate = useNavigate();
  const { store, students, teachers, user, deptCode, classes: deptClasses } = useCse();
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === user.tenantId && s.department === deptCode);
  const classes = deptClasses.length ? deptClasses : ['Class 9-A', 'Class 10-A'];
  const classChart = classes.map((c) => {
    const list = students.filter((s) => s.className === c);
    return { name: c, CGPA: Number((list.reduce((a, s) => a + s.cgpa, 0) / Math.max(1, list.length)).toFixed(2)), Attendance: Math.round(list.reduce((a, s) => a + s.attendance, 0) / Math.max(1, list.length)) };
  });
  const risk = ['High', 'Medium', 'Low'].map((r) => ({ name: `${r} risk`, value: students.filter((s) => s.risk === r).length }));
  const buckets = [
    { name: '9.0+', value: students.filter((s) => s.cgpa >= 9).length },
    { name: '8.0–8.9', value: students.filter((s) => s.cgpa >= 8 && s.cgpa < 9).length },
    { name: '7.0–7.9', value: students.filter((s) => s.cgpa >= 7 && s.cgpa < 8).length },
    { name: 'Below 7.0', value: students.filter((s) => s.cgpa < 7).length },
  ];
  const attendanceChart = [...students].sort((a, b) => a.attendance - b.attendance).map((s) => ({ name: s.name.split(' ')[0], Attendance: s.attendance, short: s.attendance < 75 }));
  const creditChart = subjects.map((s) => ({ name: String(s.code), Credits: Number(s.credits ?? 0) }));
  const avgAtt = students.length ? Math.round(students.reduce((a, s) => a + s.attendance, 0) / students.length) : 0;
  const avgCgpa = students.length ? students.reduce((a, s) => a + s.cgpa, 0) / students.length : 0;
  const atRisk = students.filter((s) => s.attendance < 75 || s.cgpa < 7);
  const toppers = [...students].sort((a, b) => b.cgpa - a.cgpa).slice(0, 3);
  const placement = (store.generic.placements ?? []).filter((p) => p.tenantId === user.tenantId);
  const RISK_COLORS = ['#E05252', '#16A6A1', '#356AE6'];

  return (
    <div>
      <PageHeader eyebrow="Department office · analytics" title="Department Analytics" subtitle={`Performance, attendance, risk and curriculum analytics for ${deptCode}. Charts use the active demo cohort and are computed in your browser; AI-style insights are rule-based and advisory only.`} actions={<Button variant="secondary" onClick={() => navigate('/app/hod/performance')}><LineChart className="h-4 w-4" />Student performance</Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { l: 'Cohort average CGPA', v: avgCgpa.toFixed(2), h: `${students.length} students · ${classes.join(', ') || deptCode}` },
          { l: 'Cohort average attendance', v: `${avgAtt}%`, h: `${students.filter((s) => s.attendance < 75).length} student(s) below the 75% threshold` },
          { l: 'Students needing support', v: String(atRisk.length), h: 'Attendance below 75% or CGPA below 7.0', tone: atRisk.length ? 'amber' : 'green' },
          { l: 'Placement drives this season', v: String(placement.length), h: `${placement.filter((p) => p.status === 'Open' || p.status === 'Ongoing').length} currently open` },
        ].map((k) => <Card key={k.l} className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">{k.l}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold leading-none', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.v}</div><div className="mt-1.5 text-[11px] leading-snug text-muted">{k.h}</div></Card>)}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">Attendance vs CGPA by class</h3><p className="mt-0.5 text-xs text-muted">CGPA is plotted on a 0–100 scale alongside attendance percentage</p></div><Badge tone="gray">Demo cohort</Badge></div>
          <div className="mt-4 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 11.5, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Attendance" fill="#356AE6" radius={[6, 6, 0, 0]} barSize={30} />
                <Bar dataKey="CGPA" fill="#16A6A1" radius={[6, 6, 0, 0]} barSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-4 text-[11px] text-muted"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#356AE6]" />Attendance %</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#16A6A1]" />CGPA × 10</span></div>
        </Card>

        <Card>
          <div><h3 className="font-display text-[15px] font-bold">Academic risk profile</h3><p className="mt-0.5 text-xs text-muted">Rule-based risk categories for mentor review</p></div>
          <div className="mt-2 grid items-center gap-4 sm:grid-cols-[1fr_1fr]">
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={risk} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} strokeWidth={0}>
                    {risk.map((_, i) => <Cell key={i} fill={RISK_COLORS[i]} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">{risk.map((r, i) => <div key={r.name} className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5"><span className="flex items-center gap-2 text-[12.5px] text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: RISK_COLORS[i] }} />{r.name}</span><span className="font-display text-[16px] font-extrabold text-ink">{r.value}</span></div>)}<div className="rounded-xl bg-elevated px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">Risk is computed from attendance, CGPA and backlogs. It flags students for a mentor conversation, not for any penalty.</div></div>
          </div>
        </Card>

        <Card>
          <div><h3 className="font-display text-[15px] font-bold">Attendance watchlist</h3><p className="mt-0.5 text-xs text-muted">Lowest attendance first · red bars are below the 75% exam eligibility threshold</p></div>
          <div className="mt-4 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={48} />
                <YAxis tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Attendance" radius={[5, 5, 0, 0]} barSize={22}>{attendanceChart.map((d, i) => <Cell key={i} fill={d.short ? '#E05252' : '#356AE6'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-muted"><AlertTriangle className="h-3.5 w-3.5 text-rose-500" />{students.filter((s) => s.attendance < 75).map((s) => `${s.name} (${s.attendance}%)`).join(', ') || 'No student below 75%'}</div>
        </Card>

        <div className="space-y-5">
          <Card>
            <div><h3 className="font-display text-[15px] font-bold">CGPA distribution</h3><p className="mt-0.5 text-xs text-muted">Number of students in each band</p></div>
            <div className="mt-3 h-[170px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={buckets} margin={{ top: 8, right: 8, left: -26, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="#356AE6" radius={[6, 6, 0, 0]} barSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">{toppers.map((s, i) => <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated px-2.5 py-1 text-[11px] font-semibold text-ink"><Award className={cn('h-3 w-3', i === 0 ? 'text-amber-500' : 'text-muted')} />{s.name} · {s.cgpa.toFixed(1)}</span>)}</div>
          </Card>
          <Card>
            <div><h3 className="font-display text-[15px] font-bold">Curriculum credits</h3><p className="mt-0.5 text-xs text-muted">Credits per subject in the current department</p></div>
            <div className="mt-3 h-[150px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={creditChart} margin={{ top: 8, right: 8, left: -26, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="Credits" fill="#2B5CC9" radius={[6, 6, 0, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-line dark:bg-brand-500/15 dark:text-brand-300"><Sparkles className="h-5 w-5" /></div><div className="min-w-0 flex-1"><h3 className="font-display text-[15px] font-bold">AI Department Analytics <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Rule-based demo</span></h3><p className="mt-1 text-[12.5px] leading-relaxed text-muted">No external AI model is connected. These recommendations are generated from the cohort data in your browser and are advisory; the HOD and mentors make the final decisions.</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Attendance intervention</div><p className="mt-1 text-[12px] leading-relaxed text-ink/80">{students.filter((s) => s.attendance < 75).length ? `${students.filter((s) => s.attendance < 75).map((s) => s.name.split(' ')[0]).join(', ')} ${students.filter((s) => s.attendance < 75).length > 1 ? 'are' : 'is'} below 75%. Schedule a mentor meeting this week and share the attendance shortage notice with parents.` : 'No student in the cohort is below the 75% threshold. Keep monitoring weekly.'}</p></div>
            <div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Academic support</div><p className="mt-1 text-[12px] leading-relaxed text-ink/80">{students.filter((s) => s.backlogs > 0).length ? `${students.filter((s) => s.backlogs > 0).map((s) => s.name.split(' ')[0]).join(', ')} ${students.filter((s) => s.backlogs > 0).length > 1 ? 'carry' : 'carries'} backlog(s). Recommend remedial sessions for the weaker units before the mid-term exams.` : 'No student carries a backlog in this cohort.'}</p></div>
            <div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Faculty balancing</div><p className="mt-1 text-[12px] leading-relaxed text-ink/80">{teachers.filter((t) => t.workloadHours > 18).length ? `${teachers.filter((t) => t.workloadHours > 18).map((t) => t.name).join(', ')} above 18 hrs/week. Rebalance a section or lab batch with a faculty member who has spare capacity.` : `Workload is balanced across ${teachers.length} faculty. Average load is ${teachers.length ? Math.round(teachers.reduce((a, t) => a + t.workloadHours, 0) / teachers.length) : 0} hrs/week.`}</p></div>
          </div></div></div>
      </Card>
    </div>
  );
}

export type { GenericRecord } from '../../types';
/* unused imports kept for clarity of available icons */
void Activity; void BarChart3; void GraduationCap; void RefreshCw;
