import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, ArrowRight, BadgeCheck, Building2, CalendarClock, Check, CheckCircle2, Copy, CreditCard, Download, IndianRupee,
  Eye, EyeOff, KeyRound, Layers, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Star, TrendingUp, Users, XCircle,
} from 'lucide-react';
import { Badge, Button, Card, Callout, Drawer, EmptyState, Modal, PageHeader, SearchInput, Select, StatusPill, Textarea } from '../../components/ui';
import { cn, downloadCSV, fmtDate, inr, num, pct, todayISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';
import type { School, PlanId } from '../../types';

const planLabel = (p: string) => p[0].toUpperCase() + p.slice(1);

function mrrSeries(finalMrr: number, points = 12) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (finalMrr <= 0) {
    return months.slice(12 - points).map((m) => ({ month: m, mrr: 0, arr: 0 }));
  }
  const start = Math.round(finalMrr * 0.5);
  return months.slice(12 - points).map((m, i) => {
    const idx = 12 - points + i;
    const base = start + ((finalMrr - start) * i) / Math.max(1, points - 1);
    const wobble = idx === 11 ? 0 : [0, 0.018, 0.03, 0.022, 0.041, 0.035, 0.048, 0.04, 0.055, 0.05, 0.062][idx] * base;
    return { month: m, mrr: Math.round(base + wobble), arr: Math.round((base + wobble) * 12) };
  });
}

