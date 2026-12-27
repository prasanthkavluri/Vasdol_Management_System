import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BellRing, BusFront, CalendarDays, CheckCircle2, Clock, CreditCard, IndianRupee, MapPin, MessageSquare,
  Phone, RefreshCw, Send, ShieldAlert, UserRound, Wallet,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { BusMap } from '../../components/BusMap';
import { DeliveryChips, NotificationItem } from '../../components/NotificationCenter';
import { Badge, Button, Callout, Card, EmptyState, Modal, PageHeader, Progress, Select, StatusPill, Textarea } from '../../components/ui';
import { clock12, cn, fmtDate, inr, timeAgo } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications, useTenant } from '../../store/erp';
import type { Student, TransportAttendance } from '../../types';

function useChildren() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const children = (user.childIds ?? []).map((id) => store.students.find((s) => s.id === id && s.tenantId === user.tenantId)).filter(Boolean) as Student[];
  return { user, store, children };
}

/* ------------------------------ Parent Dashboard --------------------------- */
export function ParentOverview() {
  const navigate = useNavigate();
  const { user, store, children } = useChildren();
  const notifications = useRoleNotifications(user.tenantId, 'parent', user.id);
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const transportNotifs = notifications.filter((n) => n.category === 'transport');
  const unreadTransport = transportNotifs.filter((n) => !n.read);
  const feeDue = children.reduce((a, s) => a + (s.feeTotal - s.feePaid), 0);
  const meetings = (store.generic.meetings ?? []).filter((m) => m.tenantId === user.tenantId && m.parent === user.name && m.status !== 'Completed');
  const nextMeeting = meetings[0];
  const latestAlert = transportNotifs.find((n) => n.severity === 'critical' || n.severity === 'warning');
  const attFor = (s: Student) => (trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === s.id) : undefined);

  return (
    <div>
      <PageHeader eyebrow={`Parent hub · ${fmtDate(new Date().toISOString())}`} title={`Welcome, ${user.name.split(' ')[0]}`} subtitle={`You are linked to ${children.length} child${children.length === 1 ? '' : 'ren'} at ${store.schools.find((c) => c.id === user.tenantId)?.name ?? 'this school'}. Follow their attendance, results, fees and daily school-bus journey here.`}
        actions={<><Button variant="secondary" onClick={() => navigate('/app/parent/communication')}><MessageSquare className="h-4 w-4" />Message teacher</Button><Button onClick={() => navigate('/app/parent/transport')}><MapPin className="h-4 w-4" />Track bus live</Button></>}
      />

      {latestAlert && (
        <div className={cn('mb-5 overflow-hidden rounded-2xl border', latestAlert.severity === 'critical' ? 'border-rose-300/70 bg-rose-50 dark:border-rose-500/25 dark:bg-rose-500/10' : 'border-amber-300/70 bg-amber-50 dark:border-amber-500/25 dark:bg-amber-500/10')}>
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
            <div className="flex items-start gap-3.5">
              <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white', latestAlert.severity === 'critical' ? 'bg-rose-600' : 'bg-amber-500')}><BellRing className="h-5 w-5" /></div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><span className={cn('font-display text-[15px] font-extrabold', latestAlert.severity === 'critical' ? 'text-rose-950 dark:text-rose-50' : 'text-amber-950 dark:text-amber-50')}>{latestAlert.title}</span><Badge tone="gray">{timeAgo(latestAlert.createdAt)}</Badge></div>
                <p className={cn('mt-1 max-w-3xl text-[13px] leading-relaxed', latestAlert.severity === 'critical' ? 'text-rose-900/85 dark:text-rose-100/80' : 'text-amber-900/85 dark:text-amber-100/80')}>{latestAlert.message}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2"><DeliveryChips n={latestAlert} /><span className="text-[10.5px] text-muted">Delivery status for this alert</span></div>
              </div>
            </div>
            <Button variant={latestAlert.severity === 'critical' ? 'danger' : 'amber'} className="shrink-0" onClick={() => navigate('/app/parent/transport')}>Open live tracking <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Fee balance', value: feeDue > 0 ? inr(feeDue, true) : 'Cleared', hint: feeDue > 0 ? 'Due by 28 Dec 2026 · pay online' : 'No pending fees', icon: Wallet, tone: feeDue > 0 ? 'amber' : 'green', to: '/app/parent/fees' },
          { label: 'Attendance flags', value: String(children.filter((c) => c.attendance < 75).length), hint: children.find((c) => c.attendance < 75) ? `${children.find((c) => c.attendance < 75)!.name.split(' ')[0]} is below 75%` : children.length === 1 ? 'Your child is above 75%' : 'All children above 75%', icon: AlertTriangle, tone: children.some((c) => c.attendance < 75) ? 'red' : 'green', to: '/app/parent/attendance' },
          { label: 'Unread transport alerts', value: String(unreadTransport.length), hint: 'Boarding, drop-off, bus approach and absences', icon: BellRing, tone: unreadTransport.length ? 'red' : 'gray', to: '/app/parent/transport-notifications' },
          { label: 'Next parent-teacher meeting', value: nextMeeting ? fmtDate(String(nextMeeting.date), { day: '2-digit', month: 'short' }) : 'None', hint: nextMeeting ? `${String(nextMeeting.time)} · ${String(nextMeeting.mode)} · ${String(nextMeeting.teacher)}` : 'Request a meeting from Parent-Teacher Meetings', icon: CalendarDays, tone: 'blue', to: '/app/parent/meetings' },
        ].map((k) => (
          <button key={k.label} onClick={() => navigate(k.to)} className="card !p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center justify-between"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><k.icon className={cn('h-4 w-4', k.tone === 'red' ? 'text-rose-500' : k.tone === 'amber' ? 'text-amber-500' : k.tone === 'blue' ? 'text-sky-500' : 'text-brand-600')} /></div>
            <div className={cn('mt-1.5 font-display text-[26px] font-extrabold', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.value}</div>
            <div className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted">{k.hint}</div>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-3"><div><h2 className="font-display text-[18px] font-extrabold">My children today</h2><p className="mt-0.5 text-xs text-muted">Tap a card to open the full child profile</p></div><button onClick={() => navigate('/app/parent/children')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All details</button></div>
          <div className="grid gap-4 md:grid-cols-2">
            {children.map((child) => {
              const att = attFor(child);
              const stop = route?.stops[child.stopIndex ?? 0];
              const fee = child.feeTotal - child.feePaid;
              return (
                <Card key={child.id} className="flex flex-col !p-0">
                  <div className="flex items-start gap-3.5 p-5">
                    <Avatar name={child.name} src={child.photo} size="xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-[17px] font-extrabold text-ink">{child.name}</h3><Badge tone="gray">{child.className}</Badge></div>
                      <div className="mt-0.5 font-mono text-[11px] text-muted">{child.id} · Roll {child.rollNo}</div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Attendance', `${child.attendance}%`], ['CGPA', child.cgpa.toFixed(1)], ['Fee due', fee > 0 ? inr(fee, true) : 'Cleared']].map(([k, v]) => <div key={k} className="rounded-lg bg-elevated py-2 ring-1 ring-line"><div className="text-[9px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className={cn('mt-0.5 text-[12.5px] font-bold', k === 'Attendance' && child.attendance < 75 && 'text-rose-600 dark:text-rose-300', k === 'Fee due' && fee > 0 && 'text-amber-700 dark:text-amber-300')}>{v}</div></div>)}</div>
                    </div>
                  </div>
                  <div className="mx-5 mb-4 rounded-xl border border-line bg-elevated/70 p-3.5">
                    {bus && route ? (
                      <>
                        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted"><BusFront className="h-3.5 w-3.5" />{bus.id} · {stop?.name}</div><StatusPill status={att?.status ?? 'EXPECTED'} /></div>
                        <div className="mt-1.5 text-[12px] leading-relaxed text-muted">{att?.status === 'NOT_BOARDED' ? `Did not board within the ${clock12(stop?.time ?? '')} pickup window. Parent alert sent.` : att?.status === 'BOARDED' ? `Boarded at ${clock12(att.boardTime ?? '')} · on the way to campus.` : att?.status === 'DROPPED' ? `Dropped safely at ${route.stops[route.stops.length - 1].name} at ${clock12(att.dropTime ?? '')}.` : att?.status === 'EXCUSED' ? 'Planned absence reported. No transport alert will be raised.' : `Expected pickup at ${clock12(stop?.time ?? '')} · window closes ${clock12(stop?.windowClose ?? '')}.`}</div>
                      </>
                    ) : <div className="text-[12px] text-muted">This school has not set up a bus route yet.</div>}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-line px-5 py-3.5">
                    <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/transport')}>Track bus</Button>
                    <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/attendance')}>Attendance</Button>
                    <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/results')}>Results</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Live bus{bus ? ` · ${bus.id}` : ''}</h3><p className="mt-0.5 text-xs text-muted">{bus && route ? (activeTrip && trip ? `On trip · at ${route.stops[trip.currentStopIndex]?.name} · ${clock12(trip.simTime)}` : 'Trip completed or not started') : 'School transport is not set up yet'}</p></div><button onClick={() => navigate('/app/parent/transport')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Live map</button></div>
            {bus && route ? (
              <>
                <div className="p-4"><BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[220px]" etaMin={activeTrip ? bus.etaMin : 0} showLabels={false} /></div>
                <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
                  {children.map((c) => { const a = attFor(c); return <div key={c.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-elevated px-3 py-2.5"><Avatar name={c.name} src={c.photo} size="sm" /><div className="min-w-0 flex-1"><div className="truncate text-[12px] font-semibold text-ink">{c.name.split(' ')[0]}</div><StatusPill status={a?.status ?? 'EXPECTED'} className="mt-1 !px-1.5 !py-0.5 !text-[9.5px]" /></div></div>; })}
                </div>
              </>
            ) : <div className="border-t border-line p-5 text-[12.5px] text-muted">This school has not added a bus route yet. Child details, attendance and fees are still available.</div>}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Recent transport updates</h3><p className="mt-0.5 text-xs text-muted">Sent to your registered mobile app and portal</p></div><Badge tone="gray">{transportNotifs.length}</Badge></div>
            <div className="space-y-2.5">{transportNotifs.slice(0, 3).map((n) => <NotificationItem key={n.id} n={n} compact />)}{transportNotifs.length === 0 && <EmptyState icon={BellRing} title="No transport updates yet" description="Boarding, drop-off, bus approach and absence alerts will appear here." className="!py-8" />}</div>
            <button onClick={() => navigate('/app/parent/transport-notifications')} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">View all transport alerts <ArrowRight className="h-3 w-3" /></button>
          </Card>

          <Card className="!bg-[#142B4A] text-white">
            <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-200"><CalendarDays className="h-5 w-5" /></div><div><div className="font-display text-[15px] font-bold">Parent-teacher meeting</div>{nextMeeting ? <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">{fmtDate(String(nextMeeting.date), { weekday: 'short', day: '2-digit', month: 'short' })} at {String(nextMeeting.time)} with {String(nextMeeting.teacher)} for {String(nextMeeting.child)}. {String(nextMeeting.mode)}.</p> : <p className="mt-1 text-[12px] text-white/55">No upcoming meeting. Request one from the meetings page.</p>}</div></div>
            <button onClick={() => navigate('/app/parent/meetings')} className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-[12.5px] font-bold text-[#142B4A] transition hover:bg-brand-50">Open meetings <ArrowRight className="h-3.5 w-3.5" /></button>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Parent Live Transport ------------------------ */
export function ParentTransportPage() {
  const { user, store, children } = useChildren();
  const { activeTrip, latestTrip, tenantRoutes, tenantBuses, tenantAttendance } = useTenant(user.tenantId);
  const [childId, setChildId] = useState(children[0]?.id ?? '');
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState<string | null>(null);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const bus = route ? tenantBuses.find((b) => b.id === route.busId) ?? tenantBuses[0] : undefined;
  const child = children.find((c) => c.id === childId) ?? children[0];
  const notifs = useRoleNotifications(user.tenantId, 'parent', user.id).filter((n) => n.category === 'transport' && n.studentId === child?.id);
  useEffect(() => { if (child && !childIdsHas(children, childId)) setChildId(child.id); }, [childId, child, children]);

  if (!child) return <EmptyState icon={UserRound} title="No child linked" description="Ask the school office to verify the parent-child link for this account." />;
  if (!route || !bus) return <div><PageHeader eyebrow="Parent hub · smart transport" title="Live Bus Tracking" subtitle="School transport is not set up yet." /><Card><EmptyState icon={BusFront} title="No school bus route yet" description="The school office has not added a bus route. Your child's attendance, fees and results are still available from the menu." /></Card></div>;
  const att = trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === child.id) : undefined;
  const stop = route.stops[child.stopIndex ?? 0];
  const finalStop = route.stops[route.stops.length - 1];
  const status = att?.status ?? 'EXPECTED';
  const latest = notifs[0];
  const canReport = trip && status !== 'BOARDED' && status !== 'DROPPED' && status !== 'EXCUSED';

  const retry = (id: string) => {
    setRetrying(id);
    setTimeout(() => { store.retryNotification(id); setRetrying(null); store.toast('Notification retried', 'success', 'Failed push delivery was retried and marked delivered (demo). SMS fallback already delivered.'); }, 650);
  };

  const submitAbsence = () => {
    if (!reason.trim()) { setError('Tell the school why your child will not travel.'); return; }
    const res = store.markExcused(child.id, reason.trim(), `${user.name} (Parent)`);
    if (!res.ok) { setError(res.message); return; }
    store.toast('Planned absence reported', 'success', res.message);
    setAbsenceOpen(false); setReason(''); setError('');
  };

  return (
    <div>
      <PageHeader eyebrow="Parent hub · smart transport" title="Live Bus Tracking" subtitle="Follow your child's school bus, see boarding and drop-off events, and report a planned absence before the pickup window closes."
        actions={<>{children.length > 1 && <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">{children.map((c) => <button key={c.id} onClick={() => setChildId(c.id)} className={cn('flex items-center gap-2 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition', childId === c.id ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}><Avatar name={c.name} src={c.photo} size="xs" />{c.name.split(' ')[0]}</button>)}</div>}{canReport && <Button variant="secondary" onClick={() => { setAbsenceOpen(true); setReason(''); setError(''); }}><CalendarDays className="h-4 w-4" />Report planned absence</Button>}</>}
      />

      {latest && (
        <div className={cn('mb-5 rounded-2xl border p-4 sm:p-5', latest.severity === 'critical' ? 'border-rose-300/70 bg-rose-50 dark:border-rose-500/25 dark:bg-rose-500/10' : latest.severity === 'warning' ? 'border-amber-300/70 bg-amber-50 dark:border-amber-500/25 dark:bg-amber-500/10' : 'border-line bg-surface')}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white', latest.severity === 'critical' ? 'bg-rose-600' : latest.severity === 'warning' ? 'bg-amber-500' : 'bg-brand-600')}>{latest.severity === 'critical' || latest.severity === 'warning' ? <BellRing className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}</div>
              <div><div className="text-[13.5px] font-bold text-ink">{latest.title}</div><p className="mt-1 text-[12.5px] leading-relaxed text-muted">{latest.message}</p><div className="mt-2 flex flex-wrap items-center gap-2"><DeliveryChips n={latest} /><span className="text-[10.5px] text-muted">{timeAgo(latest.createdAt)}</span>{Object.values(latest.delivery).includes('failed') && <button onClick={() => retry(latest.id)} disabled={retrying === latest.id} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300"><RefreshCw className={cn('h-3 w-3', retrying === latest.id && 'animate-spin')} />{retrying === latest.id ? 'Retrying…' : 'Retry failed push'}</button>}</div></div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold">{bus.id} · {route.shortName} · {route.name}</h3><p className="mt-0.5 text-xs text-muted">{bus.regNo} · Driver {bus.driverName} · {bus.driverPhone} · {route.distanceKm} km</p></div>
              <Badge tone={trip?.status === 'active' ? 'green' : 'gray'} dot>{trip?.status === 'active' ? `On trip · ${clock12(trip.simTime)}` : trip?.status === 'completed' ? 'Trip completed' : 'Trip not started'}</Badge>
            </div>
            <div className="p-4"><BusMap route={route} stopIndex={trip?.currentStopIndex ?? 0} height="h-[330px]" speed={trip?.status === 'active' ? 0 : 0} etaMin={trip?.status === 'active' ? bus.etaMin : 0} lastUpdate={bus.lastGpsUpdate} /></div>
            <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-elevated p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Current position</div><div className="mt-1.5 font-display text-[16px] font-extrabold text-ink">{trip?.status === 'completed' ? 'At campus depot' : route.stops[trip?.currentStopIndex ?? 0]?.name}</div><div className="mt-0.5 text-[11.5px] text-muted">{trip?.status === 'active' ? (trip.currentStopIndex >= route.stops.length - 1 ? 'Drop-off in progress at campus gate' : `Next stop: ${route.stops[trip.currentStopIndex + 1]?.name} · about ${bus.etaMin} min`) : 'No live trip right now'}</div></div>
              <div className="rounded-2xl border border-line bg-elevated p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">{child.name.split(' ')[0]}'s pickup</div><div className="mt-1.5 font-display text-[16px] font-extrabold text-ink">{stop.name}</div><div className="mt-0.5 text-[11.5px] text-muted">Expected {clock12(stop.time)} · window closes {clock12(stop.windowClose)}</div></div>
              <div className="rounded-2xl border border-line bg-elevated p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Drop-off</div><div className="mt-1.5 font-display text-[16px] font-extrabold text-ink">{finalStop.name}</div><div className="mt-0.5 text-[11.5px] text-muted">Scheduled {clock12(finalStop.time)} · verified by QR scan</div></div>
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">{child.name.split(' ')[0]}'s journey today</h3><p className="mt-0.5 text-xs text-muted">{child.name} · {child.id} · {child.className} · trip {trip?.id ?? '—'}</p></div><StatusPill status={status} /></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                { title: `Boarded at ${stop.name}`, time: clock12(stop.time), state: att?.boardTime || ['BOARDED', 'DROPPED'].includes(status) ? 'done' : status === 'NOT_BOARDED' ? 'failed' : status === 'EXCUSED' ? 'skipped' : trip?.status === 'completed' ? 'skipped' : 'waiting', detail: att?.boardTime ? `Verified at ${clock12(att.boardTime)} via ${att.boardMethod}` : status === 'NOT_BOARDED' ? `Pickup window closed at ${clock12(stop.windowClose)} without a boarding scan` : status === 'EXCUSED' ? `Planned absence: ${att?.absenceReason ?? 'reported by parent'}` : `Parent notification will be sent when ${child.name.split(' ')[0]} boards` },
                { title: `Approaching ${stop.name}`, time: 'Before pickup', state: trip?.status === 'active' && trip.currentStopIndex < (child.stopIndex ?? 0) ? 'waiting' : status === 'EXPECTED' && trip?.currentStopIndex === child.stopIndex ? 'done' : 'done', detail: 'You get a push alert when the bus is on the way to the pickup stop' },
                { title: 'On the bus', time: 'In transit', state: status === 'BOARDED' ? 'done' : status === 'DROPPED' ? 'done' : ['NOT_BOARDED', 'EXCUSED'].includes(status) ? 'skipped' : 'waiting', detail: status === 'BOARDED' ? 'Live trip in progress. You will be notified at drop-off.' : status === 'DROPPED' ? 'Journey completed safely' : 'No active trip for this child' },
                { title: `Dropped at ${finalStop.name}`, time: clock12(finalStop.time), state: status === 'DROPPED' ? 'done' : status === 'BOARDED' ? 'waiting' : 'skipped', detail: att?.dropTime ? `Verified at ${clock12(att.dropTime)} via ${att.dropMethod}` : 'QR scan required at the campus gate before drop-off is confirmed' },
              ].map((step) => (
                <div key={step.title} className={cn('rounded-2xl border p-4', step.state === 'done' ? 'border-brand-200 bg-brand-50/50 dark:border-brand-500/20 dark:bg-brand-500/[0.07]' : step.state === 'failed' ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/20 dark:bg-rose-500/10' : 'border-line bg-surface')}>
                  <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2.5"><span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', step.state === 'done' ? 'bg-brand-600 text-white' : step.state === 'failed' ? 'bg-rose-600 text-white' : 'bg-elevated text-muted ring-1 ring-line')}>{step.state === 'done' ? <CheckCircle2 className="h-3.5 w-3.5" /> : step.state === 'failed' ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}</span><span className="text-[12.5px] font-bold text-ink">{step.title}</span></div><span className="shrink-0 font-mono text-[10.5px] text-muted">{step.time}</span></div>
                  <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{step.detail}</p>
                </div>
              ))}
            </div>
            {status === 'NOT_BOARDED' && (
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/25 dark:bg-rose-500/10">
                <div className="flex items-start gap-3"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" /><div><div className="text-[13px] font-bold text-rose-900 dark:text-rose-100">TRANSPORT ALERT</div><p className="mt-0.5 text-[12px] leading-relaxed text-rose-800/85 dark:text-rose-200/80">Your child {child.name} ({child.id}) has not boarded Bus {bus.id} at the scheduled {stop.name} pickup stop. Expected pickup: {clock12(stop.time)}. Please contact the school transport department if you need assistance.</p></div></div>
                <a href="tel:+919849011220" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 text-[12px] font-semibold text-rose-800 transition hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100"><Phone className="h-3.5 w-3.5" />Call transport office</a>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Live updates for {child.name.split(' ')[0]}</h3><p className="mt-0.5 text-xs text-muted">Shown here and sent to the registered mobile app</p></div><Badge tone="gray">{notifs.length}</Badge></div>
            <div className="mt-4 space-y-2.5 max-h-[560px] overflow-y-auto pr-1">{notifs.map((n) => <NotificationItem key={n.id} n={n} compact />)}{notifs.length === 0 && <EmptyState icon={BellRing} title="No transport updates yet" description="Boarding, drop-off, approach, delay and absence alerts for this child will appear here." className="!py-8" />}</div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">What you will be notified about</h3>
            <div className="mt-3 grid gap-2">{['Child boards the bus', 'Child gets down at the destination', 'Bus approaches the pickup stop', 'Child does not board in the pickup window', 'Bus is delayed on the route', 'Emergency or route / vehicle change'].map((t) => <div key={t} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[12.5px] text-ink/80"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />{t}</div>)}</div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">In production these are delivered through Firebase Cloud Messaging to the parent mobile app, with SMS fallback for critical absence alerts. Delivery is simulated in this demo. Keep your registered mobile number up to date with the school office.</p>
          </Card>
        </div>
      </div>

      <Modal open={absenceOpen} onClose={() => setAbsenceOpen(false)} title="Report a planned absence" description={`${child.name} (${child.id}) · ${bus.id} · ${route.shortName} · today`} size="md"
        footer={<><Button variant="secondary" onClick={() => setAbsenceOpen(false)}>Cancel</Button><Button onClick={submitAbsence}><Send className="h-4 w-4" />Report absence</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <Callout tone="blue" title="Better than waiting for an alert"><span>Reporting in advance marks today's transport record as EXCUSED. The absence engine will not raise a NOT_BOARDED alert for this child, and the class teacher is informed. Report before the pickup window closes at {clock12(stop.windowClose)}.</span></Callout>
          <div><label className="label">Reason for absence</label><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Rahul is unwell today and will study from home. He will not use the school bus." /></div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">This only affects today's transport attendance. For multi-day leave, also submit a leave request from the Leave Requests page.</div>
        </div>
      </Modal>
    </div>
  );
}

function childIdsHas(children: Student[], id: string) {
  return children.some((c) => c.id === id);
}

/* ----------------------------- Parent Children ----------------------------- */
export function ParentChildrenPage() {
  const navigate = useNavigate();
  const { store, children } = useChildren();
  const { tenantRoutes, tenantAttendance, activeTrip, latestTrip } = useTenant(useAuth((s) => s.user)!.tenantId);
  const trip = activeTrip ?? latestTrip;
  const route = tenantRoutes.find((r) => r.id === 'R4');
  const exams = store.generic.examSchedule ?? [];

  return (
    <div>
      <PageHeader eyebrow="Parent hub · family" title="My Children" subtitle="Academic profile, attendance, fee position and transport status for each linked child. You can only see children verified against your account." />
      <div className="grid gap-5 xl:grid-cols-2">
        {children.map((child) => {
          const att = trip ? tenantAttendance.find((a) => a.tripId === trip.id && a.studentId === child.id) : undefined;
          const due = child.feeTotal - child.feePaid;
          const cExams = exams.filter((e) => e.tenantId === child.tenantId && e.className === child.className && e.status === 'Scheduled');
          return (
            <Card key={child.id} className="!p-0">
              <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-start">
                <Avatar name={child.name} src={child.photo} size="2xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-[20px] font-extrabold text-ink">{child.name}</h3><Badge tone="green">{child.className}</Badge><StatusPill status={child.status} /></div>
                  <div className="mt-1 text-[12.5px] text-muted">{child.department} · Semester {child.semester} · Roll {child.rollNo}</div>
                  <div className="mt-1 font-mono text-[11px] text-muted">{child.id} · Admission {child.admissionNo}</div>
                  <div className="mt-3 flex flex-wrap gap-1.5"><Badge tone={child.attendance >= 75 ? 'green' : 'red'}>{child.attendance}% attendance</Badge><Badge tone="gray">CGPA {child.cgpa.toFixed(1)}</Badge><Badge tone={child.backlogs ? 'amber' : 'green'}>{child.backlogs} backlog{child.backlogs === 1 ? '' : 's'}</Badge><Badge tone={child.risk === 'High' ? 'red' : child.risk === 'Medium' ? 'amber' : 'green'}>{child.risk} risk</Badge></div>
                </div>
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Today's transport</div>
                  <div className="mt-2 rounded-xl border border-line bg-elevated p-3.5">
                    <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink"><BusFront className="h-3.5 w-3.5 text-brand-600" />{child.busId ?? 'No bus'}</span><StatusPill status={att?.status ?? 'EXPECTED'} /></div>
                    <div className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{child.busId && route ? `${route.shortName} · pickup at ${route.stops[child.stopIndex ?? 0]?.name} (${clock12(route.stops[child.stopIndex ?? 0]?.time ?? '')}).` : 'Not assigned to school transport.'}</div>
                  </div>
                  <div className="mt-3 rounded-xl border border-line bg-elevated p-3.5">
                    <div className="flex items-center justify-between text-[12.5px]"><span className="font-semibold text-ink">Fee position</span><span className={cn('font-bold tabular-nums', due > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300')}>{due > 0 ? `${inr(due)} due` : 'Paid in full'}</span></div>
                    <Progress value={(child.feePaid / child.feeTotal) * 100} tone={due > 0 ? 'amber' : 'brand'} className="mt-2" />
                    <div className="mt-1.5 text-[11px] text-muted">{inr(child.feePaid)} paid of {inr(child.feeTotal)}</div>
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Upcoming examinations</div>
                  <div className="mt-2 space-y-2">{cExams.slice(0, 3).map((e) => <div key={e.id} className="flex items-center gap-2.5 rounded-xl border border-line p-2.5"><div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-elevated text-center ring-1 ring-line"><span className="text-[8px] font-bold uppercase text-muted">{fmtDate(String(e.date), { month: 'short' })}</span><span className="text-[12px] font-extrabold leading-none">{fmtDate(String(e.date), { day: '2-digit' })}</span></div><div className="min-w-0"><div className="truncate text-[12px] font-semibold text-ink">{String(e.subject)}</div><div className="text-[10.5px] text-muted">{String(e.time)} · {String(e.room)}</div></div></div>)}</div>
                  <div className="mt-3 rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Guardian on record: <span className="font-semibold text-ink">{child.parentName}</span> · {child.parentPhone}</div>
                  <div className="mt-2 rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Class teacher{(() => { const ts = store.teachers.filter((t) => t.tenantId === child.tenantId && t.classes.includes(child.className) && (!t.department || t.department === child.department)); return ts.length ? ` (${child.department} · ${child.className}): ${ts.map((t) => `${t.name} (${t.designation})`).join(', ')}` : `: not assigned yet for ${child.department} · ${child.className}`; })()}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3.5">
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/attendance')}>Attendance</Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/results')}>Results</Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/fees')}>Pay fees</Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/parent/transport')}>Live bus</Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------- Parent transport notifications page ---------------- */
export function ParentTransportNotificationsPage() {
  const navigate = useNavigate();
  const { user, children } = useChildren();
  const all = useRoleNotifications(user.tenantId, 'parent', user.id).filter((n) => n.category === 'transport');
  const [childFilter, setChildFilter] = useState('all');
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const shown = all.filter((n) => (childFilter === 'all' || n.studentId === childFilter) && (tab === 'all' || !n.read));
  const unread = all.filter((n) => !n.read).length;

  return (
    <div>
      <PageHeader eyebrow="Parent hub · alerts" title="Transport Alerts" subtitle="Every bus notification for your children: boarding, drop-off, approaching stop, delay, absence and emergency alerts, with delivery status for each channel."
        actions={<><Button variant="secondary" onClick={() => storeMarkRead(user.tenantId, user.id)} disabled={!unread}>Mark all read{unread ? ` (${unread})` : ''}</Button><Button onClick={() => navigate('/app/parent/transport')}><MapPin className="h-4 w-4" />Live bus tracking</Button></>}
      />
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="flex gap-1 rounded-xl bg-canvas p-1">{([['all', 'All alerts'], ['unread', 'Unread']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cn('rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
          <div className="flex flex-1 flex-wrap gap-1.5 lg:justify-end">{children.map((c) => <button key={c.id} onClick={() => setChildFilter(childFilter === c.id ? 'all' : c.id)} className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition', childFilter === c.id ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:text-ink')}><Avatar name={c.name} src={c.photo} size="xs" />{c.name.split(' ')[0]}</button>)}<button onClick={() => setChildFilter('all')} className={cn('rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition', childFilter === 'all' ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:text-ink')}>Both children</button></div>
        </div>
        {shown.length === 0 ? <EmptyState icon={BellRing} title="No transport alerts here" description="When the bus approaches a stop, your child boards or gets down, or an absence is recorded, the alert will appear here." /> : <div className="space-y-2.5 p-4">{shown.map((n) => <NotificationItem key={n.id} n={n} onNavigate={(link) => navigate(link)} />)}</div>}
        <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] leading-relaxed text-muted">In-app notifications are live in this demo. Push delivery to the registered mobile app, SMS fallback and email are simulated. A failed push can be retried and its status is stored on the notification.</div>
      </Card>
    </div>
  );
}

function storeMarkRead(tenantId: string, userId: string) {
  useERP.getState().markAllNotificationsRead(tenantId, 'parent', userId);
}

/* ------------------------------- Parent Leave ------------------------------ */
export function ParentLeavePage() {
  const { user, store, children } = useChildren();
  const leaves = (store.generic.studentLeaves ?? []).filter((l) => l.tenantId === user.tenantId && children.some((c) => c.name === l.childName));
  const [form, setForm] = useState({ child: children[0]?.name ?? '', from: new Date().toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10), reason: '' });
  const [error, setError] = useState('');

  const submit = () => {
    if (!form.child || !form.from || !form.to || !form.reason.trim()) { setError('Choose a child, dates and add a reason.'); return; }
    if (form.to < form.from) { setError('The end date must be on or after the start date.'); return; }
    const child = children.find((c) => c.name === form.child);
    store.addGeneric('studentLeaves', { childName: form.child, from: form.from, to: form.to, reason: form.reason.trim(), reportedOn: new Date().toISOString().slice(0, 10), status: 'Pending', className: child?.className ?? '' });
    store.toast('Leave request submitted', 'success', `The class teacher and school office will review ${form.child}'s leave request.`);
    setForm({ ...form, reason: '' }); setError('');
  };

  return (
    <div>
      <PageHeader eyebrow="Parent hub · leave" title="Leave Requests" subtitle="Request leave for your child and track approval. For a single-day bus absence, use “Report planned absence” on the Live Bus Tracking page so transport is excused immediately." />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.5fr]">
        <Card>
          <h3 className="font-display text-[15px] font-bold">New leave request</h3>
          <p className="mt-0.5 text-xs text-muted">Sent to the class teacher and academic office.</p>
          <div className="mt-4 space-y-4">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
            <div><label className="label">Child</label><Select value={form.child} onChange={(e) => setForm({ ...form, child: e.target.value })}>{children.map((c) => <option key={c.id} value={c.name}>{c.name} · {c.className}</option>)}</Select></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">From</label><input type="date" className="field" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} /></div><div><label className="label">To</label><input type="date" className="field" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div></div>
            <div><label className="label">Reason</label><Textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Family function out of town." /></div>
            <div className="flex justify-end"><Button onClick={submit}><Send className="h-4 w-4" />Submit request</Button></div>
          </div>
        </Card>
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">My leave requests</h3><p className="mt-0.5 text-xs text-muted">For Rahul and Aarav</p></div><Badge tone="gray">{leaves.length} requests</Badge></div>
          {leaves.length === 0 ? <EmptyState icon={CalendarDays} title="No leave requests yet" description="Submit a request when your child needs to miss classes." /> : (
            <div className="divide-y divide-line">{leaves.map((l) => <div key={l.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-ink">{String(l.childName)}</span><Badge tone="green">{String(l.className)}</Badge><StatusPill status={String(l.status)} /></div><div className="mt-1 text-[12px] text-muted">{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''} · reported {fmtDate(String(l.reportedOn))}</div><p className="mt-1 text-[12.5px] leading-relaxed text-ink/75">{String(l.reason)}</p></div>{l.status === 'Pending' && <Button size="sm" variant="ghost" className="shrink-0 text-rose-600 hover:bg-rose-50 dark:text-rose-300" onClick={() => { store.removeGeneric('studentLeaves', l.id); store.toast('Request withdrawn', 'info', 'The pending leave request was withdrawn.'); }}>Withdraw</Button>}</div>)}</div>
          )}
          <div className="border-t border-line bg-elevated px-5 py-3 text-[11.5px] text-muted">Approved leave is shared with the class teacher. For transport, report the absence from Live Bus Tracking so the bus roster is updated before the pickup window closes.</div>
        </Card>
      </div>
    </div>
  );
}
