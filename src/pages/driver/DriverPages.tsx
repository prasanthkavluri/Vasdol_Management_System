import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BellRing, BusFront, CalendarDays, Camera, CameraOff, CheckCircle2, ChevronRight, Clock, CreditCard,
  FileText, Flag, Fuel, Gauge, History, IdCard, Loader2, MapPin, Navigation, Phone, Play, QrCode, RefreshCw, Route, ScanLine,
  Search, Send, ShieldCheck, Siren, Square, User, Users, Wrench, XCircle,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import { BusMap } from '../../components/BusMap';
import { Badge, Button, Callout, Card, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill, Textarea, Toggle } from '../../components/ui';
import { clock12, cn, fmtDate, toMinutes } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications, useTenant, type ScanResult } from '../../store/erp';
import type { BoardingStatus, Student, TransportAttendance } from '../../types';
import { idCardPayload } from '../../components/StudentIDCard';

function useDriver() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const tenant = useTenant(user.tenantId);
  const bus = tenant.tenantBuses.find((b) => b.id === (user.busId ?? '')) ?? tenant.tenantBuses[0];
  const route = bus ? tenant.tenantRoutes.find((r) => r.id === bus.routeId) : tenant.tenantRoutes[0];
  const trip = tenant.activeTrip ?? tenant.latestTrip;
  const roster = bus ? tenant.tenantStudents.filter((s) => s.busId === bus.id) : [];
  const attFor = (id: string) => tenant.tenantAttendance.find((a) => a.tripId === trip?.id && a.studentId === id);
  return { user, store, ...tenant, bus, route, trip, roster, attFor };
}

function NoBusAssigned() {
  return <EmptyState icon={BusFront} title="No bus or route assigned" description="Ask your school transport office to assign a vehicle and route to your driver account." />;
}

