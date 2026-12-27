import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, Award, CalendarCheck, CalendarDays, CheckCheck, Megaphone, PenLine, UserCheck, Users,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { StatCard } from '../../components/StatCard';
import { Badge, Button, Card, EmptyState, PageHeader, Progress, StatusPill } from '../../components/ui';
import { cn, fmtDate, todayISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';

/** Class teacher workspace: the classroom they lead, its attendance, records, leave approvals and performance. */
export function ClassTeacherPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const navigate = useNavigate();
  const classes = user.assignedClasses ?? [];
  const [picked, setPicked] = useState(classes[0] ?? '');
  const className = classes.includes(picked) ? picked : classes[0] ?? '';

  if (!classes.length) {
    return (
      <div>
        <PageHeader eyebrow="Faculty workspace" title="Class Teacher" subtitle="Your classroom at a glance." />
        <Card><EmptyState icon={UserCheck} title="No class is assigned to you yet" description="Ask the school admin to add your class in Teachers. When a class is assigned, its students, attendance and leave requests appear here." /></Card>
      </div>
    );
  }

  const students = store.students.filter((s) => s.tenantId === user.tenantId && s.className === className);
  const classRecord = (store.generic.classes ?? []).find((r) => r.tenantId === user.tenantId && `${String(r.className)}-${String(r.section)}` === className);
  const pendingLeaves = (store.generic.studentLeaves ?? []).filter((l) => l.tenantId === user.tenantId && l.status === 'Pending' && (l.className === className || students.some((s) => s.name === l.childName)));
  const sessions = (store.generic.attendanceSessions ?? []).filter((r) => r.tenantId === user.tenantId && r.className === className);
  const avgAttendance = students.length ? Math.round(students.reduce((a, s) => a + s.attendance, 0) / students.length) : 0;
  const avgCgpa = students.length ? students.reduce((a, s) => a + s.cgpa, 0) / students.length : 0;
  const support = students.filter((s) => s.attendance < 75 || s.risk !== 'Low' || s.backlogs > 0);
  const top = [...students].sort((a, b) => b.cgpa - a.cgpa).slice(0, 3);
  const announcements = (store.generic.announcements ?? []).filter((a) => a.tenantId === user.tenantId);

  const decide = (id: string, next: 'Approved' | 'Rejected') => {
    store.updateGeneric('studentLeaves', id, { status: next, decidedBy: `${user.name} · Class Teacher`, decidedOn: todayISO() });
    store.toast(next === 'Approved' ? 'Leave approved' : 'Leave rejected', next === 'Approved' ? 'success' : 'info', `The parent leave request for ${className} is now marked ${next.toLowerCase()}.`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Faculty workspace"
        title="Class Teacher"
        subtitle="The classroom you lead: students, attendance, pending leave approvals and performance in one place."
        actions={<><Button variant="secondary" onClick={() => navigate('/app/teacher/students')}><Users className="h-4 w-4" />Student records</Button><Button onClick={() => navigate('/app/teacher/attendance')}><CalendarCheck className="h-4 w-4" />Mark attendance</Button></>}
      />

      {classes.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {classes.map((c) => (
            <button key={c} onClick={() => setPicked(c)} className={cn('rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold transition', c === className ? 'border-brand-500 bg-brand-500 text-white shadow-sm' : 'border-line bg-surface text-muted hover:border-brand-300 hover:text-ink')}>{c}</button>
          ))}
        </div>
      )}

      <div className="mb-5 overflow-hidden rounded-2xl bg-[#142B4A] p-5 text-white sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-teal-200"><UserCheck className="h-3 w-3" />Class teacher</div>
            <h2 className="mt-3 font-display text-[24px] font-extrabold leading-tight sm:text-[28px]">{className}</h2>
            <p className="mt-1 text-[12.5px] text-white/60">Room {String(classRecord?.room || '—')} · {classRecord?.advisor ? `Class teacher ${String(classRecord.advisor)}` : 'Class teacher not recorded'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/app/teacher/marks')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[12.5px] font-bold text-[#142B4A] transition hover:bg-brand-50"><PenLine className="h-4 w-4" />Enter marks</button>
            <button onClick={() => navigate('/app/teacher/announcements')} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-[12.5px] font-semibold text-white transition hover:bg-white/[0.12]"><Megaphone className="h-4 w-4" />Class notice</button>
          </div>
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Class strength" value={String(students.length)} hint={`${sessions.length} attendance session${sessions.length === 1 ? '' : 's'} recorded`} icon={Users} tone="brand" />
        <StatCard label="Average attendance" value={students.length ? `${avgAttendance}%` : '—'} hint={`${students.filter((s) => s.attendance < 75).length} below 75%`} icon={CalendarCheck} tone={avgAttendance >= 85 || !students.length ? 'green' : avgAttendance >= 75 ? 'amber' : 'red'} />
        <StatCard label="Students needing support" value={String(support.length)} hint="Attendance, CGPA or backlog flags" icon={Award} tone={support.length ? 'amber' : 'green'} />
        <StatCard label="Leave requests" value={String(pendingLeaves.length)} hint="Waiting for your decision" icon={CheckCheck} tone={pendingLeaves.length ? 'amber' : 'green'} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold text-ink">Student records · {className}</h3><p className="mt-0.5 text-xs text-muted">Attendance, CGPA and risk at a glance</p></div><Badge tone="gray">{students.length} students</Badge></div>
            {students.length === 0 ? <EmptyState icon={Users} title="No students in this class yet" description="Students appear here after the school admin admits them to this class." action={<Button size="sm" variant="secondary" onClick={() => navigate('/app/teacher/students')}>Open my students</Button>} /> : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left">
                    <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Roll no.</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">CGPA</th><th className="border-b border-line px-5 py-3">Risk</th></tr></thead>
                    <tbody>
                      {students.slice(0, 8).map((s) => (
                        <tr key={s.id} className="border-b border-line/70 last:border-0">
                          <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="text-[10.5px] text-muted">{s.parentName !== '—' ? `Parent: ${s.parentName}` : s.id}</div></div></div></td>
                          <td className="px-5 py-3 font-mono text-[11.5px] text-muted">{s.rollNo}</td>
                          <td className="px-5 py-3"><div className="flex items-center gap-2"><Progress value={s.attendance} tone={s.attendance >= 85 ? 'brand' : s.attendance >= 75 ? 'amber' : 'red'} className="w-16" /><span className="text-[12px] font-semibold tabular-nums">{s.attendance}%</span></div></td>
                          <td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{s.cgpa.toFixed(1)}</td>
                          <td className="px-5 py-3"><Badge tone={s.risk === 'High' ? 'red' : s.risk === 'Medium' ? 'amber' : 'green'}>{s.risk}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-line px-5 py-3"><button onClick={() => navigate('/app/teacher/students')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open all student records <ArrowRight className="h-3 w-3" /></button></div>
              </>
            )}
          </Card>

          {sessions.length > 0 && (
            <Card padded={false} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold text-ink">Class attendance history</h3><p className="mt-0.5 text-xs text-muted">Sessions saved for {className}</p></div><CalendarDays className="h-4 w-4 text-muted" /></div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Date</th><th className="border-b border-line px-5 py-3">Subject</th><th className="border-b border-line px-5 py-3">Present</th><th className="border-b border-line px-5 py-3">Absent</th><th className="border-b border-line px-5 py-3">Attendance</th></tr></thead>
                  <tbody>
                    {sessions.slice(0, 6).map((r) => (
                      <tr key={r.id} className="border-b border-line/70 last:border-0">
                        <td className="whitespace-nowrap px-5 py-3 text-[12px] text-muted">{fmtDate(String(r.date))}</td>
                        <td className="px-5 py-3 text-[12.5px] font-semibold text-ink">{String(r.subject)}</td>
                        <td className="px-5 py-3 text-[12.5px] tabular-nums">{String(r.present)}</td>
                        <td className="px-5 py-3 text-[12.5px] tabular-nums">{String(r.absent)}</td>
                        <td className="px-5 py-3"><div className="flex items-center gap-2"><Progress value={Number(r.percentage ?? 0)} tone={Number(r.percentage ?? 0) >= 85 ? 'brand' : Number(r.percentage ?? 0) >= 75 ? 'amber' : 'red'} className="w-16" /><span className="text-[12px] font-semibold tabular-nums">{String(r.percentage ?? 0)}%</span></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold text-ink">Pending leave approvals</h3><p className="mt-0.5 text-xs text-muted">Parent leave requests for {className}</p></div><Badge tone={pendingLeaves.length ? 'amber' : 'green'}>{pendingLeaves.length} pending</Badge></div>
            {pendingLeaves.length === 0 ? <EmptyState icon={CheckCheck} title="No pending leave requests" description="Parent leave requests for your class will appear here for review." className="!py-8" /> : (
              <div className="divide-y divide-line">
                {pendingLeaves.map((l) => (
                  <div key={l.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="text-[12.5px] font-semibold text-ink">{String(l.childName ?? 'Student')}</div><div className="mt-0.5 text-[11.5px] text-muted">{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</div></div>
                      <StatusPill status="Pending" />
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink/75">{String(l.reason ?? '')}</p>
                    <div className="mt-2.5 flex gap-1.5">
                      <Button size="sm" onClick={() => decide(l.id, 'Approved')}>Approve</Button>
                      <Button size="sm" variant="secondary" onClick={() => decide(l.id, 'Rejected')}>Reject</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-start justify-between"><div><h3 className="font-display text-[15px] font-bold text-ink">Performance overview</h3><p className="mt-0.5 text-xs text-muted">{className} · average CGPA {students.length ? avgCgpa.toFixed(1) : '—'}</p></div><Award className="h-4 w-4 text-muted" /></div>
            {students.length === 0 ? <div className="mt-4 rounded-xl border border-dashed border-line px-3.5 py-5 text-center text-[12px] text-muted">No performance data yet.</div> : (
              <>
                <div className="mt-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Top performers</div>
                  <div className="mt-2 space-y-2">
                    {top.map((s) => (
                      <div key={s.id} className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="xs" /><span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">{s.name}</span><Badge tone="green">CGPA {s.cgpa.toFixed(1)}</Badge></div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 border-t border-line pt-3">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Needs support</div>
                  {support.length === 0 ? <div className="mt-2 text-[12px] text-muted">No attendance or backlog flags in this class.</div> : (
                    <div className="mt-2 space-y-2">
                      {support.slice(0, 4).map((s) => (
                        <div key={s.id} className="rounded-xl border border-warning-200 bg-warning-50/60 px-3 py-2 text-[11.5px] leading-relaxed text-warning-900 dark:border-warning-500/20 dark:bg-warning-500/10 dark:text-warning-100">
                          <span className="font-bold">{s.name}</span> · attendance {s.attendance}%{s.backlogs ? `, ${s.backlogs} backlog(s)` : ''}{s.risk !== 'Low' ? `, ${s.risk.toLowerCase()} risk` : ''}. Plan a mentor check-in and inform the parent.
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </Card>

          <Card>
            <h3 className="font-display text-[15px] font-bold text-ink">Class announcements</h3>
            <p className="mt-0.5 text-xs text-muted">Notices for students and parents</p>
            <div className="mt-3 space-y-2">
              {announcements.slice(0, 3).map((a) => (
                <div key={a.id} className="rounded-xl border border-line bg-elevated px-3.5 py-2.5"><div className="text-[12.5px] font-semibold text-ink">{String(a.title)}</div><div className="mt-0.5 text-[11px] text-muted">{String(a.audience)} · {fmtDate(String(a.date))}</div></div>
              ))}
              {announcements.length === 0 && <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-center text-[12px] text-muted">No announcements published yet.</div>}
            </div>
            <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => navigate('/app/teacher/announcements')}><Megaphone className="h-3.5 w-3.5" />Open class announcements</Button></div>
          </Card>
        </div>
      </div>
    </div>
  );
}
