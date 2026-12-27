import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle, ArrowRight, Award, BadgeCheck, BellRing, BookOpen, BusFront, CalendarDays, CheckCircle2, ChevronRight, Clock, CreditCard,
  Download, FileText, GraduationCap, HelpCircle, Lightbulb, MapPin, MessageSquare, PencilLine, Plus, Printer, RefreshCw, Send, ShieldCheck,
  Sparkles, Upload, Wallet, X,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import { BusMap } from '../../components/BusMap';
import { StudentIDCard, idCardPayload } from '../../components/StudentIDCard';
import { Badge, Button, Callout, Card, Drawer, EmptyState, Modal, PageHeader, Progress, Select, StatusPill, Textarea } from '../../components/ui';
import { clock12, cn, downloadCSV, fmtDate, inr, pct, timeAgo } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useTenant } from '../../store/erp';
import type { Student, TransportAttendance } from '../../types';
import { gradeFor, subjectScores } from '../shared/MarksAndResults';

/* ------------------------------ Student Overview --------------------------- */
export function StudentOverview() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const store = useERP();
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const student = store.students.find((s) => s.id === user.studentId);
  if (!student) return <EmptyState title="Student record not linked" description="Ask the school office to verify this login." />;
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const att = trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === student.id) : undefined;
  const assignments = (store.generic.assignments ?? []).filter((a) => a.tenantId === user.tenantId && a.className === student.className && a.status !== 'Closed');
  const submissions = (store.generic.submissions ?? []).filter((s) => s.tenantId === user.tenantId && s.studentId === student.id);
  const dueAssignments = assignments.filter((a) => !submissions.some((s) => s.assignmentId === a.id));
  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId && m.studentId === student.id && m.published);
  const markChart = marks.map((m) => ({ name: String(m.assessment).replace('Internal ', ''), score: Math.round((Number(m.marks) / Number(m.maxMarks)) * 100) }));
  const timetable = (store.generic.timetable ?? []).filter((t) => t.tenantId === user.tenantId && t.className === student.className).slice(0, 4);
  const exams = (store.generic.examSchedule ?? []).filter((e) => e.tenantId === user.tenantId && e.className === student.className && e.status === 'Scheduled');
  const due = student.feeTotal - student.feePaid;
  const stop = route && student.stopIndex !== undefined ? route.stops[student.stopIndex] : undefined;

  return (
    <div>
      <PageHeader
        eyebrow={`Student hub · ${fmtDate(new Date().toISOString())}`} title={`Hello, ${student.name.split(' ')[0]}`}
        subtitle={`${student.className} · Roll ${student.rollNo}. Keep track of classes, assignments, fees and your school bus.`}
        actions={<><Button variant="secondary" onClick={() => navigate('/app/student/id-card')}><CreditCard className="h-4 w-4" />Digital ID card</Button><Button onClick={() => navigate('/app/student/ai-assistant')}><Sparkles className="h-4 w-4" />Ask AI assistant</Button></>}
      />

      {trip?.status === 'active' && att?.status === 'NOT_BOARDED' && (
        <Callout tone="red" title="You did not board BUS-04 at your pickup stop today" action={<Button size="sm" variant="danger" onClick={() => navigate('/app/student/transport')}>View transport <ArrowRight className="h-3.5 w-3.5" /></Button>}>
          Your pickup window at {stop?.name} (expected {stop ? clock12(stop.time) : ''}) closed before a boarding scan. Your parent was notified automatically. If this is a mistake, contact the transport office from Transport Details.
        </Callout>
      )}

      <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-4', trip?.status === 'active' && att?.status === 'NOT_BOARDED' && 'mt-5')}>
        {[
          { label: 'Attendance', value: `${student.attendance}%`, hint: student.attendance < 75 ? 'Below 75% exam eligibility threshold' : 'Above the 75% threshold', icon: CheckCircle2, tone: student.attendance < 75 ? 'red' : 'green', to: '/app/student/attendance' },
          { label: 'CGPA', value: student.cgpa.toFixed(1), hint: `${student.backlogs} active backlog${student.backlogs === 1 ? '' : 's'} · ${student.department}`, icon: Award, tone: 'blue', to: '/app/student/results' },
          { label: 'Assignments due', value: String(dueAssignments.length), hint: dueAssignments[0] ? `Next: ${dueAssignments[0].title} · ${fmtDate(String(dueAssignments[0].dueDate), { day: '2-digit', month: 'short' })}` : 'Nothing pending', icon: PencilLine, tone: dueAssignments.length ? 'amber' : 'green', to: '/app/student/assignments' },
          { label: 'Fee balance', value: due > 0 ? inr(due, true) : 'Cleared', hint: due > 0 ? 'Due by 28 Dec 2026 · pay online' : 'No outstanding fees', icon: Wallet, tone: due > 0 ? 'amber' : 'green', to: '/app/student/fees' },
        ].map((k) => (
          <button key={k.label} onClick={() => navigate(k.to)} className="card !p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center justify-between"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><k.icon className={cn('h-4 w-4', k.tone === 'red' ? 'text-rose-500' : k.tone === 'amber' ? 'text-amber-500' : k.tone === 'blue' ? 'text-sky-500' : 'text-brand-600')} /></div>
            <div className={cn('mt-1.5 font-display text-[28px] font-extrabold', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.value}</div>
            <div className="mt-0.5 line-clamp-1 text-[11.5px] text-muted">{k.hint}</div>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">My school bus today</h3><p className="mt-0.5 text-xs text-muted">{route && bus ? `${route.shortName} · ${bus.id} · driver ${bus.driverName}` : 'School transport is not set up yet'}</p></div><button onClick={() => navigate('/app/student/transport')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Transport details</button></div>
            {route && bus ? (
              <div className="grid gap-4 p-4 sm:grid-cols-[1.15fr_1fr]">
                <BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[200px]" etaMin={trip?.status === 'active' ? bus.etaMin : 0} showLabels={false} />
                <div className="flex flex-col justify-center gap-3">
                  <div className="flex items-center justify-between"><div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">My boarding status</div><div className="mt-1"><StatusPill status={att?.status ?? 'EXPECTED'} /></div></div>{att?.boardTime && <div className="text-right text-[11.5px] text-muted">Boarded<br /><span className="font-mono font-semibold text-ink">{clock12(att.boardTime)}</span></div>}</div>
                  <div className="rounded-xl border border-line bg-elevated p-3 text-[12px] leading-relaxed text-muted"><div className="flex items-center gap-1.5 font-semibold text-ink"><MapPin className="h-3.5 w-3.5 text-brand-600" />{stop?.name ?? 'Pickup stop'}</div><div className="mt-1">Expected pickup {stop ? clock12(stop.time) : '—'} · window closes {stop ? clock12(stop.windowClose) : '—'}</div></div>
                  {att?.status === 'NOT_BOARDED' && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11.5px] leading-relaxed text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">You were marked not boarded after the pickup window closed. Your parent and class teacher were notified. Contact the transport office if this is an error.</div>}
                </div>
              </div>
            ) : (
              <div className="p-5 text-[12.5px] leading-relaxed text-muted">This school has not added a bus route yet. Your classes, fees and results are available from the menu.</div>
            )}
          </Card>

          <Card>
            <div className="flex items-start justify-between"><div><h3 className="font-display text-[15px] font-bold">Internal assessment performance</h3><p className="mt-0.5 text-xs text-muted">Published marks as percentage · out of 50</p></div><button onClick={() => navigate('/app/student/results')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All results</button></div>
            {markChart.length ? (
              <div className="mt-4 h-[200px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={markChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="name" tick={{ fontSize: 11.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} /><Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Score']} /><Bar dataKey="score" radius={[7, 7, 3, 3]} maxBarSize={56}>{markChart.map((d, i) => <Cell key={i} fill={d.score >= 60 ? '#16A36A' : d.score >= 50 ? '#16A6A1' : '#E05252'} />)}</Bar></BarChart></ResponsiveContainer></div>
            ) : <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-[12.5px] text-muted">No internal marks are published yet.</div>}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12px]"><span className="text-muted">Average {marks.length ? Math.round(marks.reduce((a, m) => a + (Number(m.marks) / Number(m.maxMarks)) * 100, 0) / marks.length) : 0}% · Grade {marks.length ? gradeFor(marks.reduce((a, m) => a + (Number(m.marks) / Number(m.maxMarks)) * 100, 0) / marks.length) : '—'}</span><span className="text-muted">Focus on Data Structures &amp; DBMS to lift your average.</span></div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Assignments &amp; deadlines</h3><p className="mt-0.5 text-xs text-muted">Open work for {student.className}</p></div><button onClick={() => navigate('/app/student/assignments')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open assignments</button></div>
            <div className="divide-y divide-line">
              {assignments.length === 0 && <div className="px-5 py-6 text-center text-[12.5px] text-muted">No open assignments. Good work!</div>}
              {assignments.map((a) => {
                const done = submissions.some((s) => s.assignmentId === a.id);
                return <div key={a.id} className="flex items-center gap-3 px-5 py-3.5"><div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', done ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>{done ? <CheckCircle2 className="h-4 w-4" /> : <PencilLine className="h-4 w-4" />}</div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(a.title)}</div><div className="mt-0.5 text-[11.5px] text-muted">{String(a.subject)} · due {fmtDate(String(a.dueDate))} · {String(a.submitted)}/{String(a.total)} submitted</div></div><Badge tone={done ? 'green' : String(a.status) === 'Grading' ? 'amber' : 'blue'}>{done ? 'Submitted' : String(a.status) === 'Grading' ? 'Late accepted' : 'Due'}</Badge></div>;
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Upcoming exams</h3><p className="mt-0.5 text-xs text-muted">Mid-term exam schedule</p></div><CalendarDays className="h-4 w-4 text-muted" /></div>
            <div className="divide-y divide-line">{exams.map((e) => <div key={e.id} className="flex items-center gap-3 px-5 py-3"><div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-elevated"><span className="text-[8.5px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span><span className="font-display text-[14px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span></div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(e.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(e.exam)} · {String(e.time)} · {String(e.room)}</div></div></div>)}</div>
            <div className="border-t border-line px-5 py-3"><button onClick={() => navigate('/app/student/calendar')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Academic calendar <ArrowRight className="h-3 w-3" /></button></div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Weekly classes</h3><p className="mt-0.5 text-xs text-muted">{student.className} · Room CS-204</p></div><button onClick={() => navigate('/app/student/timetable')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Timetable</button></div>
            <div className="divide-y divide-line">{timetable.map((t) => <div key={t.id} className="flex items-center gap-3 px-5 py-3"><div className="w-12 shrink-0"><div className="text-[10px] font-bold uppercase tracking-wider text-muted">{String(t.day).slice(0, 3)}</div><div className="font-mono text-[11px] font-semibold text-ink">{String(t.time).split(' – ')[0]}</div></div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{String(t.subject)}</div><div className="mt-0.5 text-[11px] text-muted">{String(t.teacher)} · {String(t.room)}</div></div></div>)}</div>
          </Card>

          <Card className="!bg-[#142B4A] text-white">
            <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/25 text-brand-200"><Sparkles className="h-5 w-5" /></div><div><div className="font-display text-[15px] font-bold">Need a study plan for mid-terms?</div><p className="mt-1 text-[12px] leading-relaxed text-white/55">Your AI study assistant can build a 7-day plan from your marks, attendance and exam dates.</p></div></div>
            <button onClick={() => navigate('/app/student/ai-assistant')} className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-[12.5px] font-bold text-[#142B4A] transition hover:bg-brand-50">Open study assistant <ArrowRight className="h-3.5 w-3.5" /></button>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Digital ID Card ---------------------------- */
export function StudentIDCardPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const student = store.students.find((s) => s.id === user.studentId && s.tenantId === user.tenantId);
  const school = store.schools.find((c) => c.id === user.tenantId);
  if (!student) return <EmptyState title="Student record not linked" />;
  return (
    <div>
      <PageHeader eyebrow="Student hub · identity" title="Digital ID Card" subtitle="Your printable school ID with a signed QR code for bus boarding and drop-off verification. Keep it with you on every school trip."
        actions={<Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print / save PDF</Button>}
      />
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <div><StudentIDCard student={student} schoolName={school?.name ?? 'EduSphere School'} schoolCode={school?.code ?? user.tenantId.toUpperCase()} /><p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted">This card is generated from live student records. If any detail is wrong, contact the academic office.</p></div>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">How your ID card is used on the bus</h3>
            <div className="mt-4 space-y-4">
              {[
                ['1', 'Show the QR code to the driver at your pickup stop', 'The driver scans it with the mobile camera in the Driver Portal. Physical cards with the same QR also work.'],
                ['2', 'The system verifies you before marking boarding', 'It checks your institution, card token, assigned bus, route, pickup stop and whether you already boarded.'],
                ['3', 'Your parent gets a boarding notification', 'A successful scan sends a push notification to your parent with the stop and time.'],
                ['4', 'Scan again when you get down at campus', 'Drop-off is allowed only at the final stop and only if a valid boarding record exists for today.'],
              ].map(([n, t, b]) => <div key={n} className="flex gap-3.5"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-mono text-[11px] font-bold text-white">{n}</div><div><div className="text-[13px] font-semibold text-ink">{t}</div><div className="mt-0.5 text-[12px] leading-relaxed text-muted">{b}</div></div></div>)}
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">QR payload</h3><p className="mt-0.5 text-xs text-muted">What the driver scanner reads from your card</p></div><Badge tone="green"><ShieldCheck className="h-3 w-3" />Signed format</Badge></div>
            <div className="mt-3 break-all rounded-xl border border-line bg-elevated p-3.5 font-mono text-[11.5px] leading-relaxed text-ink/80">{idCardPayload(school?.code ?? user.tenantId.toUpperCase(), student)}</div>
            <div className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">{[['Institution code', school?.code ?? user.tenantId.toUpperCase()], ['Student ID', student.id], ['Card token', `${student.qrToken.slice(0, 7)}••••`], ['Status', 'Active & verified']].map(([k, v]) => <div key={k} className="flex justify-between rounded-lg bg-canvas px-3 py-2"><span className="text-muted">{k}</span><span className="font-mono font-semibold text-ink">{v}</span></div>)}</div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">The demo token is embedded in the QR string. In production it is an opaque signed token stored hashed on the server, so a copied ID string cannot be forged. The token can be revoked and reissued if a card is lost.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Student Profile ---------------------------- */
export function StudentProfilePage() {
  const user = useAuth((s) => s.user)!;
  const updateProfile = useAuth((s) => s.updateProfile);
  const store = useERP();
  const student = store.students.find((s) => s.id === user.studentId);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ phone: student?.phone ?? '', email: student?.email ?? '', address: student?.address ?? '' });
  if (!student) return <EmptyState title="Student record not linked" />;
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form.phone.trim() || !form.email.trim()) { store.toast('Phone and email are required', 'error', 'Enter a valid phone number and email address before saving.'); return; }
    store.updateStudent(student.id, { phone: form.phone.trim(), email: form.email.trim(), address: form.address.trim() });
    store.toast('Profile updated', 'success', 'Your contact details were saved. The school office can see the change.');
    setEditing(false);
  };
  const route = store.routes.find((r) => r.id === 'R4');
  return (
    <div>
      <PageHeader eyebrow="Student hub · profile" title="My Profile" subtitle="Your academic record and contact details. Contact information can be updated by you; academic fields are controlled by the school office."
        actions={editing ? undefined : <Button variant="secondary" onClick={() => { setForm({ phone: student.phone, email: student.email, address: student.address }); setEditing(true); }}><PencilLine className="h-4 w-4" />Edit contact details</Button>}
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center"><ProfilePhotoPicker name={student.name} src={student.photo} onChange={(avatar) => updateProfile({ avatar })} size="xl" /><div><h3 className="font-display text-[20px] font-extrabold">{student.name}</h3><div className="mt-0.5 text-[12.5px] text-muted">{student.id} · {student.rollNo}</div><div className="mt-2 flex flex-wrap gap-1.5"><Badge tone="green">{student.className}</Badge><StatusPill status={student.status} /><Badge tone={student.risk === 'High' ? 'red' : student.risk === 'Medium' ? 'amber' : 'green'}>{student.risk} risk</Badge></div></div></div>
          <dl className="mt-6 space-y-3 border-t border-line pt-5 text-[13px]">{[['Department', student.department], ['Class & section', student.className], ['School stage', student.department], ['Admission number', student.admissionNo], ['Admitted on', fmtDate(student.admissionDate)], ['Date of birth', fmtDate(student.dob)], ['Blood group', student.bloodGroup], ['Guardian', `${student.parentName} · ${student.parentPhone}`]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="max-w-[60%] text-right font-medium text-ink">{v}</dd></div>)}</dl>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Contact details</h3>
            <p className="mt-0.5 text-xs text-muted">Used for school communication and fee receipts.</p>
            {editing ? (
              <form onSubmit={save} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2"><div><label className="label">Phone</label><input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div><div><label className="label">Email</label><input className="field" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div></div>
                <div><label className="label">Address</label><Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit">Save changes</Button></div>
              </form>
            ) : (
              <dl className="mt-4 grid gap-4 text-[13px] sm:grid-cols-2"><div><dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Phone</dt><dd className="mt-1 font-medium text-ink">{student.phone}</dd></div><div><dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Email</dt><dd className="mt-1 break-all font-medium text-ink">{student.email}</dd></div><div className="sm:col-span-2"><dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Address</dt><dd className="mt-1 font-medium text-ink">{student.address}</dd></div></dl>
            )}
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Transport allocation</h3><p className="mt-0.5 text-xs text-muted">Assigned by the school transport office</p></div>{student.busId ? <Badge tone="green">{student.busId}</Badge> : <Badge tone="gray">Not allocated</Badge>}</div>
            {student.busId && route ? <div className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2"><div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Route</div><div className="mt-1 font-semibold text-ink">{route.shortName} · {route.name}</div></div><div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Pickup stop</div><div className="mt-1 font-semibold text-ink">{route.stops[student.stopIndex ?? 0]?.name} · {clock12(route.stops[student.stopIndex ?? 0]?.time ?? '')}</div></div></div> : <p className="mt-2 text-[12.5px] text-muted">You are not assigned to a school bus.</p>}
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Academic standing</h3>
            <div className="mt-4 space-y-3.5">{subjectScores(student).map((s) => <div key={s.subject}><div className="mb-1.5 flex items-center justify-between text-[12.5px]"><span className="text-ink/80">{s.subject}</span><span className="font-bold tabular-nums">{s.score}%</span></div><Progress value={s.score} tone={s.score >= 75 ? 'brand' : s.score >= 55 ? 'amber' : 'red'} /></div>)}</div>
            <p className="mt-3 text-[11.5px] text-muted">Subject view is a demo projection from CGPA; official results come from published examination records.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Student Transport page ------------------------ */
export function StudentTransportPage({ liveOnly = false }: { liveOnly?: boolean }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const student = store.students.find((s) => s.id === user.studentId);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState('');
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const att = student && trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === student.id) : undefined;
  const parentNotice = student && trip ? store.notifications.find((n) => n.recipientRole === 'parent' && n.studentId === student.id && n.category === 'transport' && n.dedupeKey?.startsWith(`absence:${trip.id}`)) : undefined;
  if (!student) return <EmptyState title="Student record not linked" />;
  if (!route || !bus) return <div><PageHeader eyebrow="Student hub · transport" title={liveOnly ? 'Live Bus Tracking' : 'Transport Details'} subtitle="School transport is not set up yet." /><Card><EmptyState icon={BusFront} title="No school bus route yet" description="The school office has not added a bus route. Your classes, fees and results are still available from the menu." /></Card></div>;
  const stop = student.stopIndex !== undefined ? route.stops[student.stopIndex] : undefined;
  const finalStop = route.stops[route.stops.length - 1];
  const statusLabel = att?.status ?? 'EXPECTED';
  const reportIssue = () => {
    if (!issueText.trim()) return;
    store.addGeneric('helpdesk', { subject: `Transport attendance: ${issueText.trim().slice(0, 70)}`, category: 'Transport', raisedBy: `${student.name} (${student.id})`, date: new Date().toISOString().slice(0, 10), priority: 'High', status: 'Open' });
    store.sendNotification({ tenantId: user.tenantId, recipientRole: 'admin', studentId: student.id, title: `Transport issue reported by ${student.name} (${student.id})`, message: `${student.name} reported a transport attendance issue for trip ${trip?.id}: ${issueText.trim()}`, category: 'transport', severity: 'warning', channels: ['inapp'], link: '/app/admin/transport', dedupeKey: `issue:${student.id}:${Date.now()}` });
    store.toast('Report sent to the transport office', 'success', 'The transport coordinator and school admin see your report in the helpdesk and transport alerts.');
    setIssueOpen(false); setIssueText('');
  };
  return (
    <div>
      <PageHeader eyebrow="Student hub · transport" title={liveOnly ? 'Live Bus Tracking' : 'Transport Details'} subtitle="Your bus, route, pickup stop and live boarding status. The map uses a simulated GPS feed in this demo."
        actions={att?.status === 'NOT_BOARDED' || att?.status === 'EXCUSED' ? <Button variant="secondary" onClick={() => setIssueOpen(true)}><HelpCircle className="h-4 w-4" />Report an issue</Button> : undefined}
      />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">{bus.id} · {route.name}</h3><p className="mt-0.5 text-xs text-muted">{bus.regNo} · {bus.model} · Driver {bus.driverName} ({bus.driverPhone})</p></div><Badge tone={trip?.status === 'active' ? 'green' : 'gray'} dot>{trip?.status === 'active' ? `Trip active · ${clock12(trip.simTime)}` : trip?.status === 'completed' ? 'Trip completed' : 'Trip not started'}</Badge></div>
            <div className="p-4"><BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[320px]" etaMin={trip?.status === 'active' ? bus.etaMin : 0} speed={0} lastUpdate={bus.lastGpsUpdate} /></div>
            <div className="grid gap-2 border-t border-line p-4 sm:grid-cols-4">{route.stops.map((s, i) => <div key={s.id} className={cn('rounded-xl border p-3', i === trip?.currentStopIndex && trip?.status === 'active' ? 'border-amber-300 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-line bg-surface')}><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-wider text-muted">Stop {i + 1} · {s.kind}</span>{trip && i < trip.currentStopIndex ? <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" /> : i === trip?.currentStopIndex && trip?.status === 'active' ? <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> : null}</div><div className="mt-1 text-[12px] font-semibold text-ink">{s.name}</div><div className="mt-0.5 text-[10.5px] text-muted">{clock12(s.time)}–{clock12(s.windowClose)}</div></div>)}</div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">My boarding history · {trip?.id ?? 'today'}</h3><p className="mt-0.5 text-xs text-muted">Every scan is verified by the driver's device and stored with the vehicle ID</p></div><StatusPill status={statusLabel} /></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-elevated p-4"><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-600 text-white"><BusFront className="h-3 w-3" /></span>Boarding · {stop?.name}</div><div className="mt-3 text-[13px] font-semibold text-ink">{att?.boardTime ? `Boarded at ${clock12(att.boardTime)}` : statusLabel === 'NOT_BOARDED' ? 'Did not board in the pickup window' : statusLabel === 'EXCUSED' ? 'Excused — planned absence' : 'Waiting for pickup scan'}</div><div className="mt-1 text-[12px] text-muted">{att?.boardMethod ? `Verified via ${att.boardMethod}` : `Expected ${stop ? clock12(stop.time) : '—'} · window closes ${stop ? clock12(stop.windowClose) : '—'}`}</div></div>
              <div className="rounded-2xl border border-line bg-elevated p-4"><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-600 text-white"><MapPin className="h-3 w-3" /></span>Drop-off · {finalStop.name}</div><div className="mt-3 text-[13px] font-semibold text-ink">{att?.dropTime ? `Dropped at ${clock12(att.dropTime)}` : 'Not dropped yet'}</div><div className="mt-1 text-[12px] text-muted">Drop-off scan opens when the bus reaches the campus gate. Expected {clock12(finalStop.time)}.</div></div>
            </div>
            {statusLabel === 'NOT_BOARDED' && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/25 dark:bg-rose-500/10"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" /><div><div className="text-[13px] font-bold text-rose-900 dark:text-rose-100">You were marked NOT_BOARDED after your pickup window closed</div><p className="mt-1 text-[12px] leading-relaxed text-rose-800/85 dark:text-rose-200/80">Your parent was notified{parentNotice ? ` (${Object.entries(parentNotice.delivery).filter(([, v]) => v === 'delivered').map(([k]) => ({ inapp: 'in-app', push: 'push', sms: 'SMS', email: 'email' }[k] ?? k)).join(' + ')})` : ''} and your class teacher was alerted. The record cannot be changed by a driver. If this is a mistake, report it to the transport office; an authorised correction is added with an audit note.</p><button onClick={() => setIssueOpen(true)} className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-rose-800 underline dark:text-rose-200">Report a correction request</button></div></div></div>}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">My transport allocation</h3>
            <dl className="mt-4 space-y-3 text-[13px]">{[['Assigned bus', `${bus.id} · ${bus.regNo}`], ['Route', `${route.shortName} · ${route.name}`], ['Pickup stop', stop?.name ?? '—'], ['Expected pickup', stop ? `${clock12(stop.time)} (window closes ${clock12(stop.windowClose)})` : '—'], ['Drop-off stop', finalStop.name], ['Distance', `${route.distanceKm} km`], ['Driver', `${bus.driverName} · ${bus.driverPhone}`], ['GPS add-on', bus.gpsEnabled ? 'Active · simulated feed' : 'Not reporting']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="max-w-[60%] text-right font-medium text-ink">{v}</dd></div>)}</dl>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">How your bus attendance works</h3>
            <ul className="mt-4 space-y-3.5 text-[12.5px] leading-relaxed text-muted">
              <li className="flex gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /><span><span className="font-semibold text-ink">Scan to board.</span> The driver scans your ID QR at your assigned pickup stop while the window is open.</span></li>
              <li className="flex gap-2.5"><BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /><span><span className="font-semibold text-ink">No scan, no silent absence.</span> You are only marked not boarded after your pickup window closes. If you are not travelling, ask your parent to report a planned absence first.</span></li>
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /><span><span className="font-semibold text-ink">Scan again to get down.</span> Drop-off is recorded only at the campus gate and only when today's boarding record is valid.</span></li>
              <li className="flex gap-2.5"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /><span><span className="font-semibold text-ink">Planned absence?</span> Your parent can report it from the Parent Portal. Approved leave is marked EXCUSED and raises no false alert.</span></li>
            </ul>
          </Card>
        </div>
      </div>

      <Modal open={issueOpen} onClose={() => setIssueOpen(false)} title="Report a transport issue" description="This creates a helpdesk ticket and alerts the transport coordinator and school admin." size="md" footer={<><Button variant="secondary" onClick={() => setIssueOpen(false)}>Cancel</Button><Button onClick={reportIssue}><Send className="h-4 w-4" />Send report</Button></>}>
        <div className="space-y-3">
          <Callout tone="blue" title="What happens next"><span>The transport office reviews the bus roster and scan history. If the record is wrong, they add an authorised correction with a reason; your parent receives a correction notice. Drivers and teachers cannot edit the record.</span></Callout>
          <div><label className="label">Describe what happened</label><Textarea rows={4} value={issueText} onChange={(e) => setIssueText(e.target.value)} placeholder="e.g. I was on the bus today and the driver scanned my ID at Kazipet, but my status shows not boarded." /></div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------- AI Study Assistant ---------------------------- */
interface ChatMsg { id: string; role: 'user' | 'assistant'; text: string; at: string; }

function assistantReply(input: string, student: Student, marks: { assessment: string; pct: number }[]) {
  const q = input.toLowerCase();
  const weak = [...subjectScores(student)].sort((a, b) => a.score - b.score).slice(0, 2);
  const nextExam = 'Data Structures on 22 December, 10:00 AM – 12:00 PM in Exam Hall 2';
  if (/plan|schedule|routine|timetable|7.day|week/.test(q)) {
    return `Here is a realistic 7-day plan for your mid-terms, ${student.name.split(' ')[0]}:\n\n• Day 1–2 · Data Structures: arrays, linked lists, trees and AVL rotations. Solve 12 problems, then review your AVL assignment feedback.\n• Day 3–4 · Operating Systems: CPU scheduling, synchronisation and deadlocks. Redo the CPU Scheduling Simulation lab.\n• Day 5 · DBMS: normal forms (1NF–BCNF) and SQL joins. Re-attempt the Normalization Worksheet.\n• Day 6 · Full mock test: 90 minutes, closed book, one paper each for DS and OS.\n• Day 7 · Review mistakes only. No new topics. Sleep 7–8 hours.\n\nYour two lowest projected subjects are ${weak[0].subject} (${weak[0].score}%) and ${weak[1].subject} (${weak[1].score}%), so they get the first two days. Aim for 2 focused hours in the morning and 1 hour of revision at night. This is advisory — confirm the plan with ${'Ananya Sharma'} in your next class.`;
  }
  if (/weak|improve|low|score|marks|percent|cgpa/.test(q)) {
    return `Looking at your published internal assessments (${marks.map((m) => `${m.assessment.replace('Internal ', '')}: ${m.pct}%`).join(', ') || 'none yet'}), the pattern is consistent rather than subject-specific. Three things will move your score fastest:\n\n1. Fix the basics in ${weak[0].subject} first — spend 30 minutes daily on worked examples before attempting full papers.\n2. Your attendance is ${student.attendance}%, below the 75% exam threshold. Attending every class until mid-terms protects your exam eligibility.\n3. Meet your class teacher this week with your lab notebooks. A mentor can arrange remedial sessions.\n\nTarget for the next assessment: 70%+ (35/50). That is realistic if you complete the 7-day plan I can generate for you.`;
  }
  if (/operating|\bos\b|scheduling|deadlock|memory|process/.test(q)) {
    return `For Operating Systems, focus on these high-yield topics for your mid-term:\n\n• CPU scheduling — FCFS, SJF, SRTF, Round Robin. Practise Gantt charts and average waiting time calculations for each.\n• Process synchronisation — critical section, semaphores and classic problems (producer–consumer, readers–writers).\n• Deadlocks — the four necessary conditions, Banker's algorithm safety check, and deadlock detection.\n• Memory management — paging, segmentation, TLB and page replacement (FIFO, LRU, Optimal).\n\nSuggested practice: 5 numerical problems from each area, then review the CPU Scheduling Simulation you submitted. Bring your doubts on semaphores to the next OS class.`;
  }
  if (/data structure|linked list|tree|graph|stack|queue|array|\bds\b/.test(q)) {
    return `For Data Structures, a simple order that works well:\n\n1. Arrays, stacks and queues — implement each once from scratch.\n2. Linked lists — singly, doubly and circular; reverse a list and detect a cycle.\n3. Trees — traversals, BST operations, then AVL rotations (your assignment area for improvement).\n4. Graphs — BFS/DFS and shortest paths. Build a one-page cheat sheet of time complexities.\n\nDo 10 small coding problems instead of reading solutions. Your next DS exam is ${nextExam}.`;
  }
  if (/dbms|database|sql|normal/.test(q)) {
    return `DBMS revision plan:\n\n• Normalization — 1NF, 2NF, 3NF and BCNF with one example each; practise decomposing a relation and checking for lossless join.\n• ER modelling — entities, relationships, cardinality and weak entities.\n• SQL — joins, GROUP BY/HAVING, subqueries and basic indexing.\n• Transactions — ACID properties and isolation levels at a high level.\n\nStart by redoing the Normalization Worksheet, then write 10 SQL queries against the library schema. Ask Rajesh Verma to review the two queries you find hardest.`;
  }
  if (/attendance|shortage|75|eligible/.test(q)) {
    return `Your overall attendance is ${student.attendance}%, below the 75% threshold for end-semester exams. Here is a practical recovery plan:\n\n• Attend every scheduled class from tomorrow — each missed day makes the gap harder to close.\n• Meet your class teacher, Ananya Sharma, this week. Ask about condonation rules and any medical/leave documentation your family can submit.\n• Attend remedial or lab sessions when offered; they count towards engagement but check the official attendance policy.\n\nCondonation is decided by the academic committee, not by this assistant. The school office will confirm your eligibility before exams.`;
  }
  if (/exam|mid.?term|syllabus|date/.test(q)) {
    return `Your mid-term exam schedule:\n\n• 22 Dec, 10:00 AM – 12:00 PM · Data Structures · Exam Hall 2\n• 24 Dec, 10:00 AM – 12:00 PM · Operating Systems · Exam Hall 2\n• 27 Dec, 10:00 AM – 12:00 PM · DBMS · Exam Hall 3\n\nAll papers are 2 hours. Carry your school ID card and hall ticket. The fee deadline of 28 Dec does not block exams, but clear dues before the semester-end results are released.`;
  }
  if (/fee|payment|due|pay/.test(q)) {
    return `Your outstanding fee balance is ${inr(student.feeTotal - student.feePaid)} (total ${inr(student.feeTotal)}, paid ${inr(student.feePaid)}). You can pay from Fee Management → Pay fees, or your parent can pay from the Parent Portal. The deadline is 28 December 2026. Payments are recorded instantly in the demo ledger and a receipt is generated.`;
  }
  if (/stress|anxious|tired|sleep|overwhelm/.test(q)) {
    return `Exams can feel heavy, and that is normal. Try this: pick only two subjects for today, work in 25-minute blocks with 5-minute breaks, and stop after three blocks. Talk to your class teacher or the student welfare office if the pressure is affecting sleep or appetite. If you ever feel unsafe, contact a trusted adult or the school counsellor right away.`;
  }
  return `I can help with a study plan, weak subjects, specific topics like Operating Systems or DBMS, exam dates, attendance and fees. Try asking: “Make me a 7-day study plan”, “Where am I losing marks?”, or “Explain deadlock basics”. I use your demo record (attendance ${student.attendance}%, CGPA ${student.cgpa}) to answer, but I cannot change your marks, attendance or fees.`;
}

export function AIAssistantPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const student = store.students.find((s) => s.id === user.studentId);
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 'm0', role: 'assistant', text: `Hi ${user.name.split(' ')[0]} 👋 I am your EduSphere study assistant. I can build a revision plan, explain topics and point out where to focus — using your attendance, published marks and exam dates. What would you like to work on?`, at: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typing]);
  if (!student) return <EmptyState title="Student record not linked" />;
  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId && m.studentId === student.id && m.published).map((m) => ({ assessment: String(m.assessment), pct: Math.round((Number(m.marks) / Number(m.maxMarks)) * 100) }));

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    const at = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', text: trimmed, at }]);
    setInput(''); setTyping(true);
    setTimeout(() => {
      setMessages((m) => [...m, { id: `a-${Date.now()}`, role: 'assistant', text: assistantReply(trimmed, student, marks), at: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
      setTyping(false);
    }, 700);
  };

  const prompts = ['Make me a 7-day study plan', 'Where am I losing marks?', 'Explain deadlock basics', 'How do I fix my attendance shortage?', 'When are my exams?'];
  const weak = [...subjectScores(student)].sort((a, b) => a.score - b.score).slice(0, 2);

  return (
    <div>
      <PageHeader eyebrow="Student hub · AI assistant" title="AI Study Assistant" subtitle="A private study coach that uses your demo academic record to suggest what to study next. It gives advice only — it never changes marks, attendance, fees or results."
        actions={<Button variant="secondary" onClick={() => { setMessages([{ id: 'm0', role: 'assistant', text: 'Fresh start! What should we work on today?', at: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]); setTyping(false); }}><RefreshCw className="h-4 w-4" />New chat</Button>}
      />
      <Callout tone="amber" title="Demo assistant, not a live AI model"><span>Replies come from local rules built into this demo. No student data leaves the browser and no external AI service is connected. Guidance is advisory; confirm academic decisions with your faculty or mentor.</span></Callout>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Card padded={false} className="flex h-[620px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-5 py-3.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#142B4A] text-brand-300"><Sparkles className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="text-[13px] font-bold text-ink">EduSphere Study Assistant</div><div className="text-[11px] text-muted">Context: {student.className} · attendance {student.attendance}% · CGPA {student.cgpa.toFixed(1)}</div></div><Badge tone="gray">Local demo</Badge></div>
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m) => (
              <div key={m.id} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
                {m.role === 'assistant' ? <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#142B4A] text-brand-300"><Sparkles className="h-3.5 w-3.5" /></div> : <Avatar name={student.name} src={student.photo} size="sm" />}
                <div className={cn('max-w-[82%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed', m.role === 'assistant' ? 'rounded-tl-md border border-line bg-elevated text-ink/85' : 'rounded-tr-md bg-brand-600 text-white')}>
                  <p className="whitespace-pre-line">{m.text}</p>
                  <div className={cn('mt-1.5 text-[10px]', m.role === 'assistant' ? 'text-muted' : 'text-white/60')}>{m.at}</div>
                </div>
              </div>
            ))}
            {typing && <div className="flex gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#142B4A] text-brand-300"><Sparkles className="h-3.5 w-3.5" /></div><div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-line bg-elevated px-4 py-3.5">{[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />)}</div></div>}
            <div ref={endRef} />
          </div>
          <div className="border-t border-line p-4">
            <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-0.5">{prompts.map((p) => <button key={p} onClick={() => send(p)} disabled={typing} className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-medium text-ink/75 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50 dark:hover:bg-brand-500/10 dark:hover:text-brand-200">{p}</button>)}</div>
            <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about a topic, plan or your progress…" className="field flex-1" aria-label="Message the study assistant" />
              <Button type="submit" size="icon" disabled={!input.trim() || typing} aria-label="Send message"><Send className="h-4 w-4" /></Button>
            </form>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Personalised recommendations</h3>
            <p className="mt-0.5 text-xs text-muted">Based on your published marks and attendance · advisory</p>
            <div className="mt-4 space-y-2.5">
              {weak.map((w, i) => <div key={w.subject} className="flex items-start gap-3 rounded-xl border border-line p-3"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><Lightbulb className="h-3.5 w-3.5" /></div><div><div className="text-[12.5px] font-semibold text-ink">{i === 0 ? 'Start with' : 'Then revise'} {w.subject}</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">Projected {w.score}%. Do 5 worked examples, then a timed 20-question set.</div></div></div>)}
              <div className="flex items-start gap-3 rounded-xl border border-line p-3"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><CalendarDays className="h-3.5 w-3.5" /></div><div><div className="text-[12.5px] font-semibold text-ink">Protect exam eligibility</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">Attendance is {student.attendance}%. Attend every class and speak to your class teacher this week.</div></div></div>
              <div className="flex items-start gap-3 rounded-xl border border-line p-3"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"><Clock className="h-3.5 w-3.5" /></div><div><div className="text-[12.5px] font-semibold text-ink">Next deadline</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">CPU Scheduling Simulation is due 20 Dec. Submit before 11:59 PM.</div></div></div>
            </div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Record used for answers</h3>
            <div className="mt-3 space-y-2.5 text-[12.5px]">{[['Class', student.className], ['Attendance', `${student.attendance}%`], ['CGPA', student.cgpa.toFixed(1)], ['Published internals', marks.map((m) => `${m.pct}%`).join(' · ') || 'None yet'], ['Next exam', 'Data Structures · 22 Dec']].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0"><span className="text-muted">{k}</span><span className="text-right font-medium text-ink">{v}</span></div>)}</div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">In production this panel would call the backend AI service with only the requesting student's data, tenant-scoped, with prompts and outputs logged. No high-impact decision is automated.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Student Assignments --------------------------- */
export function StudentAssignmentsPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const student = store.students.find((s) => s.id === user.studentId);
  const [filter, setFilter] = useState('all');
  const [submitFor, setSubmitFor] = useState<(typeof store.generic.assignments)[number] | null>(null);
  const [note, setNote] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<{ assignment: (typeof store.generic.assignments)[number]; submissionId?: string } | null>(null);
  if (!student) return <EmptyState title="Student record not linked" />;
  const assignments = (store.generic.assignments ?? []).filter((a) => a.tenantId === user.tenantId && a.className === student.className);
  const submissions = (store.generic.submissions ?? []).filter((s) => s.tenantId === user.tenantId && s.studentId === student.id);
  const subFor = (id: string) => submissions.find((s) => s.assignmentId === id);
  const rows = assignments.filter((a) => {
    const sub = subFor(a.id);
    if (filter === 'pending') return !sub && a.status !== 'Closed';
    if (filter === 'submitted') return !!sub;
    if (filter === 'closed') return !sub && a.status === 'Closed';
    return true;
  });

  const openSubmit = (a: (typeof store.generic.assignments)[number]) => { setSubmitFor(a); setNote(''); setFileName(''); setError(''); };
  const submit = () => {
    if (!submitFor) return;
    if (!fileName.trim() && !note.trim()) { setError('Add a file name or a short note about your work.'); return; }
    store.addGeneric('submissions', { assignmentId: submitFor.id, studentId: student.id, studentName: student.name, fileName: fileName.trim() || 'text-note.txt', note: note.trim(), submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '), status: 'Submitted' });
    store.updateGeneric('assignments', submitFor.id, { submitted: Number(submitFor.submitted) + 1 });
    store.sendNotification({ tenantId: user.tenantId, recipientRole: 'teacher', recipientUserId: 'teacher-1', studentId: student.id, title: `New submission: ${String(submitFor.title)}`, message: `${student.name} (${student.id}, ${student.className}) submitted ${fileName.trim() || 'a text response'} for ${String(submitFor.title)}.`, category: 'academic', severity: 'info', channels: ['inapp'], link: '/app/teacher/assignments', dedupeKey: `submission:${submitFor.id}:${student.id}` });
    store.toast('Assignment submitted', 'success', `${fileName.trim() || 'Your text response'} was recorded for ${String(submitFor.title)}. Your teacher can now see it.`);
    setSubmitFor(null);
  };

  return (
    <div>
      <PageHeader eyebrow="Student hub · coursework" title="Assignments" subtitle="Open work for your class, submission status and teacher deadlines. Submissions are stored locally in this demo; no file leaves your device." />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[{ label: 'Open & pending', value: assignments.filter((a) => !subFor(a.id) && a.status !== 'Closed').length, tone: 'amber' }, { label: 'Submitted by me', value: submissions.length, tone: 'green' }, { label: 'Closed & missed', value: assignments.filter((a) => !subFor(a.id) && a.status === 'Closed').length, tone: 'red' }].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300', k.tone === 'red' && 'text-rose-600 dark:text-rose-300')}>{k.value}</div></Card>)}
      </div>
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-elevated p-1 ring-1 ring-line sm:w-fit">{[['all', 'All'], ['pending', 'Pending'], ['submitted', 'Submitted'], ['closed', 'Closed']].map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={cn('shrink-0 rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition', filter === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
      {rows.length === 0 ? <Card><EmptyState icon={CheckCircle2} title="Nothing here" description={filter === 'pending' ? 'You have submitted all open assignments.' : 'No assignments match this filter.'} /></Card> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((a) => {
            const sub = subFor(a.id);
            const overdue = !sub && String(a.dueDate) < new Date().toISOString().slice(0, 10) && a.status === 'Closed';
            return (
              <Card key={a.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge tone="gray">{String(a.subject)}</Badge><Badge tone="green">{String(a.className)}</Badge></div><h3 className="mt-2 font-display text-[16px] font-bold text-ink">{String(a.title)}</h3></div><StatusPill status={sub ? 'Submitted' : overdue ? 'Overdue' : String(a.status) === 'Closed' ? 'Closed' : 'Open'} /></div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted"><span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Due {fmtDate(String(a.dueDate))}</span><span className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />{String(a.submitted)} / {String(a.total)} submitted</span></div>
                {sub ? (
                  <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-[12px] dark:border-brand-500/20 dark:bg-brand-500/10"><div className="flex items-center gap-2 font-semibold text-brand-900 dark:text-brand-100"><CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-300" />Submitted {String(sub.submittedAt)}</div><div className="mt-1 text-muted">File: {String(sub.fileName)}{sub.note ? ` · “${String(sub.note)}”` : ''}</div></div>
                ) : overdue ? <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 text-[12px] leading-relaxed text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">The deadline has passed and this assignment is closed. Speak to the faculty if you have a valid reason for a late submission.</div> : <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5 text-[12px] leading-relaxed text-muted">Submit your work before 11:59 PM on the due date. Late submissions may be accepted at the faculty's discretion.</div>}
                <div className="mt-4 flex flex-wrap justify-end gap-2">{sub ? <Button variant="secondary" size="sm" onClick={() => setViewing({ assignment: a, submissionId: sub.id })}>View submission</Button> : a.status !== 'Closed' ? <Button size="sm" onClick={() => openSubmit(a)}><Upload className="h-3.5 w-3.5" />Submit work</Button> : null}</div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={!!submitFor} onClose={() => setSubmitFor(null)} title="Submit assignment" description={submitFor ? `${String(submitFor.title)} · ${String(submitFor.subject)} · due ${fmtDate(String(submitFor.dueDate))}` : ''} size="md" footer={<><Button variant="secondary" onClick={() => setSubmitFor(null)}>Cancel</Button><Button onClick={submit}><Upload className="h-4 w-4" />Submit assignment</Button></>}>
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100"><Upload className="h-4 w-4 shrink-0" /><span><span className="font-bold">Demo submission:</span> choose a file to record its name, or write a note. The file is not uploaded to a server.</span></div>
          <div><label className="label">Choose file (PDF, DOC, DOCX, PPT, ZIP)</label><input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt,.ipynb" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')} className="block w-full cursor-pointer rounded-xl border border-line bg-surface text-[12.5px] text-muted file:mr-3 file:rounded-l-xl file:border-0 file:bg-elevated file:px-4 file:py-2.5 file:text-[12.5px] file:font-semibold file:text-ink" /><div className="mt-1.5 text-[11.5px] text-muted">{fileName ? `Selected: ${fileName}` : 'No file selected. You can still submit a text note.'}</div></div>
          <div><label className="label">Note for your faculty (optional)</label><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you complete? Any question for the teacher?" /></div>
        </div>
      </Modal>

      <Drawer open={!!viewing} onClose={() => setViewing(null)} title={viewing ? String(viewing.assignment.title) : ''} description={viewing ? `My submission · ${String(viewing.assignment.subject)}` : ''} width="max-w-md">
        {viewing && (() => { const sub = submissions.find((s) => s.id === viewing.submissionId); if (!sub) return null; return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-500/20 dark:bg-brand-500/10"><div className="flex items-center gap-2 text-[13px] font-bold text-brand-900 dark:text-brand-100"><CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-300" />Submitted successfully</div><div className="mt-1 text-[12px] text-muted">Recorded on {String(sub.submittedAt)} · demo storage</div></div>
            <dl className="space-y-3 text-[13px]">{[['Assignment', String(viewing.assignment.title)], ['Subject', String(viewing.assignment.subject)], ['Due date', fmtDate(String(viewing.assignment.dueDate))], ['File', String(sub.fileName)], ['Note', String(sub.note) || '—'], ['Status', 'Submitted · awaiting faculty review']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0"><dt className="text-muted">{k}</dt><dd className="max-w-[62%] text-right font-medium text-ink">{v}</dd></div>)}</dl>
          </div>
        ); })()}
      </Drawer>
    </div>
  );
}

/* --------------------------- Attendance Insights --------------------------- */
function attendanceBreakdown(student: Student) {
  const subjects = ['Data Structures', 'Operating Systems', 'DBMS', 'Computer Networks', 'Compiler Design', 'Soft Skills'];
  const deltas = [-3, -7, 3, 1, 6, 9];
  return subjects.map((subject, i) => {
    const pctVal = Math.max(40, Math.min(98, student.attendance + deltas[i] + ((i * 3 + student.id.length) % 3) - 1));
    const total = [46, 42, 40, 38, 36, 30][i];
    const attended = Math.round((pctVal / 100) * total);
    return { subject, total, attended, missed: total - attended, pct: Math.round((attended / total) * 100) };
  });
}

export function AttendanceInsightsPage({ studentIds, title, subtitle }: { studentIds: string[]; title?: string; subtitle?: string }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const children = studentIds.map((id) => store.students.find((s) => s.id === id)).filter(Boolean) as Student[];
  const [activeId, setActiveId] = useState(studentIds[0]);
  useEffect(() => { if (!studentIds.includes(activeId)) setActiveId(studentIds[0]); }, [studentIds, activeId]);
  const student = children.find((s) => s.id === activeId) ?? children[0];
  if (!student) return <EmptyState icon={CheckCircle2} title="No student record linked" description="Ask the school office to verify this account link." />;
  const breakdown = attendanceBreakdown(student);
  const overall = Math.round(breakdown.reduce((a, b) => a + b.attended, 0) / breakdown.reduce((a, b) => a + b.total, 0) * 100);
  const trend = [{ month: 'Jul', value: Math.min(98, overall + 8) }, { month: 'Aug', value: Math.min(98, overall + 5) }, { month: 'Sep', value: Math.min(98, overall + 4) }, { month: 'Oct', value: Math.max(30, overall - 2) }, { month: 'Nov', value: Math.max(30, overall - 1) }, { month: 'Dec', value: overall }];
  const recent = [
    { date: '2026-12-18', subject: 'Data Structures', period: '11:10 – 12:00', status: 'Absent' },
    { date: '2026-12-17', subject: 'Operating Systems', period: '10:00 – 10:50', status: 'Present' },
    { date: '2026-12-16', subject: 'DBMS', period: '09:00 – 09:50', status: 'Present' },
    { date: '2026-12-15', subject: 'Operating Systems Lab', period: '02:00 – 03:40', status: 'Absent' },
    { date: '2026-12-14', subject: 'Computer Networks', period: '11:10 – 12:00', status: 'Present' },
  ];
  const shortage = student.attendance < 75;
  return (
    <div>
      <PageHeader eyebrow={user.role === 'parent' ? 'Child monitoring' : 'My academics'} title={title ?? 'Attendance'} subtitle={subtitle ?? 'Subject-wise attendance, monthly trend and recent records. A minimum of 75% is required to sit for end-semester examinations.'}
        actions={<>{children.length > 1 && <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">{children.map((c) => <button key={c.id} onClick={() => setActiveId(c.id)} className={cn('rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition', student.id === c.id ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}>{c.name.split(' ')[0]}</button>)}</div>}<Button variant="secondary" onClick={() => downloadCSV(`attendance-${student.id}.csv`, breakdown.map((b) => ({ Student: student.name, ID: student.id, Subject: b.subject, Attended: b.attended, Total: b.total, Percentage: `${b.pct}%` })))}><Download className="h-4 w-4" />Export</Button></>}
      />
      {shortage && <Callout tone="amber" title={`Attendance shortage — ${student.name.split(' ')[0]} is at ${student.attendance}%`}><span>Below the 75% threshold. {user.role === 'parent' ? 'Please speak to the class teacher about condonation rules and submit any medical or leave documents to the school office.' : 'Attend every class and meet your class teacher this week. Condonation is decided by the academic committee, not automatically.'} This overview is advisory; the official record is maintained by the academic office.</span></Callout>}
      <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-4', shortage && 'mt-5')}>
        {[{ label: 'Overall attendance', value: `${student.attendance}%`, hint: 'Official record · all subjects' }, { label: 'Classes attended', value: String(breakdown.reduce((a, b) => a + b.attended, 0)), hint: `Out of ${breakdown.reduce((a, b) => a + b.total, 0)} sessions (projection)` }, { label: 'Classes missed', value: String(breakdown.reduce((a, b) => a + b.missed, 0)), hint: 'Includes labs and tutorials (projection)' }, { label: 'Exam eligibility', value: shortage ? 'At risk' : 'Eligible', hint: shortage ? 'Below 75% — needs review' : 'Above 75% threshold', tone: shortage ? 'red' : 'green' }].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', shortage && k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{k.hint}</div></Card>)}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold">Subject-wise attendance</h3><p className="mt-0.5 text-xs text-muted">Projected split from the official overall percentage · demo view. Subject totals are illustrative.</p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Subject</th><th className="border-b border-line px-5 py-3">Attended</th><th className="border-b border-line px-5 py-3">Missed</th><th className="border-b border-line px-5 py-3">Percentage</th><th className="border-b border-line px-5 py-3">Status</th></tr></thead><tbody>{breakdown.map((b) => <tr key={b.subject} className="border-b border-line/70 last:border-0"><td className="px-5 py-3.5 text-[13px] font-semibold text-ink">{b.subject}</td><td className="px-5 py-3.5 text-[12.5px] tabular-nums">{b.attended} / {b.total}</td><td className="px-5 py-3.5 text-[12.5px] tabular-nums text-muted">{b.missed}</td><td className="px-5 py-3.5"><div className="flex items-center gap-2"><Progress value={b.pct} tone={b.pct >= 85 ? 'brand' : b.pct >= 75 ? 'amber' : 'red'} className="w-20" /><span className="text-[12px] font-semibold tabular-nums">{b.pct}%</span></div></td><td className="px-5 py-3.5">{b.pct >= 75 ? <Badge tone="green">On track</Badge> : <Badge tone="red">Shortage</Badge>}</td></tr>)}</tbody></table></div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Monthly trend</h3><p className="mt-0.5 text-xs text-muted">Attendance percentage by month</p>
            <div className="mt-4 h-[180px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}><defs><linearGradient id="studAtt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356AE6" stopOpacity={0.25} /><stop offset="100%" stopColor="#356AE6" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" /><XAxis dataKey="month" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} /><Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Attendance']} /><Area type="monotone" dataKey="value" stroke="#356AE6" strokeWidth={2.2} fill="url(#studAtt)" /></AreaChart></ResponsiveContainer></div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Recent attendance</h3>
            <div className="mt-3 divide-y divide-line">{recent.map((r, i) => <div key={i} className="flex items-center justify-between gap-3 py-2.5 text-[12.5px]"><div><div className="font-semibold text-ink">{r.subject}</div><div className="mt-0.5 text-[11px] text-muted">{fmtDate(r.date)} · {r.period}</div></div><Badge tone={r.status === 'Present' ? 'green' : 'red'} dot>{r.status}</Badge></div>)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Academic Calendar ---------------------------- */
export function AcademicCalendarPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const student = store.students.find((s) => s.id === user.studentId);
  const events = store.generic.events ?? [];
  const exams = (store.generic.examSchedule ?? []).filter((e) => e.tenantId === user.tenantId && e.className === (student?.className ?? ''));
  const year = 2026, month = 11;
  const firstDay = new Date(year, month, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const [selectedDay, setSelectedDay] = useState<number | null>(19);
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const holidays: Record<number, string> = { 25: 'Christmas holiday · school closed', 26: 'Winter break begins' };
  const dayEvents = (d: number) => {
    const date = iso(d);
    const list: { label: string; tone: 'green' | 'amber' | 'blue' | 'red' | 'gray' }[] = [];
    exams.filter((e) => e.date === date).forEach((e) => list.push({ label: `Exam · ${String(e.subject)} (${String(e.time).split(' – ')[0]})`, tone: 'amber' }));
    events.filter((e) => e.tenantId === user.tenantId && e.date === date).forEach((e) => list.push({ label: String(e.title), tone: 'blue' }));
    if (date === '2026-12-28') list.push({ label: 'Semester fee deadline', tone: 'red' });
    if (date === '2026-12-20') list.push({ label: 'CPU Scheduling Simulation due', tone: 'green' });
    if (holidays[d]) list.push({ label: holidays[d], tone: 'gray' });
    return list;
  };
  const upcoming = Array.from({ length: daysInMonth }, (_, i) => i + 1).flatMap((d) => dayEvents(d).filter((e) => e.tone !== 'gray').map((e) => ({ day: d, ...e }))).filter((e) => e.day >= 19);

  const downloadICS = () => {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vasdol EduSphere//Academic Calendar//EN', ...upcoming.filter((e) => e.tone !== 'red').map((e) => [`BEGIN:VEVENT`, `UID:edusphere-${e.day}-${e.label.replace(/[^a-z0-9]/gi, '').slice(0, 20)}@edusphere.school`, `DTSTART;VALUE=DATE:${iso(e.day).replace(/-/g, '')}`, `SUMMARY:${e.label.replace(/[,;]/g, ' ')}`, `END:VEVENT`].join('\r\n')), 'END:VCALENDAR'].join('\r\n');
    const blob = new Blob([lines], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'school-academic-calendar-dec-2026.ics'; a.click(); URL.revokeObjectURL(url);
    store.toast('Calendar downloaded', 'success', `${upcoming.length} December entries exported as an .ics file.`);
  };

  return (
    <div>
      <PageHeader eyebrow="Student hub · calendar" title="Academic Calendar" subtitle="Classes, examinations, events, fee deadlines and holidays for December 2026. Click a day to see its schedule."
        actions={<Button variant="secondary" onClick={downloadICS}><Download className="h-4 w-4" />Download .ics</Button>}
      />
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[17px] font-extrabold">December 2026</h3><p className="mt-0.5 text-xs text-muted">{store.schools.find((c) => c.id === user.tenantId)?.name ?? 'EduSphere School'} · {student?.className ?? '—'}</p></div><div className="flex flex-wrap gap-2 text-[10.5px] text-muted"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Exam</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" />Event</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />Fee</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-500" />Assignment</span></div></div>
          <div className="grid grid-cols-7 border-b border-line bg-elevated">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="px-2 py-2.5 text-center text-[10.5px] font-bold uppercase tracking-wider text-muted">{d}</div>)}</div>
          <div className="grid grid-cols-7">
            {Array.from({ length: offset }).map((_, i) => <div key={`e${i}`} className="min-h-[92px] border-b border-r border-line/70 bg-canvas/40 p-2 last:border-r-0" />)}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
              const ev = dayEvents(d); const dow = (offset + d - 1) % 7;
              return (
                <button key={d} onClick={() => setSelectedDay(d)} className={cn('min-h-[92px] border-b border-r border-line/70 p-2 text-left align-top transition hover:bg-canvas', selectedDay === d && 'bg-brand-50/70 ring-1 ring-inset ring-brand-500 dark:bg-brand-500/10', dow === 6 && 'bg-canvas/40')}>
                  <div className="flex items-center justify-between"><span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold', d === 19 ? 'bg-brand-600 text-white' : dow === 6 ? 'text-rose-500' : 'text-ink')}>{d}</span>{ev.length > 0 && <span className="text-[9.5px] font-semibold text-muted">{ev.length}</span>}</div>
                  <div className="mt-1 space-y-1">{ev.slice(0, 2).map((e, i) => <div key={i} className={cn('truncate rounded px-1.5 py-0.5 text-[9.5px] font-semibold leading-tight', e.tone === 'amber' && 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200', e.tone === 'blue' && 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200', e.tone === 'red' && 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200', e.tone === 'green' && 'bg-brand-100 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200', e.tone === 'gray' && 'bg-ink/[0.05] text-muted')}>{e.label}</div>)}{ev.length > 2 && <div className="text-[9px] text-muted">+{ev.length - 2} more</div>}</div>
                </button>
              );
            })}
          </div>
          <div className="border-t border-line px-5 py-3 text-[11.5px] text-muted">Sundays and listed holidays have no classes. Exam dates are as per the Semester 5 mid-term timetable.</div>
        </Card>
        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">{selectedDay ? `${fmtDate(iso(selectedDay), { weekday: 'long', day: '2-digit', month: 'long' })}` : 'Select a day'}</h3><p className="mt-0.5 text-xs text-muted">Schedule for the selected day</p></div><Badge tone="gray">Dec {selectedDay}</Badge></div>
            <div className="mt-4 space-y-2.5">{selectedDay && dayEvents(selectedDay).length === 0 && <div className="rounded-xl border border-dashed border-line p-6 text-center text-[12.5px] text-muted">No exams, events or deadlines on this day.</div>}{selectedDay && dayEvents(selectedDay).map((e, i) => <div key={i} className="flex items-start gap-3 rounded-xl border border-line p-3.5"><span className={cn('mt-1 h-2.5 w-2.5 shrink-0 rounded-full', e.tone === 'amber' ? 'bg-amber-500' : e.tone === 'blue' ? 'bg-sky-500' : e.tone === 'red' ? 'bg-rose-500' : e.tone === 'green' ? 'bg-brand-500' : 'bg-muted')} /><div className="text-[12.5px] font-medium leading-relaxed text-ink">{e.label}</div></div>)}</div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Rest of December</h3>
            <div className="mt-3 space-y-1">{upcoming.map((e, i) => <div key={i} className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-elevated"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-[11px] font-extrabold">{e.day}</div><div className="min-w-0"><div className="text-[12px] font-semibold text-ink">{e.label}</div><div className="mt-0.5 text-[10.5px] text-muted">{e.tone === 'amber' ? 'Examination' : e.tone === 'blue' ? 'Campus event' : e.tone === 'red' ? 'Fee deadline' : 'Assignment'}</div></div></div>)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
