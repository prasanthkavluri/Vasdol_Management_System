import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle, ArrowRight, Banknote, CheckCircle2, Clock, CreditCard, FileBarChart, IndianRupee, ReceiptText, RefreshCw, Scale,
  TrendingUp, Wallet, XCircle,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, Progress, StatusPill } from '../../components/ui';
import { CHART_COLORS, cn, fmtDate, inr, pct } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications } from '../../store/erp';
import type { FeeTransaction } from '../../types';

const CHART_COLORS_FALLBACK = ['#356AE6', '#16A6A1', '#2B5CC9', '#356AE6', '#6C7FD8'];
const tooltipStyle = { borderRadius: 12, border: '1px solid rgba(120,130,120,0.25)', background: '#fff', fontSize: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

function methodIcon(method: FeeTransaction['method']) {
  return method === 'Cash' ? Banknote : method === 'Card' ? CreditCard : method === 'UPI' ? IndianRupee : method === 'Bank Transfer' ? Scale : Wallet;
}

/* ----------------------------- Finance Dashboard --------------------------- */
export function AccountantOverview() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const notifications = useRoleNotifications(user.tenantId, 'accountant', user.id);
  const fees = useMemo(() => store.feeTransactions.filter((f) => f.tenantId === user.tenantId), [store.feeTransactions, user.tenantId]);
  const students = useMemo(() => store.students.filter((s) => s.tenantId === user.tenantId), [store.students, user.tenantId]);
  const recs = (store.generic.reconciliations ?? []).filter((r) => r.tenantId === user.tenantId);

  const demand = students.reduce((a, s) => a + s.feeTotal, 0);
  const collected = students.reduce((a, s) => a + s.feePaid, 0);
  const outstanding = demand - collected;
  const dueStudents = students.filter((s) => s.feeTotal - s.feePaid > 0);
  const failed = fees.filter((f) => f.status === 'failed');
  const pendingTxns = fees.filter((f) => f.status === 'pending');
  const refunded = fees.filter((f) => f.status === 'refunded');
  const success = fees.filter((f) => f.status === 'success');
  const onlineSuccess = success.filter((f) => f.method !== 'Cash');
  const unreconciled = onlineSuccess.filter((t) => !recs.some((r) => r.txnId === t.id));
  const unreconciledAmount = unreconciled.reduce((a, t) => a + t.amount, 0);
  const collectionRate = pct(collected, demand);

  const byDate = useMemo(() => {
    const map: Record<string, number> = {};
    success.forEach((t) => { map[t.date] = (map[t.date] ?? 0) + t.amount; });
    return Object.keys(map).sort().slice(-6).map((d) => ({ name: fmtDate(d, { day: '2-digit', month: 'short' }), Amount: map[d] }));
  }, [success]);
  const byMethod = useMemo(() => {
    const map: Record<string, number> = {};
    success.forEach((t) => { map[t.method] = (map[t.method] ?? 0) + t.amount; });
    return Object.keys(map).map((m) => ({ name: m, value: map[m] }));
  }, [success]);

  const recent = [...fees].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 7);
  const departmentRows = useMemo(() => {
    const map: Record<string, { dept: string; demand: number; collected: number; students: number; due: number }> = {};
    students.forEach((s) => { const d = s.department; map[d] = map[d] ?? { dept: d, demand: 0, collected: 0, students: 0, due: 0 }; map[d].demand += s.feeTotal; map[d].collected += s.feePaid; map[d].students += 1; map[d].due += s.feeTotal - s.feePaid; });
    return Object.values(map).sort((a, b) => b.due - a.due);
  }, [students]);

  return (
    <div>
      <PageHeader eyebrow={`Finance office · ${fmtDate(new Date().toISOString(), { weekday: 'long', day: '2-digit', month: 'short' })}`} title="Finance Dashboard" subtitle={`Welcome, ${user.name.split(' ')[0]}. Monitor fee demand, collections, online payments and reconciliation. Every figure below is from the local demo ledger; no real payment gateway is connected.`}
        actions={<><Button variant="secondary" onClick={() => navigate('/app/accountant/reconciliation')}><Scale className="h-4 w-4" />Reconcile{unreconciled.length ? ` (${unreconciled.length})` : ''}</Button><Button onClick={() => navigate('/app/accountant/collect')}><IndianRupee className="h-4 w-4" />Collect fee</Button></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total fee demand', value: inr(demand, true), hint: `${students.length} students on the fee roll`, icon: Wallet, tone: 'brand', to: '/app/accountant/fee-records' },
          { label: 'Collected', value: inr(collected, true), hint: `${collectionRate}% of demand · ${success.length} successful receipts`, icon: TrendingUp, tone: 'green', to: '/app/accountant/receipts' },
          { label: 'Outstanding', value: inr(outstanding, true), hint: `${dueStudents.length} student(s) with a balance due`, icon: AlertTriangle, tone: 'amber', to: '/app/accountant/pending' },
          { label: 'Awaiting reconciliation', value: inr(unreconciledAmount, true), hint: `${unreconciled.length} online payment(s) to match with settlement`, icon: Scale, tone: unreconciled.length ? 'blue' : 'green', to: '/app/accountant/reconciliation' },
        ].map((k) => (
          <button key={k.label} onClick={() => navigate(k.to)} className="card !p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-muted">{k.label}</span><k.icon className={cn('h-4 w-4', k.tone === 'amber' ? 'text-amber-500' : k.tone === 'blue' ? 'text-sky-500' : k.tone === 'green' ? 'text-brand-600' : 'text-brand-600')} /></div>
            <div className={cn('mt-1.5 font-display text-[26px] font-extrabold leading-none', k.tone === 'amber' && 'text-amber-600 dark:text-amber-300', k.tone === 'green' && 'text-brand-700 dark:text-brand-300')}>{k.value}</div>
            <div className="mt-1.5 text-[11px] leading-snug text-muted">{k.hint}</div>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Card className="!p-4"><div className="flex items-center justify-between"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Collection progress</div><Badge tone={collectionRate >= 80 ? 'green' : 'amber'}>{collectionRate}%</Badge></div><Progress value={collectionRate} tone={collectionRate >= 80 ? 'brand' : 'amber'} className="mt-3" /><div className="mt-2 flex justify-between text-[11.5px] text-muted"><span>{inr(collected)} received</span><span>{inr(outstanding)} pending</span></div></Card>
        <Card className="!p-4"><div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-muted">Payments needing follow-up</span><CreditCard className="h-4 w-4 text-muted" /></div><div className="mt-2 flex flex-wrap gap-2">{failed.length > 0 && <Badge tone="red">{failed.length} failed</Badge>}{pendingTxns.length > 0 && <Badge tone="amber">{pendingTxns.length} pending</Badge>}{refunded.length > 0 && <Badge tone="gray">{refunded.length} refunded</Badge>}{failed.length + pendingTxns.length + refunded.length === 0 && <Badge tone="green">Nothing pending</Badge>}</div><div className="mt-2 text-[11.5px] leading-relaxed text-muted">{failed.length ? `${failed.map((t) => t.studentName.split(' ')[0]).join(', ')} had a failed online payment. Send a reminder from Online Transactions.` : 'No failed or pending online payment in the ledger.'}</div></Card>
        <Card className="!p-4"><div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wider text-muted">Quick actions</span><FileBarChart className="h-4 w-4 text-muted" /></div><div className="mt-2.5 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => navigate('/app/accountant/reports')}>Financial reports</Button><Button size="sm" variant="secondary" onClick={() => navigate('/app/accountant/expenses')}>Expenses</Button><Button size="sm" variant="secondary" onClick={() => navigate('/app/accountant/invoices')}>Invoices</Button><Button size="sm" variant="secondary" onClick={() => navigate('/app/accountant/refunds')}>Refunds</Button></div></Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Card className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-display text-[15px] font-bold">Fee collections · recent days</h3><p className="mt-0.5 text-xs text-muted">Successful payments recorded per day in the demo ledger</p></div><button onClick={() => navigate('/app/accountant/reports')} className="text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Detailed report</button></div>
            <div className="mt-4 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDate} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(120,130,120,0.16)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fill: '#9FB0C7' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [inr(Number(v)), 'Collected']} />
                  <Bar dataKey="Amount" fill="#356AE6" radius={[7, 7, 0, 0]} barSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Recent fee transactions</h3><p className="mt-0.5 text-xs text-muted">Latest activity across online and offline collection</p></div><button onClick={() => navigate('/app/accountant/transactions')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline dark:text-brand-300">All transactions <ArrowRight className="h-3 w-3" /></button></div>
            <div className="divide-y divide-line">
              {recent.map((t) => { const Icon = methodIcon(t.method); return (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', t.status === 'success' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : t.status === 'failed' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : t.status === 'refunded' ? 'bg-ink/5 text-muted' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}><Icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{t.studentName} <span className="font-mono text-[10.5px] font-normal text-muted">· {t.studentId}</span></div><div className="mt-0.5 truncate text-[11px] text-muted">{t.purpose} · {t.method} · {fmtDate(t.date)}</div></div>
                  <div className="shrink-0 text-right"><div className="text-[12.5px] font-bold tabular-nums text-ink">{inr(t.amount)}</div><StatusPill status={t.status} className="mt-0.5 !px-1.5 !py-0.5 !text-[9.5px]" /></div>
                </div>
              ); })}
              {recent.length === 0 && <EmptyState icon={ReceiptText} title="No transactions yet" description="Collect the first fee payment to see it here." />}
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card className="min-w-0">
            <div><h3 className="font-display text-[15px] font-bold">Collections by payment method</h3><p className="mt-0.5 text-xs text-muted">Share of successful fee receipts</p></div>
            <div className="mt-2 grid items-center gap-3 sm:grid-cols-[1fr_1fr]">
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={44} outerRadius={72} paddingAngle={3} strokeWidth={0}>{byMethod.map((_, i) => <Cell key={i} fill={CHART_COLORS_FALLBACK[i % CHART_COLORS_FALLBACK.length]} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(v) => inr(Number(v))} /></PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">{byMethod.map((m, i) => <div key={m.name} className="flex items-center justify-between gap-2 text-[11.5px]"><span className="flex items-center gap-1.5 text-muted"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CHART_COLORS_FALLBACK[i % CHART_COLORS_FALLBACK.length] }} />{m.name}</span><span className="font-semibold tabular-nums text-ink">{inr(m.value, true)}</span></div>)}</div>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">UPI dominates collections. Cash receipts are recorded at the counter; online payments await bank settlement reconciliation.</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Outstanding by department</h3><p className="mt-0.5 text-xs text-muted">Where follow-up reminders matter most</p></div><button onClick={() => navigate('/app/accountant/pending')} className="text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Pending list</button></div>
            <div className="mt-3 space-y-2.5">{departmentRows.slice(0, 5).map((d) => <div key={d.dept} className="rounded-xl border border-line px-3 py-2.5"><div className="flex items-center justify-between text-[12px]"><span className="font-semibold text-ink">{d.dept} <span className="font-normal text-muted">· {d.students} students</span></span><span className="font-bold tabular-nums text-amber-700 dark:text-amber-300">{inr(d.due, true)}</span></div><div className="mt-1.5 flex items-center gap-2"><Progress value={pct(d.collected, d.demand)} tone={pct(d.collected, d.demand) >= 80 ? 'brand' : 'amber'} /><span className="w-9 shrink-0 text-right text-[10.5px] font-semibold text-muted">{pct(d.collected, d.demand)}%</span></div></div>)}</div>
          </Card>

          <Card>
            <div className="flex items-center justify-between"><h3 className="font-display text-[15px] font-bold">Finance office updates</h3><Badge tone="gray">{notifications.length}</Badge></div>
            <div className="mt-3 space-y-2">{notifications.slice(0, 3).map((n) => <div key={n.id} className="rounded-xl border border-line bg-elevated px-3 py-2.5"><div className="text-[12px] font-semibold text-ink">{n.title}</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{n.message}</div></div>)}{notifications.length === 0 && <p className="text-[12px] text-muted">No finance updates right now.</p>}</div>
          </Card>
        </div>
      </div>

      <Card className="mt-5 !border-amber-300/60 !bg-amber-50/60 dark:!border-amber-500/20 dark:!bg-amber-500/[0.07]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" /><div><div className="text-[13px] font-bold text-amber-900 dark:text-amber-100">Demo ledger notice</div><p className="mt-0.5 max-w-3xl text-[12px] leading-relaxed text-amber-900/80 dark:text-amber-100/70">Fee collection, refunds and reconciliation here update the browser workspace only. Razorpay order creation, signature verification, webhooks and real bank settlement are not connected. In production, a payment is marked paid only after server-side signature verification.</p></div></div>
          <Button size="sm" variant="amber" className="shrink-0" onClick={() => navigate('/app/accountant/reconciliation')}><Scale className="h-3.5 w-3.5" />Open reconciliation</Button>
        </div>
      </Card>
    </div>
  );
}

/* Small helper re-exported for convenience in other accountant screens */
export function refundStatusTone(status: FeeTransaction['status']) {
  return status === 'refunded' ? 'gray' : status === 'success' ? 'green' : status === 'failed' ? 'red' : 'amber';
}

export type { FeeTransaction };
void CHART_COLORS; void CheckCircle2; void RefreshCw; void XCircle;
