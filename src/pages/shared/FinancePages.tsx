import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BellRing, CheckCircle2, CreditCard, Download, IndianRupee, Printer, ReceiptText, RefreshCw, Search, ShieldCheck, Wallet, XCircle } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Progress, SearchInput, Select, StatusPill } from '../../components/ui';
import { CHART_COLORS, cn, downloadCSV, fmtDate, inr, num, pct } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';
import type { FeeTransaction, Student } from '../../types';

/* ------------------------------ Receipt modal ----------------------------- */
export function ReceiptModal({ txn, open, onClose }: { txn: FeeTransaction | null; open: boolean; onClose: () => void }) {
  const schools = useERP((s) => s.schools);
  if (!txn) return null;
  const school = schools.find((c) => c.id === txn.tenantId);
  return (
    <Modal open={open} onClose={onClose} title="Payment receipt" description="Demo receipt generated in the browser. No real payment was processed." size="md"
      footer={<><Button variant="secondary" onClick={() => downloadCSV(`${txn.receiptNo.replace(/\//g, '-')}.csv`, [{ Receipt: txn.receiptNo, Student: txn.studentName, ID: txn.studentId, Amount: txn.amount, Method: txn.method, Date: txn.date, Purpose: txn.purpose, Status: txn.status }])}><Download className="h-4 w-4" />Download</Button><Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print / save PDF</Button></>}
    >
      <div className="print-area">
        <div className="rounded-2xl border border-line bg-elevated p-5">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div><div className="font-display text-[17px] font-extrabold">{school?.name}</div><div className="mt-0.5 text-[11.5px] text-muted">{school?.city}, {school?.state} · {school?.code}</div></div>
            <div className="text-right"><div className="text-[10px] font-bold uppercase tracking-wider text-muted">Receipt</div><div className="mt-1 font-mono text-[11.5px] font-semibold">{txn.receiptNo}</div></div>
          </div>
          <div className="grid grid-cols-2 gap-4 py-4 text-[12.5px]">
            <div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Received from</div><div className="mt-1 font-semibold text-ink">{txn.studentName}</div><div className="font-mono text-[11px] text-muted">{txn.studentId}</div></div>
            <div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Payment details</div><div className="mt-1 font-semibold text-ink">{txn.method} · {fmtDate(txn.date)}</div><div className="font-mono text-[11px] text-muted">{txn.id}</div></div>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between text-[12.5px]"><span className="text-muted">Purpose</span><span className="max-w-[60%] text-right font-medium text-ink">{txn.purpose}</span></div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3"><span className="text-[12.5px] font-semibold text-muted">Amount paid</span><span className="font-display text-[24px] font-extrabold text-ink">{inr(txn.amount)}</span></div>
          </div>
          <div className="mt-4 flex items-center justify-between text-[10.5px] text-muted"><span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />Recorded in demo ledger · {txn.status}</span><span>Computer-generated receipt</span></div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------ Payment modal ----------------------------- */
function PaymentModal({ open, onClose, students, defaultStudentId, actor, onPaid }: { open: boolean; onClose: () => void; students: Student[]; defaultStudentId?: string; actor: string; onPaid: (txn: FeeTransaction) => void }) {
  const payFee = useERP((s) => s.payFee);
  const toast = useERP((s) => s.toast);
  const eligible = students.filter((s) => s.feeTotal - s.feePaid > 0);
  const [studentId, setStudentId] = useState(defaultStudentId ?? eligible[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<FeeTransaction['method']>('UPI');
  const [purpose, setPurpose] = useState('Semester 5 tuition — outstanding balance');
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const student = students.find((s) => s.id === studentId);
  const due = student ? student.feeTotal - student.feePaid : 0;

  useEffect(() => {
    if (!open) return;
    const id = defaultStudentId ?? eligible[0]?.id ?? '';
    setStudentId(id);
    const st = students.find((s) => s.id === id);
    setAmount(st ? String(st.feeTotal - st.feePaid) : '');
    setMethod('UPI'); setError(''); setProcessing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultStudentId]);

  const pickStudent = (id: string) => {
    setStudentId(id);
    const st = students.find((s) => s.id === id);
    setAmount(st ? String(st.feeTotal - st.feePaid) : '');
    setError('');
  };

  const submit = () => {
    setError('');
    const n = Number(amount);
    if (!student) { setError('Select a student.'); return; }
    if (!Number.isFinite(n) || n <= 0) { setError('Enter a valid amount greater than zero.'); return; }
    if (n > due) { setError(`Amount cannot exceed the outstanding balance of ${inr(due)}.`); return; }
    setProcessing(true);
    setTimeout(() => {
      const result = payFee(student.id, n, method, purpose, actor);
      setProcessing(false);
      if (!result.ok || !result.txn) { setError(result.message); return; }
      toast('Payment successful', 'success', result.message);
      onClose();
      onPaid(result.txn);
    }, 750);
  };

  return (
    <Modal open={open} onClose={onClose} title="Pay fees online" description="Demo checkout. Payment success is simulated on the client; Razorpay order creation and signature verification run on the server once keys are configured."
      footer={<><Button variant="secondary" onClick={onClose} disabled={processing}>Cancel</Button><Button onClick={submit} loading={processing} disabled={!eligible.length || due <= 0}><ShieldCheck className="h-4 w-4" />{processing ? 'Processing payment…' : `Pay ${amount ? inr(Number(amount) || 0) : ''}`}</Button></>}
    >
      {eligible.length === 0 ? <EmptyState icon={CheckCircle2} title="No outstanding fees" description="Every student in this account has cleared their fees." /> : (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100">
            <CreditCard className="h-4 w-4 shrink-0" /><span><span className="font-bold">Demo mode:</span> no money moves and no card or UPI details are collected. The payment is recorded in the local ledger.</span>
          </div>
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div><label className="label">Student</label><Select value={studentId} onChange={(e) => pickStudent(e.target.value)} disabled={!!defaultStudentId && eligible.length > 1 && defaultStudentId === studentId}>{eligible.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.id} · {s.className} · due {inr(s.feeTotal - s.feePaid)}</option>)}</Select></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Amount (₹)</label><input type="number" min={1} max={due} value={amount} onChange={(e) => setAmount(e.target.value)} className="field font-semibold tabular-nums" /><div className="mt-1.5 flex items-center gap-2 text-[11.5px] text-muted"><span>Outstanding: <span className="font-semibold text-ink">{inr(due)}</span></span><button type="button" onClick={() => setAmount(String(due))} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">Pay full</button></div></div>
            <div><label className="label">Payment method</label><Select value={method} onChange={(e) => setMethod(e.target.value as FeeTransaction['method'])}>{['UPI', 'Card', 'Net Banking'].map((m) => <option key={m} value={m}>{m}</option>)}</Select></div>
          </div>
          <div><label className="label">Purpose</label><input value={purpose} onChange={(e) => setPurpose(e.target.value)} className="field" /></div>
          <div className="rounded-2xl border border-line bg-elevated p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment summary</div>
            <div className="mt-2.5 space-y-1.5 text-[12.5px]"><div className="flex justify-between"><span className="text-muted">Student</span><span className="font-semibold">{student?.name ?? '—'}</span></div><div className="flex justify-between"><span className="text-muted">Fee due before payment</span><span className="tabular-nums">{inr(due)}</span></div><div className="flex justify-between"><span className="text-muted">Paying now</span><span className="font-semibold tabular-nums">{inr(Number(amount) || 0)}</span></div><div className="flex justify-between border-t border-line pt-1.5"><span className="font-semibold">Balance after payment</span><span className="font-bold tabular-nums">{inr(Math.max(0, due - (Number(amount) || 0)))}</span></div></div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* --------------------------- Fee collection desk -------------------------- */
type DeskMode = 'collect' | 'fee-records' | 'pending' | 'transactions' | 'receipts' | 'refunds' | 'reports';

export function FeeCollectionPage({ mode }: { mode: DeskMode }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { payFee, refundTransaction, sendNotification, toast } = store;
  const [search, setSearch] = useState('');
  const [dueFilter, setDueFilter] = useState(mode === 'pending' ? 'due' : 'all');
  const [txnFilter, setTxnFilter] = useState('all');
  const [payOpen, setPayOpen] = useState(false);
  const [payStudent, setPayStudent] = useState<string | undefined>(undefined);
  const [receipt, setReceipt] = useState<FeeTransaction | null>(null);
  const [refundTxn, setRefundTxn] = useState<FeeTransaction | null>(null);
  const [reminded, setReminded] = useState<Record<string, boolean>>({});

  const students = store.students.filter((s) => s.tenantId === user.tenantId);
  const fees = store.feeTransactions.filter((f) => f.tenantId === user.tenantId);
  const demand = students.reduce((a, s) => a + s.feeTotal, 0);
  const collected = students.reduce((a, s) => a + s.feePaid, 0);
  const outstanding = demand - collected;
  const dueStudents = students.filter((s) => s.feeTotal - s.feePaid > 0);
  const filteredStudents = students.filter((s) => {
    const due = s.feeTotal - s.feePaid;
    if ((mode === 'pending' || dueFilter === 'due') && due <= 0) return false;
    if (dueFilter === 'clear' && due > 0) return false;
    if (search.trim() && !`${s.name} ${s.id} ${s.className} ${s.department}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  const filteredTxns = fees.filter((t) => {
    if (mode === 'refunds' || mode === 'receipts') { if (t.status !== 'success') return false; }
    if (txnFilter !== 'all' && t.status !== txnFilter) return false;
    if (search.trim() && !`${t.id} ${t.studentName} ${t.studentId} ${t.receiptNo} ${t.method} ${t.purpose}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const remind = (s: Student) => {
    const due = s.feeTotal - s.feePaid;
    const key = `fee-reminder:${s.id}:${new Date().toISOString().slice(0, 10)}`;
    const parent = store.users.find((u) => u.role === 'parent' && u.tenantId === s.tenantId && u.childIds?.includes(s.id));
    const target = parent ? { recipientRole: 'parent' as const, recipientUserId: parent.id } : { recipientRole: 'student' as const, recipientUserId: store.users.find((u) => u.studentId === s.id)?.id };
    sendNotification({ tenantId: s.tenantId, ...target, studentId: s.id, title: `Fee due reminder: ${inr(due)} outstanding`, message: `${s.name} (${s.id}) has an outstanding balance of ${inr(due)} for the current semester. Please pay before the due date to avoid a late fee. Pay online from Fee Management.`, category: 'fee', severity: 'warning', channels: ['inapp', 'push', 'email'], link: parent ? '/app/parent/fees' : '/app/student/fees', dedupeKey: key });
    setReminded((r) => ({ ...r, [s.id]: true }));
    toast('Fee reminder queued', 'success', `${s.name}'s ${parent ? 'parent' : 'student account'} was notified about ${inr(due)} outstanding.`);
  };

  const openPay = (id?: string) => { setPayStudent(id); setPayOpen(true); };

  const headerTitle = ({ collect: 'Fee Collection', 'fee-records': 'Student Fee Records', pending: 'Pending Payments', transactions: 'Online Transactions', receipts: 'Receipts', refunds: 'Refund Management', reports: 'Financial Reports' } as const)[mode];
  const headerSub = ({
    collect: 'Fee demand, collections and outstanding balances for the current semester. Record counter payments or send due reminders.',
    'fee-records': 'Every student fee account with paid amount, outstanding balance and payment progress.',
    pending: 'Students with an outstanding fee balance, sorted by amount due.',
    transactions: 'All online and counter transactions recorded in the demo ledger.',
    receipts: 'Successful payments with downloadable and printable receipts.',
    refunds: 'Review successful payments and process refunds with a full audit trail.',
    reports: 'Collection trends, payment mix and department-wise outstanding analysis.',
  } as const)[mode];

  return (
    <div>
      <PageHeader
        eyebrow="Finance office"
        title={headerTitle} subtitle={headerSub}
        actions={
          <>
            <Button variant="secondary" onClick={() => downloadCSV(`${mode}.csv`, (mode === 'collect' || mode === 'fee-records' || mode === 'pending' ? filteredStudents.map((s) => ({ Student: s.name, ID: s.id, Class: s.className, Total: s.feeTotal, Paid: s.feePaid, Due: s.feeTotal - s.feePaid })) : filteredTxns.map((t) => ({ Transaction: t.id, Student: t.studentName, StudentID: t.studentId, Amount: t.amount, Method: t.method, Status: t.status, Date: t.date, Receipt: t.receiptNo, Purpose: t.purpose }))))}><Download className="h-4 w-4" />Export</Button>
            {(mode === 'collect' || mode === 'pending' || mode === 'fee-records') && <Button onClick={() => openPay()}><IndianRupee className="h-4 w-4" />Collect payment</Button>}
          </>
        }
      />

      {mode !== 'reports' && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total fee demand', value: inr(demand, true), hint: `${students.length} students · current semester`, icon: Wallet },
            { label: 'Collected', value: inr(collected, true), hint: `${pct(collected, demand)}% of total demand`, icon: CheckCircle2, tone: 'green' },
            { label: 'Outstanding', value: inr(outstanding, true), hint: `${dueStudents.length} students with a balance`, icon: BellRing, tone: outstanding > 0 ? 'amber' : 'green' },
            { label: 'Collection rate', value: `${pct(collected, demand)}%`, hint: `${fees.filter((f) => f.status === 'success').length} successful transactions`, icon: CreditCard, tone: 'blue' },
          ].map((s) => (
            <Card key={s.label} className="!p-4">
              <div className="flex items-center justify-between"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{s.label}</div><s.icon className={cn('h-4 w-4', s.tone === 'green' ? 'text-brand-600' : s.tone === 'amber' ? 'text-amber-500' : s.tone === 'blue' ? 'text-sky-500' : 'text-muted')} /></div>
              <div className="mt-1.5 font-display text-[25px] font-extrabold">{s.value}</div>
              <div className="mt-0.5 text-[11.5px] text-muted">{s.hint}</div>
            </Card>
          ))}
        </div>
      )}

      {mode === 'reports' ? (
        <ReportsView students={students} fees={fees} demand={demand} collected={collected} />
      ) : mode === 'transactions' || mode === 'receipts' || mode === 'refunds' ? (
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search transactions, students, receipts…" />
            {mode === 'transactions' && <Select value={txnFilter} onChange={(e) => setTxnFilter(e.target.value)} className="w-full sm:w-[160px]"><option value="all">All statuses</option>{['success', 'pending', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select>}
          </div>
          {filteredTxns.length === 0 ? <EmptyState icon={ReceiptText} title="No transactions found" description="Change the search or filter to see recorded payments." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Transaction</th><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Amount</th><th className="border-b border-line px-4 py-3">Method</th><th className="border-b border-line px-4 py-3">Date</th><th className="border-b border-line px-4 py-3">Receipt</th><th className="border-b border-line px-4 py-3">Status</th><th className="border-b border-line px-4 py-3 text-right">Action</th></tr></thead>
                <tbody>
                  {filteredTxns.map((t) => (
                    <tr key={t.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3"><div className="font-mono text-[11.5px] font-semibold text-ink">{t.id}</div><div className="mt-0.5 max-w-[190px] truncate text-[11px] text-muted">{t.purpose}</div></td>
                      <td className="px-4 py-3 text-[12.5px]"><div className="font-semibold text-ink">{t.studentName}</div><div className="font-mono text-[10.5px] text-muted">{t.studentId}</div></td>
                      <td className="px-4 py-3 text-[12.5px] font-semibold tabular-nums">{inr(t.amount)}</td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">{t.method}</td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">{fmtDate(t.date)}</td>
                      <td className="px-4 py-3 font-mono text-[10.5px] text-muted">{t.receiptNo}</td>
                      <td className="px-4 py-3"><StatusPill status={t.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {mode === 'refunds' ? <Button size="sm" variant="secondary" onClick={() => setRefundTxn(t)}><RefreshCw className="h-3.5 w-3.5" />Refund</Button> : t.status === 'success' ? <Button size="sm" variant="secondary" onClick={() => setReceipt(t)}><ReceiptText className="h-3.5 w-3.5" />View receipt</Button> : <span className="text-[11px] text-muted">No receipt</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by student, ID, class…" />
            {mode !== 'pending' && <Select value={dueFilter} onChange={(e) => setDueFilter(e.target.value)} className="w-full sm:w-[170px]"><option value="all">All students</option><option value="due">With balance due</option><option value="clear">Fully paid</option></Select>}
          </div>
          {filteredStudents.length === 0 ? <EmptyState icon={CheckCircle2} title={mode === 'pending' ? 'No pending payments' : 'No students found'} description={mode === 'pending' ? 'Every student in this school has cleared their fee balance.' : 'Change the search or filter to find a student.'} /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th><th className="border-b border-line px-4 py-3">Total fee</th><th className="border-b border-line px-4 py-3">Paid</th><th className="border-b border-line px-4 py-3">Balance</th><th className="border-b border-line px-4 py-3">Progress</th><th className="border-b border-line px-4 py-3 text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredStudents.map((s) => {
                    const due = s.feeTotal - s.feePaid;
                    return (
                      <tr key={s.id} className="border-b border-line/70 last:border-0 hover:bg-canvas/60">
                        <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id}</div></div></div></td>
                        <td className="px-4 py-3 text-[12.5px] text-muted">{s.className}</td>
                        <td className="px-4 py-3 text-[12.5px] tabular-nums text-ink/75">{inr(s.feeTotal)}</td>
                        <td className="px-4 py-3 text-[12.5px] tabular-nums text-ink/75">{inr(s.feePaid)}</td>
                        <td className={cn('px-4 py-3 text-[12.5px] font-bold tabular-nums', due > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-brand-700 dark:text-brand-300')}>{due > 0 ? inr(due) : 'Cleared'}</td>
                        <td className="px-4 py-3"><div className="flex items-center gap-2"><Progress value={pct(s.feePaid, s.feeTotal)} tone={due > 0 ? 'amber' : 'brand'} className="w-20" /><span className="text-[11.5px] tabular-nums text-muted">{pct(s.feePaid, s.feeTotal)}%</span></div></td>
                        <td className="px-4 py-3"><div className="flex justify-end gap-1.5">{due > 0 ? <><Button size="sm" variant="ghost" onClick={() => remind(s)} disabled={!!reminded[s.id]}><BellRing className="h-3.5 w-3.5" />{reminded[s.id] ? 'Reminded' : 'Remind'}</Button><Button size="sm" onClick={() => openPay(s.id)}><IndianRupee className="h-3.5 w-3.5" />Collect</Button></> : <Badge tone="green" dot>Paid in full</Badge>}</div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] text-muted">Counter collections and online payments both update the student ledger immediately. Demo gateway only; Razorpay settlement is not connected.</div>
        </Card>
      )}

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} students={students} defaultStudentId={payStudent} actor={`${user.name} (${user.role === 'accountant' ? 'Accountant' : 'Admin'})`} onPaid={(txn) => setReceipt(txn)} />
      <ReceiptModal txn={receipt} open={!!receipt} onClose={() => setReceipt(null)} />
      <Modal open={!!refundTxn} onClose={() => setRefundTxn(null)} title="Process refund" description="The payment will be marked refunded and the amount will be removed from the student's paid total." size="sm"
        footer={<><Button variant="secondary" onClick={() => setRefundTxn(null)}>Cancel</Button><Button variant="danger" onClick={() => { if (!refundTxn) return; const res = refundTransaction(refundTxn.id, `${user.name} (Accountant)`); toast(res.ok ? 'Refund recorded' : 'Refund failed', res.ok ? 'success' : 'error', res.message); setRefundTxn(null); }}>Confirm refund</Button></>}
      >
        {refundTxn && <div className="rounded-2xl border border-line bg-elevated p-4 text-[13px]"><div className="font-bold text-ink">{refundTxn.studentName} · {inr(refundTxn.amount)}</div><div className="mt-1 text-muted">{refundTxn.id} · {refundTxn.method} · {fmtDate(refundTxn.date)}</div><p className="mt-3 text-[12px] leading-relaxed text-muted">In production, this creates a Razorpay refund via the server and waits for the refund webhook before closing the ledger entry.</p></div>}
      </Modal>
    </div>
  );
}

function ReportsView({ students, fees, demand, collected }: { students: Student[]; fees: FeeTransaction[]; demand: number; collected: number }) {
  const byDate = useMemo(() => {
    const map = new Map<string, number>();
    fees.filter((f) => f.status === 'success').forEach((f) => map.set(f.date, (map.get(f.date) ?? 0) + f.amount));
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date: fmtDate(date, { day: '2-digit', month: 'short' }), amount }));
  }, [fees]);
  const byMethod = useMemo(() => {
    const map = new Map<string, number>();
    fees.filter((f) => f.status === 'success').forEach((f) => map.set(f.method, (map.get(f.method) ?? 0) + f.amount));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [fees]);
  const byDept = useMemo(() => {
    const map = new Map<string, { due: number; collected: number; demand: number }>();
    students.forEach((s) => {
      const d = map.get(s.department) ?? { due: 0, collected: 0, demand: 0 };
      d.due += s.feeTotal - s.feePaid; d.collected += s.feePaid; d.demand += s.feeTotal;
      map.set(s.department, d);
    });
    return Array.from(map.entries()).map(([dept, v]) => ({ dept, ...v, rate: pct(v.collected, v.demand) }));
  }, [students]);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Daily collections</h3><p className="mt-0.5 text-xs text-muted">Successful payments · last 10 days</p></div><Button size="sm" variant="ghost" onClick={() => downloadCSV('daily-collections.csv', byDate)}><Download className="h-3.5 w-3.5" />CSV</Button></div>
          <div className="mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byDate} margin={{ top: 10, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                <XAxis dataKey="date" tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10.5, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [inr(Number(v)), 'Collected']} />
                <Bar dataKey="amount" fill="#356AE6" radius={[6, 6, 2, 2]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h3 className="font-display text-[15px] font-bold">Payment method mix</h3><p className="mt-0.5 text-xs text-muted">Share of successful collections</p>
          <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-[210px] w-full sm:w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} stroke="none">{byMethod.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => inr(Number(v))} /></PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full space-y-2.5 sm:w-1/2">{byMethod.map((m, i) => <div key={m.name} className="flex items-center justify-between text-[12.5px]"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />{m.name}</span><span className="font-semibold tabular-nums">{inr(m.value, true)}</span></div>)}</div>
          </div>
        </Card>
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Department-wise fee position</h3><p className="mt-0.5 text-xs text-muted">Demand, collected and outstanding by department</p></div><Badge tone="green">Overall {pct(collected, demand)}% collected</Badge></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left">
            <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Department</th><th className="border-b border-line px-5 py-3">Demand</th><th className="border-b border-line px-5 py-3">Collected</th><th className="border-b border-line px-5 py-3">Outstanding</th><th className="border-b border-line px-5 py-3">Collection rate</th></tr></thead>
            <tbody>
              {byDept.map((d) => <tr key={d.dept} className="border-b border-line/70 last:border-0"><td className="px-5 py-3.5 text-[13px] font-semibold text-ink">{d.dept}</td><td className="px-5 py-3.5 text-[13px] tabular-nums">{inr(d.demand)}</td><td className="px-5 py-3.5 text-[13px] tabular-nums">{inr(d.collected)}</td><td className="px-5 py-3.5 text-[13px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">{inr(d.due)}</td><td className="px-5 py-3.5"><div className="flex items-center gap-2"><Progress value={d.rate} className="w-24" tone={d.rate >= 80 ? 'brand' : 'amber'} /><span className="text-[12px] font-semibold tabular-nums">{d.rate}%</span></div></td></tr>)}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------- Personal fees (student/parent) ------------------ */
export function PersonalFeesPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const [payOpen, setPayOpen] = useState(false);
  const [payFor, setPayFor] = useState<string | undefined>(undefined);
  const [receipt, setReceipt] = useState<FeeTransaction | null>(null);
  const scopeIds = user.role === 'student' ? [user.studentId!] : user.childIds ?? [];
  const children = store.students.filter((s) => s.tenantId === user.tenantId && scopeIds.includes(s.id));
  const fees = store.feeTransactions.filter((f) => f.tenantId === user.tenantId && scopeIds.includes(f.studentId));
  const totalDue = children.reduce((a, s) => a + (s.feeTotal - s.feePaid), 0);
  const totalPaid = children.reduce((a, s) => a + s.feePaid, 0);
  const totalFee = children.reduce((a, s) => a + s.feeTotal, 0);
  const nextDue = children.find((s) => s.feeTotal - s.feePaid > 0);

  const startPay = (studentId?: string) => { setPayFor(studentId ?? children.find((s) => s.feeTotal - s.feePaid > 0)?.id); setPayOpen(true); };

  return (
    <div>
      <PageHeader
        eyebrow={user.role === 'parent' ? 'Family fee account' : 'My fee account'}
        title="Fee Management"
        subtitle="View your fee structure, outstanding balance, payment history and pay securely online. Payments are simulated in this demo."
        actions={<Button onClick={() => startPay()} disabled={totalDue <= 0}><IndianRupee className="h-4 w-4" />{totalDue > 0 ? `Pay fees · ${inr(totalDue)}` : 'All fees paid'}</Button>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total fee', value: inr(totalFee, true), hint: `${children.length} student${children.length > 1 ? 's' : ''} · current semester` },
          { label: 'Paid so far', value: inr(totalPaid, true), hint: `${pct(totalPaid, totalFee)}% of total fee`, tone: 'green' },
          { label: 'Outstanding', value: inr(totalDue, true), hint: nextDue ? `Due for ${nextDue.name.split(' ')[0]} by 28 Dec 2026` : 'Nothing pending', tone: totalDue > 0 ? 'amber' : 'green' },
          { label: 'Next payment', value: totalDue > 0 ? inr(nextDue ? nextDue.feeTotal - nextDue.feePaid : 0, true) : '—', hint: totalDue > 0 ? 'UPI, card or net banking' : 'No action needed' },
        ].map((s) => (
          <Card key={s.label} className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{s.label}</div><div className={cn('mt-1.5 font-display text-[25px] font-extrabold', s.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{s.value}</div><div className="mt-0.5 text-[11.5px] text-muted">{s.hint}</div></Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          {children.map((s) => {
            const due = s.feeTotal - s.feePaid;
            return (
              <Card key={s.id} padded={false} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5"><Avatar name={s.name} src={s.photo} size="lg" /><div><div className="font-display text-[16px] font-bold text-ink">{s.name}</div><div className="mt-0.5 text-[12px] text-muted">{s.className} · {s.id} · Semester {s.semester}</div></div></div>
                  {due > 0 ? <Button onClick={() => startPay(s.id)}><IndianRupee className="h-4 w-4" />Pay {inr(due)}</Button> : <Badge tone="green" dot>Paid in full</Badge>}
                </div>
                <div className="grid gap-4 border-t border-line bg-elevated/60 px-5 py-4 sm:grid-cols-3">
                  <div><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Total fee</div><div className="mt-1 font-display text-[19px] font-extrabold">{inr(s.feeTotal)}</div></div>
                  <div><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Paid</div><div className="mt-1 font-display text-[19px] font-extrabold text-brand-700 dark:text-brand-300">{inr(s.feePaid)}</div></div>
                  <div><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Balance</div><div className={cn('mt-1 font-display text-[19px] font-extrabold', due > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300')}>{due > 0 ? inr(due) : 'Cleared'}</div></div>
                  <div className="sm:col-span-3"><Progress value={pct(s.feePaid, s.feeTotal)} tone={due > 0 ? 'amber' : 'brand'} /><div className="mt-1.5 flex justify-between text-[11px] text-muted"><span>{pct(s.feePaid, s.feeTotal)}% paid</span><span>Tuition + transport + hostel as applicable</span></div></div>
                </div>
              </Card>
            );
          })}
          {children.length === 0 && <Card><EmptyState icon={Wallet} title="No fee account linked" description="Ask the accounts office to link this login to a student record." /></Card>}
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Payment history</h3><p className="mt-0.5 text-xs text-muted">Successful payments and receipts</p></div><Badge tone="gray">{fees.length} records</Badge></div>
            <div className="mt-4 space-y-2.5">
              {fees.slice(0, 6).map((t) => (
                <button key={t.id} onClick={() => t.status === 'success' && setReceipt(t)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition hover:border-brand-300 hover:bg-elevated">
                  <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', t.status === 'success' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : t.status === 'failed' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>{t.status === 'success' ? <CheckCircle2 className="h-4 w-4" /> : t.status === 'failed' ? <XCircle className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}</div>
                  <div className="min-w-0 flex-1"><div className="truncate text-[12.5px] font-semibold text-ink">{t.studentName} · {t.purpose}</div><div className="mt-0.5 text-[11px] text-muted">{fmtDate(t.date)} · {t.method} · {t.receiptNo !== '—' ? t.receiptNo : 'No receipt yet'}</div></div>
                  <div className="text-right"><div className="text-[12.5px] font-bold tabular-nums">{inr(t.amount)}</div><StatusPill status={t.status} /></div>
                </button>
              ))}
              {fees.length === 0 && <div className="rounded-xl border border-dashed border-line p-6 text-center text-[12.5px] text-muted">No payments yet.</div>}
            </div>
          </Card>
          <Card className="border-brand-200/70 bg-brand-50/50 dark:border-brand-500/20 dark:bg-brand-500/[0.06]">
            <div className="flex gap-3"><ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-700 dark:text-brand-300" /><div><div className="text-[13px] font-bold">How payments are protected</div><p className="mt-1 text-[12px] leading-relaxed text-muted">In production, the server creates a Razorpay order, verifies the payment signature before marking a fee paid, and processes refunds only through the gateway webhook. This demo never collects real payment details.</p></div></div>
          </Card>
        </div>
      </div>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} students={children} defaultStudentId={payFor} actor={`${user.name} (${user.role === 'parent' ? 'Parent' : 'Student'})`} onPaid={(txn) => setReceipt(txn)} />
      <ReceiptModal txn={receipt} open={!!receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

/* ------------------------------ Reconciliation ----------------------------- */
export function ReconciliationPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addGeneric, toast } = store;
  const fees = store.feeTransactions.filter((f) => f.tenantId === user.tenantId && f.status === 'success' && f.method !== 'Cash');
  const recs = (store.generic.reconciliations ?? []).filter((r) => r.tenantId === user.tenantId);
  const [filter, setFilter] = useState('all');
  const rows = fees.map((t) => ({ txn: t, rec: recs.find((r) => r.txnId === t.id) }));
  const shown = rows.filter((r) => (filter === 'pending' ? !r.rec : filter === 'done' ? !!r.rec : true));
  const reconciledAmount = rows.filter((r) => r.rec).reduce((a, r) => a + r.txn.amount, 0);
  const pendingAmount = rows.filter((r) => !r.rec).reduce((a, r) => a + r.txn.amount, 0);

  const reconcile = (txn: FeeTransaction) => {
    addGeneric('reconciliations', { txnId: txn.id, studentName: txn.studentName, amount: txn.amount, method: txn.method, date: txn.date, status: 'Reconciled', reconciledBy: user.name, reconciledAt: new Date().toISOString().slice(0, 16).replace('T', ' ') });
    toast('Payment reconciled', 'success', `${txn.id} · ${inr(txn.amount)} matched to the bank settlement batch.`);
  };

  return (
    <div>
      <PageHeader eyebrow="Finance office" title="Payment Reconciliation" subtitle="Match online fee payments against bank settlement batches. Reconciled entries are locked with the user and timestamp in the demo audit trail."
        actions={<Button variant="secondary" onClick={() => downloadCSV('reconciliation.csv', rows.map((r) => ({ Transaction: r.txn.id, Student: r.txn.studentName, Amount: r.txn.amount, Method: r.txn.method, Date: r.txn.date, Status: r.rec ? 'Reconciled' : 'Pending' })))}><Download className="h-4 w-4" />Export</Button>}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Gateway collections</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{inr(reconciledAmount + pendingAmount, true)}</div><div className="text-[11.5px] text-muted">{rows.length} successful online payments</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Reconciled</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-brand-700 dark:text-brand-300">{inr(reconciledAmount, true)}</div><div className="text-[11.5px] text-muted">{rows.filter((r) => r.rec).length} of {rows.length} entries matched</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Awaiting reconciliation</div><div className={cn('mt-1.5 font-display text-[26px] font-extrabold', pendingAmount > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300')}>{inr(pendingAmount, true)}</div><div className="text-[11.5px] text-muted">{rows.filter((r) => !r.rec).length} payment(s) pending</div></Card>
      </div>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <div className="mr-auto flex gap-1 rounded-xl bg-canvas p-1">{[['all', 'All'], ['pending', 'Pending'], ['done', 'Reconciled']].map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={cn('rounded-lg px-3 py-1.5 text-[12px] font-semibold transition', filter === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
          <Badge tone="gray">Demo ledger · gateway settlement simulated</Badge>
        </div>
        {shown.length === 0 ? <EmptyState icon={CheckCircle2} title={filter === 'pending' ? 'All payments reconciled' : 'No payments here'} description="Every successful online payment has a matching settlement entry." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Transaction</th><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Amount</th><th className="border-b border-line px-4 py-3">Method</th><th className="border-b border-line px-4 py-3">Payment date</th><th className="border-b border-line px-4 py-3">Settlement status</th><th className="border-b border-line px-4 py-3 text-right">Action</th></tr></thead>
              <tbody>
                {shown.map(({ txn, rec }) => (
                  <tr key={txn.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3 font-mono text-[11.5px] font-semibold text-ink">{txn.id}</td>
                    <td className="px-4 py-3 text-[12.5px]"><span className="font-semibold text-ink">{txn.studentName}</span><span className="ml-1.5 font-mono text-[10.5px] text-muted">{txn.studentId}</span></td>
                    <td className="px-4 py-3 text-[12.5px] font-semibold tabular-nums">{inr(txn.amount)}</td>
                    <td className="px-4 py-3 text-[12.5px] text-muted">{txn.method}</td>
                    <td className="px-4 py-3 text-[12.5px] text-muted">{fmtDate(txn.date)}</td>
                    <td className="px-4 py-3">{rec ? <div><StatusPill status="Reconciled" /><div className="mt-1 text-[10.5px] text-muted">by {String(rec.reconciledBy)} · {String(rec.reconciledAt)}</div></div> : <StatusPill status="Pending" />}</td>
                    <td className="px-4 py-3 text-right">{rec ? <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-700 dark:text-brand-300"><CheckCircle2 className="h-3.5 w-3.5" />Matched</span> : <Button size="sm" onClick={() => reconcile(txn)}>Mark reconciled</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
