import { useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Send, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, StatusPill, Textarea } from '../../components/ui';
import { fmtDate, todayISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';

/** Teacher-facing leave page: apply for leave and track decisions. Approval is done by the HOD / admin, never by the applicant. */
export function TeacherLeavePage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const myLeaves = (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId && l.staffName === user.name);
  const [form, setForm] = useState({ type: 'Casual Leave', from: todayISO(), to: todayISO(), reason: '' });
  const [error, setError] = useState('');

  const days = () => {
    const a = new Date(form.from).getTime(); const b = new Date(form.to).getTime();
    if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
    return Math.round((b - a) / 86400000) + 1;
  };

  const submit = () => {
    if (!form.from || !form.to) { setError('Choose both the start and end date.'); return; }
    if (form.to < form.from) { setError('The end date must be on or after the start date.'); return; }
    if (!form.reason.trim()) { setError('Add a short reason for your leave request.'); return; }
    store.addGeneric('leaveRequests', { staffName: user.name, role: `${user.title ?? 'Faculty'}${user.title?.includes(user.department ?? '') ? '' : `, ${user.department ?? 'General'}`}`, type: form.type, from: form.from, to: form.to, days: days(), reason: form.reason.trim(), status: 'Pending', appliedOn: todayISO() });
    store.toast('Leave request submitted', 'success', `${form.type} for ${fmtDate(form.from)}${form.from !== form.to ? ` – ${fmtDate(form.to)}` : ''} is now waiting for HOD approval.`);
    setForm({ ...form, reason: '' }); setError('');
  };

  const pending = myLeaves.filter((l) => l.status === 'Pending').length;
  const approved = myLeaves.filter((l) => l.status === 'Approved').length;

  return (
    <div>
      <PageHeader eyebrow="Faculty workspace · leave" title="Leave Management" subtitle="Apply for casual, sick, earned or on-duty leave and track approval. Your HOD or the school admin reviews requests; you cannot approve your own leave." />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Pending approval</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-amber-600 dark:text-amber-300">{pending}</div><div className="text-[11.5px] text-muted">With the HOD / academic office</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Approved</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-brand-700 dark:text-brand-300">{approved}</div><div className="text-[11.5px] text-muted">This academic cycle</div></Card>
        <Card className="!p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Total requests</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{myLeaves.length}</div><div className="text-[11.5px] text-muted">Visible only to you and approvers</div></Card>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <h3 className="font-display text-[15px] font-bold">Apply for leave</h3>
          <p className="mt-0.5 text-xs text-muted">Submitted to the HOD, {user.department ?? 'your department'} and the school admin.</p>
          <div className="mt-4 space-y-4">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
            <div><label className="label">Leave type</label><select className="field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{['Casual Leave', 'Sick Leave', 'Earned Leave', 'On Duty'].map((t) => <option key={t}>{t}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">From</label><input type="date" className="field" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} /></div><div><label className="label">To</label><input type="date" className="field" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div></div>
            <div className="rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[12px] text-muted">Duration: <span className="font-bold text-ink">{days() || '—'} day{days() === 1 ? '' : 's'}</span></div>
            <div><label className="label">Reason</label><Textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Attending a two-day faculty development programme." /></div>
            <div className="flex justify-end"><Button onClick={submit}><Send className="h-4 w-4" />Submit request</Button></div>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Class adjustments during approved leave are arranged with the HOD. For a single-day transport duty change, also inform the transport coordinator.</div>
        </Card>
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">My leave requests</h3><p className="mt-0.5 text-xs text-muted">Applications submitted from this account</p></div><Badge tone="gray">{myLeaves.length} request{myLeaves.length === 1 ? '' : 's'}</Badge></div>
          {myLeaves.length === 0 ? <EmptyState icon={CalendarDays} title="No leave requests yet" description="Apply for leave using the form. Requests appear here with their approval status." className="!py-12" /> : (
            <div className="divide-y divide-line">{myLeaves.map((l) => (
              <div key={l.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-ink">{String(l.type)}</span><StatusPill status={String(l.status)} /></div><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</span><span>{String(l.days)} day(s)</span></div><p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/75">{String(l.reason)}</p>{l.decidedBy && <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-muted"><CheckCircle2 className="h-3 w-3 text-brand-600" />{String(l.status)} by {String(l.decidedBy)} on {fmtDate(String(l.decidedOn))}</div>}</div>
                {l.status === 'Pending' && <Button size="sm" variant="ghost" className="shrink-0 text-rose-600 hover:bg-rose-50 dark:text-rose-300" onClick={() => { store.removeGeneric('leaveRequests', l.id); store.toast('Leave request withdrawn', 'info', 'Your pending request was removed.'); }}><Trash2 className="h-3.5 w-3.5" />Withdraw</Button>}
              </div>
            ))}</div>
          )}
          <div className="flex items-start gap-2 border-t border-line bg-elevated px-5 py-3 text-[11.5px] leading-relaxed text-muted"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />Pending requests can be withdrawn. Approved or rejected requests stay on record for audit and payroll.</div>
        </Card>
      </div>
    </div>
  );
}
