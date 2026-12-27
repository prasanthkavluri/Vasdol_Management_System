import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, Award, BellRing, BusFront, CalendarCheck, CalendarDays, CalendarRange, Clock, IndianRupee, MapPin, Megaphone, MessageSquare, Users, Wallet,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { AttendanceCalendar } from '../../components/AttendanceCalendar';
import { NotificationItem } from '../../components/NotificationCenter';
import { RingProgress, StatCard } from '../../components/StatCard';
import { Badge, Button, Card, EmptyState, StatusPill } from '../../components/ui';
import { clock12, cn, fmtDate, inr } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications, useTenant } from '../../store/erp';
import { useUi } from '../../store/ui';
import type { Student } from '../../types';

/** Parent dashboard, designed mobile-first: child switcher, clear attendance, fees, timetable, leave and alerts. */
export function ParentOverview() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const notifications = useRoleNotifications(user.tenantId, 'parent', user.id);
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const activeChildByParent = useUi((s) => s.activeChildByParent);
  const setActiveChild = useUi((s) => s.setActiveChild);

  const children = (user.childIds ?? [])
    .map((id) => store.students.find((s) => s.id === id && s.tenantId === user.tenantId))
    .filter((s): s is Student => !!s);

  if (!children.length) {
    return (
      <div>
        <Card>
          <EmptyState
            icon={Users}
            title="No child is linked to this account yet"
            description="Ask the school office to verify the parent-child link for your login. When it is linked, attendance, fees, timetable and results appear here."
            action={<Button variant="secondary" onClick={() => navigate('/app/parent/profile')}>Open my profile</Button>}
          />
        </Card>
      </div>
    );
  }

  const child = children.find((c) => c.id === activeChildByParent[user.id]) ?? children[0];
  const school = store.schools.find((c) => c.id === user.tenantId);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4') ?? tenantRoutes[0];
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const att = trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === child.id) : undefined;
  const feeDue = child.feeTotal - child.feePaid;

  const childNotifs = notifications.filter((n) => !n.studentId || n.studentId === child.id);
  const alert = childNotifs.find((n) => !n.read && (n.severity === 'critical' || n.severity === 'warning'));

  const dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todayPeriods = (store.generic.timetable ?? [])
    .filter((t) => t.tenantId === user.tenantId && t.className === child.className && String(t.day) === dayName)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const weeklyPeriods = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && t.className === child.className);

  const exams = (store.generic.examSchedule ?? [])
    .filter((e) => e.tenantId === user.tenantId && e.className === child.className)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 3);

  const events = (store.generic.events ?? [])
    .filter((e) => e.tenantId === user.tenantId && String(e.date ?? '') >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 3);

  const announcements = (store.generic.announcements ?? [])
    .filter((a) => a.tenantId === user.tenantId && a.status === 'Published')
    .slice(0, 2);

  const meetings = (store.generic.meetings ?? []).filter((m) => m.tenantId === user.tenantId && m.parent === user.name && m.status !== 'Completed');
  const nextMeeting = meetings[0];
  const unreadCount = childNotifs.filter((n) => !n.read).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const attendanceTone = child.attendance >= 85 ? 'brand' : child.attendance >= 75 ? 'amber' : 'red';
  const busLabel = att ? att.status.replace('_', ' ').toLowerCase().replace(/^\w/, (ch) => ch.toUpperCase()) : bus ? 'Expected' : 'Not assigned';

  const quickLinks: { label: string; hint: string; icon: typeof Wallet; to: string }[] = [
    { label: 'Attendance', hint: 'Daily and subject view', icon: CalendarCheck, to: '/app/parent/attendance' },
    { label: 'Fee management', hint: feeDue > 0 ? `${inr(feeDue, true)} pending` : 'All fees paid', icon: Wallet, to: '/app/parent/fees' },
    { label: 'Timetable', hint: `${weeklyPeriods.length} weekly periods`, icon: CalendarDays, to: '/app/parent/timetable' },
    { label: 'Results', hint: 'Marks and grades', icon: Award, to: '/app/parent/results' },
    { label: 'Leave application', hint: 'Request leave for your child', icon: CalendarRange, to: '/app/parent/leave' },
    { label: 'Live bus', hint: bus && route ? `${bus.id} · ${route.shortName}` : 'Transport not set up', icon: MapPin, to: '/app/parent/transport' },
  ];

  return (
    <div>
      {/* Child switcher */}
      {children.length > 1 && (
        <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-muted">Viewing</span>
          {children.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveChild(user.id, c.id)}
              className={cn('flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-[12px] font-semibold transition', c.id === child.id ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-line bg-surface text-muted hover:text-ink')}
              aria-pressed={c.id === child.id}
            >
              <Avatar name={c.name} src={c.photo} size="xs" />
              {c.name.split(' ')[0]}
              <span className="text-[10.5px] font-normal opacity-70">{c.className}</span>
            </button>
          ))}
        </div>
      )}

      {/* Child hero card */}
      <div className="overflow-hidden rounded-2xl bg-[#142B4A] text-white shadow-lift">
        <div className="relative p-5 sm:p-6">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <Avatar name={child.name} src={child.photo} size="xl" className="ring-2 ring-white/20" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-teal-200">Parent hub · {fmtDate(new Date().toISOString())}</div>
                <h1 className="mt-1 font-display text-[22px] font-extrabold leading-tight sm:text-[26px]">{greeting}, {user.name.split(' ')[0]}</h1>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/65">{child.name} · {child.className} · Roll {child.rollNo}</p>
                <p className="text-[11.5px] text-white/45">{school?.name ?? 'Your school'}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <RingProgress value={child.attendance} tone="light" size={78} label="attendance" />
              <div className="hidden sm:block">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/45">Fee balance</div>
                <div className="mt-1 font-display text-[20px] font-extrabold">{feeDue > 0 ? inr(feeDue, true) : 'Cleared'}</div>
                <div className="mt-0.5 text-[11px] text-white/45">CGPA {child.cgpa.toFixed(1)} · {child.department}</div>
              </div>
            </div>
          </div>
          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Pay fees', icon: Wallet, to: '/app/parent/fees' },
              { label: 'Apply leave', icon: CalendarRange, to: '/app/parent/leave' },
              { label: 'Timetable', icon: CalendarDays, to: '/app/parent/timetable' },
              { label: 'Results', icon: Award, to: '/app/parent/results' },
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

      {/* Most important alert first */}
      {alert && (
        <div className={cn('mt-4 rounded-2xl border p-4', alert.severity === 'critical' ? 'border-danger-300/70 bg-danger-50 dark:border-danger-500/25 dark:bg-danger-500/10' : 'border-warning-300/70 bg-warning-50 dark:border-warning-500/25 dark:bg-warning-500/10')}>
          <div className="flex items-start gap-3">
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white', alert.severity === 'critical' ? 'bg-danger-500' : 'bg-warning-500')}><BellRing className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-ink">{alert.title}</span><Badge tone="gray">Unread</Badge></div>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">{alert.message}</p>
              <button onClick={() => navigate('/app/parent/transport-notifications')} className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">View all alerts <ArrowRight className="h-3 w-3" /></button>
            </div>
          </div>
        </div>
      )}

      {/* Key numbers */}
      <div className={cn('mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4', !alert && 'mt-5')}>
        <StatCard label="Attendance" value={`${child.attendance}%`} hint={child.attendance < 75 ? 'Below the 75% exam rule' : 'Above the 75% exam rule'} icon={CalendarCheck} tone={attendanceTone} onClick={() => navigate('/app/parent/attendance')} />
        <StatCard label="Fee balance" value={feeDue > 0 ? inr(feeDue, true) : 'Cleared'} hint={feeDue > 0 ? 'Pay online from Fee management' : 'No pending fees'} icon={IndianRupee} tone={feeDue > 0 ? 'amber' : 'green'} onClick={() => navigate('/app/parent/fees')} />
        <StatCard label="CGPA" value={child.cgpa.toFixed(1)} hint={`${child.backlogs} backlog${child.backlogs === 1 ? '' : 's'} · ${child.department}`} icon={Award} tone="brand" onClick={() => navigate('/app/parent/results')} />
        <StatCard label="School bus" value={busLabel} hint={bus && route ? `${bus.id} · ${att?.boardTime ? `Boarded ${clock12(att.boardTime)}` : route.shortName}` : 'Not assigned to transport'} icon={BusFront} tone={att?.status === 'NOT_BOARDED' ? 'red' : 'teal'} onClick={() => navigate('/app/parent/transport')} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {/* Today at school */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Today at school · {dayName}</h3><p className="mt-0.5 text-xs text-muted">{child.name.split(' ')[0]}'s periods for {child.className}</p></div>
              <button onClick={() => navigate('/app/parent/timetable')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Full timetable</button>
            </div>
            {todayPeriods.length === 0 ? (
              <div className="px-5 py-6 text-center">
                <p className="text-[12.5px] text-muted">No periods are scheduled for {dayName}{weeklyPeriods.length ? '. Open the full timetable for the week.' : '. The school has not published a timetable for this class yet.'}</p>
                {weeklyPeriods.length > 0 && <Button size="sm" variant="secondary" className="mt-3" onClick={() => navigate('/app/parent/timetable')}>Open timetable</Button>}
              </div>
            ) : (
              <div className="divide-y divide-line">
                {todayPeriods.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Clock className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(t.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(t.time)} · {String(t.teacher || 'Faculty')} · {String(t.room || 'Room —')}</div></div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <AttendanceCalendar tenantId={user.tenantId} className={child.className} title="Attendance calendar" subtitle={`Class attendance sessions recorded for ${child.className}`} />

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Upcoming examinations</h3><p className="mt-0.5 text-xs text-muted">Scheduled papers for {child.className}</p></div>
              <CalendarDays className="h-4 w-4 text-muted" />
            </div>
            {exams.length === 0 ? (
              <div className="px-5 py-6 text-center text-[12.5px] text-muted">No examinations are scheduled for this class yet.</div>
            ) : (
              <div className="divide-y divide-line">
                {exams.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-elevated">
                      <span className="text-[8.5px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span>
                      <span className="font-display text-[14px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span>
                    </div>
                    <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(e.exam)} · {String(e.time)} · {String(e.room || '—')}</div></div>
                    <StatusPill status={String(e.status)} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Quick links */}
          <div className="grid grid-cols-2 gap-3">
            {quickLinks.map((q) => {
              const Icon = q.icon;
              return (
                <button key={q.label} onClick={() => navigate(q.to)} className="card !p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon className="h-4 w-4" /></span>
                  <div className="mt-3 text-[12.5px] font-bold text-ink">{q.label}</div>
                  <div className="mt-0.5 line-clamp-1 text-[11px] text-muted">{q.hint}</div>
                </button>
              );
            })}
          </div>

          {/* Notifications */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Recent updates</h3><p className="mt-0.5 text-xs text-muted">Push notifications for {child.name.split(' ')[0]}</p></div>
              <Badge tone={unreadCount ? 'amber' : 'gray'}>{unreadCount} unread</Badge>
            </div>
            {childNotifs.length === 0 ? (
              <EmptyState icon={BellRing} title="No updates yet" description="Boarding, drop-off, absence, fee and academic alerts for your child will appear here." className="!py-8" />
            ) : (
              <div className="space-y-2.5 p-4">
                {childNotifs.slice(0, 3).map((n) => <NotificationItem key={n.id} n={n} compact onNavigate={(link) => navigate(link)} />)}
              </div>
            )}
            <div className="border-t border-line px-5 py-3"><button onClick={() => navigate('/app/parent/notifications')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open all notifications <ArrowRight className="h-3 w-3" /></button></div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Parent-teacher meeting</h3><p className="mt-0.5 text-xs text-muted">Your next scheduled meeting</p></div>
              <MessageSquare className="h-4 w-4 text-muted" />
            </div>
            {nextMeeting ? (
              <p className="mt-3 rounded-xl border border-line bg-elevated p-3.5 text-[12px] leading-relaxed text-muted">{fmtDate(String(nextMeeting.date), { weekday: 'short', day: '2-digit', month: 'short' })} at {String(nextMeeting.time)} with {String(nextMeeting.teacher)} for {String(nextMeeting.child)}. {String(nextMeeting.mode)}.</p>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-line p-3.5 text-[12px] leading-relaxed text-muted">No upcoming meeting. You can request one or message the teacher at any time.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/meetings')}>Meetings</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/communication')}><MessageSquare className="h-3.5 w-3.5" />Message teacher</Button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Holidays &amp; events</h3><p className="mt-0.5 text-xs text-muted">What is coming up at school</p></div>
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
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/events')}>All events</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/announcements')}><Megaphone className="h-3.5 w-3.5" />Announcements</Button>
            </div>
            {announcements.map((a) => (
              <div key={a.id} className="mt-2 rounded-xl border border-brand-200/70 bg-brand-50/60 px-3.5 py-2.5 dark:border-brand-500/20 dark:bg-brand-500/10">
                <div className="text-[12px] font-bold text-ink">{String(a.title)}</div>
                <div className="mt-0.5 text-[10.5px] text-muted">{String(a.audience)} · {fmtDate(String(a.date))}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
