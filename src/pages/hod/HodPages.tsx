import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity, AlertTriangle, ArrowRight, Award, BarChart3, BookOpen, CalendarDays, CheckCircle2, CheckSquare, ChevronRight, Clock,
  GraduationCap, Landmark, LineChart, Megaphone, Plus, Search, Send, UserCheck, Users, XCircle,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Badge, Button, Callout, Card, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill, Textarea } from '../../components/ui';
import { CHART_COLORS, cn, fmtDate, pct } from '../../lib/utils';
import { matchesDepartment } from '../../lib/school';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications, useTenant } from '../../store/erp';
import type { GenericRecord, Teacher } from '../../types';

function useHod() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const tenant = useTenant(user.tenantId);
  // An HOD is mapped to one department. The HOD only sees teachers, students and requests of that department.
  const deptCode = user.department || 'High School';
  const matchedDept = tenant.tenantDepartments.find((d) => d.code.toLowerCase() === deptCode.toLowerCase() || d.name.toLowerCase() === deptCode.toLowerCase());
  const cseTeachers = tenant.tenantTeachers.filter((t) => matchesDepartment(t.department, deptCode, matchedDept?.name));
  const cseStudents = tenant.tenantStudents.filter((s) => matchesDepartment(s.department, deptCode, matchedDept?.name));
  const dept = matchedDept ?? {
    id: `dept-${deptCode}`, tenantId: user.tenantId, name: deptCode, code: deptCode, hod: user.name,
    faculty: cseTeachers.length, students: cseStudents.length, placementRate: 0, avgCgpa: 0, attendance: 0,
  };
  const deptClasses = Array.from(new Set([...cseTeachers.flatMap((t) => t.classes), ...cseStudents.map((s) => s.className)])).filter(Boolean);
  const leaveRows = (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId && String(l.role ?? '').toUpperCase().includes(deptCode.toUpperCase()));
  return { user, store, ...tenant, deptCode, deptClasses, cseStudents, cseTeachers, dept, leaveRows };
}