/* ------------------------------ Super Overview ----------------------------- */
export function SuperOverview() {
  const navigate = useNavigate();
  const store = useERP();
  const schools = store.schools;
  const payments = (store.generic.platformPayments ?? []).filter((p) => p.tenantId === 'platform');
  const tickets = (store.generic.tickets ?? []).filter((t) => t.tenantId === 'platform');
  const active = schools.filter((c) => c.status === 'active');
  const trial = schools.filter((c) => c.status === 'trial');
  const lapsed = schools.filter((c) => c.status === 'expired' || c.status === 'suspended');
  const mrr = active.reduce((a, c) => a + c.mrr, 0);
  const students = schools.reduce((a, c) => a + c.students, 0);
  const teachers = schools.reduce((a, c) => a + c.teachers, 0);
  const paid = payments.filter((p) => p.status === 'Success');
  const failed = payments.filter((p) => p.status === 'Failed');
  const successRate = payments.length ? Math.round((paid.length / payments.length) * 100) : 0;
  const series = mrrSeries(mrr);
  const planMix = (['starter', 'professional', 'enterprise'] as PlanId[]).map((p) => ({ name: planLabel(p), value: schools.filter((c) => c.plan === p && c.status === 'active').length, mrr: schools.filter((c) => c.plan === p && c.status === 'active').reduce((a, c) => a + c.mrr, 0) }));
  const openTickets = tickets.filter((t) => ['Open', 'In Progress'].includes(String(t.status))).length;
  const unverified = schools.filter((c) => !c.verified);
  const renewals = [...active].sort((a, b) => a.renewalAt.localeCompare(b.renewalAt)).slice(0, 4);
  const alerts: { tone: 'red' | 'amber' | 'blue'; title: string; body: string; to: string; cta: string }[] = [];
  const failedSchool = schools.find((c) => c.status === 'suspended');
  if (failedSchool) alerts.push({ tone: 'red', title: `Payment failed · ${failedSchool.shortName} is suspended`, body: `${failedSchool.name} has an overdue invoice. Auto-debit failed twice.`, to: '/app/super/subscriptions', cta: 'Review subscription' });
  for (const c of trial) alerts.push({ tone: 'amber', title: `Trial ending · ${c.shortName}`, body: `Trial ends ${fmtDate(c.renewalAt)}. No payment method on file yet.`, to: '/app/super/trials', cta: 'Open trials' });
  if (unverified.length) alerts.push({ tone: 'blue', title: `${unverified.length} school awaiting verification`, body: `${unverified[0].name} uploaded affiliation documents for review.`, to: '/app/super/verification', cta: 'Review documents' });
  if (openTickets) alerts.push({ tone: 'amber', title: `${openTickets} support tickets still open`, body: 'One urgent billing ticket needs an owner response today.', to: '/app/super/tickets', cta: 'Open tickets' });

  return (
    <div>
      <PageHeader
        eyebrow="Platform owner console" title="Platform Overview"
        subtitle="How EduSphere is performing across every institution: recurring revenue, tenant health, payments and support."
        actions={<><Button variant="secondary" onClick={() => downloadCSV('platform-overview.csv', schools.map((c) => ({ School: c.name, Code: c.code, Plan: c.plan, Status: c.status, Students: c.students, MRR: c.mrr, Renewal: c.renewalAt })))}><Download className="h-4 w-4" />Export snapshot</Button><Button onClick={() => navigate('/app/super/schools')}><Plus className="h-4 w-4" />Manage schools</Button></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Monthly recurring revenue', value: inr(mrr, true), sub: mrr > 0 ? `ARR ${inr(mrr * 12, true)}` : 'No active subscriptions yet', icon: IndianRupee, accent: true },
          { label: 'Registered schools', value: String(schools.length), sub: `${active.length} active · ${trial.length} in trial · ${lapsed.length} lapsed`, icon: Building2 },
          { label: 'Students on platform', value: num(students), sub: `${num(teachers)} teachers across ${schools.length} institutions`, icon: Users },
          { label: 'Payment success rate', value: `${successRate}%`, sub: payments.length ? `${paid.length} paid · ${failed.length} failed` : 'No payment records yet', icon: CreditCard, tone: successRate >= 85 ? 'green' : 'amber' },
        ].map((k) => (
          <Card key={k.label} className={cn('!p-4', k.accent && 'border-brand-600/25 bg-[#142B4A] text-white dark:border-brand-500/30')}>
            <div className="flex items-start justify-between"><div className={cn('text-[11.5px] font-semibold uppercase tracking-wider', k.accent ? 'text-white/45' : 'text-muted')}>{k.label}</div><k.icon className={cn('h-4 w-4', k.accent ? 'text-brand-300' : 'text-muted')} /></div>
            <div className={cn('mt-1.5 font-display text-[27px] font-extrabold tracking-tight', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{k.value}</div>
            <div className={cn('mt-0.5 text-[11.5px]', k.accent ? 'text-white/45' : 'text-muted')}>{k.sub}</div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div><h3 className="font-display text-[15px] font-bold">Recurring revenue growth</h3><p className="mt-0.5 text-xs text-muted">MRR across active subscriptions · Jan–Dec 2026</p></div>
            <div className="flex items-center gap-3 text-[11.5px] text-muted"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" />MRR</span>{mrr > 0 && <span className="rounded-lg bg-brand-50 px-2 py-1 font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"><TrendingUp className="mr-1 inline h-3 w-3" />Active</span>}</div>
          </div>
          <div className="mt-4 h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
                <defs><linearGradient id="mrrFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356AE6" stopOpacity={0.28} /><stop offset="100%" stopColor="#356AE6" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v: number, name: string) => [inr(v), name === 'mrr' ? 'MRR' : 'ARR']} />
                <Area type="monotone" dataKey="mrr" stroke="#356AE6" strokeWidth={2.4} fill="url(#mrrFill)" activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="font-display text-[15px] font-bold">Active subscriptions by plan</h3>
          <p className="mt-0.5 text-xs text-muted">Share of MRR contributed by each plan</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-[170px] w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={planMix} dataKey="value" nameKey="name" innerRadius={44} outerRadius={70} paddingAngle={3} stroke="none">{planMix.map((_, i) => <Cell key={i} fill={['#7FA8F5', '#356AE6', '#16A6A1'][i]} />)}</Pie><Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v, n) => [`${v} schools`, n]} /></PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-1/2 space-y-3">{planMix.map((p, i) => <div key={p.name}><div className="flex items-center gap-2 text-[12px]"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ['#7FA8F5', '#356AE6', '#16A6A1'][i] }} /><span className="font-semibold text-ink">{p.name}</span><span className="ml-auto text-muted">{p.value}</span></div><div className="mt-0.5 pl-4 text-[11px] text-muted">{inr(p.mrr, true)} MRR</div></div>)}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => navigate('/app/super/trials')} className="rounded-xl border border-line bg-elevated p-3 text-left transition hover:border-brand-300"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Trials running</div><div className="mt-1 font-display text-[20px] font-extrabold">{trial.length}</div><div className="text-[11px] text-muted">Pipeline {inr(trial.reduce((a, c) => a + (store.plans.find((p) => p.id === c.plan)?.monthly ?? 0), 0), true)} MRR</div></button>
            <button onClick={() => navigate('/app/super/tickets')} className="rounded-xl border border-line bg-elevated p-3 text-left transition hover:border-brand-300"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Open tickets</div><div className="mt-1 font-display text-[20px] font-extrabold">{openTickets}</div><div className="text-[11px] text-muted">{openTickets ? 'Awaiting owner response' : 'No open tickets'}</div></button>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Top schools by recurring revenue</h3><p className="mt-0.5 text-xs text-muted">Active subscriptions only</p></div><button onClick={() => navigate('/app/super/schools')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All schools <ArrowRight className="h-3 w-3" /></button></div>
          <div className="space-y-3">
            {active.length === 0 ? (
              <EmptyState icon={Building2} title="No active schools yet" description="Add a school from Manage schools to see recurring revenue here." className="!py-8" />
            ) : [...active].sort((a, b) => b.mrr - a.mrr).slice(0, 5).map((c) => {
              const max = Math.max(...active.map((x) => x.mrr), 1);
              return (
                <div key={c.id} className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white" style={{ backgroundColor: c.color }}>{c.shortName.slice(0, 2).toUpperCase()}</div>
                  <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="truncate text-[12.5px] font-semibold text-ink">{c.name}</span><span className="shrink-0 text-[12.5px] font-bold tabular-nums">{inr(c.mrr)}</span></div><div className="mt-1.5 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"><div className="h-full rounded-full" style={{ width: `${(c.mrr / max) * 100}%`, backgroundColor: c.color }} /></div><span className="w-24 text-right text-[10.5px] text-muted">{planLabel(c.plan)} · {num(c.students)} students</span></div></div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Needs your attention</h3><p className="mt-0.5 text-xs text-muted">Items that can affect revenue or retention</p></div><Badge tone={alerts.some((a) => a.tone === 'red') ? 'red' : 'amber'}>{alerts.length} open</Badge></div>
          <div className="space-y-2.5">
            {alerts.length === 0 && <EmptyState icon={CheckCircle2} title="All clear" description="No failed payments, urgent tickets or trials ending this week." className="!py-8" />}
            {alerts.map((a) => (
              <div key={a.title} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
                <div className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', a.tone === 'red' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : a.tone === 'amber' ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300')}><AlertTriangle className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><div className="text-[12.5px] font-bold text-ink">{a.title}</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{a.body}</div><button onClick={() => navigate(a.to)} className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">{a.cta}<ArrowRight className="h-3 w-3" /></button></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Recent subscription payments</h3><p className="mt-0.5 text-xs text-muted">Razorpay collections · last 10 attempts</p></div><button onClick={() => navigate('/app/super/payments')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">View all</button></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">School</th><th className="border-b border-line px-5 py-3">Invoice</th><th className="border-b border-line px-5 py-3">Amount</th><th className="border-b border-line px-5 py-3">Date</th><th className="border-b border-line px-5 py-3">Status</th></tr></thead>
              <tbody>{payments.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-[12.5px] text-muted">No subscription payment records yet.</td></tr> : payments.slice(0, 6).map((p) => <tr key={p.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-3 text-[12.5px] font-semibold text-ink">{String(p.school)}</td><td className="px-5 py-3 font-mono text-[11px] text-muted">{String(p.invoice)}</td><td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{inr(Number(p.amount))}</td><td className="px-5 py-3 text-[12px] text-muted">{fmtDate(String(p.date))}</td><td className="px-5 py-3"><StatusPill status={String(p.status)} /></td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Renewals coming up</h3><p className="mt-0.5 text-xs text-muted">Next four active subscriptions</p></div><CalendarClock className="h-4 w-4 text-muted" /></div>
          <div className="space-y-2.5">
            {renewals.length === 0 ? <EmptyState icon={CalendarClock} title="No upcoming renewals" description="Active school subscriptions will appear here." className="!py-8" /> : renewals.map((c) => <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"><div className="flex h-8 w-8 items-center justify-center rounded-lg text-[10px] font-extrabold text-white" style={{ backgroundColor: c.color }}>{c.shortName.slice(0, 2).toUpperCase()}</div><div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{c.name}</div><div className="text-[11px] text-muted">{fmtDate(c.renewalAt)} · {inr(c.mrr)}/mo</div></div><button onClick={() => navigate('/app/super/subscriptions')} className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">Renew</button></div>)}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------- Schools / subscriptions ----------------------- */
type SchoolMode = 'schools' | 'verification' | 'subscriptions' | 'trials';

export function SchoolsPage({ mode }: { mode: SchoolMode }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addSchool, verifySchool, setSchoolStatus, renewSchool, extendTrial, changeSchoolPlan, toast } = store;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(mode === 'trials' ? 'trial' : 'all');
  const [planFilter, setPlanFilter] = useState('all');
  const [selected, setSelected] = useState<School | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planChoice, setPlanChoice] = useState<PlanId>('professional');
  const [cycleChoice, setCycleChoice] = useState<'monthly' | 'yearly'>('yearly');
  const [form, setForm] = useState({ name: '', code: '', city: '', state: 'Telangana', plan: 'professional' as PlanId, adminName: '', adminEmail: '', adminPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [revealPw, setRevealPw] = useState(false);
  const [error, setError] = useState('');

  const all = store.schools;
  const rows = all.filter((c) => {
    if (mode === 'verification' && c.verified) return false;
    if (mode === 'trials' && c.status !== 'trial') return false;
    if (mode !== 'trials' && statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (planFilter !== 'all' && c.plan !== planFilter) return false;
    if (search.trim() && !`${c.name} ${c.code} ${c.city} ${c.adminName}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const active = all.filter((c) => c.status === 'active');
  const mrr = active.reduce((a, c) => a + c.mrr, 0);
  const trials = all.filter((c) => c.status === 'trial');
  const today = todayISO();
  const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - new Date(today).getTime()) / 86400000));
  const pipeline = trials.reduce((a, c) => a + (store.plans.find((p) => p.id === c.plan)?.monthly ?? 0), 0);

  const title = { schools: 'School Management', verification: 'School Verification', subscriptions: 'Subscription Management', trials: 'Trial Management' }[mode];
  const subtitle = {
    schools: 'Every institution on EduSphere. Each school has its own code, branding, data, modules and subscription.',
    verification: 'Review affiliation and KYC documents before granting a verified badge and live access.',
    subscriptions: 'Active, trial, expired and suspended subscriptions. Renew, upgrade, downgrade or suspend a tenant.',
    trials: '30-day trials currently running. Extend a trial or convert it to a paid subscription.',
  }[mode];

  const openSelected = (c: School) => { setSelected(all.find((x) => x.id === c.id) ?? c); setPlanChoice(c.plan); setCycleChoice(c.billingCycle); setRevealPw(false); };

  const copyPassword = async () => {
    if (!selected) return;
    const pw = selected.adminPassword ?? '';
    if (!pw) { toast('No password stored', 'warning', 'Set or reset the administrator password.'); return; }
    try { await navigator.clipboard.writeText(pw); toast('Password copied', 'success', `Administrator password for ${selected.adminName} is on your clipboard.`); }
    catch { toast('Copy failed', 'warning', 'Show the password and copy it manually.'); }
  };

  const generatePassword = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const buf = new Uint32Array(10);
    crypto.getRandomValues(buf);
    const pw = `${letters[buf[0] % letters.length]}${letters[buf[1] % letters.length]}${digits[buf[2] % digits.length]}${digits[buf[3] % digits.length]}${letters[buf[4] % letters.length]}${buf[5] % 10}${buf[6] % 10}${digits[buf[7] % digits.length]}${buf[8] % 10}${buf[9] % 10}`;
    setForm((f) => ({ ...f, adminPassword: pw }));
    setShowPw(true);
  };

  const refresh = (id: string) => setSelected(useERP.getState().schools.find((c) => c.id === id) ?? null);

  const doVerify = (c: School) => { verifySchool(c.id, `${user.name} (Super Admin)`); toast('School verified', 'success', `${c.name} passed verification. The verified badge is now visible.`); refresh(c.id); };
  const doStatus = (c: School, status: School['status'], reason?: string) => { setSchoolStatus(c.id, status, `${user.name} (Super Admin)`, reason); toast(status === 'suspended' ? 'Subscription suspended' : 'Subscription activated', status === 'suspended' ? 'warning' : 'success', `${c.name} is now ${status}.`); refresh(c.id); };
  const doRenew = (c: School) => { renewSchool(c.id, `${user.name} (Super Admin)`); toast('Subscription renewed', 'success', `${c.name} was renewed and a new invoice was generated.`); refresh(c.id); };
  const doExtend = (c: School) => { extendTrial(c.id, 14, `${user.name} (Super Admin)`); toast('Trial extended by 14 days', 'success', `${c.name} now has a trial until ${fmtDate(new Date(new Date(c.renewalAt).getTime() + 14 * 86400000).toISOString())}.`); refresh(c.id); };
  const doConvert = (c: School) => { changeSchoolPlan(c.id, c.plan, c.billingCycle, `${user.name} (Super Admin)`); setSchoolStatus(c.id, 'active', `${user.name} (Super Admin)`, 'Trial converted to paid subscription'); toast('Trial converted to paid', 'success', `${c.name} is now an active ${planLabel(c.plan)} subscriber.`); refresh(c.id); };
  const doChangePlan = () => {
    if (!selected) return;
    changeSchoolPlan(selected.id, planChoice, cycleChoice, `${user.name} (Super Admin)`);
    toast('Subscription plan updated', 'success', `${selected.name} moved to ${planLabel(planChoice)} · ${cycleChoice}.`);
    setPlanOpen(false); refresh(selected.id);
  };

  const submitAdd = () => {
    const email = form.adminEmail.trim().toLowerCase();
    const pw = form.adminPassword;
    if (!form.name.trim() || !form.code.trim() || !form.adminName.trim() || !email) { setError('Fill the school name, code, administrator name and email.'); return; }
    if (!/^[A-Za-z0-9-]{4,}$/.test(form.code.trim())) { setError('School code must be at least 4 letters, numbers or hyphens.'); return; }
    if (all.some((c) => c.code.toLowerCase() === form.code.trim().toLowerCase())) { setError('This school code is already in use.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setError('Enter a valid administrator email address.'); return; }
    if (all.some((c) => c.adminEmail.toLowerCase() === email)) { setError('This administrator email already belongs to another school.'); return; }
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) { setError('Administrator password must be at least 8 characters and include a letter and a number.'); return; }
    const c = addSchool({ name: form.name.trim(), code: form.code.trim().toUpperCase(), city: form.city.trim() || '—', state: form.state, plan: form.plan, adminName: form.adminName.trim(), adminEmail: email, adminPassword: pw });
    toast('Tenant provisioned', 'success', `${c.name} (${c.code}) now has a 30-day ${planLabel(c.plan)} trial. ${c.adminName} signs in with ${c.adminEmail} and the password you set.`);
    setAddOpen(false); setError(''); setShowPw(false); setForm({ name: '', code: '', city: '', state: 'Telangana', plan: 'professional', adminName: '', adminEmail: '', adminPassword: '' });
  };

  const kpis = mode === 'trials'
    ? [{ label: 'Trials running', value: String(trials.length) }, { label: 'Ending within 7 days', value: String(trials.filter((c) => daysLeft(c.renewalAt) <= 7).length), tone: 'amber' }, { label: 'Pipeline MRR on conversion', value: inr(pipeline, true) }, { label: 'Converted schools', value: String(active.length) }]
    : mode === 'verification'
      ? [{ label: 'Awaiting verification', value: String(all.filter((c) => !c.verified).length), tone: 'amber' }, { label: 'Verified schools', value: String(all.filter((c) => c.verified).length), tone: 'green' }, { label: 'Documents pending', value: String(all.filter((c) => !c.verified && c.status === 'active').length) }, { label: 'Total institutions', value: String(all.length) }]
      : [{ label: 'Active subscriptions', value: String(active.length), tone: 'green' }, { label: 'Monthly recurring revenue', value: inr(mrr, true) }, { label: 'Trials running', value: String(trials.length), tone: 'amber' }, { label: 'Expired or suspended', value: String(all.filter((c) => c.status === 'expired' || c.status === 'suspended').length), tone: 'red' }];

  return (
    <div>
      <PageHeader eyebrow="Platform operations" title={title} subtitle={subtitle}
        actions={<><Button variant="secondary" onClick={() => downloadCSV(`${mode}.csv`, rows.map((c) => ({ School: c.name, Code: c.code, Plan: c.plan, Status: c.status, Verified: c.verified, Students: c.students, MRR: c.mrr, Renewal: c.renewalAt })))}><Download className="h-4 w-4" />Export</Button>{mode !== 'trials' && <Button onClick={() => { setAddOpen(true); setError(''); }}><Plus className="h-4 w-4" />Add school</Button>}</>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300', k.tone === 'red' && 'text-rose-600 dark:text-rose-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300')}>{k.value}</div></Card>)}
      </div>

      {mode === 'trials' && (
        <Callout tone="blue" title="How the trial works" action={<Badge tone="blue">14-day extension available</Badge>}>
          New schools get every Professional feature free for 30 days. Trials get one 14-day extension on request. Converting activates billing from the next cycle.
        </Callout>
      )}
      {mode === 'verification' && rows.length === 0 && (
        <Callout tone="green" title="All schools are verified"><span>There are no pending verification requests right now. New school registrations will appear here for document review.</span></Callout>
      )}

      <Card padded={false} className={cn('overflow-hidden', (mode === 'trials' || mode === 'verification') && 'mt-5')}>
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search schools, codes, cities, administrators…" />
          {mode !== 'trials' && <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full sm:w-[150px]"><option value="all">All statuses</option>{['active', 'trial', 'expired', 'suspended'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select>}
          <Select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} className="w-full sm:w-[150px]"><option value="all">All plans</option>{store.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </div>
        {rows.length === 0 ? <EmptyState icon={Building2} title={mode === 'verification' ? 'No schools waiting for verification' : 'No schools match these filters'} description="Change the search or filters to see more schools." action={<Button variant="secondary" onClick={() => { setSearch(''); setStatusFilter(mode === 'trials' ? 'trial' : 'all'); setPlanFilter('all'); }}>Reset filters</Button>} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="table-head">
                  <th className="border-b border-line px-4 py-3">School</th>
                  {mode === 'verification' ? <><th className="border-b border-line px-4 py-3">Documents</th><th className="border-b border-line px-4 py-3">Plan</th><th className="border-b border-line px-4 py-3">Admin contact</th></> : <><th className="border-b border-line px-4 py-3">Plan</th><th className="border-b border-line px-4 py-3">Students</th><th className="border-b border-line px-4 py-3">MRR</th><th className="border-b border-line px-4 py-3">{mode === 'trials' ? 'Trial ends' : 'Renews'}</th></>}
                  <th className="border-b border-line px-4 py-3">Status</th>
                  <th className="border-b border-line px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-line/70 last:border-0 hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      <button onClick={() => openSelected(c)} className="flex items-center gap-3 text-left">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white" style={{ backgroundColor: c.color }}>{c.shortName.slice(0, 2).toUpperCase()}</span>
                        <span><span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">{c.name}{c.verified && <BadgeCheck className="h-3.5 w-3.5 text-brand-600" />}</span><span className="mt-0.5 block font-mono text-[10.5px] text-muted">{c.code} · {c.city}, {c.state}</span></span>
                      </button>
                    </td>
                    {mode === 'verification' ? <><td className="px-4 py-3"><div className="flex flex-wrap gap-1"><Badge tone="green">Affiliation</Badge><Badge tone="green">PAN & GST</Badge><Badge tone="amber">Owner ID</Badge></div></td><td className="px-4 py-3 text-[12.5px] text-muted">{planLabel(c.plan)} · {c.billingCycle}</td><td className="px-4 py-3 text-[12px]"><div className="font-medium text-ink">{c.adminName}</div><div className="text-muted">{c.adminEmail}</div></td></> : <><td className="px-4 py-3"><div className="text-[12.5px] font-medium text-ink">{planLabel(c.plan)}</div><div className="text-[10.5px] capitalize text-muted">{c.billingCycle} · {c.addons.length ? c.addons.join(', ') : 'No add-ons'}</div></td><td className="px-4 py-3 text-[12.5px] tabular-nums text-ink/75">{num(c.students)}</td><td className="px-4 py-3 text-[12.5px] font-semibold tabular-nums">{c.mrr ? inr(c.mrr) : '—'}</td><td className="px-4 py-3 text-[12px] text-muted">{mode === 'trials' ? <><div>{fmtDate(c.renewalAt)}</div><div className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-300">{daysLeft(c.renewalAt)} days left</div></> : fmtDate(c.renewalAt)}</td></>}
                    <td className="px-4 py-3"><div className="flex flex-col gap-1"><StatusPill status={c.status} />{!c.verified && <span className="text-[10px] font-medium text-amber-600 dark:text-amber-300">Unverified</span>}</div></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {mode === 'verification' && <Button size="sm" onClick={() => doVerify(c)}><BadgeCheck className="h-3.5 w-3.5" />Verify</Button>}
                        {mode === 'trials' && <><Button size="sm" variant="secondary" onClick={() => doExtend(c)}>Extend +14d</Button><Button size="sm" onClick={() => doConvert(c)}>Convert to paid</Button></>}
                        {mode === 'subscriptions' && <>{c.status === 'suspended' || c.status === 'expired' ? <Button size="sm" onClick={() => doRenew(c)}><RefreshCw className="h-3.5 w-3.5" />Renew</Button> : <Button size="sm" variant="secondary" onClick={() => doRenew(c)}><RefreshCw className="h-3.5 w-3.5" />Renew</Button>}{c.status === 'active' ? <Button size="sm" variant="ghost" onClick={() => doStatus(c, 'suspended', 'Suspended by platform admin')}>Suspend</Button> : <Button size="sm" variant="ghost" onClick={() => doStatus(c, 'active', 'Reactivated by platform admin')}>Activate</Button>}</>}
                        {mode === 'schools' && <><Button size="sm" variant="secondary" onClick={() => openSelected(c)}>Manage</Button>{!c.verified && <Button size="sm" onClick={() => doVerify(c)}>Verify</Button>}</>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* School detail drawer */}
      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} description={selected ? `${selected.code} · ${selected.city}, ${selected.state}` : ''} width="max-w-xl"
        footer={selected && (
          <>
            {!selected.verified && <Button variant="secondary" onClick={() => doVerify(selected)}><BadgeCheck className="h-4 w-4" />Verify school</Button>}
            <Button variant="secondary" onClick={() => { setPlanChoice(selected.plan); setCycleChoice(selected.billingCycle); setPlanOpen(true); }}><Layers className="h-4 w-4" />Change plan</Button>
            {selected.status === 'trial' ? <Button onClick={() => doConvert(selected)}><Check className="h-4 w-4" />Convert to paid</Button> : selected.status === 'active' ? <Button onClick={() => doRenew(selected)}><RefreshCw className="h-4 w-4" />Renew now</Button> : <Button onClick={() => doRenew(selected)}><RefreshCw className="h-4 w-4" />Reactivate</Button>}
          </>
        )}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-elevated p-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl text-[16px] font-extrabold text-white" style={{ backgroundColor: selected.color }}>{selected.shortName.slice(0, 2).toUpperCase()}</div>
              <div className="min-w-0 flex-1"><div className="font-display text-[17px] font-bold text-ink">{selected.name}</div><div className="mt-0.5 font-mono text-[11px] text-muted">{selected.code}</div><div className="mt-2 flex flex-wrap gap-1.5"><StatusPill status={selected.status} /><Badge tone={selected.verified ? 'green' : 'amber'}>{selected.verified ? 'Verified' : 'Verification pending'}</Badge><Badge tone="gray">{planLabel(selected.plan)} · {selected.billingCycle}</Badge></div></div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[['Students', num(selected.students)], ['Teachers', num(selected.teachers)], ['MRR', selected.mrr ? inr(selected.mrr) : '—'], ['Joined', fmtDate(selected.joinedAt)]].map(([k, v]) => <div key={k} className="rounded-xl border border-line bg-surface p-3"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="mt-1 text-[14px] font-bold text-ink">{v}</div></div>)}
            </div>
            <div>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">Subscription</div>
              <dl className="space-y-2.5 rounded-2xl border border-line bg-surface p-4 text-[13px]">
                {[['Plan', `${planLabel(selected.plan)} · ${selected.billingCycle}`], ['Add-ons', selected.addons.length ? selected.addons.join(', ') : 'None'], ['Renewal date', fmtDate(selected.renewalAt)], ['School administrator', `${selected.adminName} · ${selected.adminEmail}`]].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}
                <div className="flex items-center justify-between gap-4"><dt className="text-muted">Administrator password</dt><dd className="flex items-center gap-1 text-right font-medium text-ink"><span className="font-mono text-[12px] tracking-wide">{revealPw ? (selected.adminPassword ?? '—') : '••••••••'}</span><button type="button" onClick={() => setRevealPw((v) => !v)} className="rounded-md p-1 text-muted transition hover:text-ink" aria-label={revealPw ? 'Hide password' : 'Show password'} title={revealPw ? 'Hide password' : 'Show password'}>{revealPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button><button type="button" onClick={copyPassword} className="rounded-md p-1 text-muted transition hover:text-ink" aria-label="Copy password" title="Copy password"><Copy className="h-3.5 w-3.5" /></button></dd></div>
              </dl>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">Visible only to the Super Admin in this local workspace. Production hashes passwords on the backend.</p>
            </div>
            <div>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">Enabled modules</div>
              <div className="flex flex-wrap gap-1.5">{selected.modules.map((m) => <Badge key={m} tone="gray">{m}</Badge>)}</div>
            </div>
            <div>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">Subscription actions</div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => doExtend(selected)}>Extend trial +14 days</Button>
                {selected.status !== 'suspended' ? <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50 dark:text-rose-300" onClick={() => doStatus(selected, 'suspended', 'Suspended by platform admin')}>Suspend subscription</Button> : <Button size="sm" variant="secondary" onClick={() => doStatus(selected, 'active', 'Reactivated by platform admin')}>Reactivate subscription</Button>}
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">Suspending hides all portals for the tenant but keeps data intact. Renewals create an invoice and payment record in the demo ledger.</p>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add school modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a school" description="Provision a new tenant with a unique code, 30-day trial and its own administrator account." size="lg"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={submitAdd}><Plus className="h-4 w-4" />Provision school</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 sm:col-span-2 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div className="sm:col-span-2"><label className="label">School name</label><input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Kakatiya Institute of Science & Technology" /></div>
          <div><label className="label">Unique school code</label><input className="field uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. KIST-2044" /></div>
          <div><label className="label">Initial plan</label><Select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as PlanId })}>{store.plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {inr(p.monthly)}/mo</option>)}</Select></div>
          <div><label className="label">City</label><input className="field" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Warangal" /></div>
          <div><label className="label">State</label><input className="field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></div>
          <div><label className="label">Administrator name</label><input className="field" value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} placeholder="e.g. Dr. Anitha Rao" /></div>
          <div><label className="label">Administrator email</label><input className="field" type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} placeholder="admin@school.edu.in" autoComplete="off" /></div>
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="label !mb-0" htmlFor="new-admin-password">Administrator password</label>
              <button type="button" onClick={generatePassword} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300"><KeyRound className="h-3.5 w-3.5" />Generate password</button>
            </div>
            <div className="relative">
              <input id="new-admin-password" className="field pr-10 font-mono" type={showPw ? 'text' : 'password'} value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} placeholder="At least 8 characters, with a letter and a number" autoComplete="new-password" />
              <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink" aria-label={showPw ? 'Hide password' : 'Show password'} title={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">The administrator signs in with this email and password. Share it with them through a secure channel.</p>
          </div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted sm:col-span-2">On creation, the tenant gets its own isolated workspace, a 30-day free trial and default modules (students, teachers, attendance, fees). The demo stores this school and its administrator password locally so the new admin can sign in; production hashes passwords and provisions the tenant through the platform API.</div>
        </div>
      </Modal>

      {/* Change plan modal */}
      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Change subscription plan" description={selected ? `${selected.name} · current plan ${planLabel(selected.plan)} (${selected.billingCycle})` : ''} size="md"
        footer={<><Button variant="secondary" onClick={() => setPlanOpen(false)}>Cancel</Button><Button onClick={doChangePlan}>Update subscription</Button></>}
      >
        <div className="space-y-4">
          <div><label className="label">New plan</label><div className="grid gap-2">{store.plans.map((p) => <button key={p.id} type="button" onClick={() => setPlanChoice(p.id)} className={cn('flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition', planChoice === p.id ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:bg-brand-500/10' : 'border-line bg-surface hover:bg-elevated')}><div><div className="flex items-center gap-2 text-[13px] font-bold text-ink">{p.name}{p.popular && <Badge tone="amber">Popular</Badge>}</div><div className="mt-0.5 text-[11.5px] text-muted">{p.tagline}</div></div><div className="text-right"><div className="text-[13px] font-bold tabular-nums">{inr(p.monthly)}<span className="text-[10px] font-normal text-muted">/mo</span></div><div className="text-[10.5px] text-muted">{inr(p.yearly)}/yr</div></div></button>)}</div></div>
          <div><label className="label">Billing cycle</label><div className="grid grid-cols-2 gap-2">{(['monthly', 'yearly'] as const).map((c) => <button key={c} type="button" onClick={() => setCycleChoice(c)} className={cn('rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold capitalize transition', cycleChoice === c ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line text-muted hover:bg-elevated')}>{c}{c === 'yearly' ? ' · 2 months free' : ''}</button>)}</div></div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[12px] leading-relaxed text-muted">Upgrades apply immediately and a new invoice is raised. Downgrades apply from the next billing cycle; student and staff limits follow the new plan. Usage above a limit is never auto-deleted.</div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------- Plans ---------------------------------- */
const COUPONS: { code: string; offer: string; applies: string; validity: string; redeemed: number; limit: number }[] = [];

export function PlansPage() {
  const store = useERP();
  const toast = useERP((s) => s.toast);
  const [yearly, setYearly] = useState(true);
  const addons = [
    { name: 'GPS live tracking', price: 4500, desc: 'Real-time bus location, ETA, geofencing and route history for parents and admins.', icon: ShieldCheck },
    { name: 'AI assistant pack', price: 6000, desc: 'Study assistant, question paper generator, lesson plans and risk analytics.', icon: Sparkles },
    { name: 'SMS fallback pack', price: 2500, desc: '5,000 transactional SMS credits for absence alerts and OTPs. Usage beyond the pack is billed at ₹0.18/SMS.', icon: CreditCard },
  ];
  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); toast('Coupon copied', 'success', `${code} is on your clipboard. Apply it at checkout in production.`); }
    catch { toast(`Coupon code: ${code}`, 'info', 'Select the code from the list to share it with a school.'); }
  };
  return (
    <div>
      <PageHeader eyebrow="Revenue operations" title="Subscription Plans" subtitle="Plans, add-ons and coupons that schools see on the public pricing page. Changes here describe the commercial catalogue; live entitlement checks run on the backend."
        actions={<div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1 shadow-sm"><button onClick={() => setYearly(false)} className={cn('rounded-lg px-4 py-2 text-[12.5px] font-semibold transition', !yearly ? 'bg-[#142B4A] text-white' : 'text-muted hover:text-ink')}>Monthly</button><button onClick={() => setYearly(true)} className={cn('rounded-lg px-4 py-2 text-[12.5px] font-semibold transition', yearly ? 'bg-[#142B4A] text-white' : 'text-muted hover:text-ink')}>Yearly · save 2 months</button></div>}
      />
      <div className="grid items-stretch gap-5 lg:grid-cols-3">
        {store.plans.map((p) => (
          <div key={p.id} className={cn('relative flex flex-col rounded-3xl border bg-surface p-6', p.popular ? 'border-brand-600 shadow-lift ring-1 ring-brand-600' : 'border-line shadow-card')}>
            {p.popular && <div className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white">Most chosen</div>}
            <div className="flex items-center justify-between"><h3 className="font-display text-[18px] font-bold">{p.name}</h3><Badge tone={p.id === 'starter' ? 'gray' : p.id === 'professional' ? 'green' : 'amber'}>{p.id === 'enterprise' ? 'Custom onboarding' : 'Self-serve'}</Badge></div>
            <p className="mt-1.5 min-h-[40px] text-[12.5px] leading-relaxed text-muted">{p.tagline}</p>
            <div className="mt-4 flex items-end gap-1.5"><span className="font-display text-[34px] font-extrabold tracking-tight">{inr(yearly ? Math.round(p.yearly / 12) : p.monthly)}</span><span className="pb-1.5 text-[12px] text-muted">/ month</span></div>
            <div className="mt-0.5 text-[11.5px] text-muted">{yearly ? `${inr(p.yearly)} billed yearly` : `${inr(p.monthly)} billed monthly`}</div>
            <div className="my-5 h-px bg-line" />
            <ul className="flex-1 space-y-2">{p.modules.map((m) => <li key={m} className="flex items-start gap-2 text-[12.5px] text-ink/80"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" strokeWidth={3} />{m}</li>)}</ul>
            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-line pt-4 text-center"><div><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Students</div><div className="mt-0.5 text-[13px] font-bold">{num(p.studentLimit)}</div></div><div><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Staff</div><div className="mt-0.5 text-[13px] font-bold">{num(p.teacherLimit)}</div></div></div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Add-on modules</h3><p className="mt-0.5 text-xs text-muted">Attach to any eligible plan · billed monthly</p></div><Badge tone="gray">{addons.length} available</Badge></div>
          <div className="mt-4 space-y-2.5">
            {addons.map((a) => <div key={a.name} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><a.icon className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[13px] font-bold text-ink">{a.name}</span><span className="text-[12.5px] font-bold tabular-nums text-ink">{inr(a.price)}<span className="text-[10.5px] font-normal text-muted">/month</span></span></div><p className="mt-1 text-[11.5px] leading-relaxed text-muted">{a.desc}</p></div></div>)}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Coupon codes</h3><p className="mt-0.5 text-xs text-muted">Copy a code to share with a school</p></div><Badge tone="gray">{COUPONS.length} active</Badge></div>
          <div className="mt-4 space-y-2.5">
            {COUPONS.length === 0 ? <EmptyState icon={Sparkles} title="No coupons configured" description="Create or configure promotional coupons when billing is active." className="!py-8" /> : COUPONS.map((c) => (
              <div key={c.code} className="rounded-xl border border-line bg-surface p-3.5">
                <div className="flex items-start justify-between gap-2"><div><span className="rounded-lg border border-dashed border-brand-400 bg-brand-50 px-2 py-1 font-mono text-[12px] font-bold tracking-wider text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{c.code}</span><div className="mt-2 text-[12.5px] font-semibold text-ink">{c.offer}</div><div className="mt-0.5 text-[11.5px] text-muted">{c.applies} · valid till {c.validity}</div></div><Button size="sm" variant="secondary" onClick={() => copy(c.code)}><Copy className="h-3.5 w-3.5" />Copy</Button></div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-muted"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct(c.redeemed, c.limit)}%` }} /></div>{c.redeemed}/{c.limit} redeemed</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <p className="mt-4 text-[11.5px] leading-relaxed text-muted">Plan changes on a school are made from Subscription Management. Coupons are validated server-side at checkout; expired codes are rejected before an order is created.</p>
    </div>
  );
}

/* ------------------------------ Revenue analytics ------------------------- */
export function RevenuePage() {
  const store = useERP();
  const schools = store.schools;
  const fees = store.feeTransactions ?? [];
  const payments = (store.generic.platformPayments ?? []).filter((p) => p.tenantId === 'platform');
  const [range, setRange] = useState<6 | 12>(12);
  const active = schools.filter((c) => c.status === 'active');
  const mrr = active.reduce((a, c) => a + c.mrr, 0);
  const series = mrrSeries(mrr, range);
  const planBars = (['starter', 'professional', 'enterprise'] as PlanId[]).map((p) => ({ plan: planLabel(p), mrr: active.filter((c) => c.plan === p).reduce((a, c) => a + c.mrr, 0), schools: active.filter((c) => c.plan === p).length }));
  const bySchool = [...active].sort((a, b) => b.mrr - a.mrr).map((c) => ({ school: c.shortName, mrr: c.mrr, arr: c.mrr * 12 }));
  const paid = payments.filter((p) => p.status === 'Success');
  const failed = payments.filter((p) => p.status === 'Failed');
  const total = paid.reduce((a, p) => a + Number(p.amount), 0);
  const failedValue = failed.reduce((a, p) => a + Number(p.amount), 0);
  const arpa = active.length ? Math.round(mrr / active.length) : 0;
  const dayTotals = useMemo(() => {
    const map = new Map<string, { date: string; gateway: number; counter: number }>();
    payments.filter((p) => p.status === 'Success').slice(0, 8).forEach((p) => { const k = String(p.date).slice(5); const cur = map.get(k) ?? { date: k, gateway: 0, counter: 0 }; cur.gateway += Number(p.amount); map.set(k, cur); });
    fees.filter((f) => f.status === 'success').slice(0, 8).forEach((f) => { const k = f.date.slice(5); const cur = map.get(k) ?? { date: k, gateway: 0, counter: 0 }; cur.counter += f.amount; map.set(k, cur); });
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [payments, fees]);

  return (
    <div>
      <PageHeader eyebrow="Revenue operations" title="Revenue Analytics" subtitle="Recurring revenue, plan economics, collections and payment failures across the platform." actions={
        <>
          <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">{[6, 12].map((r) => <button key={r} onClick={() => setRange(r as 6 | 12)} className={cn('rounded-lg px-3 py-1.5 text-[12px] font-semibold transition', range === r ? 'bg-[#142B4A] text-white' : 'text-muted hover:text-ink')}>{r} months</button>)}</div>
          <Button variant="secondary" onClick={() => downloadCSV('revenue-analytics.csv', bySchool)}><Download className="h-4 w-4" />Export</Button>
        </>
      } />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[{ label: 'MRR', value: inr(mrr, true), sub: 'Active subscriptions' }, { label: 'ARR', value: inr(mrr * 12, true), sub: 'Annualised run rate' }, { label: 'Average revenue per account', value: inr(arpa), sub: `${active.length} active schools` }, { label: 'Failed payment value', value: inr(failedValue, true), sub: `${failed.length} failed attempt(s) · needs recovery` }].map((k) => <Card key={k.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{k.label}</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', k.label === 'Failed payment value' && 'text-rose-600 dark:text-rose-300')}>{k.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{k.sub}</div></Card>)}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Recurring revenue</h3><p className="mt-0.5 text-xs text-muted">MRR and ARR movement · {range === 12 ? 'Jan–Dec 2026' : 'Jul–Dec 2026'}</p></div>{mrr > 0 && <Badge tone="green"><TrendingUp className="h-3 w-3" />Active MRR</Badge>}</div>
          <div className="mt-4 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
                <defs><linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356AE6" stopOpacity={0.25} /><stop offset="100%" stopColor="#356AE6" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v: number, n: string) => [inr(v), n.toUpperCase()]} />
                <Area type="monotone" dataKey="mrr" stroke="#356AE6" strokeWidth={2.4} fill="url(#revFill)" />
                <Area type="monotone" dataKey="arr" stroke="#16A6A1" strokeWidth={1.6} fill="none" strokeDasharray="5 4" />
                <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === 'mrr' ? 'MRR' : 'ARR')} iconType="plainline" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h3 className="font-display text-[15px] font-bold">MRR by plan</h3><p className="mt-0.5 text-xs text-muted">Which segment drives recurring revenue</p>
          <div className="mt-4 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planBars} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgb(var(--line))" />
                <XAxis type="number" tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                <YAxis type="category" dataKey="plan" width={78} tick={{ fontSize: 11.5, fill: 'rgb(var(--ink))' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v: number) => [inr(v), 'MRR']} />
                <Bar dataKey="mrr" radius={[3, 8, 8, 3]} maxBarSize={30}>{planBars.map((_, i) => <Cell key={i} fill={['#7FA8F5', '#356AE6', '#16A6A1'][i]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">{planBars.map((p) => <div key={p.plan} className="text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{p.plan}</div><div className="mt-0.5 text-[13px] font-bold">{p.schools} <span className="text-[10.5px] font-normal text-muted">schools</span></div></div>)}</div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Revenue by school</h3><p className="mt-0.5 text-xs text-muted">Monthly and annualised recurring revenue</p></div><Badge tone="gray">{active.length} active</Badge></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">School</th><th className="border-b border-line px-5 py-3">MRR</th><th className="border-b border-line px-5 py-3">ARR</th><th className="border-b border-line px-5 py-3">Share of MRR</th></tr></thead>
              <tbody>{bySchool.length === 0 ? <tr><td colSpan={4} className="px-5 py-8 text-center text-[12.5px] text-muted">No active school revenue records yet.</td></tr> : bySchool.map((c) => <tr key={c.school} className="border-b border-line/70 last:border-0"><td className="px-5 py-3 text-[12.5px] font-semibold text-ink">{c.school}</td><td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{inr(c.mrr)}</td><td className="px-5 py-3 text-[12.5px] tabular-nums text-muted">{inr(c.arr)}</td><td className="px-5 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct(c.mrr, mrr)}%` }} /></div><span className="text-[11.5px] tabular-nums text-muted">{pct(c.mrr, mrr)}%</span></div></td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Collections mix</h3><p className="mt-0.5 text-xs text-muted">Subscription billing vs school fee payments · sample days</p>
            <div className="mt-4 h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dayTotals} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v: number, n: string) => [inr(v), n === 'gateway' ? 'Platform subscriptions' : 'School fees (Greenfield)']} />
                  <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === 'gateway' ? 'Platform subscriptions' : 'School fees')} />
                  <Bar dataKey="gateway" stackId="a" fill="#356AE6" radius={[0, 0, 0, 0]} maxBarSize={30} />
                  <Bar dataKey="counter" stackId="a" fill="#16A6A1" radius={[6, 6, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Payment health</h3><p className="mt-0.5 text-xs text-muted">Last {payments.length} subscription attempts</p></div><Badge tone={failed.length ? 'amber' : 'green'}>{pct(paid.length, payments.length)}% success</Badge></div>
            <div className="mt-4 space-y-3">
              <div><div className="mb-1 flex justify-between text-[12px]"><span className="flex items-center gap-1.5 text-ink/80"><CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />Successful · {paid.length}</span><span className="font-semibold tabular-nums">{inr(total, true)}</span></div><div className="h-2 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct(paid.length, payments.length)}%` }} /></div></div>
              <div><div className="mb-1 flex justify-between text-[12px]"><span className="flex items-center gap-1.5 text-ink/80"><XCircle className="h-3.5 w-3.5 text-rose-500" />Failed · {failed.length}</span><span className="font-semibold tabular-nums">{inr(failedValue, true)}</span></div><div className="h-2 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"><div className="h-full rounded-full bg-rose-500" style={{ width: `${pct(failed.length, payments.length)}%` }} /></div></div>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">Failed auto-debits are retried on day 1, 3 and 7. After 14 days the tenant is suspended but data is preserved. Recovery links are sent by email.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