/* -------------------------------- Driver Home ------------------------------ */
export function DriverOverview() {
  const navigate = useNavigate();
  const { user, store, bus, route, trip, roster, attFor, activeTrip, tenantScans, notifications: tenantNotifications } = useDriver();
  const d = useMemo(() => {
    const counts: Record<BoardingStatus, number> = { EXPECTED: 0, BOARDED: 0, DROPPED: 0, NOT_BOARDED: 0, EXCUSED: 0 };
    roster.forEach((s) => { const a = attFor(s.id); counts[a?.status ?? 'EXPECTED'] += 1; });
    return counts;
  }, [roster, trip?.id, attFor]);
  if (!bus || !route) return <NoBusAssigned />;
  if (!bus || !route) return <NoBusAssigned />;
  const currentStop = route.stops[trip?.currentStopIndex ?? 0];
  const nextStop = route.stops[(trip?.currentStopIndex ?? 0) + 1];
  const atFinal = (trip?.currentStopIndex ?? 0) >= route.stops.length - 1;
  const driverNotifs = tenantNotifications.filter((n) => n.recipientRole === 'driver' && (!n.recipientUserId || n.recipientUserId === user.id));
  const scansToday = tenantScans.filter((s) => s.tripId === trip?.id);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="relative overflow-hidden rounded-[26px] bg-[#142B4A] p-5 text-white shadow-pop sm:p-6">
        <div className="dot-grid absolute inset-0 opacity-60" />
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-brand-300">Driver Console · {fmtDate(new Date().toISOString(), { weekday: 'short', day: '2-digit', month: 'short' })}</div>
            <h1 className="mt-1.5 font-display text-[24px] font-extrabold leading-tight sm:text-[28px]">Namaste, {user.name.split(' ')[0]}</h1>
            <p className="mt-1 text-[12.5px] text-white/55">{bus.id} · {bus.regNo} · {route.shortName} · {route.name}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/85"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" />GPS device online (simulated)</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/85"><Users className="h-3 w-3" />{roster.length} student{roster.length === 1 ? '' : 's'} on this bus</span>
            </div>
          </div>
          <Avatar name={user.name} src={user.avatar} size="xl" className="hidden ring-2 ring-white/15 sm:block" />
        </div>
        <div className="relative mt-5 grid gap-3 sm:grid-cols-2">
          <button onClick={() => navigate('/app/driver/scan')} className="flex items-center gap-3 rounded-2xl bg-brand-500 px-4 py-3.5 text-left transition hover:bg-brand-400">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15"><QrCode className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[15px] font-extrabold">Scan student ID</span><span className="block text-[11.5px] text-white/70">QR card camera or manual backup</span></span>
            <ChevronRight className="h-4 w-4 text-white/60" />
          </button>
          <button onClick={() => navigate('/app/driver/trip')} className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5 text-left ring-1 ring-white/10 transition hover:bg-white/[0.12]">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10"><Route className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[15px] font-extrabold">{activeTrip ? 'Active trip controls' : trip?.status === 'completed' ? 'Trip completed · start next' : 'Start today\'s trip'}</span><span className="block truncate text-[11.5px] text-white/60">{activeTrip ? `At ${currentStop.name} · ${clock12(trip?.simTime ?? '')}` : 'Open trip sheet to begin'}</span></span>
            <ChevronRight className="h-4 w-4 text-white/40" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'On bus now', value: d.BOARDED, tone: 'blue', icon: Users, hint: 'Boarded, drop scan pending' },
          { label: 'Dropped safely', value: d.DROPPED, tone: 'green', icon: CheckCircle2, hint: 'Verified at campus gate' },
          { label: 'Yet to board', value: d.EXPECTED, tone: 'amber', icon: Clock, hint: activeTrip ? `Expected at ${nextStop ? currentStop.name : '—'}` : 'No active trip' },
          { label: 'Not boarded', value: d.NOT_BOARDED, tone: 'red', icon: AlertTriangle, hint: 'Absence alerts raised' },
        ].map((k) => (
          <div key={k.label} className="card !p-4">
            <div className="flex items-center justify-between"><span className="text-[10.5px] font-bold uppercase tracking-wider text-muted">{k.label}</span><k.icon className={cn('h-4 w-4', k.tone === 'green' ? 'text-brand-600' : k.tone === 'red' ? 'text-rose-500' : k.tone === 'amber' ? 'text-amber-500' : 'text-sky-500')} /></div>
            <div className="mt-1.5 font-display text-[28px] font-extrabold leading-none">{k.value}</div>
            <div className="mt-1.5 text-[10.5px] leading-snug text-muted">{k.hint}</div>
          </div>
        ))}
      </div>

      {trip && (
        <Card padded={false} className="mt-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5">
            <div><h2 className="font-display text-[15px] font-bold">Today's route · {route.shortName}</h2><p className="mt-0.5 text-[11.5px] text-muted">{activeTrip ? `Trip ${trip.id} in progress · clock ${clock12(trip.simTime)}` : `Last trip ${trip.id} · ${trip.status}`}</p></div>
            <StatusPill status={trip.status === 'active' ? 'On Trip' : trip.status === 'completed' ? 'Completed' : 'Scheduled'} />
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-[1.1fr_1fr] sm:p-5">
            <div className="space-y-2">
              {route.stops.map((s, i) => {
                const state = !activeTrip ? (trip.status === 'completed' ? 'done' : 'upcoming') : i < trip.currentStopIndex ? 'done' : i === trip.currentStopIndex ? 'current' : 'upcoming';
                const waiting = roster.filter((x) => (x.stopIndex ?? 0) === i && (attFor(x.id)?.status ?? 'EXPECTED') === 'EXPECTED');
                const dropPending = i === route.stops.length - 1 ? roster.filter((x) => attFor(x.id)?.status === 'BOARDED').length : 0;
                return (
                  <div key={s.id} className={cn('flex items-start gap-3 rounded-2xl border px-3.5 py-3', state === 'current' ? 'border-amber-300 bg-amber-50/70 dark:border-amber-500/25 dark:bg-amber-500/10' : state === 'done' ? 'border-brand-200/70 bg-brand-50/40 dark:border-brand-500/20 dark:bg-brand-500/[0.06]' : 'border-line bg-surface')}>
                    <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold', state === 'done' ? 'bg-brand-600 text-white' : state === 'current' ? 'bg-amber-500 text-white' : 'bg-elevated text-muted ring-1 ring-line')}>{state === 'done' ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2"><span className="text-[13px] font-bold text-ink">{s.name}</span><span className="font-mono text-[10.5px] text-muted">{clock12(s.time)}–{clock12(s.windowClose)}</span></div>
                      <div className="mt-0.5 text-[11.5px] text-muted">{s.kind === 'pickup' ? 'Pickup stop' : s.kind === 'drop' ? 'Drop-off stop' : 'Pickup & drop'}{state === 'current' && waiting.length > 0 ? ` · ${waiting.length} student${waiting.length > 1 ? 's' : ''} yet to board` : ''}{state === 'current' && dropPending > 0 ? ` · ${dropPending} drop scan${dropPending > 1 ? 's' : ''} pending` : ''}</div>
                    </div>
                    {state === 'current' && <span className="mt-1 shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white">Here</span>}
                  </div>
                );
              })}
            </div>
            <div className="space-y-3">
              <BusMap route={route} stopIndex={trip.currentStopIndex} busId={bus.id} height="h-[200px]" etaMin={activeTrip ? bus.etaMin : 0} showLabels={false} />
              {activeTrip ? (
                <div className="rounded-2xl border border-line bg-elevated p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Next action</div>
                  <div className="mt-1 text-[13px] font-bold text-ink">{atFinal ? 'Verify drop-offs at the campus gate' : `Scan students at ${currentStop.name}, then depart to ${nextStop?.name}`}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button size="sm" variant="secondary" onClick={() => navigate('/app/driver/scan')}><QrCode className="h-3.5 w-3.5" />Scan cards</Button>
                    <Button size="sm" onClick={() => navigate('/app/driver/trip')}>{atFinal ? 'End trip' : 'Depart next'}<ArrowRight className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-line bg-elevated p-3.5">
                  <div className="text-[13px] font-bold text-ink">No active trip</div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted">Start the scheduled trip before scanning student ID cards. The roster for {bus.id} has {roster.length} students.</p>
                  <Button size="sm" className="mt-3 w-full" onClick={() => { const r = store.startTrip(); store.toast(r.ok ? 'Trip started' : 'Could not start trip', r.ok ? 'success' : 'error', r.message); if (r.ok) navigate('/app/driver/trip'); }}><Play className="h-3.5 w-3.5" />Start trip</Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Trip sheet at a glance</h3><button onClick={() => navigate('/app/driver/students')} className="text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All students</button></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{roster.map((s) => { const a = attFor(s.id); const st = a?.status ?? 'EXPECTED'; return <button key={s.id} title={`${s.name} · ${st}`} onClick={() => navigate('/app/driver/students')} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><Avatar name={s.name} src={s.photo} size="md" className={cn('ring-2', st === 'BOARDED' ? 'ring-sky-400' : st === 'DROPPED' ? 'ring-brand-500' : st === 'NOT_BOARDED' ? 'ring-rose-500' : st === 'EXCUSED' ? 'ring-violet-400' : 'ring-line')} /></button>; })}</div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" />On bus · drop scan pending</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" />Dropped &amp; verified</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" />Not boarded · alert sent</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" />Excused by parent</span>
          </div>
          <div className="mt-3 text-[11.5px] leading-relaxed text-muted">Scan history today: <span className="font-semibold text-ink">{scansToday.length}</span> events · {scansToday.filter((s) => s.result === 'success').length} accepted, {scansToday.filter((s) => s.result === 'rejected').length} rejected.</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Updates for you</h3><button onClick={() => navigate('/app/driver/sos')} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-600 hover:underline dark:text-rose-300"><Siren className="h-3.5 w-3.5" />SOS</button></div>
          <div className="mt-3 space-y-2">{driverNotifs.slice(0, 3).map((n) => <div key={n.id} className="rounded-xl border border-line bg-elevated px-3 py-2.5"><div className="text-[12px] font-semibold text-ink">{n.title}</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{n.message}</div></div>)}{driverNotifs.length === 0 && <p className="text-[12px] text-muted">No updates from the transport office.</p>}</div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------- Active Trip ------------------------------- */
export function DriverTripPage() {
  const navigate = useNavigate();
  const { store, bus, route, trip, roster, attFor, activeTrip, tenantAttendance } = useDriver();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!bus || !route) return <NoBusAssigned />;
  if (!trip) return (
    <div className="mx-auto max-w-2xl">
      <EmptyState icon={BusFront} title="No trip sheet yet" description={`Start today's trip on ${bus.id} to open the route sheet. The trip starts at ${clock12(route.stops[0].time)} at ${route.stops[0].name}.`} action={<Button onClick={() => { const r = store.startTrip(); store.toast(r.ok ? 'New trip started' : 'Could not start trip', r.ok ? 'success' : 'error', r.message); }}><Play className="h-4 w-4" />Start trip</Button>} />
    </div>
  );
  const currentStop = route.stops[trip.currentStopIndex];
  const finalIndex = route.stops.length - 1;
  const atFinal = trip.currentStopIndex >= finalIndex;
  const nextStop = route.stops[trip.currentStopIndex + 1];
  const boarded = roster.filter((s) => attFor(s.id)?.status === 'BOARDED');
  const dropped = roster.filter((s) => attFor(s.id)?.status === 'DROPPED');
  const pendingDrop = boarded.length;
  const here = roster.filter((s) => (s.stopIndex ?? 0) === trip.currentStopIndex && (attFor(s.id)?.status ?? 'EXPECTED') === 'EXPECTED');
  const absent = roster.filter((s) => attFor(s.id)?.status === 'NOT_BOARDED');
  const excused = roster.filter((s) => attFor(s.id)?.status === 'EXCUSED');
  const tripAtt = tenantAttendance.filter((a) => a.tripId === trip.id);

  const depart = () => {
    setBusy(true);
    setTimeout(() => { const r = store.departToNextStop(); store.toast(r.ok ? 'Arrived at next stop' : 'Could not depart', r.ok ? 'success' : 'error', r.message); setBusy(false); }, 450);
  };
  const end = () => {
    const r = store.endTrip();
    if (!r.ok) { store.toast('Cannot end trip yet', 'error', r.message); setConfirmEnd(false); return; }
    store.toast('Trip completed', 'success', r.message); setConfirmEnd(false); navigate('/app/driver/history');
  };
  const start = () => {
    const r = store.startTrip(); store.toast(r.ok ? 'New trip started' : 'Could not start trip', r.ok ? 'success' : 'error', r.message);
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Driver console · active trip" title={activeTrip ? `Trip ${trip.id}` : `Last trip ${trip.id}`} subtitle={`${bus.id} · ${bus.regNo} · ${route.name} · ${trip.date}`} actions={<Badge tone={activeTrip ? 'green' : 'gray'} dot>{activeTrip ? `Active · ${clock12(trip.simTime)}` : trip.status === 'completed' ? 'Completed' : 'Scheduled'}</Badge>} />

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Current position</div><div className="mt-0.5 font-display text-[20px] font-extrabold text-ink">{currentStop?.name}</div><div className="mt-0.5 text-[12px] text-muted">{atFinal ? 'Final stop · verify every drop-off by QR scan' : `Pickup window closes ${clock12(currentStop?.windowClose ?? '')} · next: ${nextStop?.name} at ${clock12(nextStop?.time ?? '')}`}</div></div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><Navigation className="h-5 w-5" /></span>
              </div>
              {activeTrip && <div className="mt-3"><Progress value={((trip.currentStopIndex + 1) / route.stops.length) * 100} tone={atFinal ? 'brand' : 'amber'} /><div className="mt-1.5 text-[10.5px] text-muted">Stop {trip.currentStopIndex + 1} of {route.stops.length} · simulated clock {clock12(trip.simTime)}</div></div>}
            </div>
            <div className="p-4 sm:p-5">
              <BusMap route={route} stopIndex={trip.currentStopIndex} busId={bus.id} height="h-[230px]" etaMin={activeTrip && !atFinal ? bus.etaMin : 0} lastUpdate={bus.lastGpsUpdate} showLabels={false} />
              {tripAtt.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {([['Expected', tripAtt.filter((a) => a.status === 'EXPECTED').length, 'amber'], ['On bus', tripAtt.filter((a) => a.status === 'BOARDED').length, 'blue'], ['Dropped', tripAtt.filter((a) => a.status === 'DROPPED').length, 'green'], ['Not boarded', tripAtt.filter((a) => a.status === 'NOT_BOARDED').length, 'red'], ['Excused', tripAtt.filter((a) => a.status === 'EXCUSED').length, 'gray']] as const).map(([label, n, tone]) => (
                    <div key={label} className="rounded-xl border border-line bg-elevated px-2 py-2.5 text-center"><div className={cn('font-display text-[20px] font-extrabold leading-none', tone === 'amber' && 'text-amber-600 dark:text-amber-300', tone === 'blue' && 'text-sky-600 dark:text-sky-300', tone === 'green' && 'text-brand-700 dark:text-brand-300', tone === 'red' && 'text-rose-600 dark:text-rose-300')}>{n}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</div></div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">{atFinal ? 'Drop-off verification' : `Students at ${currentStop?.name}`}</h3><p className="mt-0.5 text-xs text-muted">{atFinal ? `${pendingDrop} student${pendingDrop === 1 ? '' : 's'} on board must be scanned as dropped before the trip can end.` : here.length === 0 ? 'No student is waiting to board at this stop.' : `${here.length} student${here.length === 1 ? '' : 's'} yet to board. Scan before the window closes at ${clock12(currentStop.windowClose)}.`}</p></div><Button size="sm" onClick={() => navigate('/app/driver/scan')}><QrCode className="h-3.5 w-3.5" />Open scanner</Button></div>
            {atFinal ? (
              <div className="mt-4 space-y-2">{boarded.map((s) => <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-elevated p-2.5"><Avatar name={s.name} src={s.photo} size="md" /><div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold text-ink">{s.name}</div><div className="text-[11px] text-muted">{s.id} · {s.className} · boarded {clock12(attFor(s.id)?.boardTime ?? '')}</div></div><StatusPill status="BOARDED" /></div>)}{boarded.length === 0 && <div className="rounded-xl border border-brand-200/70 bg-brand-50/60 p-3.5 text-[12.5px] text-brand-800 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200">All boarded students have been dropped off and verified.</div>}</div>
            ) : (
              <div className="mt-4 space-y-2">{here.map((s) => <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-elevated p-2.5"><Avatar name={s.name} src={s.photo} size="md" /><div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold text-ink">{s.name}</div><div className="text-[11px] text-muted">{s.id} · {s.className} · expected {clock12(currentStop.time)}</div></div><StatusPill status="EXPECTED" /></div>)}{here.length === 0 && <div className="rounded-xl border border-line bg-elevated p-3.5 text-[12.5px] text-muted">Everyone expected here has been scanned or excused. You can depart to the next stop.</div>}</div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="!p-4 sm:!p-5">
            <h3 className="font-display text-[15px] font-bold">Trip controls</h3>
            {activeTrip ? (
              <div className="mt-3 space-y-2.5">
                {!atFinal ? (
                  <Button className="h-12 w-full text-[14px]" loading={busy} onClick={depart}><ArrowRight className="h-4 w-4" />Depart to {nextStop?.name}</Button>
                ) : (
                  <Button className="h-12 w-full text-[14px]" variant={pendingDrop > 0 ? 'secondary' : 'primary'} onClick={() => setConfirmEnd(true)}><Flag className="h-4 w-4" />End trip</Button>
                )}
                <Button variant="secondary" className="h-11 w-full" onClick={() => navigate('/app/driver/scan')}><ScanLine className="h-4 w-4" />Scan student ID cards</Button>
                <Callout tone="blue" title="How the pickup window works"><span>When you depart a pickup stop, any student still marked EXPECTED is marked NOT BOARDED. Their parent receives an alert, the class teacher is notified, and the admin transport dashboard updates. Do not wait past the window for students who have reported a planned absence.</span></Callout>
                {!atFinal && <p className="text-[11px] leading-relaxed text-muted">Departing closes the {currentStop.name} window at {clock12(currentStop.windowClose)} and notifies parents of students waiting at {nextStop?.name} that the bus is approaching.</p>}
                {atFinal && pendingDrop > 0 && <p className="text-[11.5px] leading-relaxed text-amber-700 dark:text-amber-300">{pendingDrop} student{pendingDrop > 1 ? 's are' : ' is'} still on board. Scan each drop-off before ending the trip.</p>}
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-[12.5px] leading-relaxed text-muted">The previous trip is closed. Start the next scheduled trip on {bus.id} to begin pickup. The trip starts at {clock12(route.stops[0].time)} at {route.stops[0].name}.</p>
                <Button className="h-12 w-full" onClick={start}><Play className="h-4 w-4" />Start trip</Button>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="font-display text-[15px] font-bold">Route sheet</h3>
            <div className="mt-3 space-y-2">
              {route.stops.map((s, i) => {
                const passed = i < trip.currentStopIndex;
                const current = i === trip.currentStopIndex;
                return (
                  <div key={s.id} className={cn('flex items-center gap-3 rounded-xl border px-3 py-2.5', current && activeTrip ? 'border-amber-300 bg-amber-50/70 dark:border-amber-500/25 dark:bg-amber-500/10' : 'border-line')}>
                    <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-extrabold', passed ? 'bg-brand-600 text-white' : current ? 'bg-amber-500 text-white' : 'bg-elevated text-muted ring-1 ring-line')}>{passed ? <CheckCircle2 className="h-3 w-3" /> : i + 1}</span>
                    <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{s.name}</div><div className="text-[10.5px] text-muted">{s.kind === 'pickup' ? 'Pickup' : s.kind === 'drop' ? 'Drop-off' : 'Pickup & drop'} · {clock12(s.time)}–{clock12(s.windowClose)}</div></div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-elevated px-3 py-2.5 text-[11.5px] text-muted"><span><Users className="mr-1.5 inline h-3.5 w-3.5" />{roster.length} on roster</span><span>{boarded.length + dropped.length} scanned · {absent.length} absent · {excused.length} excused</span></div>
          </Card>

          {absent.length > 0 && (
            <Card className="!border-rose-200 dark:!border-rose-500/25">
              <h3 className="flex items-center gap-2 font-display text-[14px] font-bold text-rose-800 dark:text-rose-200"><AlertTriangle className="h-4 w-4" />Not boarded · alerts raised</h3>
              <div className="mt-3 space-y-2">{absent.map((s) => { const a = attFor(s.id); return <div key={s.id} className="flex items-start gap-2.5 rounded-xl border border-rose-200/70 bg-rose-50/60 p-2.5 dark:border-rose-500/20 dark:bg-rose-500/10"><Avatar name={s.name} src={s.photo} size="sm" /><div className="min-w-0 flex-1"><div className="text-[12px] font-semibold text-ink">{s.name} · {s.className}</div><div className="mt-0.5 text-[10.5px] leading-relaxed text-muted">Missed pickup at {route.stops[a?.stopIndex ?? 0]?.name} ({clock12(route.stops[a?.stopIndex ?? 0]?.time ?? '')}). Parent and class teacher alerted. Only the transport coordinator can authorise late boarding.</div></div></div>; })}</div>
            </Card>
          )}
        </div>
      </div>

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title="End today's trip?" description={`${trip.id} · ${bus.id} · ${route.shortName}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setConfirmEnd(false)}>Not yet</Button><Button onClick={end} disabled={pendingDrop > 0}><Flag className="h-4 w-4" />End trip</Button></>}
      >
        <div className="space-y-3 text-[13px] leading-relaxed text-muted">
          <p>All {roster.length} students on the roster are accounted for:</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-elevated p-3"><div className="font-display text-[20px] font-extrabold text-ink">{dropped.length}</div><div className="text-[11px] text-muted">Dropped &amp; verified</div></div>
            <div className="rounded-xl border border-line bg-elevated p-3"><div className="font-display text-[20px] font-extrabold text-ink">{absent.length + excused.length}</div><div className="text-[11px] text-muted">Absent / excused</div></div>
          </div>
          {pendingDrop > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] font-medium text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">{pendingDrop} student{pendingDrop > 1 ? 's are' : ' is'} still marked BOARDED. Complete their drop-off scans first.</div>}
          <p>Ending the trip closes the trip sheet, sets {bus.id} to idle and adds 18 km to the odometer.</p>
        </div>
      </Modal>
    </div>
  );
}

/* -------------------------------- QR Scanner ------------------------------- */
type ScannerHandle = { stop: () => Promise<void>; clear: () => void };

export function DriverScanPage() {
  const { user, store, bus, route, trip, roster, attFor, activeTrip } = useDriver();
  const schoolCode = (store.schools.find((c) => c.id === user.tenantId)?.code ?? user.tenantId).toUpperCase();
  const [mode, setMode] = useState<'BOARD' | 'DROP'>('BOARD');
  const [offline, setOffline] = useState(false);
  const [manual, setManual] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const scannerRef = useRef<ScannerHandle | null>(null);
  const modeRef = useRef(mode);
  const offlineRef = useRef(offline);
  const scanTokenRef = useRef(0);
  modeRef.current = mode;
  offlineRef.current = offline;

  const stopCamera = useCallback(async () => {
    scanTokenRef.current += 1;
    const s = scannerRef.current;
    scannerRef.current = null;
    if (s) { try { await s.stop(); } catch { /* camera already stopped */ } try { s.clear(); } catch { /* ignore */ } }
    setCameraOn(false);
  }, []);

  useEffect(() => () => { const s = scannerRef.current; scannerRef.current = null; if (s) { s.stop().catch(() => undefined); } }, []);
  useEffect(() => { void stopCamera(); setCameraError(''); }, [mode, stopCamera]);

  const processScan = useCallback((raw: string, scanMode: 'BOARD' | 'DROP', isOffline: boolean) => {
    const res = store.scanStudent(raw, scanMode, isOffline);
    setResult(res);
    return res;
  }, [store]);

  const startCamera = async () => {
    if (!activeTrip) { setCameraError('Start the trip before scanning. Use the trip page to begin.'); return; }
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) { setCameraError('This browser or device does not expose a camera here. Use manual ID entry or tap a demo card below.'); return; }
    setCameraBusy(true);
    setResult(null);
    try {
      const mod = await import('html5-qrcode');
      const scanner = new mod.Html5Qrcode('driver-qr-reader') as unknown as ScannerHandle & { start: (camera: unknown, config: unknown, onSuccess: (text: string) => void, onError: () => void) => Promise<void> };
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 210, height: 210 }, aspectRatio: 1 },
        (decoded) => {
          const text = decoded.trim();
          if (!text || scannerRef.current !== scanner) return;
          const s = scannerRef.current;
          scannerRef.current = null;
          s.stop().catch(() => undefined);
          setCameraOn(false);
          processScan(text, modeRef.current, offlineRef.current);
        },
        () => undefined,
      );
      setCameraOn(true);
    } catch (err) {
      scannerRef.current = null;
      setCameraOn(false);
      const msg = err instanceof Error ? err.message : '';
      setCameraError(msg && /permission|denied|notallowed/i.test(msg) ? 'Camera permission was blocked. Allow camera access in the browser, or use manual ID entry below.' : 'Camera could not start on this device. Manual ID entry and demo cards still work fully.');
    } finally {
      setCameraBusy(false);
    }
  };

  const submitManual = () => {
    if (!manual.trim()) return;
    const res = processScan(manual.trim(), mode, offline);
    if (res.ok) setManual('');
  };

  const simulateCard = (student: Student, targetMode: 'BOARD' | 'DROP' = mode) => {
    void stopCamera();
    processScan(idCardPayload(schoolCode, student), targetMode, offline);
  };

  const reset = () => { setResult(null); setManual(''); };

  if (!bus || !route) return <NoBusAssigned />;
  const currentStop = route.stops[trip?.currentStopIndex ?? 0];
  const boardHere = roster.filter((s) => (s.stopIndex ?? 0) === (trip?.currentStopIndex ?? -1) && ['EXPECTED', 'NOT_BOARDED', 'EXCUSED', 'BOARDED'].includes(attFor(s.id)?.status ?? 'EXPECTED'));
  const dropHere = roster.filter((s) => ['BOARDED', 'DROPPED'].includes(attFor(s.id)?.status ?? ''));
  const candidates = mode === 'BOARD' ? (boardHere.length ? boardHere : roster) : (dropHere.length ? dropHere : roster);
  const otherBusStudent = store.students.find((s) => s.tenantId === user.tenantId && !s.busId);
  const tripScans = store.scans.filter((s) => s.tenantId === user.tenantId && s.tripId === trip?.id).slice(0, 8);
  const finalStop = route.stops[route.stops.length - 1];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Driver console · smart attendance" title="QR ID Scanner" subtitle="Scan the student's digital ID card to verify identity and record boarding or drop-off. Every scan is checked against today's bus, route, stop and pickup window." actions={<Badge tone="gray">Driver {user.name} · {bus.id}</Badge>} />

      {!activeTrip && (
        <div className="mb-4 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" /><div><div className="text-[13px] font-bold text-amber-900 dark:text-amber-100">No active trip on {bus.id}</div><p className="mt-0.5 text-[12px] leading-relaxed text-amber-800/85 dark:text-amber-100/70">You can try the scanner below, but every scan will be rejected until the trip is started.</p></div></div><Button size="sm" onClick={() => { const r = store.startTrip(); store.toast(r.ok ? 'Trip started' : 'Could not start trip', r.ok ? 'success' : 'error', r.message); }}><Play className="h-3.5 w-3.5" />Start trip</Button></div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Card padded={false} className="min-w-0 overflow-hidden">
            <div className="grid grid-cols-2 gap-1 border-b border-line bg-canvas p-1.5">
              {([['BOARD', 'Boarding scan', Users], ['DROP', 'Drop-off scan', Flag]] as const).map(([m, label, Icon]) => (
                <button key={m} onClick={() => { setMode(m); setResult(null); }} className={cn('flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-bold transition', mode === m ? (m === 'BOARD' ? 'bg-brand-600 text-white shadow-sm' : 'bg-[#142B4A] text-white shadow-sm') : 'text-muted hover:text-ink')}><Icon className="h-4 w-4" />{label}</button>
              ))}
            </div>
            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">{mode === 'BOARD' ? 'Pickup stop open now' : 'Drop-off point'}</div><div className="mt-0.5 font-display text-[17px] font-extrabold text-ink">{mode === 'BOARD' ? (currentStop?.name ?? 'No trip') : finalStop.name}</div><div className="mt-0.5 text-[11.5px] text-muted">{mode === 'BOARD' ? (currentStop ? `Window closes ${clock12(currentStop.windowClose)} · trip clock ${clock12(trip?.simTime ?? '')}` : 'Start a trip first') : `${clock12(finalStop.time)}–${clock12(finalStop.windowClose)} · arrivals by QR scan only`}</div></div>
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold', activeTrip ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-ink/5 text-muted')}><span className={cn('h-1.5 w-1.5 rounded-full', activeTrip ? 'bg-brand-500' : 'bg-muted')} />{activeTrip ? 'Scanner armed' : 'Trip not active'}</span>
              </div>

              <div className="relative mt-4 overflow-hidden rounded-2xl border border-line bg-[#0A1B33]">
                <div id="driver-qr-reader" className={cn('mx-auto w-full', cameraOn ? 'min-h-[260px] [&_video]:!w-full [&_video]:!rounded-2xl [&_video]:object-cover' : 'hidden')} />
                {!cameraOn && (
                  <div className="flex flex-col items-center justify-center px-5 py-9 text-center">
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.06] text-brand-300">
                      <span className="absolute -left-1 -top-1 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-amber-400" /><span className="absolute -right-1 -top-1 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-amber-400" /><span className="absolute -bottom-1 -left-1 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-amber-400" /><span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-amber-400" />
                      <QrCode className="h-9 w-9" />
                    </div>
                    <div className="mt-4 font-display text-[15px] font-bold text-white">Scan student ID card</div>
                    <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-white/50">Point the rear camera at the QR code on the student's EduSphere ID card. The scan is automatic once the code is in frame.</p>
                    <Button className="mt-4 h-11 px-5" loading={cameraBusy} onClick={startCamera}><Camera className="h-4 w-4" />Start camera</Button>
                    <p className="mt-3 text-[10.5px] text-white/35">In this demo the camera reads any EduSphere ID payload. No real-world identity database is queried.</p>
                  </div>
                )}
                {cameraOn && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-8"><span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />Hold the QR code inside the frame…</span></div>
                )}
              </div>
              {cameraOn && (
                <Button variant="secondary" className="mt-3 w-full" onClick={() => { void stopCamera(); }}><CameraOff className="h-4 w-4" />Stop camera</Button>
              )}
              {cameraError && <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{cameraError}</span></div>}

              <div className="mt-4 rounded-2xl border border-line bg-elevated p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted"><ScanLine className="h-3.5 w-3.5" />Manual backup · camera or network unavailable</div>
                <form className="mt-2.5 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submitManual(); }}>
                  <input value={manual} onChange={(e) => setManual(e.target.value)} className="field flex-1 font-mono text-[13px]" placeholder="Enter Student ID (e.g. STU1088) or paste QR payload" aria-label="Student ID or QR payload" />
                  <Button type="submit" variant="dark" disabled={!manual.trim()}><Send className="h-3.5 w-3.5" />Verify &amp; mark</Button>
                </form>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                  <Toggle checked={offline} onChange={setOffline} label="Offline backup mode" description="Marks the record as manual (offline) and flags it for sync." />
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">Manual entry still applies every validation: wrong bus, duplicate scan, closed window and drop-off without boarding are all rejected and logged.</p>
              </div>
            </div>
          </Card>

          <Card className="!border-dashed">
            <div className="flex items-center gap-2"><span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Demo tools</span><span className="text-[12px] font-semibold text-ink">Simulate a card scan without a camera</span></div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">Tap a student to send the same EDUSPHERE QR payload that a printed ID card carries for the current stop. The full validation engine runs exactly as with the camera.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {candidates.map((s) => { const st = attFor(s.id)?.status ?? 'EXPECTED'; return (
                <button key={s.id} onClick={() => simulateCard(s)} disabled={!activeTrip} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-2.5 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50/40 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-brand-500/30 dark:hover:bg-brand-500/[0.06]">
                  <Avatar name={s.name} src={s.photo} size="sm" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-semibold text-ink">{s.name}</span><span className="block text-[10.5px] text-muted">{s.id} · {s.className} · stop {((s.stopIndex ?? 0) + 1)}</span></span>
                  <StatusPill status={st} className="!px-1.5 !py-0.5 !text-[9px]" />
                </button>
              ); })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => { void stopCamera(); const boarded = roster.find((s) => attFor(s.id)?.status === 'BOARDED') ?? roster[0]; if (boarded) processScan(idCardPayload(schoolCode, boarded), mode, offline); }} disabled={!activeTrip || !roster[0]} className="rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted transition hover:text-ink disabled:opacity-40">Test duplicate of a boarded student</button>
              <button onClick={() => { void stopCamera(); processScan(`EDUSPHERE:${schoolCode}:${roster[0]?.id ?? 'STU0000'}:revoked-token`, mode, offline); }} disabled={!activeTrip} className="rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted transition hover:text-ink disabled:opacity-40">Test tampered QR token</button>
              <button onClick={() => { void stopCamera(); processScan(otherBusStudent ? idCardPayload(schoolCode, otherBusStudent) : 'UNKNOWN-ID', mode, offline); }} disabled={!activeTrip} className="rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted transition hover:text-ink disabled:opacity-40">Test student not on this bus</button>
              <button onClick={() => { void stopCamera(); processScan(`${schoolCode}-UNKNOWN`, mode, offline); }} disabled={!activeTrip} className="rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted transition hover:text-ink disabled:opacity-40">Test unknown ID</button>
            </div>
            <div className="mt-3 rounded-xl bg-elevated px-3 py-2 font-mono text-[10px] leading-relaxed text-muted break-all">Payload format: EDUSPHERE:{schoolCode}:&lt;studentId&gt;:&lt;qrToken&gt; · e.g. {roster[0] ? idCardPayload(schoolCode, roster[0]) : '—'}</div>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card padded={false} className={cn('min-w-0 overflow-hidden border-2 transition-colors', !result ? 'border-line' : result.ok ? '!border-brand-500' : '!border-rose-400')}>
            {!result ? (
              <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-elevated text-muted ring-1 ring-line"><IdCard className="h-6 w-6" /></span>
                <h3 className="mt-3 font-display text-[16px] font-bold text-ink">Awaiting a scan</h3>
                <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-muted">The verified student's photo, class, bus allocation and boarding or drop-off confirmation will appear here.</p>
                <div className="mt-4 grid w-full max-w-xs gap-1.5 text-left text-[11.5px] text-muted">
                  {['ID card signature & school code', 'Student assigned to this bus', 'Correct stop and open pickup window', 'No duplicate scan for this trip'].map((t) => <div key={t} className="flex items-center gap-2 rounded-lg bg-elevated px-3 py-1.5"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" />{t}</div>)}
                </div>
              </div>
            ) : (
              <div>
                <div className={cn('px-5 py-4 text-white', result.ok ? 'bg-brand-600' : 'bg-rose-600')}>
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">{result.ok ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}</span>
                    <div className="min-w-0 flex-1"><div className="font-display text-[17px] font-extrabold leading-tight">{result.title}</div><div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-white/65">Code · {result.code}</div></div>
                    <button onClick={reset} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-white/70 hover:bg-white/10 hover:text-white">Dismiss</button>
                  </div>
                </div>
                <div className="p-4 sm:p-5">
                  {result.student ? (
                    <div className={cn('flex gap-4 rounded-2xl border p-4', result.ok ? 'border-brand-200/70 bg-brand-50/50 dark:border-brand-500/20 dark:bg-brand-500/[0.07]' : 'border-rose-200/70 bg-rose-50/50 dark:border-rose-500/20 dark:bg-rose-500/[0.08]')}>
                      <div className="relative shrink-0"><Avatar name={result.student.name} src={result.student.photo} size="2xl" className="!rounded-2xl ring-2 ring-white dark:ring-white/10" /><span className={cn('absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white ring-2 ring-surface', result.ok ? 'bg-brand-600' : 'bg-rose-600')}>{result.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}</span></div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Student verified</div>
                        <div className="mt-0.5 font-display text-[19px] font-extrabold leading-tight text-ink">{result.student.name}</div>
                        <div className="mt-0.5 font-mono text-[11.5px] text-muted">{result.student.id} · {result.student.rollNo}</div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11.5px]">
                          <div className="rounded-lg bg-surface/80 px-2.5 py-2 ring-1 ring-line"><div className="text-[9px] font-bold uppercase tracking-wider text-muted">Class</div><div className="mt-0.5 font-semibold text-ink">{result.student.className} · {result.student.department}</div></div>
                          <div className="rounded-lg bg-surface/80 px-2.5 py-2 ring-1 ring-line"><div className="text-[9px] font-bold uppercase tracking-wider text-muted">Assigned bus</div><div className="mt-0.5 font-semibold text-ink">{result.student.busId ?? 'None'}{result.student.busId === bus.id ? ' ✓' : ' ✕'}</div></div>
                          <div className="rounded-lg bg-surface/80 px-2.5 py-2 ring-1 ring-line"><div className="text-[9px] font-bold uppercase tracking-wider text-muted">Pickup stop</div><div className="mt-0.5 font-semibold text-ink">{route.stops[result.student.stopIndex ?? 0]?.name ?? '—'}</div></div>
                          <div className="rounded-lg bg-surface/80 px-2.5 py-2 ring-1 ring-line"><div className="text-[9px] font-bold uppercase tracking-wider text-muted">Parent on record</div><div className="mt-0.5 truncate font-semibold text-ink">{result.student.parentName}</div></div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/60 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><ShieldCheck className="h-5 w-5" /></span>
                      <div className="text-[12.5px] leading-relaxed text-muted">No student identity could be verified from this card. No attendance record was changed. The rejected attempt is stored in the scan history with driver and vehicle details.</div>
                    </div>
                  )}
                  <div className={cn('mt-4 rounded-2xl border px-4 py-3.5', result.ok ? 'border-brand-200 bg-brand-50/70 dark:border-brand-500/25 dark:bg-brand-500/10' : 'border-rose-200 bg-rose-50/70 dark:border-rose-500/25 dark:bg-rose-500/10')}>
                    <div className="text-[12.5px] font-semibold leading-relaxed text-ink">{result.message}</div>
                    {result.ok && result.attendance && (
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                        <span>Status: <span className="font-bold text-ink">{result.attendance.status}</span></span>
                        {result.attendance.boardTime && <span>Boarded: <span className="font-semibold text-ink">{clock12(result.attendance.boardTime)}</span> ({result.attendance.boardMethod})</span>}
                        {result.attendance.dropTime && <span>Dropped: <span className="font-semibold text-ink">{clock12(result.attendance.dropTime)}</span> ({result.attendance.dropMethod})</span>}
                        <span>Driver: <span className="font-semibold text-ink">{user.name}</span> · {bus.id}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <Button variant="secondary" onClick={reset}><QrCode className="h-4 w-4" />Scan next student</Button>
                    {result.ok && result.student && <Button onClick={() => simulateCard(result.student!, result.action === 'boarded' ? 'BOARD' : 'DROP')} disabled={result.action === 'dropped' && mode === 'BOARD'}><RefreshCw className="h-4 w-4" />Test duplicate scan</Button>}
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-muted">Parent notification status: {result.ok ? 'in-app and push notification created for the registered parent (push delivery simulated).' : 'no parent notification sent for a rejected scan.'} Scan recorded in history with driver ID {user.id} and vehicle {bus.id}.</p>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Recent scans on this trip</h3><span className="text-[11px] text-muted">{trip?.id ?? '—'}</span></div>
            <div className="mt-3 space-y-2">
              {tripScans.map((s) => (
                <div key={s.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5">
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', s.result === 'success' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300')}>{s.result === 'success' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}</span>
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{s.studentName} <span className="font-normal text-muted">· {s.studentId}</span></div><div className="truncate text-[10.5px] text-muted">{s.mode === 'BOARD' ? 'Boarding' : 'Drop-off'} · {s.message}</div></div>
                  <span className="shrink-0 font-mono text-[10.5px] text-muted">{s.at.slice(0, 5)}</span>
                </div>
              ))}
              {tripScans.length === 0 && <EmptyState icon={History} title="No scans yet" description="Scan results for this trip will appear here." className="!py-8" />}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ My Students ------------------------------- */
export function DriverStudentsPage() {
  const navigate = useNavigate();
  const { bus, route, roster, attFor, trip } = useDriver();
  const [query, setQuery] = useState('');
  const [stop, setStop] = useState('all');
  const [status, setStatus] = useState('all');
  if (!bus || !route) return <NoBusAssigned />;
  const shown = roster.filter((s) => {
    const a = attFor(s.id); const st = a?.status ?? 'EXPECTED';
    const q = query.trim().toLowerCase();
    return (!q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.className.toLowerCase().includes(q)) && (stop === 'all' || String(s.stopIndex ?? 0) === stop) && (status === 'all' || st === status);
  });
  const statuses = ['EXPECTED', 'BOARDED', 'DROPPED', 'NOT_BOARDED', 'EXCUSED'];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Driver console · roster" title="My Students" subtitle={`${roster.length} students assigned to ${bus.id} · ${route.shortName} (${route.name}). Tap call to reach the parent or guardian after verifying identity.`} actions={<Button onClick={() => navigate('/app/driver/scan')}><QrCode className="h-4 w-4" />Open scanner</Button>} />
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 lg:flex-row lg:items-center">
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, ID or class…" className="flex-1" />
          <div className="flex gap-2">
            <Select value={stop} onChange={(e) => setStop(e.target.value)} className="!w-auto min-w-[150px]"><option value="all">All stops</option>{route.stops.filter((s) => s.kind !== 'drop').map((s, i) => <option key={s.id} value={String(i)}>{s.name}</option>)}</Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="!w-auto min-w-[140px]"><option value="all">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</Select>
          </div>
        </div>
        <div className="divide-y divide-line">
          {shown.map((s) => {
            const a = attFor(s.id); const st = a?.status ?? 'EXPECTED';
            const idx = s.stopIndex ?? 0;
            return (
              <div key={s.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={s.name} src={s.photo} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><span className="truncate text-[14px] font-bold text-ink">{s.name}</span><Badge tone="gray">{s.className}</Badge><StatusPill status={st} /></div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-muted">{s.id} · {s.rollNo}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-muted"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{route.stops[idx]?.name} · {clock12(route.stops[idx]?.time ?? '')}</span>{a?.boardTime && <span className="inline-flex items-center gap-1 text-brand-700 dark:text-brand-300"><CheckCircle2 className="h-3 w-3" />Boarded {clock12(a.boardTime)} · {a.boardMethod}</span>}{a?.dropTime && <span>Dropped {clock12(a.dropTime)}</span>}</div>
                    {st === 'EXCUSED' && <div className="mt-1 text-[11px] text-violet-700 dark:text-violet-300">Planned absence: {a?.absenceReason}</div>}
                    {st === 'NOT_BOARDED' && <div className="mt-1 text-[11px] text-rose-600 dark:text-rose-300">Did not scan before {clock12(route.stops[idx]?.windowClose ?? '')} · parent and class teacher alerted</div>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 sm:flex-col sm:items-stretch">
                  <a href={`tel:${s.parentPhone.replace(/\s+/g, '')}`} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-semibold text-ink transition hover:bg-canvas"><Phone className="h-3.5 w-3.5" />{s.parentName.split(' ')[0]} · {s.parentPhone}</a>
                  {trip?.status === 'active' && st === 'EXPECTED' && <Button size="sm" onClick={() => navigate('/app/driver/scan')}>Scan now</Button>}
                </div>
              </div>
            );
          })}
          {shown.length === 0 && <EmptyState icon={Users} title="No students match these filters" description="Clear the search or filters to see the full roster." action={<Button variant="secondary" onClick={() => { setQuery(''); setStop('all'); setStatus('all'); }}>Clear filters</Button>} />}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------ Trip History ------------------------------- */
export function DriverHistoryPage() {
  const { user, store, trip, roster, attFor } = useDriver();
  const [tab, setTab] = useState<'trips' | 'scans'>('trips');
  const [scanFilter, setScanFilter] = useState('all');
  const myTrips = store.trips.filter((t) => t.tenantId === user.tenantId && t.busId === 'BUS-04');
  const currentRows = myTrips.map((t) => {
    const att = store.attendance.filter((a) => a.tripId === t.id);
    return { id: t.id, date: t.date, busId: t.busId, routeId: t.routeId, driver: user.name, boarded: att.filter((a) => ['BOARDED', 'DROPPED'].includes(a.status)).length, expected: att.length || roster.length, absent: att.filter((a) => a.status === 'NOT_BOARDED').length, startedAt: t.startedAt ?? '—', endedAt: t.endedAt ?? '—', status: t.status === 'active' ? 'Active' : t.status === 'completed' ? 'Completed' : 'Scheduled' };
  });
  const past = store.pastTrips.filter((t) => t.tenantId === user.tenantId && t.busId === 'BUS-04');
  const rows = [...currentRows, ...past] as { id: string; date: string; busId: string; routeId: string; driver: string; boarded: number; expected: number; absent: number; startedAt: string; endedAt: string; status: string }[];
  const scans = store.scans.filter((s) => s.tenantId === user.tenantId && s.driverId === user.id && (scanFilter === 'all' || (scanFilter === 'rejected' ? s.result === 'rejected' : scanFilter === s.mode)));
  const active = store.trips.find((t) => t.tenantId === user.tenantId && t.status === 'active') ?? trip;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Driver console · history" title="Trip History" subtitle="Completed and active trips on BUS-04 with boarding totals, plus your complete scan log. Each entry records the driver and vehicle." actions={<Badge tone="gray">Driver {user.name} · {myTrips.length + past.length} trips</Badge>} />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { l: 'Trips on record', v: myTrips.length + past.length },
          { l: 'Trips completed', v: rows.filter((r) => r.status === 'Completed').length },
          { l: 'Successful scans', v: store.scans.filter((s) => s.tenantId === user.tenantId && s.driverId === user.id && s.result === 'success').length },
          { l: 'Rejected scans', v: store.scans.filter((s) => s.tenantId === user.tenantId && s.driverId === user.id && s.result === 'rejected').length },
        ].map((k) => <div key={k.l} className="card !p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">{k.l}</div><div className="mt-1 font-display text-[24px] font-extrabold">{k.v}</div></div>)}
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
          <div className="flex gap-1 rounded-xl bg-canvas p-1">{([['trips', 'Trips'], ['scans', 'Scan log']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cn('rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
          {tab === 'scans' && <div className="flex flex-wrap gap-1.5">{([['all', 'All'], ['BOARD', 'Boarding'], ['DROP', 'Drop-off'], ['rejected', 'Rejected']] as const).map(([k, l]) => <button key={k} onClick={() => setScanFilter(k)} className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold transition', scanFilter === k ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:text-ink')}>{l}</button>)}</div>}
        </div>
        {tab === 'trips' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[12.5px]">
              <thead><tr className="border-b border-line text-[10.5px] uppercase tracking-wider text-muted"><th className="px-4 py-3 font-semibold">Trip</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Route</th><th className="px-4 py-3 font-semibold">Boarded</th><th className="px-4 py-3 font-semibold">Absent</th><th className="px-4 py-3 font-semibold">Started</th><th className="px-4 py-3 font-semibold">Ended</th><th className="px-4 py-3 font-semibold">Status</th></tr></thead>
              <tbody className="divide-y divide-line">{rows.map((t) => <tr key={t.id} className="hover:bg-elevated/60"><td className="px-4 py-3 font-mono text-[11.5px] font-semibold text-ink">{t.id}</td><td className="px-4 py-3 text-muted">{fmtDate(t.date)}</td><td className="px-4 py-3">{t.routeId.replace('R', 'Route ')} · {t.busId}</td><td className="px-4 py-3 font-semibold text-ink">{t.boarded} / {t.expected}</td><td className="px-4 py-3"><span className={cn(t.absent > 0 ? 'font-semibold text-rose-600 dark:text-rose-300' : 'text-muted')}>{t.absent}</span></td><td className="px-4 py-3 font-mono text-[11px] text-muted">{String(t.startedAt).slice(0, 5)}</td><td className="px-4 py-3 font-mono text-[11px] text-muted">{String(t.endedAt).slice(0, 5)}</td><td className="px-4 py-3"><StatusPill status={t.status} /></td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {scans.map((s) => (
              <div key={s.id} className="flex items-start gap-3 px-4 py-3">
                <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', s.result === 'success' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300')}>{s.result === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[12.5px] font-semibold text-ink">{s.studentName} <span className="font-mono text-[11px] font-normal text-muted">· {s.studentId}</span></span><Badge tone={s.mode === 'BOARD' ? 'green' : 'blue'}>{s.mode === 'BOARD' ? 'Boarding' : 'Drop-off'}</Badge><Badge tone={s.result === 'success' ? 'green' : 'red'}>{s.result}</Badge></div><div className="mt-0.5 text-[12px] leading-relaxed text-muted">{s.message}</div><div className="mt-1 font-mono text-[10.5px] text-muted">{s.tripId} · {s.busId} · {s.at} · driver {s.driverId}</div></div>
              </div>
            ))}
            {scans.length === 0 && <EmptyState icon={History} title="No scans match this filter" description="Try a different scan filter." />}
          </div>
        )}
      </Card>
      {active && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
          <div className="text-[12.5px] text-muted">Current trip <span className="font-mono font-semibold text-ink">{active.id}</span> · {active.status === 'active' ? `at ${route_stop_label(store, active.routeId, active.currentStopIndex)}` : 'completed'} · {roster.filter((s) => ['BOARDED', 'DROPPED'].includes(attFor(s.id)?.status ?? '')).length} of {roster.length} boarded</div>
          <Button size="sm" variant="secondary" onClick={() => useERP.getState().toast('Use the Trips tab', 'info', 'Trip-level details for the active trip are on the Active Trip page.')}>Trip details</Button>
        </div>
      )}
    </div>
  );
}

function route_stop_label(store: ReturnType<typeof useERP.getState>, routeId: string, idx: number) {
  return store.routes.find((r) => r.id === routeId)?.stops[idx]?.name ?? '—';
}

/* ------------------------------ SOS & Breakdown ---------------------------- */
interface EmergencyAlert { id: string; type: string; note: string; location: string; time: string; status: string; }

export function DriverSosPage() {
  const { user, store, bus, route, trip, roster, attFor } = useDriver();
  const [type, setType] = useState('Medical emergency');
  const [note, setNote] = useState('');
  const [location, setLocation] = useState('');
  const [dialog, setDialog] = useState<'sos' | 'breakdown' | null>(null);
  const [error, setError] = useState('');
  if (!bus || !route) return <NoBusAssigned />;
  const alerts = (store.generic.emergencyAlerts ?? []).filter((a) => a.tenantId === user.tenantId) as unknown as EmergencyAlert[];
  const onBoard = roster.filter((s) => attFor(s.id)?.status === 'BOARDED').length;

  const openDialog = (kind: 'sos' | 'breakdown') => {
    setType(kind === 'sos' ? 'Medical emergency' : 'Vehicle breakdown');
    setNote(''); setLocation(''); setError(''); setDialog(kind);
  };

  const send = () => {
    if (!note.trim()) { setError('Add a short note so the transport office knows what help is needed.'); return; }
    if (!location.trim()) { setError('Tell the office where the bus is stopped.'); return; }
    const stamp = new Date().toISOString();
    const label = type;
    store.addGeneric('emergencyAlerts', { type: label, note: note.trim(), location: location.trim(), reportedBy: user.name, time: stamp, status: 'Open', busId: bus.id, tripId: trip?.id ?? '—' });
    store.sendNotification({
      tenantId: user.tenantId, recipientRole: 'admin', title: `${dialog === 'sos' ? 'SOS' : 'Breakdown'} · ${bus.id} · ${label}`,
      message: `${user.name} (driver, ${bus.id}, ${route.shortName}) reported ${label.toLowerCase()} at ${location.trim()}. Note: ${note.trim()}. ${onBoard} student(s) on board. Trip ${trip?.id ?? '—'}.`,
      category: 'emergency', severity: 'critical', channels: ['inapp', 'push', 'sms'], link: '/app/admin/transport', dedupeKey: `sos:${stamp}`, meta: { busId: bus.id, type: label },
    });
    store.sendNotification({
      tenantId: user.tenantId, recipientRole: 'parent', title: `Bus update: ${bus.id} · ${label}`,
      message: `The transport office has been alerted about a ${label.toLowerCase()} on ${bus.id} near ${location.trim()}. Your child's safety is being attended to. The school will share an update shortly.`,
      category: 'emergency', severity: 'critical', channels: ['inapp', 'push', 'sms'], link: '/app/parent/transport', dedupeKey: `sos-parent:${stamp}`, meta: { busId: bus.id },
    });
    store.toast(dialog === 'sos' ? 'SOS alert sent' : 'Breakdown reported', 'error', `The transport coordinator, school admin and parents of students on ${bus.id} were notified (simulated delivery).`);
    setDialog(null);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Driver console · safety" title="SOS & Breakdown" subtitle="Raise an emergency or report a vehicle breakdown. In this demo, alerts are delivered in-app to the admin transport desk and to parents; SMS and push delivery are simulated." />
      <div className="grid gap-4 sm:grid-cols-2">
        <button onClick={() => openDialog('sos')} className="group rounded-3xl border-2 border-rose-200 bg-rose-50/70 p-5 text-left transition hover:border-rose-400 hover:shadow-lift dark:border-rose-500/25 dark:bg-rose-500/10 dark:hover:border-rose-400/50">
          <div className="flex items-center justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-lg shadow-rose-900/20 transition group-hover:scale-105"><Siren className="h-6 w-6" /></span><Badge tone="red">Emergency</Badge></div>
          <div className="mt-4 font-display text-[19px] font-extrabold text-rose-900 dark:text-rose-100">Emergency SOS</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-rose-900/70 dark:text-rose-100/65">Medical emergency, accident, route blocked or safety concern. Sends a critical alert to the transport coordinator and school admin, and notifies parents.</p>
          <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold text-rose-700 dark:text-rose-200">Raise SOS <ArrowRight className="h-3.5 w-3.5" /></span>
        </button>
        <button onClick={() => openDialog('breakdown')} className="group rounded-3xl border border-line bg-surface p-5 text-left transition hover:border-amber-300 hover:shadow-lift dark:hover:border-amber-500/30">
          <div className="flex items-center justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 transition group-hover:scale-105 dark:bg-amber-500/15 dark:text-amber-300"><Wrench className="h-6 w-6" /></span><Badge tone="amber">Vehicle</Badge></div>
          <div className="mt-4 font-display text-[19px] font-extrabold text-ink">Report a breakdown</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">Engine trouble, puncture, brake issue or any fault that stops the vehicle. The workshop and admin desk are alerted and a replacement vehicle can be arranged.</p>
          <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold text-amber-700 dark:text-amber-300">Report breakdown <ArrowRight className="h-3.5 w-3.5" /></span>
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="card !p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Bus on duty</div><div className="mt-1 font-display text-[20px] font-extrabold">{bus.id}</div><div className="mt-0.5 text-[11.5px] text-muted">{bus.regNo} · {route.shortName}</div></div>
        <div className="card !p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Students on board now</div><div className="mt-1 font-display text-[20px] font-extrabold">{onBoard}</div><div className="mt-0.5 text-[11.5px] text-muted">of {roster.length} on the roster</div></div>
        <div className="card !p-4"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Transport coordinator</div><div className="mt-1 font-display text-[16px] font-extrabold">Srinivas Rao</div><a href="tel:+919849011220" className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300"><Phone className="h-3 w-3" />+91 98490 11220</a></div>
      </div>

      <Card padded={false} className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5"><div><h3 className="font-display text-[15px] font-bold">Alert history</h3><p className="mt-0.5 text-[11.5px] text-muted">Emergency and breakdown reports raised from this account</p></div><Badge tone="gray">{alerts.length}</Badge></div>
        {alerts.length === 0 ? <EmptyState icon={ShieldCheck} title="No alerts raised" description="If something goes wrong on the route, raise an alert here. All clear so far." className="!py-10" /> : (
          <div className="divide-y divide-line">{alerts.map((a) => <div key={a.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-ink">{a.type}</span><StatusPill status={a.status} /><Badge tone="gray">{fmtDate(a.time, { day: '2-digit', month: 'short' })}, {new Date(a.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Badge></div><div className="mt-1 flex items-center gap-1.5 text-[12px] text-muted"><MapPin className="h-3.5 w-3.5" />{a.location}</div><p className="mt-1 text-[12.5px] leading-relaxed text-ink/75">{a.note}</p></div>{a.status === 'Open' && <Button size="sm" variant="secondary" className="shrink-0" onClick={() => { store.updateGeneric('emergencyAlerts', a.id, { status: 'Resolved' }); store.toast('Alert marked resolved', 'success', 'The transport coordinator and admin desk can see this alert is closed.'); }}>Mark resolved</Button>}</div>)}</div>
        )}
        <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] leading-relaxed text-muted sm:px-5">Demo note: no real emergency service, SMS gateway or FCM push is connected. Do not rely on this application for real emergencies yet.</div>
      </Card>

      <Modal open={dialog !== null} onClose={() => setDialog(null)} title={dialog === 'sos' ? 'Raise emergency SOS' : 'Report vehicle breakdown'} description={`${bus.id} · ${bus.regNo} · ${route.shortName} · ${onBoard} student(s) on board`} size="md"
        footer={<><Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button><Button variant={dialog === 'sos' ? 'danger' : 'amber'} onClick={send}><Siren className="h-4 w-4" />{dialog === 'sos' ? 'Send SOS alert' : 'Send breakdown report'}</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div><label className="label">Type</label><Select value={type} onChange={(e) => setType(e.target.value)}>{(dialog === 'sos' ? ['Medical emergency', 'Road accident', 'Route blocked / protest', 'Safety threat on bus', 'Other emergency'] : ['Vehicle breakdown', 'Puncture', 'Engine overheating', 'Brake problem', 'Electrical fault', 'Other fault']).map((t) => <option key={t}>{t}</option>)}</Select></div>
          <div><label className="label">Where is the bus now?</label><input className="field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Warangal Bypass, near the petrol pump" /></div>
          <div><label className="label">What happened?</label><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Briefly describe the situation and what help is needed." /></div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">This sends an in-app critical alert to the school admin transport desk, notifies parents of students on the bus, and records the alert in the emergency register. Push and SMS are simulated in the demo.</div>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------ Driver Profile ----------------------------- */
export function DriverProfilePage() {
  const { user, store, bus, route, roster } = useDriver();
  const updateProfile = useAuth((s) => s.updateProfile);
  const [phone, setPhone] = useState(user.phone ?? '');
  if (!bus || !route) return <NoBusAssigned />;
  const docs = [
    { label: 'Insurance', expiry: bus.insuranceExpiry }, { label: 'Route permit', expiry: bus.permitExpiry }, { label: 'Fitness certificate', expiry: bus.fitnessExpiry },
  ];
  const daysLeft = (iso: string) => Math.ceil((toMinutes('23:59') * 0 + (new Date(iso).getTime() - Date.now())) / 86400000);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Driver console · profile" title="My Profile" subtitle="Your licence, contact and assigned vehicle details. Keep your phone number current so the transport office can reach you during a trip." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="!p-0">
          <div className="relative overflow-hidden rounded-t-[22px] bg-[#142B4A] p-5 text-white">
            <div className="dot-grid absolute inset-0 opacity-60" />
            <div className="relative flex items-center gap-4">
              <ProfilePhotoPicker name={user.name} src={user.avatar} onChange={(avatar) => updateProfile({ avatar })} size="2xl" />
              <div><div className="font-display text-[20px] font-extrabold leading-tight">{user.name}</div><div className="mt-0.5 text-[12px] text-white/60">Senior Driver · {bus.id}</div><div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-brand-200"><ShieldCheck className="h-3 w-3" />Verified driver</div></div>
            </div>
          </div>
          <div className="space-y-3 p-5">
            <div><label className="label">Phone number</label><div className="flex gap-2"><input className="field flex-1" value={phone} onChange={(e) => setPhone(e.target.value)} /><Button variant="secondary" onClick={() => { if (!phone.trim()) { store.toast('Enter a phone number', 'error'); return; } store.toast('Contact details saved', 'success', 'Your phone number was updated for this session.'); }}>Save</Button></div></div>
            <div className="grid grid-cols-2 gap-3 text-[12.5px]"><div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Employee ID</div><div className="mt-0.5 font-semibold text-ink">GFS/DRV/018</div></div><div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Licence no.</div><div className="mt-0.5 font-semibold text-ink">TS0719850004821</div></div><div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Licence valid till</div><div className="mt-0.5 font-semibold text-ink">14 Aug 2029</div></div><div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Experience</div><div className="mt-0.5 font-semibold text-ink">11 years · 9 at this school</div></div></div>
            <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Drivers can only view the roster for their assigned bus. Changes to licence, bus allocation or route are made by the school transport office and recorded in the audit trail.</div>
          </div>
        </Card>
        <div className="space-y-4">
          <Card>
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-display text-[15px] font-bold">Assigned bus</h3><p className="mt-0.5 text-xs text-muted">{route.shortName} · {route.name}</p></div><StatusPill status={bus.status === 'on_trip' ? 'On Trip' : bus.status === 'idle' ? 'Idle' : 'In Maintenance'} /></div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[['Registration', bus.regNo], ['Model', bus.model], ['Capacity', `${bus.capacity} seats`], ['Odometer', `${bus.odometer.toLocaleString('en-IN')} km`], ['Fuel level', `${bus.fuelLevel}%`], ['Students', `${roster.length} assigned`]].map(([k, v]) => <div key={k} className="rounded-xl border border-line bg-elevated p-3"><div className="text-[9.5px] font-bold uppercase tracking-wider text-muted">{k}</div><div className="mt-0.5 text-[12px] font-semibold text-ink">{v}</div></div>)}
            </div>
            <div className="mt-4"><div className="flex items-center justify-between text-[11.5px]"><span className="flex items-center gap-1.5 font-semibold text-ink"><Fuel className="h-3.5 w-3.5 text-amber-500" />Fuel level</span><span className="text-muted">{bus.fuelLevel}%</span></div><Progress value={bus.fuelLevel} tone={bus.fuelLevel < 30 ? 'red' : bus.fuelLevel < 60 ? 'amber' : 'brand'} className="mt-1.5" /></div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Vehicle documents</h3>
            <div className="mt-3 space-y-2">{docs.map((d) => { const left = daysLeft(d.expiry); return <div key={d.label} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3"><div className="flex items-center gap-2.5"><FileText className="h-4 w-4 text-muted" /><div><div className="text-[12.5px] font-semibold text-ink">{d.label}</div><div className="text-[10.5px] text-muted">Expires {fmtDate(d.expiry)}</div></div></div><Badge tone={left < 15 ? 'red' : left < 45 ? 'amber' : 'green'}>{left < 0 ? 'Expired' : `${left} days left`}</Badge></div>; })}</div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">Expiry reminders are shown to the driver and the transport admin. Upload and renewal are handled by the transport office.</p>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Route summary</h3>
            <div className="mt-3 space-y-2">{route.stops.map((s, i) => <div key={s.id} className="flex items-center gap-3 text-[12.5px]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-elevated text-[10.5px] font-bold text-muted ring-1 ring-line">{i + 1}</span><span className="flex-1 font-medium text-ink">{s.name}</span><span className="font-mono text-[11px] text-muted">{clock12(s.time)}</span></div>)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
