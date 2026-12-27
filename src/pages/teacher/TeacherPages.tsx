import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle, ArrowRight, BellRing, BookOpen, BusFront, CalendarDays, CheckCircle2, Clock, GraduationCap, MapPin, MessageSquare,
  PenLine, RefreshCw, Send, ShieldAlert, Smartphone, UserRound, Users,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { BusMap } from '../../components/BusMap';
import { DeliveryChips } from '../../components/NotificationCenter';
import { Badge, Button, Callout, Card, Drawer, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill, Textarea } from '../../components/ui';
import { clock12, cn, fmtDate, pct, timeAgo } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useTenant } from '../../store/erp';
import type { Student, TransportAttendance } from '../../types';

/* ------------------------------ Teacher Dashboard -------------------------- */
export function TeacherOverview() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const store = useERP();
  const { tenantStudents, tenantRoutes, tenantAttendance, activeTrip, latestTrip } = useTenant(user.tenantId);
  const classes = user.assignedClasses ?? [];
  const myStudents = tenantStudents.filter((s) => classes.includes(s.className));
  const myClasses = classes.map((c) => ({ name: c, students: myStudents.filter((s) => s.className === c), strength: store.generic.classes?.find((x) => x.className === c)?.students ?? myStudents.filter((s) => s.className === c).length }));
  const timetable = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && t.teacher === user.name);
  const assignments = (store.generic.assignments ?? []).filter((a) => a.tenantId === user.tenantId && classes.includes(String(a.className)));
  const pendingGrading = assignments.filter((a) => a.status === 'Grading').reduce((sum, a) => sum + Math.max(0, Number(a.total) - Number(a.submitted)), 0);
  const lowAttendance = myStudents.filter((s) => s.attendance < 75);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const myAtt = trip ? tenantAttendance.filter((a) => a.tripId === trip.id && myStudents.some((s) => s.id === a.studentId)) : [];
  const absent = myAtt.filter((a) => a.status === 'NOT_BOARDED');
  const absentStudents = absent.map((a) => ({ att: a, student: myStudents.find((s) => s.id === a.studentId)! })).filter((x) => x.student);
  const boarded = myAtt.filter((a) => ['BOARDED', 'DROPPED'].includes(a.status)).length;
  const myMarks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId && classes.includes(String(m.className)));
  const classChart = classes.map((c) => {
    const ms = myMarks.filter((m) => m.className === c);
    const avg = ms.length ? Math.round(ms.reduce((a, m) => a + (Number(m.marks) / Number(m.maxMarks)) * 100, 0) / ms.length) : 0;
    return { name: c, average: avg };
  });
  const leave = (store.generic.leaveRequests ?? []).find((l) => l.tenantId === user.tenantId && l.staffName === user.name);
  const meetings = (store.generic.meetings ?? []).filter((m) => m.tenantId === user.tenantId && m.teacher === user.name && m.status !== 'Completed').length;

  return (
    <div>
      <PageHeader
        eyebrow={`Faculty workspace · ${fmtDate(new Date().toISOString())}`}
        title={`Good morning, ${user.name.split(' ')[0]}`}
        subtitle="Your classes, teaching schedule and transport attendance alerts for students in your authorised classes."
        actions={<><Button variant="secondary" onClick={() => navigate('/app/teacher/attendance')}><CheckCircle2 className="h-4 w-4" />Mark attendance</Button><Button onClick={() => navigate('/app/teacher/marks')}><PenLine className="h-4 w-4" />Enter marks</Button></>}
      />

      {absentStudents.length > 0 && (
        <div className="mb-5 overflow-hidden rounded-2xl border border-rose-300/60 bg-rose-50 dark:border-rose-500/25 dark:bg-rose-500/10">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white"><ShieldAlert className="h-5 w-5" /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2"><span className="font-display text-[15px] font-extrabold text-rose-950 dark:text-rose-50">Transport Attendance Alert</span><Badge tone="red" dot>Parent notified</Badge></div>
                <p className="mt-1 text-[13px] leading-relaxed text-rose-900/85 dark:text-rose-100/80">{absentStudents.map(({ student }) => `${student.name} (${student.id}), Class ${student.className}`).join('; ')} has not boarded the assigned bus {trip?.busId}. Parent notification has been initiated.</p>
                <div className="mt-1.5 text-[11.5px] font-medium text-rose-700/80 dark:text-rose-200/60">Expected pickup {clock12(route?.stops[absentStudents[0].att.stopIndex]?.time ?? '')} · {route?.stops[absentStudents[0].att.stopIndex]?.name ?? '—'} · window closed {clock12(route?.stops[absentStudents[0].att.stopIndex]?.windowClose ?? '')}</div>
              </div>
            </div>
            <Button variant="danger" className="shrink-0" onClick={() => navigate('/app/teacher/transport')}>Open transport monitoring <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'My classes', value: String(classes.length), hint: `${classes.join(' · ')} · class teacher Class 5-A`, icon: Users },
          { label: 'Students in my classes', value: String(myStudents.length), hint: `${myStudents.filter((s) => s.attendance < 75).length} below 75% attendance`, icon: GraduationCap },
          { label: 'Submissions to grade', value: String(pendingGrading), hint: 'Across graded assignments · due 22 Dec', icon: PenLine, tone: pendingGrading ? 'amber' : 'green' },
          { label: 'Meetings to confirm', value: String(meetings), hint: meetings ? 'Parent-teacher meetings this week' : 'No pending meeting requests', icon: CalendarDays, tone: 'blue' },
        ].map((k) => <Card key={k.label} className="!p-4"><div className="flex items-center justify-between"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><k.icon className="h-4 w-4 text-muted" /></div><div className={cn('mt-1.5 font-display text-[27px] font-extrabold', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{k.hint}</div></Card>)}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Transport snapshot · BUS-04</h3><p className="mt-0.5 text-xs text-muted">{trip?.status === 'active' ? `Trip ${trip.id} active · currently at ${route?.stops[trip.currentStopIndex]?.name ?? '—'}` : trip?.status === 'completed' ? 'Today\'s trip is completed' : 'No active trip'} · showing only students in {classes.join(', ') || 'none'}</p></div><button onClick={() => navigate('/app/teacher/transport')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Details</button></div>
            <div className="grid gap-4 p-4 sm:grid-cols-[1fr_1.05fr]">
              {route ? <BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[200px]" etaMin={0} showLabels={false} /> : <div className="flex items-center justify-center rounded-xl border border-dashed border-line p-4 text-center text-[12px] text-muted">No bus route is configured for this school yet.</div>}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2">
                {[{ label: 'On my roster', value: myAtt.length, tone: '' }, { label: 'Boarded / dropped', value: boarded, tone: 'green' }, { label: 'Not boarded', value: absent.length, tone: absent.length ? 'red' : '' }, { label: 'Expected at next stop', value: myAtt.filter((a) => a.status === 'EXPECTED').length, tone: 'amber' }].map((s) => <div key={s.label} className={cn('flex flex-col justify-center rounded-xl border p-3', s.tone === 'red' ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/25 dark:bg-rose-500/10' : 'border-line bg-elevated')}><div className="font-display text-[24px] font-extrabold leading-none">{s.value}</div><div className="mt-1.5 text-[11px] font-medium text-muted">{s.label}</div></div>)}
                <div className="col-span-2 rounded-xl border border-line bg-elevated p-3 text-[11.5px] leading-relaxed text-muted"><span className="font-semibold text-ink">{myStudents.length - myAtt.length} students</span> in your classes do not use school transport today. They are outside transport monitoring.</div>
              </div>
            </div>
            {absentStudents.length > 0 && (
              <div className="border-t border-line bg-rose-50/50 px-5 py-3.5 dark:bg-rose-500/[0.06]">
                {absentStudents.map(({ student, att }) => {
                  const ntf = store.notifications.find((n) => n.dedupeKey === `absence:${trip?.id}:${student.id}:parent` || n.dedupeKey?.startsWith(`absence:${trip?.id}:${student.id}:parent`));
                  return (
                    <button key={student.id} onClick={() => navigate('/app/teacher/transport')} className="flex w-full items-center gap-3 py-1.5 text-left">
                      <Avatar name={student.name} src={student.photo} size="sm" />
                      <div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{student.name} <span className="font-mono text-[10.5px] font-normal text-muted">{student.id} · {student.className}</span></div><div className="mt-0.5 text-[11.5px] text-muted">Did not board at {route?.stops[att.stopIndex]?.name ?? '—'} · expected {clock12(route?.stops[att.stopIndex]?.time ?? '')}</div></div>
                      {ntf && <div className="hidden sm:block"><DeliveryChips n={ntf} /></div>}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">My classes</h3><p className="mt-0.5 text-xs text-muted">Authorised classes only · attendance and academic standing</p></div><button onClick={() => navigate('/app/teacher/classes')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open classes</button></div>
            <div className="grid gap-4 p-4 md:grid-cols-2">
              {myClasses.map((c) => {
                const avgAtt = c.students.length ? Math.round(c.students.reduce((a, s) => a + s.attendance, 0) / c.students.length) : 0;
                const atRisk = c.students.filter((s) => s.risk !== 'Low').length;
                return (
                  <div key={c.name} className="rounded-2xl border border-line bg-elevated/70 p-4">
                    <div className="flex items-center justify-between"><div className="font-display text-[16px] font-extrabold">{c.name}</div><Badge tone="green">Class teacher{c.name === 'Class 5-A' ? '' : ' · subject faculty'}</Badge></div>
                    <div className="mt-1 text-[11.5px] text-muted">Room {store.generic.classes?.find((x) => x.className === c.name)?.room ?? '—'} · Semester 5 · {c.strength} students</div>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">{[['Sample', c.students.length], ['Avg att.', `${avgAtt}%`], ['At risk', atRisk]].map(([k, v]) => <div key={k} className="rounded-xl bg-surface py-2 ring-1 ring-line"><div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="mt-0.5 text-[14px] font-bold">{v}</div></div>)}</div>
                    <div className="mt-3.5 flex items-center justify-between"><div className="flex -space-x-2">{c.students.slice(0, 5).map((s) => <Avatar key={s.id} name={s.name} src={s.photo} size="sm" ring />)}<span className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-[10px] font-bold text-muted ring-2 ring-surface">+{Math.max(0, Number(c.strength) - 5)}</span></div><button onClick={() => navigate('/app/teacher/students')} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Students <ArrowRight className="h-3 w-3" /></button></div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Teaching schedule</h3><p className="mt-0.5 text-xs text-muted">Weekly periods allocated to you</p></div><Badge tone="gray">{timetable.length} periods</Badge></div>
            <div className="divide-y divide-line">{timetable.map((t) => <div key={t.id} className="flex items-center gap-3 px-5 py-3"><div className="w-12 shrink-0"><div className="text-[10px] font-bold uppercase tracking-wider text-muted">{String(t.day).slice(0, 3)}</div><div className="font-mono text-[11px] font-semibold text-ink">{String(t.time).split(' – ')[0]}</div></div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(t.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(t.className)} · Room {String(t.room)}</div></div><Badge tone={t.className === 'Class 5-A' ? 'green' : 'blue'}>{String(t.className)}</Badge></div>)}</div>
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Assessment averages</h3><p className="mt-0.5 text-xs text-muted">Internal marks recorded by you</p></div><button onClick={() => navigate('/app/teacher/gradebook')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Gradebook</button></div>
            <div className="mt-3 h-[150px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={classChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="name" tick={{ fontSize: 11.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} /><Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Average']} /><Bar dataKey="average" radius={[7, 7, 3, 3]} maxBarSize={54}>{classChart.map((_, i) => <Cell key={i} fill={i === 0 ? '#356AE6' : '#16A6A1'} />)}</Bar></BarChart></ResponsiveContainer></div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Quick tasks</h3>
            <div className="mt-3 space-y-2">
              <button onClick={() => navigate('/app/teacher/leave')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:bg-elevated"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><CalendarDays className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">Your leave request is {String(leave?.status ?? 'not submitted').toLowerCase()}</div><div className="text-[11px] text-muted">{leave ? `${String(leave.type)} · ${fmtDate(String(leave.from))}` : 'Apply from Leave Management'}</div></div><ArrowRight className="h-3.5 w-3.5 text-muted" /></button>
              <button onClick={() => navigate('/app/teacher/transport')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:bg-elevated"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><BusFront className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{absent.length} transport absence{absent.length === 1 ? '' : 's'} in your classes</div><div className="text-[11px] text-muted">Review status, parent delivery and notify parents</div></div><ArrowRight className="h-3.5 w-3.5 text-muted" /></button>
              <button onClick={() => navigate('/app/teacher/assignments')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:bg-elevated"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"><PenLine className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{pendingGrading} submissions waiting to be graded</div><div className="text-[11px] text-muted">Operating Systems Lab 3 · Class 5-A &amp; Class 5-B</div></div><ArrowRight className="h-3.5 w-3.5 text-muted" /></button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Teacher Transport Monitor ---------------------- */
export function TeacherTransportPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantStudents, tenantAttendance, tenantScans } = useTenant(user.tenantId);
  const classes = user.assignedClasses ?? [];
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const bus = tenantBuses.find((b) => b.id === 'BUS-04');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<{ student: Student; att: TransportAttendance } | null>(null);
  const [messageFor, setMessageFor] = useState<{ student: Student; att: TransportAttendance } | null>(null);
  const [messageText, setMessageText] = useState('');
  const [retrying, setRetrying] = useState<string | null>(null);

  const myStudents = tenantStudents.filter((s) => classes.includes(s.className));
  const roster = useMemo(() => myStudents.filter((s) => s.busId === 'BUS-04').map((s) => ({ student: s, att: tenantAttendance.find((a) => a.tripId === trip?.id && a.studentId === s.id)! })).filter((r) => r.att), [myStudents, tenantAttendance, trip]);
  const absent = roster.filter((r) => r.att.status === 'NOT_BOARDED');
  const filtered = roster.filter((r) => (statusFilter === 'all' || r.att.status === statusFilter) && (!search.trim() || `${r.student.name} ${r.student.id} ${r.student.className}`.toLowerCase().includes(search.toLowerCase())));
  const parentNotice = (studentId: string) => store.notifications.find((n) => n.dedupeKey?.startsWith(`absence:${trip?.id}:${studentId}:parent`));
  const parentOf = (studentId: string) => store.users.find((u) => u.role === 'parent' && u.tenantId === user.tenantId && u.childIds?.includes(studentId));

  const retry = (id: string) => {
    setRetrying(id);
    setTimeout(() => { store.retryNotification(id); setRetrying(null); store.toast('Parent notification retried', 'success', 'Failed push delivery was re-queued and is now marked delivered (demo).'); }, 650);
  };

  const openMessage = (student: Student, att: TransportAttendance) => {
    setMessageFor({ student, att });
    setMessageText(`Dear Parent,\n\n${student.name} (${student.id}) of ${student.className} did not board the school bus ${trip?.busId} at ${route?.stops[att.stopIndex]?.name ?? 'the assigned stop'} today (expected pickup ${clock12(route?.stops[att.stopIndex]?.time ?? '')}). The transport office and the parent app have been notified.\n\nPlease reply here or contact the transport office if you need assistance. If the absence was planned, you can also report it from the Transport section of the Parent Portal.\n\nRegards,\n${user.name}\nClass Teacher, ${student.className}`);
  };

  const sendMessage = () => {
    if (!messageFor || !messageText.trim()) return;
    const parent = parentOf(messageFor.student.id);
    store.addGeneric('messages', { fromName: user.name, fromRole: 'Teacher', toName: parent?.name ?? `${messageFor.student.name.split(' ')[0]}'s parent`, toRole: 'Parent', subject: `Transport attendance follow-up — ${messageFor.student.name}`, body: messageText.trim(), date: new Date().toISOString().slice(0, 16).replace('T', ' '), unread: true, child: messageFor.student.name });
    store.sendNotification({ tenantId: user.tenantId, recipientRole: 'parent', recipientUserId: parent?.id, studentId: messageFor.student.id, title: `Message from class teacher ${user.name}`, message: `Regarding ${messageFor.student.name}'s transport attendance today. Open the Parent Portal to read the message and reply.`, category: 'transport', severity: 'info', channels: ['inapp', 'push'], link: '/app/parent/communication', dedupeKey: `teacher-msg:${messageFor.student.id}:${Date.now()}` });
    store.toast('Message sent to parent', 'success', `${parent?.name ?? 'Parent'} received your message in the Parent Portal (demo push).`);
    setMessageFor(null);
  };

  if (!trip || !route || !bus) {
    return <div><PageHeader eyebrow="Faculty · transport" title="Transport Monitoring" subtitle="Students in your authorised classes who travel on school buses." /><Card><EmptyState icon={BusFront} title={route && bus ? 'No transport trip has been recorded' : 'No bus route is configured for this school yet'} description={route && bus ? "Once the transport office starts a trip, your students' boarding and absence status will appear here." : 'Your class list and student records are still available from My Classes and My Students.'} /></Card></div>;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Faculty · smart transport" title="Transport Monitoring"
        subtitle={`Live boarding status for students in your authorised classes (${classes.join(', ')}). You only see transport records for students you teach.`}
        actions={<Badge tone={trip.status === 'active' ? 'green' : 'gray'} dot>{trip.status === 'active' ? `Trip ${trip.id} active · ${clock12(trip.simTime)}` : trip.status === 'completed' ? `Trip ${trip.id} completed` : 'Trip scheduled'}</Badge>}
      />

      <Callout tone={absent.length ? 'amber' : 'green'} title={absent.length ? `${absent.length} student in your class did not board the assigned bus` : 'All expected students in your classes boarded'}>
        <span>{absent.length ? 'The absence engine waits until each pickup window closes before marking a student NOT_BOARDED. Parent notifications were initiated automatically. Review the details below and contact the parent if needed.' : 'No transport absence alert is open for your authorised classes on this trip.'}</span>
      </Callout>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'My students on BUS-04', value: `${roster.length}`, hint: `${myStudents.length - roster.length} students in your classes do not use school transport`, tone: '' },
          { label: 'Boarded or dropped', value: `${roster.filter((r) => ['BOARDED', 'DROPPED'].includes(r.att.status)).length}`, hint: 'Verified by QR scan or authorised manual entry', tone: 'green' },
          { label: 'Not boarded', value: `${absent.length}`, hint: absent.length ? 'Parent notified · window closed before marking' : 'No absences on this trip', tone: absent.length ? 'red' : 'green' },
          { label: 'Expected at upcoming stops', value: `${roster.filter((r) => r.att.status === 'EXPECTED').length}`, hint: 'Pickup window still open · not marked absent', tone: 'amber' },
        ].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] leading-snug text-muted">{k.hint}</div></Card>)}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Live location · {bus.id}</h3><p className="mt-0.5 text-xs text-muted">{route.name} · {route.distanceKm} km · driver {bus.driverName} ({bus.driverPhone})</p></div><Badge tone="blue"><MapPin className="h-3 w-3" />{route.stops[trip.currentStopIndex]?.name}</Badge></div>
          <div className="p-4"><BusMap route={route} stopIndex={trip.currentStopIndex} height="h-[280px]" speed={0} etaMin={trip.status === 'active' ? bus.etaMin : 0} lastUpdate={bus.lastGpsUpdate} /></div>
          <div className="grid gap-2 border-t border-line p-4 sm:grid-cols-4">{route.stops.map((s, i) => <div key={s.id} className={cn('rounded-xl border p-3', i === trip.currentStopIndex && trip.status === 'active' ? 'border-amber-300 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-line bg-surface')}><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-wider text-muted">Stop {i + 1} · {s.kind}</span>{i < trip.currentStopIndex ? <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" /> : i === trip.currentStopIndex && trip.status === 'active' ? <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> : null}</div><div className="mt-1 text-[12px] font-semibold text-ink">{s.name}</div><div className="mt-0.5 text-[10.5px] text-muted">{clock12(s.time)}–{clock12(s.windowClose)}</div></div>)}</div>
        </Card>

        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Bus &amp; trip details</h3><p className="mt-0.5 text-xs text-muted">What the teacher portal receives</p></div><BusFront className="h-4 w-4 text-muted" /></div>
          <dl className="mt-4 space-y-2.5 text-[12.5px]">{[['Assigned bus', `${bus.id} · ${bus.regNo}`], ['Route', `${route.shortName} · ${route.name}`], ['Driver', `${bus.driverName} · ${bus.driverPhone}`], ['Current stop', route.stops[trip.currentStopIndex]?.name ?? '—'], ['Trip status', trip.status], ['Trip started', trip.startedAt ? clock12(trip.startedAt) : '—'], ['GPS add-on', bus.gpsEnabled ? 'Active · simulated feed' : 'Not reporting'], ['Teacher scope', `${classes.join(', ')} only`]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="max-w-[60%] text-right font-medium capitalize text-ink">{v}</dd></div>)}</dl>
          <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted"><span className="font-semibold text-ink">Absence rule:</span> students are not marked absent before their pickup window closes. Planned leave is recorded as EXCUSED with no alert. Corrections are made only by authorised transport staff and are stored in the audit trail.</div>
        </Card>
      </div>

      {/* Absent student cards */}
      {absent.length > 0 && (
        <div className="mt-5">
          <div className="mb-3 flex items-end justify-between gap-3"><div><h3 className="font-display text-[17px] font-bold">Students who did not board</h3><p className="mt-0.5 text-xs text-muted">Complete alert context for the class teacher · sorted by pickup window</p></div><Badge tone="red">{absent.length} alert{absent.length === 1 ? '' : 's'}</Badge></div>
          <div className="grid gap-4 xl:grid-cols-2">
            {absent.map(({ student, att }) => {
              const stop = route.stops[att.stopIndex];
              const ntf = parentNotice(student.id);
              const failed = ntf ? Object.values(ntf.delivery).some((v) => v === 'failed') : false;
              return (
                <Card key={student.id} className="!p-0">
                  <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-start">
                    <div className="relative shrink-0"><Avatar name={student.name} src={student.photo} size="xl" /><span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-rose-600 text-white"><BellRing className="h-3 w-3" /></span></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h4 className="font-display text-[17px] font-extrabold text-ink">{student.name}</h4><span className="font-mono text-[11.5px] font-semibold text-muted">{student.id}</span><Badge tone={student.className === 'Class 5-A' ? 'green' : 'blue'}>{student.className}</Badge></div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{student.name.split(' ')[0]} did not board <span className="font-semibold text-ink">{bus.id}</span> on <span className="font-semibold text-ink">{route.shortName}</span> at <span className="font-semibold text-ink">{stop.name}</span>. Expected pickup was <span className="font-semibold text-ink">{clock12(stop.time)}</span>; the window closed at {clock12(stop.windowClose)}.</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5"><StatusPill status={att.status} /><Badge tone={att.parentNotified ? 'green' : 'amber'}>{att.parentNotified ? 'Parent notification initiated' : 'Parent not yet notified'}</Badge><Badge tone="gray">No approved leave on record</Badge></div>
                    </div>
                  </div>
                  <div className="grid gap-x-6 gap-y-3 p-5 text-[12px] sm:grid-cols-2">
                    {[
                      ['Student', `${student.name} (${student.id})`], ['Class & section', `${student.className} · ${student.department}`],
                      ['Assigned bus', `${bus.id} · ${bus.regNo}`], ['Route & pickup stop', `${route.shortName} · ${stop.name}`],
                      ['Expected boarding time', clock12(stop.time)], ['Actual boarding status', 'Did not board (NOT_BOARDED)'],
                      ['Absence reason', att.absenceReason || 'None provided by parent'], ['Parent / guardian', `${student.parentName} · ${student.parentPhone}`],
                    ].map(([k, v]) => <div key={k}><div className="text-[10px] font-bold uppercase tracking-wider text-muted">{k}</div><div className="mt-0.5 font-medium text-ink">{v}</div></div>)}
                  </div>
                  <div className="flex flex-col gap-3 border-t border-line bg-elevated/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">Parent notification status{ntf ? ` · sent ${timeAgo(ntf.createdAt)}` : ''}</div>
                      {ntf ? <div className="flex flex-wrap items-center gap-1.5"><DeliveryChips n={ntf} />{failed && <button onClick={() => retry(ntf.id)} disabled={retrying === ntf.id} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10"><RefreshCw className={cn('h-3 w-3', retrying === ntf.id && 'animate-spin')} />{retrying === ntf.id ? 'Retrying…' : 'Retry push'}</button>}</div> : <span className="text-[11.5px] text-muted">No parent notification record</span>}
                      <div className="mt-1 text-[10.5px] text-muted/80">Push, SMS and email delivery are simulated in this demo. Retrying updates the stored status.</div>
                    </div>
                    <div className="flex shrink-0 gap-2"><Button size="sm" variant="secondary" onClick={() => setSelected({ student, att })}>Student details</Button><Button size="sm" onClick={() => openMessage(student, att)}><MessageSquare className="h-3.5 w-3.5" />Message parent</Button></div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Full roster */}
      <Card padded={false} className="mt-5 overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="mr-auto"><h3 className="font-display text-[15px] font-bold">My transport roster · BUS-04</h3><p className="mt-0.5 text-xs text-muted">Only students in your authorised classes. Expected students are not absent while their window is open.</p></div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search students…" className="lg:max-w-[200px]" />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="lg:w-[160px]"><option value="all">All statuses</option>{['EXPECTED', 'BOARDED', 'DROPPED', 'NOT_BOARDED', 'EXCUSED'].map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}</Select>
        </div>
        {filtered.length === 0 ? <EmptyState icon={Users} title="No students match" description="Change the status filter or search to see your transport roster." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th><th className="border-b border-line px-4 py-3">Assigned bus</th><th className="border-b border-line px-4 py-3">Pickup stop</th><th className="border-b border-line px-4 py-3">Expected</th><th className="border-b border-line px-4 py-3">Boarding status</th><th className="border-b border-line px-4 py-3">Boarded / dropped</th><th className="border-b border-line px-4 py-3">Parent notified</th><th className="border-b border-line px-4 py-3">Reason</th></tr></thead>
              <tbody>
                {filtered.map(({ student, att }) => {
                  const stop = route.stops[att.stopIndex];
                  const ntf = att.status === 'NOT_BOARDED' ? parentNotice(student.id) : null;
                  return (
                    <tr key={student.id} onClick={() => setSelected({ student, att })} className="cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-canvas/70">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={student.name} src={student.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{student.name}</div><div className="font-mono text-[10.5px] text-muted">{student.id}</div></div></div></td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">{student.className}</td>
                      <td className="px-4 py-3 text-[12.5px] font-medium text-ink/80">{bus.id}</td>
                      <td className="px-4 py-3 text-[12.5px] text-ink/80">{stop.name}<div className="text-[10.5px] text-muted">Stop {att.stopIndex + 1}</div></td>
                      <td className="px-4 py-3 font-mono text-[11.5px] text-muted">{clock12(stop.time)}</td>
                      <td className="px-4 py-3"><StatusPill status={att.status} /></td>
                      <td className="px-4 py-3 text-[12px] text-ink/75">{att.boardTime ? <div>{clock12(att.boardTime)} <span className="text-[10.5px] text-muted">· {att.boardMethod}</span></div> : <span className="text-muted">—</span>}{att.dropTime && <div>Drop {clock12(att.dropTime)}</div>}</td>
                      <td className="px-4 py-3 text-[11.5px]">{att.status === 'NOT_BOARDED' ? <Badge tone="red" dot>{ntf && Object.values(ntf.delivery).includes('failed') ? 'Sent · 1 channel failed' : 'Initiated'}</Badge> : att.status === 'EXCUSED' ? <span className="text-muted">Not required</span> : ['BOARDED', 'DROPPED'].includes(att.status) ? <Badge tone="green" dot>Sent</Badge> : <span className="text-muted">—</span>}</td>
                      <td className="px-4 py-3 max-w-[150px] truncate text-[11.5px] text-muted">{att.absenceReason ?? (att.overrideNote ? `Correction: ${att.overrideNote}` : '—')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-elevated px-4 py-3 text-[11.5px] text-muted"><span>Roster for {trip.id} · BUS-04. {tenantScans.filter((s) => myStudents.some((x) => x.id === s.studentId)).length} verification events recorded.</span><span className="font-semibold text-ink">Only students in {classes.join(', ')} are shown</span></div>
      </Card>

      {/* Student detail drawer */}
      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.student.name} description={selected ? `${selected.student.id} · ${selected.student.className} · BUS-04` : ''} width="max-w-lg"
        footer={selected && <><Button variant="secondary" onClick={() => setSelected(null)}>Close</Button><Button onClick={() => { openMessage(selected.student, selected.att); setSelected(null); }}><MessageSquare className="h-4 w-4" />Message parent</Button></>}
      >
        {selected && (() => {
          const { student, att } = selected; const stop = route.stops[att.stopIndex];
          return (
            <div className="space-y-5">
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-elevated p-4"><Avatar name={student.name} src={student.photo} size="xl" /><div><div className="font-display text-[17px] font-bold">{student.name}</div><div className="text-[12px] text-muted">{student.id} · {student.className}</div><div className="mt-2 flex flex-wrap gap-1.5"><StatusPill status={att.status} /><Badge tone="green">On today's BUS-04 roster</Badge></div></div></div>
              <dl className="space-y-3 rounded-2xl border border-line bg-surface p-4 text-[13px]">{[['Assigned bus', `${bus.id} · ${bus.regNo}`], ['Route', `${route.shortName} · ${route.name}`], ['Pickup stop', `${stop.name}`], ['Expected boarding', clock12(stop.time)], ['Window closes', clock12(stop.windowClose)], ['Actual status', att.status === 'NOT_BOARDED' ? 'Did not board within the pickup window' : att.status], ['Boarded at', att.boardTime ? `${clock12(att.boardTime)} via ${att.boardMethod}` : '—'], ['Absence reason', att.absenceReason || (att.overrideNote ? `Correction: ${att.overrideNote}` : 'None provided')], ['Parent notification', att.status === 'NOT_BOARDED' ? 'Initiated automatically when the window closed' : ['BOARDED', 'DROPPED'].includes(att.status) ? 'Boarding / drop-off update sent' : att.status === 'EXCUSED' ? 'Not required (planned absence)' : 'Not yet — window still open']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="max-w-[62%] text-right font-medium text-ink">{v}</dd></div>)}</dl>
              <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Teachers can view and communicate, but cannot change transport attendance. If this record is wrong, ask the transport coordinator or school admin to record an authorised correction; that action is written to the audit trail.</div>
            </div>
          );
        })()}
      </Drawer>

      {/* Message parent modal */}
      <Modal open={!!messageFor} onClose={() => setMessageFor(null)} title="Message parent" description={messageFor ? `To ${parentOf(messageFor.student.id)?.name ?? 'parent'} · regarding ${messageFor.student.name} (${messageFor.student.id})` : ''} size="lg"
        footer={<><Button variant="secondary" onClick={() => setMessageFor(null)}>Cancel</Button><Button onClick={sendMessage}><Send className="h-4 w-4" />Send to parent</Button></>}
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">The message is saved to the parent's portal inbox and an in-app notification is created. Push delivery is simulated in this demo; no real SMS or email is sent.</div>
          <Textarea rows={10} value={messageText} onChange={(e) => setMessageText(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------- Teacher Classes --------------------------- */
export function TeacherClassesPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const [active, setActive] = useState(user.assignedClasses?.[0] ?? '');
  const students = store.students.filter((s) => s.tenantId === user.tenantId && s.className === active);
  const classes = user.assignedClasses ?? [];
  const subjects = (store.generic.subjects ?? []).filter((s) => s.tenantId === user.tenantId && classes.includes(String(s.className)) && s.teacher === user.name);

  return (
    <div>
      <PageHeader eyebrow="Faculty · my classes" title="My Classes" subtitle="Classes allocated to you. You can only open students, attendance and transport records for these classes." />
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        {classes.map((c) => {
          const list = store.students.filter((s) => s.tenantId === user.tenantId && s.className === c);
          const avgAtt = list.length ? Math.round(list.reduce((a, s) => a + s.attendance, 0) / list.length) : 0;
          const cls = store.generic.classes?.find((x) => x.className === c);
          return (
            <button key={c} onClick={() => setActive(c)} className={cn('rounded-2xl border p-5 text-left transition', active === c ? 'border-brand-600 bg-brand-50/60 shadow-sm dark:bg-brand-500/[0.08]' : 'border-line bg-surface hover:border-brand-300')}>
              <div className="flex items-center justify-between"><div className="font-display text-[20px] font-extrabold">{c}</div>{active === c ? <Badge tone="green">Viewing</Badge> : <Badge tone="gray">Switch</Badge>}</div>
              <div className="mt-1 text-[12px] text-muted">Room {String(cls?.room ?? '—')} · Semester 5 · {String(cls?.students ?? list.length)} students on roll</div>
              <div className="mt-4 flex flex-wrap gap-2"><Badge tone="gray">{list.length} sample records</Badge><Badge tone={avgAtt >= 85 ? 'green' : 'amber'}>Avg attendance {avgAtt}%</Badge><Badge tone="amber">{list.filter((s) => s.risk !== 'Low').length} at risk</Badge></div>
            </button>
          );
        })}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">{active} · students</h3><p className="mt-0.5 text-xs text-muted">Academic and attendance snapshot</p></div><Badge tone="green">{students.length} shown</Badge></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Roll no.</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">CGPA</th><th className="border-b border-line px-5 py-3">Risk</th></tr></thead><tbody>{students.map((s) => <tr key={s.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id}</div></div></div></td><td className="px-5 py-3 font-mono text-[11.5px] text-muted">{s.rollNo}</td><td className="px-5 py-3"><div className="flex items-center gap-2"><Progress value={s.attendance} tone={s.attendance >= 85 ? 'brand' : s.attendance >= 75 ? 'amber' : 'red'} className="w-16" /><span className="text-[12px] font-semibold tabular-nums">{s.attendance}%</span></div></td><td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{s.cgpa.toFixed(1)}</td><td className="px-5 py-3"><Badge tone={s.risk === 'High' ? 'red' : s.risk === 'Medium' ? 'amber' : 'green'}>{s.risk}</Badge></td></tr>)}</tbody></table></div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Subjects I teach</h3>
            <p className="mt-0.5 text-xs text-muted">Allocated in the current semester</p>
            <div className="mt-4 space-y-2.5">{subjects.map((s) => <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line p-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><BookOpen className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-ink">{String(s.name)}</div><div className="text-[11px] text-muted">{String(s.code)} · {String(s.className)} · {String(s.credits)} credits</div></div></div>)}</div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Class teacher notes</h3>
            <p className="mt-0.5 text-xs text-muted">Suggested follow-ups for {active}</p>
            <div className="mt-3 space-y-2.5">
              {students.filter((s) => s.attendance < 80 || s.backlogs > 0).map((s) => <div key={s.id} className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-[12px] leading-relaxed text-amber-950 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100"><span className="font-bold">{s.name}</span> · attendance {s.attendance}%{s.backlogs ? `, ${s.backlogs} backlog(s)` : ''}. Schedule a mentor check-in and inform the parent. Final decisions rest with the academic committee.</div>)}
              {students.filter((s) => s.attendance < 80 || s.backlogs > 0).length === 0 && <div className="rounded-xl border border-line bg-elevated p-4 text-[12px] text-muted">No attendance or backlog flags in this class.</div>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
