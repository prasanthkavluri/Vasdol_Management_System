import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, Award, BellRing, BookOpen, BusFront, CalendarCheck, CalendarDays, CreditCard, FileQuestion, IndianRupee, PencilLine, Sparkles, Wallet,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { AttendanceCalendar } from '../../components/AttendanceCalendar';
import { NotificationItem } from '../../components/NotificationCenter';
import { RingProgress, StatCard } from '../../components/StatCard';
import { Badge, Button, Card, EmptyState, Progress, StatusPill } from '../../components/ui';
import { clock12, cn, fmtDate, inr } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications, useTenant } from '../../store/erp';
import { gradeFor } from '../shared/MarksAndResults';

/** Student dashboard, designed mobile-first: timetable, attendance, exams, results, fees and school updates. */
export function StudentOverview() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const store = useERP();
  const notifications = useRoleNotifications(user.tenantId, 'student', user.id);
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const student = store.students.find((s) => s.id === user.studentId && s.tenantId === user.tenantId);

  if (!student) {
    return (
      <div>
        <Card><EmptyState icon={BookOpen} title="Student record is not linked" description="Ask the school office to verify this login. Your dashboard opens when your student record is linked." /></Card>
      </div>
    );
  }

  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4') ?? tenantRoutes[0];
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const att = trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === student.id) : undefined;
  const due = student.feeTotal - student.feePaid;

  const assignments = (store.generic.assignments ?? []).filter((a) => a.tenantId === user.tenantId && a.className === student.className && a.status !== 'Closed');
  const submissions = (store.generic.submissions ?? []).filter((s) => s.tenantId === user.tenantId && s.studentId === student.id);
  const dueAssignments = assignments.filter((a) => !submissions.some((s) => s.assignmentId === a.id));

  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId && m.studentId === student.id && m.published);
  const marksAvg = marks.length ? Math.round(marks.reduce((a, m) => a + (Number(m.marks) / Number(m.maxMarks)) * 100, 0) / marks.length) : null;

  const dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const allPeriods = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && t.className === student.className);
  const todayPeriods = allPeriods.filter((t) => String(t.day) === dayName).sort((a, b) => String(a.time).localeCompare(String(b.time)));

  const exams = (store.generic.examSchedule ?? [])
    .filter((e) => e.tenantId === user.tenantId && e.className === student.className)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 3);

  const events = (store.generic.events ?? [])
    .filter((e) => e.tenantId === user.tenantId && String(e.date ?? '') >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 3);

  const announcements = (store.generic.announcements ?? []).filter((a) => a.tenantId === user.tenantId && a.status === 'Published').slice(0, 2);
  const myNotifs = notifications.filter((n) => !n.studentId || n.studentId === student.id);
  const unreadCount = myNotifs.filter((n) => !n.read).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const attendanceTone = student.attendance >= 85 ? 'brand' : student.attendance >= 75 ? 'amber' : 'red';
  const busLabel = att ? att.status.replace('_', ' ').toLowerCase().replace(/^\w/, (ch) => ch.toUpperCase()) : bus ? 'Expected' : 'No bus';

  return (
    <div>
      {/* Student hero card */}
      <div className="overflow-hidden rounded-2xl bg-[#142B4A] text-white shadow-lift">
        <div className="relative p-5 sm:p-6">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <Avatar name={student.name} src={student.photo} size="xl" className="ring-2 ring-white/20" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-teal-200">Student hub · {fmtDate(new Date().toISOString())}</div>
                <h1 className="mt-1 font-display text-[22px] font-extrabold leading-tight sm:text-[26px]">{greeting}, {student.name.split(' ')[0]}</h1>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/65">{student.className} · Roll {student.rollNo} · {student.department}</p>
                <p className="font-mono text-[11px] text-white/40">{student.id} · {student.admissionNo}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <RingProgress value={student.attendance} tone="light" size={78} label="attendance" />
              <div className="hidden sm:block">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/45">CGPA</div>
                <div className="mt-1 font-display text-[20px] font-extrabold">{student.cgpa.toFixed(1)}</div>
                <div className="mt-0.5 text-[11px] text-white/45">{student.backlogs} backlog{student.backlogs === 1 ? '' : 's'}</div>
              </div>
            </div>
          </div>
          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Timetable', icon: CalendarDays, to: '/app/student/timetable' },
              { label: 'Results', icon: Award, to: '/app/student/results' },
              { label: 'Pay fees', icon: Wallet, to: '/app/student/fees' },
              { label: 'ID card', icon: CreditCard, to: '/app/student/id-card' },
            ].map((a) => {
              const Icon = a.icon;
              return (
                <button key={a.label} onClick={() => navigate(a.to)} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2.5 text-[12px] font-semibold text-white transition hover:bg-white/[0.14]">
                  <Icon className="h-4 w-4 text-teal-200" />{a.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Key numbers */}
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Attendance" value={`${student.attendance}%`} hint={student.attendance < 75 ? 'Below the 75% exam rule' : 'Above the 75% exam rule'} icon={CalendarCheck} tone={attendanceTone} onClick={() => navigate('/app/student/attendance')} />
        <StatCard label="CGPA" value={student.cgpa.toFixed(1)} hint={`${student.backlogs} active backlog${student.backlogs === 1 ? '' : 's'}`} icon={Award} tone="brand" onClick={() => navigate('/app/student/results')} />
        <StatCard label="Assignments due" value={String(dueAssignments.length)} hint={dueAssignments[0] ? `Next: ${String(dueAssignments[0].title)}` : 'Nothing pending'} icon={PencilLine} tone={dueAssignments.length ? 'amber' : 'green'} onClick={() => navigate('/app/student/assignments')} />
        <StatCard label="Fee balance" value={due > 0 ? inr(due, true) : 'Cleared'} hint={due > 0 ? 'Pay online from Fee management' : 'No outstanding fees'} icon={IndianRupee} tone={due > 0 ? 'amber' : 'green'} onClick={() => navigate('/app/student/fees')} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {/* Today's classes */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Today's timetable · {dayName}</h3><p className="mt-0.5 text-xs text-muted">{student.className} · {todayPeriods.length} period{todayPeriods.length === 1 ? '' : 's'} today</p></div>
              <button onClick={() => navigate('/app/student/timetable')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Full week</button>
            </div>
            {todayPeriods.length === 0 ? (
              <div className="px-5 py-6 text-center text-[12.5px] leading-relaxed text-muted">{allPeriods.length ? `No classes are scheduled for ${dayName}. Open the full week to see your timetable.` : 'Your timetable is not published yet. It appears here when the school adds your class periods.'}</div>
            ) : (
              <div className="divide-y divide-line">
                {todayPeriods.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-20 shrink-0">
                      <div className="font-mono text-[11px] font-semibold text-ink">{String(t.time).split(' – ')[0]}</div>
                      <div className="text-[10px] text-muted">{String(t.time).split(' – ')[1] ?? ''}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-ink">{String(t.subject)}</div>
                      <div className="mt-0.5 text-[11px] text-muted">{String(t.teacher || 'Faculty')} · {String(t.room || 'Room —')}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <AttendanceCalendar tenantId={user.tenantId} className={student.className} title="Attendance calendar" subtitle={`Class attendance sessions recorded for ${student.className}`} />

          {/* Results summary */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Results summary</h3><p className="mt-0.5 text-xs text-muted">Published marks and overall grade</p></div>
              <button onClick={() => navigate('/app/student/results')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All results</button>
            </div>
            {marks.length === 0 ? (
              <div className="px-5 py-6 text-center text-[12.5px] leading-relaxed text-muted">No marks are published yet. Your results appear here after an exam is graded and published.</div>
            ) : (
              <>
                <div className="grid gap-3 p-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-line bg-elevated p-3.5 text-center"><div className="font-display text-[22px] font-extrabold text-brand-600">{marksAvg}%</div><div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted">Average</div></div>
                  <div className="rounded-xl border border-line bg-elevated p-3.5 text-center"><div className="font-display text-[22px] font-extrabold text-ink">{gradeFor(marksAvg ?? 0)}</div><div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted">Overall grade</div></div>
                  <div className="rounded-xl border border-line bg-elevated p-3.5 text-center"><div className="font-display text-[22px] font-extrabold text-ink">{marks.length}</div><div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted">Assessments</div></div>
                </div>
                <div className="space-y-3 border-t border-line px-5 py-4">
                  {marks.slice(0, 4).map((m) => {
                    const p = Math.round((Number(m.marks) / Number(m.maxMarks)) * 100);
                    return (
                      <div key={m.id} className="flex items-center gap-3">
                        <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(m.subject)} <span className="font-normal text-muted">· {String(m.assessment)}</span></div><Progress value={p} tone={p >= 60 ? 'brand' : p >= 50 ? 'amber' : 'red'} className="mt-1.5" /></div>
                        <span className="w-16 shrink-0 text-right text-[12px] font-bold tabular-nums">{Number(m.marks)}/{Number(m.maxMarks)}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Exam schedule */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Examination schedule</h3><p className="mt-0.5 text-xs text-muted">Your next papers</p></div>
              <FileQuestion className="h-4 w-4 text-muted" />
            </div>
            {exams.length === 0 ? (
              <div className="px-5 py-6 text-center text-[12.5px] text-muted">No examinations are scheduled yet.</div>
            ) : (
              <div className="divide-y divide-line">
                {exams.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-elevated">
                      <span className="text-[8.5px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span>
                      <span className="font-display text-[14px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span>
                    </div>
                    <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(e.exam)} · {String(e.time)} · {String(e.room || '—')}</div></div>
                  </div>
                ))}
              </div>
            )}
            <div className="border-t border-line px-5 py-3"><button onClick={() => navigate('/app/student/exams')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open exam schedule <ArrowRight className="h-3 w-3" /></button></div>
          </Card>

          {/* Bus today */}
          <Card>
            <div className="flex items-start justify-between gap-2">
              <div><h3 className="font-display text-[15px] font-bold text-ink">My school bus today</h3><p className="mt-0.5 text-xs text-muted">{bus && route ? `${bus.id} · ${route.shortName} · Driver ${bus.driverName}` : 'Transport is not set up yet'}</p></div>
              <BusFront className="h-4 w-4 text-muted" />
            </div>
            {bus && route ? (
              <>
                <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-elevated px-3.5 py-3">
                  <div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Boarding status</div><div className="mt-1"><StatusPill status={att?.status ?? 'EXPECTED'} /></div></div>
                  <div className="text-right text-[11.5px] text-muted">{att?.boardTime ? <>Boarded<br /><span className="font-mono font-semibold text-ink">{clock12(att.boardTime)}</span></> : route.stops[student.stopIndex ?? 0]?.name ?? ''}</div>
                </div>
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => navigate('/app/student/transport')}>Transport details</Button>
              </>
            ) : <p className="mt-3 rounded-xl border border-dashed border-line px-3.5 py-4 text-[12px] leading-relaxed text-muted">Your school has not added a bus route yet. Classes, fees and results are still available.</p>}
          </Card>

          {/* Holidays and events */}
          <Card>
            <div className="flex items-center justify-between">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Holidays &amp; events</h3><p className="mt-0.5 text-xs text-muted">Upcoming school days and celebrations</p></div>
              <CalendarDays className="h-4 w-4 text-muted" />
            </div>
            <div className="mt-3 space-y-2">
              {events.map((e) => (
                <div key={e.id} className="flex items-center gap-3 rounded-xl border border-line bg-elevated px-3.5 py-2.5">
                  <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-surface ring-1 ring-line">
                    <span className="text-[8px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span>
                    <span className="text-[12px] font-extrabold leading-none text-ink">{fmtDate(String(e.date), { day: '2-digit' })}</span>
                  </div>
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.title)}</div><div className="text-[11px] text-muted">{String(e.category || 'Event')}{e.venue ? ` · ${String(e.venue)}` : ''}</div></div>
                </div>
              ))}
              {events.length === 0 && <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-center text-[12px] text-muted">No upcoming holidays or events yet.</div>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/student/events')}>All events</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/student/calendar')}>Academic calendar</Button>
            </div>
          </Card>

          {/* Announcements */}
          <Card>
            <div className="flex items-center justify-between">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Announcements</h3><p className="mt-0.5 text-xs text-muted">Notices from the school office</p></div>
              <Badge tone="gray">{announcements.length}</Badge>
            </div>
            <div className="mt-3 space-y-2">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-brand-200/70 bg-brand-50/60 px-3.5 py-2.5 dark:border-brand-500/20 dark:bg-brand-500/10">
                  <div className="text-[12.5px] font-bold text-ink">{String(a.title)}</div>
                  <div className="mt-0.5 text-[10.5px] text-muted">{String(a.audience)} · {fmtDate(String(a.date))}</div>
                </div>
              ))}
              {announcements.length === 0 && <div className="rounded-xl border border-dashed border-line px-3.5 py-4 text-center text-[12px] text-muted">No announcements published yet.</div>}
            </div>
            <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => navigate('/app/student/announcements')}>All announcements</Button></div>
          </Card>

          {/* Notifications */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Recent updates</h3><p className="mt-0.5 text-xs text-muted">Notifications for your account</p></div>
              <Badge tone={unreadCount ? 'amber' : 'gray'}>{unreadCount} unread</Badge>
            </div>
            {myNotifs.length === 0 ? (
              <EmptyState icon={BellRing} title="No updates yet" description="Bus alerts, results, fee receipts and school notices will appear here." className="!py-8" />
            ) : (
              <div className="space-y-2.5 p-4">{myNotifs.slice(0, 3).map((n) => <NotificationItem key={n.id} n={n} compact onNavigate={(link) => navigate(link)} />)}</div>
            )}
          </Card>

          {/* AI study assistant */}
          <div className={cn('overflow-hidden rounded-2xl bg-[#142B4A] p-5 text-white')}>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-400/20 text-teal-200"><Sparkles className="h-5 w-5" /></span>
              <div><div className="font-display text-[15px] font-bold">Need a study plan for exams?</div><p className="mt-1 text-[12px] leading-relaxed text-white/60">Your study assistant builds a simple plan from your marks, attendance and exam dates.</p></div>
            </div>
            <button onClick={() => navigate('/app/student/ai-assistant')} className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-[12.5px] font-bold text-[#142B4A] transition hover:bg-brand-50">Open study assistant <ArrowRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
