import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight, Award, CalendarCheck, CalendarDays, CalendarRange, CheckCheck, FileBarChart, FileQuestion, GraduationCap, Megaphone, Users, Wallet,
} from 'lucide-react';
import { StatCard } from '../../components/StatCard';
import { Badge, Button, Card, EmptyState, PageHeader, Progress } from '../../components/ui';
import { cn, fmtDate, inr, num, todayISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useTenant } from '../../store/erp';

export function PrincipalOverview() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { tenantStudents, tenantTeachers, tenantDepartments, tenantAudit } = useTenant(user.tenantId);

  const classRecords = (store.generic.classes ?? []).filter((r) => r.tenantId === user.tenantId);
  const classNames = Array.from(new Set(classRecords.map((r) => String(r.className ?? '')).filter(Boolean)));
  const avgAttendance = tenantStudents.length ? Math.round(tenantStudents.reduce((a, s) => a + s.attendance, 0) / tenantStudents.length) : 0;
  const lowAttendance = tenantStudents.filter((s) => s.attendance < 75);
  const feeDemand = tenantStudents.reduce((a, s) => a + s.feeTotal, 0);
  const feeCollected = tenantStudents.reduce((a, s) => a + s.feePaid, 0);
  const feePct = feeDemand ? Math.round((feeCollected / feeDemand) * 100) : 0;
  const avgCgpa = tenantStudents.length ? tenantStudents.reduce((a, s) => a + s.cgpa, 0) / tenantStudents.length : 0;

  const attendanceByClass = useMemo(() => classNames.map((name) => {
    const list = tenantStudents.filter((s) => s.className.startsWith(`${name}-`));
    return { name, attendance: list.length ? Math.round(list.reduce((a, s) => a + s.attendance, 0) / list.length) : 0 };
  }), [classNames, tenantStudents]);

  const cgpaByClass = useMemo(() => classNames.map((name) => {
    const list = tenantStudents.filter((s) => s.className.startsWith(`${name}-`));
    return { name, cgpa: list.length ? Number((list.reduce((a, s) => a + s.cgpa, 0) / list.length).toFixed(1)) : 0 };
  }), [classNames, tenantStudents]);

  const pendingStudentLeaves = (store.generic.studentLeaves ?? []).filter((l) => l.tenantId === user.tenantId && l.status === 'Pending');
  const pendingStaffLeaves = (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId && l.status === 'Pending');
  const pushedResults = (store.generic.results ?? []).filter((r) => r.tenantId === user.tenantId && r.status === 'Published');
  const scheduledExams = (store.generic.examSchedule ?? [])
    .filter((e) => e.tenantId === user.tenantId && e.status === 'Scheduled')
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const announcements = (store.generic.announcements ?? []).filter((a) => a.tenantId === user.tenantId && a.status === 'Published');

  const teacherByDept = useMemo(() => {
    const map = new Map<string, number>();
    tenantTeachers.forEach((t) => map.set(t.department || 'Unassigned', (map.get(t.department || 'Unassigned') ?? 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [tenantTeachers]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const pendingTotal = pendingStudentLeaves.length + pendingStaffLeaves.length;

  const decide = (row: { id: string }, collection: 'studentLeaves' | 'leaveRequests', next: 'Approved' | 'Rejected') => {
    store.updateGeneric(collection, row.id, { status: next, decidedBy: `${user.name} · Principal`, decidedOn: todayISO() });
    store.toast(next === 'Approved' ? 'Request approved' : 'Request rejected', next === 'Approved' ? 'success' : 'info', `The leave request is now marked ${next.toLowerCase()}.`);
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Principal office · ${fmtDate(new Date().toISOString())}`}
        title={`${greeting}, ${user.name}`}
        subtitle="School performance, attendance, teacher activity, examination summaries and pending approvals in one clear view."
        actions={<><Button variant="secondary" onClick={() => navigate('/app/principal/announcements')}><Megaphone className="h-4 w-4" />Announcements</Button><Button onClick={() => navigate('/app/principal/reports')}><FileBarChart className="h-4 w-4" />Open reports</Button></>}
      />

      {lowAttendance.length > 0 && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-warning-300/60 bg-warning-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-warning-500/25 dark:bg-warning-500/10">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-500 text-white"><CalendarCheck className="h-4 w-4" /></span>
            <div>
              <div className="text-[13px] font-bold text-warning-900 dark:text-warning-100">{lowAttendance.length} student{lowAttendance.length === 1 ? '' : 's'} below 75% attendance</div>
              <div className="mt-0.5 text-[12px] leading-relaxed text-warning-800/85 dark:text-warning-100/80">{lowAttendance.slice(0, 3).map((s) => `${s.name} (${s.className})`).join(', ')}{lowAttendance.length > 3 ? ` and ${lowAttendance.length - 3} more` : ''}. Review attendance by class before exams.</div>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate('/app/principal/attendance')}>Open attendance</Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total students" value={num(tenantStudents.length)} hint={`${classNames.length} classes · ${classRecords.length} sections`} icon={GraduationCap} tone="brand" onClick={() => navigate('/app/principal/students')} />
        <StatCard label="Total teachers" value={num(tenantTeachers.length)} hint={tenantTeachers.length ? `${teacherByDept.length} department${teacherByDept.length === 1 ? '' : 's'}` : 'No teachers added yet'} icon={Users} tone="teal" onClick={() => navigate('/app/principal/teachers')} />
        <StatCard label="Average attendance" value={tenantStudents.length ? `${avgAttendance}%` : '—'} hint={tenantStudents.length ? `${lowAttendance.length} below the 75% rule` : 'No attendance data yet'} icon={CalendarCheck} tone={!tenantStudents.length ? 'navy' : avgAttendance >= 85 ? 'green' : avgAttendance >= 75 ? 'amber' : 'red'} onClick={() => navigate('/app/principal/attendance')} />
        <StatCard label="Fee collection" value={feeCollected ? inr(feeCollected, true) : '—'} hint={feeDemand ? `${feePct}% of ${inr(feeDemand, true)} demand` : 'No fee records yet'} icon={Wallet} tone={feePct >= 85 ? 'green' : 'amber'} onClick={() => navigate('/app/principal/reports')} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Attendance by class</h3><p className="mt-0.5 text-xs text-muted">Average attendance across students · target 85%</p></div>
              <Badge tone={avgAttendance >= 85 ? 'green' : avgAttendance >= 75 ? 'amber' : 'gray'}>School average {tenantStudents.length ? `${avgAttendance}%` : '—'}</Badge>
            </div>
            {attendanceByClass.some((c) => c.attendance > 0) ? (
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceByClass} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Attendance']} />
                    <Bar dataKey="attendance" radius={[7, 7, 3, 3]} maxBarSize={46} fill="#356AE6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="mt-4 flex h-[220px] items-center justify-center rounded-2xl border border-dashed border-line bg-elevated px-4 text-center text-[12px] leading-relaxed text-muted">No attendance data yet. Admit students to classes to see the school overview here.</div>
            )}
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold text-ink">Student performance</h3><p className="mt-0.5 text-xs text-muted">Average CGPA by class</p></div><Award className="h-4 w-4 text-muted" /></div>
              {tenantStudents.length ? (
                <>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {[['Avg CGPA', avgCgpa.toFixed(1)], ['At risk', String(tenantStudents.filter((s) => s.risk !== 'Low').length)], ['Results published', String(pushedResults.length)]].map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-line bg-elevated py-2.5"><div className="font-display text-[18px] font-extrabold leading-none">{v}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{k}</div></div>
                    ))}
                  </div>
                  <div className="mt-4 h-[150px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cgpaByClass} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                        <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                        <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [v, 'Avg CGPA']} />
                        <Bar dataKey="cgpa" radius={[6, 6, 3, 3]} maxBarSize={34} fill="#16A6A1" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : <div className="mt-4 rounded-xl border border-dashed border-line bg-elevated p-6 text-center text-[12px] leading-relaxed text-muted">No student performance data yet.</div>}
              <button onClick={() => navigate('/app/principal/results')} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open results <ArrowRight className="h-3 w-3" /></button>
            </Card>

            <Card>
              <div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold text-ink">Teacher activity</h3><p className="mt-0.5 text-xs text-muted">Faculty by department and recent school actions</p></div><Users className="h-4 w-4 text-muted" /></div>
              {teacherByDept.length ? (
                <div className="mt-4 space-y-2.5">
                  {teacherByDept.map((d) => (
                    <div key={d.name}><div className="mb-1 flex items-center justify-between text-[12px]"><span className="font-semibold text-ink">{d.name}</span><span className="tabular-nums text-muted">{d.count}</span></div><Progress value={tenantTeachers.length ? (d.count / tenantTeachers.length) * 100 : 0} tone="brand" /></div>
                  ))}
                </div>
              ) : <div className="mt-4 rounded-xl border border-dashed border-line bg-elevated p-5 text-center text-[12px] leading-relaxed text-muted">No teachers added yet.</div>}
              <div className="mt-4 border-t border-line pt-3">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Recent activity</div>
                <div className="mt-2 space-y-2">
                  {tenantAudit.slice(0, 3).map((a) => (
                    <div key={a.id} className="text-[11.5px] leading-relaxed text-muted"><span className="font-semibold text-ink">{a.actor}</span> · {a.action.toLowerCase()} · {a.target}</div>
                  ))}
                  {tenantAudit.length === 0 && <div className="text-[11.5px] text-muted">No activity recorded yet.</div>}
                </div>
              </div>
            </Card>
          </div>
        </div>

        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Pending approvals</h3><p className="mt-0.5 text-xs text-muted">Parent leave and staff leave requests</p></div>
              <Badge tone={pendingTotal ? 'amber' : 'green'}>{pendingTotal} pending</Badge>
            </div>
            {pendingTotal === 0 ? (
              <EmptyState icon={CheckCheck} title="All clear" description="No leave requests are waiting for review." className="!py-8" />
            ) : (
              <div className="divide-y divide-line">
                {pendingStudentLeaves.slice(0, 3).map((l) => (
                  <div key={l.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="text-[12.5px] font-semibold text-ink">{String(l.childName ?? 'Student')} <span className="font-normal text-muted">· {String(l.className ?? '—')}</span></div><div className="mt-0.5 text-[11.5px] text-muted">Parent leave · {fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</div><div className="mt-1 line-clamp-1 text-[11.5px] text-muted">{String(l.reason ?? '')}</div></div>
                      <Badge tone="amber" dot>Pending</Badge>
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      <Button size="sm" onClick={() => decide(l, 'studentLeaves', 'Approved')}>Approve</Button>
                      <Button size="sm" variant="secondary" onClick={() => decide(l, 'studentLeaves', 'Rejected')}>Reject</Button>
                    </div>
                  </div>
                ))}
                {pendingStaffLeaves.slice(0, 2).map((l) => (
                  <div key={l.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="text-[12.5px] font-semibold text-ink">{String(l.staffName ?? 'Staff')} <span className="font-normal text-muted">· {String(l.role ?? '—')}</span></div><div className="mt-0.5 text-[11.5px] text-muted">{String(l.type ?? 'Leave')} · {fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</div></div>
                      <Badge tone="amber" dot>Pending</Badge>
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      <Button size="sm" onClick={() => decide(l, 'leaveRequests', 'Approved')}>Approve</Button>
                      <Button size="sm" variant="secondary" onClick={() => decide(l, 'leaveRequests', 'Rejected')}>Reject</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="border-t border-line px-5 py-3">
              <button onClick={() => navigate('/app/principal/leave')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open all approvals <ArrowRight className="h-3 w-3" /></button>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Examination summary</h3><p className="mt-0.5 text-xs text-muted">Scheduled papers and published results</p></div>
              <FileQuestion className="h-4 w-4 text-muted" />
            </div>
            <div className="divide-y divide-line">
              {scheduledExams.slice(0, 4).map((e) => (
                <div key={e.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-elevated">
                    <span className="text-[8.5px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span>
                    <span className="font-display text-[14px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span>
                  </div>
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.subject)} · {String(e.className)}</div><div className="mt-0.5 text-[11px] text-muted">{String(e.exam)} · {String(e.time)}</div></div>
                </div>
              ))}
              {scheduledExams.length === 0 && <div className="px-5 py-6 text-center text-[12px] leading-relaxed text-muted">No examinations are scheduled yet. Add the exam schedule from Examinations.</div>}
            </div>
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[11.5px] text-muted">
              <span>{scheduledExams.length} scheduled · {pushedResults.length} results published</span>
              <button onClick={() => navigate('/app/principal/exams')} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">Exams</button>
            </div>
          </Card>

          <Card>
            <h3 className="font-display text-[15px] font-bold text-ink">School notices</h3>
            <p className="mt-0.5 text-xs text-muted">Published announcements</p>
            <div className="mt-3 space-y-2">
              {announcements.slice(0, 3).map((a) => (
                <div key={a.id} className="rounded-xl border border-line bg-elevated px-3.5 py-2.5">
                  <div className="text-[12.5px] font-semibold text-ink">{String(a.title)}</div>
                  <div className="mt-0.5 text-[11px] text-muted">{String(a.audience)} · {fmtDate(String(a.date))}</div>
                </div>
              ))}
              {announcements.length === 0 && <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-center text-[12px] text-muted">No published announcements yet.</div>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/principal/announcements')}>Announcements</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/principal/events')}>Holidays &amp; events</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/principal/timetable')}>Timetable</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/principal/classes')}>Classes</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