const chartTooltip = { borderRadius: 12, border: '1px solid rgba(120,130,120,0.25)', background: 'var(--tw-tooltip, #fff)', fontSize: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

/* -------------------------------- HOD Overview ------------------------------ */
export function HodOverview() {
  const navigate = useNavigate();
  const { user, store, deptCode, deptClasses, cseStudents, cseTeachers, dept, leaveRows, activeTrip, tenantAttendance, tenantStudents } = useHod();
  const notifications = useRoleNotifications(user.tenantId, 'hod', user.id);
  const pendingLeaves = leaveRows.filter((l) => l.status === 'Pending');
  const classes = deptClasses.length ? deptClasses : ['Class 9-A', 'Class 10-A'];
  const classChart = classes.map((c) => {
    const list = cseStudents.filter((s) => s.className === c);
    return { name: c, CGPA: Number((list.reduce((a, s) => a + s.cgpa, 0) / Math.max(1, list.length)).toFixed(2)), Attendance: Math.round(list.reduce((a, s) => a + s.attendance, 0) / Math.max(1, list.length)) };
  });
  const highRisk = cseStudents.filter((s) => s.risk === 'High');
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === user.tenantId && s.department === deptCode);
  const transportAlerts = cseStudents.filter((s) => { const a = activeTrip ? tenantAttendance.find((x) => x.tripId === activeTrip.id && x.studentId === s.id) : undefined; return a && ['NOT_BOARDED', 'BOARDED'].includes(a.status) && s.busId; });
  const pendingSubjectSlots = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && classes.includes(String(t.className ?? '')) && !(store.generic.timetableApprovals ?? []).some((a) => a.slotId === t.id));

  return (
    <div>
      <PageHeader eyebrow={`Department office · ${deptCode} · ${fmtDate(new Date().toISOString(), { weekday: 'long', day: '2-digit', month: 'short' })}`} title="Department Dashboard" subtitle={`Welcome, ${user.name.split(' ').slice(-1)[0]}. You are the HOD for ${dept.name} (${deptCode}). You manage the ${deptCode} teachers and they manage the ${deptCode} students. Parents are linked through their child's class teacher.`}
        actions={<><Button variant="secondary" onClick={() => navigate('/app/hod/analytics')}><BarChart3 className="h-4 w-4" />Department analytics</Button><Button onClick={() => navigate('/app/hod/leave')}><CheckSquare className="h-4 w-4" />Leave approvals{pendingLeaves.length ? ` (${pendingLeaves.length})` : ''}</Button></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Department students', value: String(cseStudents.length), hint: `${deptCode} students mapped to this HOD · ${classes.length} section(s)`, icon: GraduationCap, tone: 'brand', to: '/app/hod/performance' },
          { label: 'Faculty & staff', value: String(cseTeachers.length), hint: `${cseTeachers.length} ${deptCode} teacher(s) handled by this HOD`, icon: Users, tone: 'blue', to: '/app/hod/faculty' },
          { label: 'Average CGPA', value: (cseStudents.length ? cseStudents.reduce((a, s) => a + s.cgpa, 0) / cseStudents.length : 0).toFixed(1), hint: `${cseStudents.length ? Math.round(cseStudents.reduce((a, s) => a + s.attendance, 0) / cseStudents.length) : 0}% average attendance · mapped cohort`, icon: Award, tone: 'amber', to: '/app/hod/analytics' },
          { label: 'Pending approvals', value: String(pendingLeaves.length + pendingSubjectSlots.length), hint: `${pendingLeaves.length} staff leave · ${pendingSubjectSlots.length} timetable slots`, icon: CheckSquare, tone: pendingLeaves.length + pendingSubjectSlots.length ? 'red' : 'green', to: '/app/hod/leave' },
        ].map((k) => (
          <button key={k.label} onClick={() => navigate(k.to)} className="card !p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-muted">{k.label}</span><k.icon className={cn('h-4 w-4', k.tone === 'red' ? 'text-rose-500' : k.tone === 'amber' ? 'text-amber-500' : k.tone === 'blue' ? 'text-sky-500' : 'text-brand-600')} /></div>
            <div className={cn('mt-1.5 font-display text-[27px] font-extrabold leading-none', k.tone === 'red' && 'text-rose-600 dark:text-rose-300')}>{k.value}</div>
            <div className="mt-1.5 text-[11px] leading-snug text-muted">{k.hint}</div>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">Class performance · {deptCode}</h3><p className="mt-0.5 text-xs text-muted">Average CGPA and attendance for the current demo cohort by section</p></div><button onClick={() => navigate('/app/hod/analytics')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Full analytics</button></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1.25fr_1fr]">
              <div className="h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                    <Tooltip contentStyle={chartTooltip} />
                    <Bar dataKey="Attendance" fill="#356AE6" radius={[6, 6, 0, 0]} barSize={24} />
                    <Bar dataKey="CGPA" fill="#16A6A1" radius={[6, 6, 0, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {classes.map((c) => { const list = cseStudents.filter((s) => s.className === c); const avgCgpa = list.reduce((a, s) => a + s.cgpa, 0) / Math.max(1, list.length); const avgAtt = Math.round(list.reduce((a, s) => a + s.attendance, 0) / Math.max(1, list.length)); return (
                  <div key={c} className="rounded-xl border border-line bg-elevated p-3.5"><div className="flex items-center justify-between"><span className="text-[13px] font-bold text-ink">{c} · Semester 5</span><Badge tone="green">{list.length} students</Badge></div><div className="mt-2 grid grid-cols-2 gap-3 text-[11.5px]"><div><div className="text-muted">Average CGPA</div><div className="font-display text-[17px] font-extrabold text-ink">{avgCgpa.toFixed(1)} <span className="text-[10px] font-medium text-muted">/ 10</span></div></div><div><div className="text-muted">Attendance</div><div className="font-display text-[17px] font-extrabold text-ink">{avgAtt}%</div></div></div><Progress value={avgAtt} tone={avgAtt >= 75 ? 'brand' : 'amber'} className="mt-2" /></div>
                ); })}
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Approvals waiting on you</h3><p className="mt-0.5 text-xs text-muted">Staff leave from {deptCode} and timetable slots pending review</p></div><Badge tone={pendingLeaves.length + pendingSubjectSlots.length ? 'amber' : 'green'}>{pendingLeaves.length + pendingSubjectSlots.length} pending</Badge></div>
            <div className="mt-4 space-y-2.5">
              {pendingLeaves.map((l) => (
                <div key={l.id} className="flex flex-col gap-2.5 rounded-xl border border-line p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><CalendarDays className="h-4 w-4" /></span><div><div className="text-[13px] font-semibold text-ink">{String(l.staffName)} <span className="font-normal text-muted">· {String(l.type)}</span></div><div className="mt-0.5 text-[11.5px] text-muted">{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''} · {String(l.days)} day(s) · {String(l.reason)}</div></div></div>
                  <Button size="sm" variant="secondary" className="shrink-0" onClick={() => navigate('/app/hod/leave')}>Review leave</Button>
                </div>
              ))}
              {pendingSubjectSlots.slice(0, 2).map((t) => (
                <div key={t.id} className="flex flex-col gap-2.5 rounded-xl border border-line p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"><Clock className="h-4 w-4" /></span><div><div className="text-[13px] font-semibold text-ink">{String(t.subject)} · {String(t.className)}</div><div className="mt-0.5 text-[11.5px] text-muted">{String(t.day)} {String(t.time)} · {String(t.teacher)} · {String(t.room)}</div></div></div>
                  <Button size="sm" variant="secondary" className="shrink-0" onClick={() => navigate('/app/hod/timetable')}>Review slot</Button>
                </div>
              ))}
              {pendingLeaves.length + pendingSubjectSlots.length === 0 && <EmptyState icon={CheckCircle2} title="Nothing pending" description={`All ${deptCode} leave requests and timetable slots have been reviewed.`} className="!py-8" />}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Students needing attention</h3><p className="mt-0.5 text-xs text-muted">High academic risk or below 75% attendance</p></div><Badge tone="red">{highRisk.length} high risk</Badge></div>
            <div className="mt-3 space-y-2">
              {cseStudents.filter((s) => s.risk === 'High' || s.attendance < 75).map((s) => (
                <button key={s.id} onClick={() => navigate('/app/hod/performance')} className="flex w-full items-center gap-3 rounded-xl border border-line p-2.5 text-left transition hover:border-rose-200 hover:bg-rose-50/40 dark:hover:border-rose-500/20 dark:hover:bg-rose-500/[0.06]">
                  <Avatar name={s.name} src={s.photo} size="md" />
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{s.name} <span className="font-normal text-muted">· {s.className}</span></div><div className="mt-0.5 text-[11px] text-muted">CGPA {s.cgpa.toFixed(1)} · {s.backlogs} backlog{s.backlogs === 1 ? '' : 's'} · attendance {s.attendance}%</div></div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100"><span className="font-bold">Mentor follow-up:</span> assign a faculty mentor for each high-risk student. Risk flags are advisory and should be reviewed by the mentor and HOD before any action.</div>
          </Card>

          <Card>
            <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">{deptCode} on the buses today</h3><Badge tone="gray">{transportAlerts.length} tracked</Badge></div>
            <div className="mt-3 space-y-2">
              {transportAlerts.slice(0, 4).map((s) => { const a = tenantAttendance.find((x) => x.tripId === activeTrip?.id && x.studentId === s.id); return <div key={s.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div className="min-w-0 flex-1"><div className="truncate text-[12px] font-semibold text-ink">{s.name} <span className="font-normal text-muted">· {s.busId}</span></div><div className="text-[10.5px] text-muted">{s.className}</div></div><StatusPill status={a?.status ?? 'EXPECTED'} className="!px-1.5 !py-0.5 !text-[9.5px]" /></div>; })}
              {transportAlerts.length === 0 && <p className="text-[12px] text-muted">No {deptCode} students on the active bus roster.</p>}
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-muted">Absence handling and parent alerts stay with the class teacher and transport desk. As HOD you can see the department view for oversight.</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Department updates</h3><button onClick={() => navigate('/app/hod/announcements')} className="text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Announcements</button></div>
            <div className="mt-3 space-y-2">{notifications.slice(0, 3).map((n) => <div key={n.id} className="rounded-xl border border-line bg-elevated px-3 py-2.5"><div className="text-[12px] font-semibold text-ink">{n.title}</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{n.message}</div></div>)}{notifications.length === 0 && <p className="text-[12px] text-muted">No department updates right now.</p>}</div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-elevated px-3 py-2.5 text-[11.5px]"><span className="text-muted">Subjects allocated this semester</span><span className="font-bold text-ink">{subjects.length} subjects · {cseTeachers.length} faculty</span></div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Department Overview ------------------------ */
export function HodDepartmentPage() {
  const navigate = useNavigate();
  const { store, deptCode, deptClasses, cseStudents, cseTeachers, dept } = useHod();
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === dept.tenantId && s.department === deptCode);
  const courses = (store.generic.courses ?? []).filter((c) => c.tenantId === dept.tenantId && c.department === deptCode);
  const classes = deptClasses.length ? deptClasses : ['Class 9-A', 'Class 10-A'];

  return (
    <div>
      <PageHeader eyebrow={`Department office · ${deptCode}`} title="Department Overview" subtitle={`${dept.name} (${deptCode}): programmes, sections, faculty strength and accreditation-ready summary.`} actions={<Button onClick={() => navigate('/app/hod/analytics')}><BarChart3 className="h-4 w-4" />Analytics</Button>} />
      <Card className="overflow-hidden !p-0">
        <div className="relative overflow-hidden bg-[#142B4A] p-5 text-white sm:p-6">
          <div className="dot-grid absolute inset-0 opacity-60" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-500/20 font-display text-[22px] font-extrabold text-brand-200 ring-1 ring-brand-400/30">{deptCode}</span>
              <div><div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-300">{dept.code} · Established 2001 · NBA accredited</div><h2 className="mt-1 font-display text-[22px] font-extrabold leading-tight sm:text-[26px]">{dept.name}</h2><p className="mt-1 text-[12.5px] text-white/55">Head of Department · {dept.hod} · School of Engineering</p></div>
            </div>
            <div className="grid shrink-0 grid-cols-3 gap-3 sm:gap-5">{[[dept.students, 'Students'], [dept.faculty, 'Faculty'], [`${dept.placementRate}%`, 'Placed 2026']].map(([v, l]) => <div key={String(l)} className="text-center"><div className="font-display text-[22px] font-extrabold text-white">{v}</div><div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-white/45">{l}</div></div>)}</div>
          </div>
        </div>
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Sections &amp; class advisors</h3><p className="mt-0.5 text-xs text-muted">Active sections handled by the department office</p></div><Badge tone="gray">{classes.length} sections</Badge></div>
            <div className="divide-y divide-line">
              {classes.map((c) => {
                const list = cseStudents.filter((s) => s.className === c);
                const advisor = cseTeachers.find((t) => t.classes.includes(c))?.name ?? 'Not assigned yet';
                const avgCgpa = list.reduce((a, s) => a + s.cgpa, 0) / Math.max(1, list.length);
                const avgAtt = Math.round(list.reduce((a, s) => a + s.attendance, 0) / Math.max(1, list.length));
                return (
                  <div key={c} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 font-display text-[13px] font-extrabold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{c}</span><div><div className="text-[14px] font-bold text-ink">{c}</div><div className="mt-0.5 text-[11.5px] text-muted">Class teacher: {advisor} · Room {c.endsWith('-A') ? '101' : '102'} · {list.length} students in demo cohort</div></div></div>
                    <div className="flex items-center gap-4"><div className="text-right"><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Avg CGPA / Attendance</div><div className="mt-0.5 text-[13px] font-bold text-ink">{avgCgpa.toFixed(1)} <span className="font-normal text-muted">/</span> {avgAtt}%</div></div><Button size="sm" variant="secondary" onClick={() => navigate('/app/hod/performance')}>View</Button></div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Programmes offered</h3><p className="mt-0.5 text-xs text-muted">Sanctioned intake and duration</p></div><Badge tone="gray">{courses.length} programmes</Badge></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[12.5px]">
                <thead><tr className="border-b border-line text-[10.5px] uppercase tracking-wider text-muted"><th className="px-5 py-3 font-semibold">Code</th><th className="px-5 py-3 font-semibold">Programme</th><th className="px-5 py-3 font-semibold">Duration</th><th className="px-5 py-3 font-semibold">Intake</th><th className="px-5 py-3 font-semibold">Status</th></tr></thead>
                <tbody className="divide-y divide-line">{courses.map((c) => <tr key={c.id}><td className="px-5 py-3 font-mono text-[11.5px] font-semibold text-ink">{String(c.code)}</td><td className="px-5 py-3 font-medium text-ink">{String(c.name)}</td><td className="px-5 py-3 text-muted">{String(c.duration)}</td><td className="px-5 py-3 font-semibold tabular-nums">{String(c.seats)} seats</td><td className="px-5 py-3"><StatusPill status={String(c.status)} /></td></tr>)}</tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Faculty snapshot</h3>
            <div className="mt-3 space-y-2.5">{cseTeachers.map((t) => <div key={t.id} className="flex items-center gap-3 rounded-xl border border-line p-3"><Avatar name={t.name} src={t.photo} size="md" /><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{t.name}</div><div className="truncate text-[11px] text-muted">{t.designation} · {t.workloadHours} hrs/week</div></div><Badge tone={t.workloadHours > 18 ? 'amber' : 'green'}>{t.status}</Badge></div>)}</div>
            <button onClick={() => navigate('/app/hod/faculty')} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Manage faculty <ArrowRight className="h-3 w-3" /></button>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Subjects this semester</h3>
            <div className="mt-3 space-y-2">{subjects.map((s) => <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5"><div className="min-w-0"><div className="truncate text-[12.5px] font-semibold text-ink">{String(s.name)}</div><div className="mt-0.5 text-[10.5px] text-muted">{String(s.code)} · {String(s.teacher)} · {String(s.className)}</div></div><Badge tone="gray">{String(s.credits)} cr</Badge></div>)}</div>
            <button onClick={() => navigate('/app/hod/subjects')} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Subject allocation <ArrowRight className="h-3 w-3" /></button>
          </Card>
          <Card className="!bg-elevated">
            <h3 className="font-display text-[15px] font-bold">Department performance</h3>
            <div className="mt-3 space-y-3">{[['Placement rate (2026 batch)', dept.placementRate, 'brand'], ['Average CGPA', dept.avgCgpa * 10, 'amber'], ['Average attendance', dept.attendance, 'blue']].map(([l, v, tone]) => <div key={String(l)}><div className="flex items-center justify-between text-[12px]"><span className="text-muted">{l}</span><span className="font-bold text-ink tabular-nums">{tone === 'amber' ? dept.avgCgpa.toFixed(1) : `${v}%`}</span></div><Progress value={Number(v)} tone={tone as 'brand' | 'amber' | 'blue'} className="mt-1.5" /></div>)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Faculty Management -------------------------- */
export function HodFacultyPage() {
  const { user, store, deptCode, cseTeachers } = useHod();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', designation: 'Assistant Professor', email: '', password: '', phone: '', subjects: '', classes: `${deptCode}-A`, experience: '3', workloadHours: '14' });
  const shown = cseTeachers.filter((t) => { const q = query.trim().toLowerCase(); return !q || `${t.name} ${t.employeeId} ${t.email} ${t.subjects.join(' ')} ${t.classes.join(' ')}`.toLowerCase().includes(q); });
  const avgLoad = cseTeachers.length ? Math.round(cseTeachers.reduce((a, t) => a + t.workloadHours, 0) / cseTeachers.length) : 0;
  const overloaded = cseTeachers.filter((t) => t.workloadHours > 18).length;

  const submit = () => {
    if (!form.name.trim()) { setError('Faculty name is required.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { setError('Enter a valid official email address.'); return; }
    if (cseTeachers.some((t) => t.email.toLowerCase() === form.email.trim().toLowerCase())) { setError('A faculty member with this email already exists.'); return; }
    const res = store.addTeacher({ ...form, name: form.name.trim(), email: form.email.trim(), department: deptCode, experience: Number(form.experience) || 1, workloadHours: Math.max(0, Number(form.workloadHours) || 0) });
    store.toast(`Faculty added to ${deptCode}`, 'success', `${form.name.trim()} was added to ${deptCode}. Teacher login: ${res.loginEmail} · password ${res.loginPassword}. Classes: ${res.teacher.classes.join(', ') || 'none'}.`);
    setOpen(false); setError(''); setForm({ name: '', designation: 'Assistant Professor', email: '', password: '', phone: '', subjects: '', classes: `${deptCode}-A`, experience: '3', workloadHours: '14' });
  };

  return (
    <div>
      <PageHeader eyebrow={`Department office · faculty`} title="Faculty Management" subtitle={`${deptCode} teaching staff, their subjects, assigned sections and weekly workload. New faculty added here are mapped to ${deptCode}. The teacher login opens only the classes assigned to that teacher.`} actions={<Button onClick={() => { setError(''); setOpen(true); }}><Plus className="h-4 w-4" />Add faculty</Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">{deptCode} faculty in workspace</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{cseTeachers.length}</div><div className="text-[11.5px] text-muted">of {store.departments.find((d) => d.code === deptCode)?.faculty ?? 0} sanctioned posts</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Average weekly workload</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{avgLoad} <span className="text-[13px] font-semibold text-muted">hrs</span></div><div className="text-[11.5px] text-muted">Guideline: 12–18 teaching hours</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Above guideline</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', overloaded ? 'text-amber-600 dark:text-amber-300' : '')}>{overloaded}</div><div className="text-[11.5px] text-muted">Faculty above 18 hrs/week</div></Card>
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4"><SearchInput value={query} onChange={setQuery} placeholder="Search faculty, subject, section…" className="max-w-sm flex-1" /><Badge tone="gray">Showing {shown.length} of {cseTeachers.length}</Badge></div>
        {shown.length === 0 ? <EmptyState icon={Users} title="No faculty found" description="Try another name or clear the search." action={<Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>} /> : (
          <div className="divide-y divide-line">
            {shown.map((t) => (
              <div key={t.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <Avatar name={t.name} src={t.photo} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><span className="text-[14px] font-bold text-ink">{t.name}</span><Badge tone="green">{t.designation}</Badge><StatusPill status={t.status} /></div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-muted">{t.employeeId} · {t.email} · {t.phone}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">{t.subjects.map((s) => <Badge key={s} tone="gray">{s}</Badge>)}{t.classes.map((c) => <Badge key={c} tone="blue">{c}</Badge>)}</div>
                  </div>
                </div>
                <div className="w-full shrink-0 sm:w-56"><div className="flex items-center justify-between text-[11.5px]"><span className="text-muted">Weekly workload</span><span className={cn('font-bold tabular-nums', t.workloadHours > 18 ? 'text-amber-600 dark:text-amber-300' : 'text-ink')}>{t.workloadHours} / 18 hrs</span></div><Progress value={(t.workloadHours / 18) * 100} tone={t.workloadHours > 18 ? 'amber' : 'brand'} className="mt-1.5" /><div className="mt-1 text-[10.5px] text-muted">{t.experience} yrs experience · {t.subjects.length} subject(s) · {t.classes.length} section(s)</div></div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={`Add ${deptCode} faculty`} description={`Creates a ${deptCode} faculty record and a teacher login for this school.`} size="lg"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit}><Plus className="h-4 w-4" />Add faculty</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Full name *</label><input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dr. Kavya Menon" /></div>
            <div><label className="label">Designation</label><Select value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}>{['Professor', 'Associate Professor', 'Assistant Professor', 'Senior Lecturer', 'Visiting Faculty'].map((d) => <option key={d}>{d}</option>)}</Select></div>
            <div><label className="label">Official email (login) *</label><input className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@school.edu.in" /></div>
            <div><label className="label">Login password</label><input className="field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Set initial password" /></div>
            <div><label className="label">Phone</label><input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98480 00000" /></div>
            <div><label className="label">Subjects (comma separated)</label><input className="field" value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} placeholder="Machine Learning, Deep Learning" /></div>
            <div><label className="label">Sections (comma separated)</label><input className="field" value={form.classes} onChange={(e) => setForm({ ...form, classes: e.target.value })} placeholder={`${deptCode}-A, ${deptCode}-B`} /></div>
            <div><label className="label">Experience (years)</label><input type="number" min={0} className="field" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} /></div>
            <div><label className="label">Weekly workload (hours)</label><input type="number" min={0} max={30} className="field" value={form.workloadHours} onChange={(e) => setForm({ ...form, workloadHours: e.target.value })} /></div>
          </div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Department is fixed to {deptCode} for this HOD account. The new teacher can sign in with this email and password. The teacher sees students of the assigned sections, and parents through those students. The action is recorded in the school audit trail.</div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------- Subject Allocation ---------------------------- */
export { SubjectAllocationPage } from './HodExtra';
export { HodWorkloadPage } from './HodExtra';
export { HodTimetablePage } from './HodExtra';
export { HodLeaveApprovals } from './HodExtra';
export { HodAnalyticsPage } from './HodExtra';
/* keep imports used for re-exports tidy */

export type { Teacher, GenericRecord };
