import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, BellOff, CheckCheck, Download, KeyRound, Mail, Megaphone, MessageSquare, PencilLine, Search, Send, Settings2, ShieldCheck, Smartphone, UserRound, Users,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import { NotificationItem } from '../../components/NotificationCenter';
import { Badge, Button, Card, Drawer, EmptyState, Input, Modal, PageHeader, SearchInput, Select, StatusPill, Textarea, Toggle } from '../../components/ui';
import { cn, downloadCSV, fmtDateTime, nowISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useRoleNotifications } from '../../store/erp';
import type { Role } from '../../types';

/* ----------------------------- Notifications ----------------------------- */
export function NotificationsPage({ title = 'Notifications' }: { title?: string }) {
  const user = useAuth((s) => s.user)!;
  const notifications = useRoleNotifications(user.tenantId, user.role, user.id);
  const markAllRead = useERP((s) => s.markAllNotificationsRead);
  const settings = useERP((s) => s.settings);
  const updateSettings = useERP((s) => s.updateSettings);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const unread = notifications.filter((n) => !n.read).length;

  const shown = notifications.filter((n) => {
    if (tab === 'unread' && n.read) return false;
    if (tab === 'transport' && n.category !== 'transport') return false;
    if (tab === 'fee' && n.category !== 'fee') return false;
    if (tab === 'academic' && !['academic', 'exam'].includes(n.category)) return false;
    if (search.trim() && !`${n.title} ${n.message}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <PageHeader
        eyebrow="Notification centre" title={title} subtitle="Every alert for your role, with per-channel delivery status. Failed deliveries can be retried; preferences control push, SMS fallback and email."
        actions={<Button variant="secondary" onClick={() => markAllRead(user.tenantId, user.role, user.id)} disabled={!unread}><CheckCheck className="h-4 w-4" />Mark all read{unread ? ` (${unread})` : ''}</Button>}
      />
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div>
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
              <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-canvas p-1">
                {[['all', 'All'], ['unread', `Unread${unread ? ` · ${unread}` : ''}`], ['transport', 'Transport'], ['academic', 'Academic'], ['fee', 'Fees']].map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>
                ))}
              </div>
              <SearchInput value={search} onChange={setSearch} placeholder="Search notifications…" className="sm:max-w-[210px]" />
            </div>
            {shown.length === 0 ? <EmptyState icon={BellOff} title={tab === 'unread' ? 'No unread notifications' : 'No notifications here'} description="Try another tab, or clear the search. New alerts for your account will arrive here." /> : (
              <div className="space-y-2.5 p-4">
                {shown.map((n) => <NotificationItem key={n.id} n={n} onNavigate={(link) => navigateSafe(link)} />)}
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><Settings2 className="h-4 w-4" /></div><div><h3 className="font-display text-[15px] font-bold">Delivery preferences</h3><p className="text-xs text-muted">Applied to new notifications in this demo</p></div></div>
            <div className="mt-5 space-y-4">
              <Toggle checked={settings.pushEnabled} onChange={(v) => updateSettings({ pushEnabled: v })} label="Mobile push notifications" description="Parent app alerts for boarding, drop-off, absence, delays and emergencies." />
              <Toggle checked={settings.smsFallback} onChange={(v) => updateSettings({ smsFallback: v })} label="SMS fallback" description="Used when push delivery fails, and for critical transport absences." />
              <Toggle checked={settings.emailEnabled} onChange={(v) => updateSettings({ emailEnabled: v })} label="Email notifications" description="Fee reminders, results, invoices and announcements." />
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><ShieldCheck className="h-4 w-4" /></div><div><h3 className="font-display text-[15px] font-bold">How delivery works</h3><p className="text-xs text-muted">Production notification pipeline</p></div></div>
            <ol className="mt-4 space-y-3 text-[12.5px] leading-relaxed text-muted">
              <li><span className="font-semibold text-ink">1. Event is recorded once.</span> A dedupe key prevents duplicate absence or boarding alerts.</li>
              <li><span className="font-semibold text-ink">2. Channels are queued.</span> A Celery worker sends in-app, push, SMS and email independently.</li>
              <li><span className="font-semibold text-ink">3. Delivery is tracked.</span> Each channel stores queued, delivered or failed with retry counts.</li>
              <li><span className="font-semibold text-ink">4. Fallback runs.</span> Failed push on a critical transport alert triggers SMS where configured.</li>
            </ol>
            <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100"><span className="font-bold">Demo note:</span> in-app notifications are real in this session. Push, SMS and email delivery states are simulated; gateways are not connected.</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function navigateSafe(_link: string) {
  // Notification links inside the page remain visible; the bell drawer handles navigation.
}

/* -------------------------------- Profile -------------------------------- */
export function ProfilePage() {
  const user = useAuth((s) => s.user)!;
  const updateProfile = useAuth((s) => s.updateProfile);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const settings = useERP((s) => s.settings);
  const updateSettings = useERP((s) => s.updateSettings);
  const schools = useERP((s) => s.schools);
  const school = schools.find((c) => c.id === user.tenantId);
  const [prefs, setPrefs] = useState({ push: settings.pushEnabled, sms: settings.smsFallback, email: settings.emailEnabled });

  const save = () => {
    updateSettings({ pushEnabled: prefs.push, smsFallback: prefs.sms, emailEnabled: prefs.email });
    useERP.getState().toast('Preferences saved', 'success', 'Your notification delivery preferences were updated.');
  };

  return (
    <div>
      <PageHeader eyebrow="Account" title="My Profile" subtitle="Your profile photo, account details, portal permissions and notification preferences." />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ProfilePhotoPicker name={user.name} src={user.avatar} onChange={(avatar) => updateProfile({ avatar })} size="xl" />
            <div className="min-w-0"><h3 className="font-display text-[20px] font-extrabold">{user.name}</h3><p className="mt-0.5 text-[13px] text-muted">{user.title}</p><div className="mt-2 flex flex-wrap gap-1.5"><Badge tone="green">{user.role === 'superadmin' ? 'Super Admin' : user.role[0].toUpperCase() + user.role.slice(1)}</Badge><Badge tone="gray">{school?.shortName ?? 'EduSphere Platform'}</Badge></div></div>
          </div>
          <dl className="mt-6 space-y-3.5 border-t border-line pt-5 text-[13px]">
            {[['Email', user.email], ['Phone', user.phone ?? 'Not on record'], ['School / tenant', school ? `${school.name} (${school.code})` : 'EduSphere Platform'], ['Department', user.department ?? '—'], ['Authorised classes', user.assignedClasses?.join(', ') ?? '—'], ['Account ID', user.id]].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="max-w-[62%] break-words text-right font-medium text-ink">{v}</dd></div>
            ))}
          </dl>
          <div className="mt-5 rounded-xl border border-line bg-elevated px-3.5 py-3 text-[11.5px] leading-relaxed text-muted">Use the photo buttons to add, change or remove your profile image. Other profile fields are managed by the school administrator. In production, changes go through the Django API with role checks and audit logging.</div>
        </Card>
        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Notification preferences</h3>
            <p className="mt-0.5 text-xs text-muted">These settings apply to your account in the demo workspace.</p>
            <div className="mt-5 space-y-4">
              <Toggle checked={prefs.push} onChange={(v) => setPrefs({ ...prefs, push: v })} label="Mobile push" description="Transport alerts, results, fee reminders and announcements." />
              <Toggle checked={prefs.sms} onChange={(v) => setPrefs({ ...prefs, sms: v })} label="SMS fallback" description="Receive an SMS when a critical push notification fails." />
              <Toggle checked={prefs.email} onChange={(v) => setPrefs({ ...prefs, email: v })} label="Email updates" description="Fee receipts, examination notices and weekly digests." />
            </div>
            <div className="mt-5 flex justify-end"><Button onClick={save}>Save preferences</Button></div>
          </Card>
          <Card>
            <h3 className="font-display text-[15px] font-bold">Appearance & security</h3>
            <div className="mt-4 space-y-4">
              <Toggle checked={settings.theme === 'dark'} onChange={(v) => updateSettings({ theme: v ? 'dark' : 'light' })} label="Dark theme" description="Use the dark interface across all portals on this browser." />
              <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-elevated p-3.5"><div><div className="text-[13px] font-semibold">Password &amp; sessions</div><div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">Use the password configured for your account. Production uses hashed passwords, JWT sessions and optional two-factor sign-in.</div></div><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-muted" /></div>
            </div>
            <div className="mt-5 flex justify-end"><Button variant="secondary" onClick={() => { logout(); navigate('/login'); }}>Sign out / switch account</Button></div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Communication ----------------------------- */
export function CommunicationPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addGeneric, updateGeneric, toast } = store;
  const all = (store.generic.messages ?? []).filter((m) => m.tenantId === user.tenantId);
  const mine = user.role === 'admin' || user.role === 'superadmin'
    ? all
    : all.filter((m) => m.fromName === user.name || m.toName === user.name || (user.role === 'parent' && m.toName === 'All Parents'));
  const [tab, setTab] = useState<'inbox' | 'sent'>('inbox');
  const [compose, setCompose] = useState(false);
  const [selected, setSelected] = useState<(typeof mine)[number] | null>(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ to: '', subject: '', body: '' });
  const [error, setError] = useState('');

  const tenantUsers = store.users.filter((u) => u.tenantId === user.tenantId);
  const toOptions = user.role === 'teacher'
    ? [
        ...tenantUsers.filter((u) => u.role === 'parent').map((u) => `${u.name} (Parent)`),
        ...tenantUsers.filter((u) => u.role === 'admin').map((u) => `${u.name} (School Admin)`),
      ]
    : user.role === 'parent'
      ? [
          ...tenantUsers.filter((u) => u.role === 'teacher').map((u) => `${u.name} (Teacher)`),
          ...tenantUsers.filter((u) => u.role === 'admin').map((u) => `${u.name} (School Admin)`),
        ]
      : ['All Parents', 'All Faculty', 'All Students', ...tenantUsers.filter((u) => u.role === 'teacher').map((u) => `${u.name} (Teacher)`)];

  const shown = mine.filter((m) => (tab === 'inbox' ? m.fromName !== user.name : m.fromName === user.name)).filter((m) => !search.trim() || `${m.subject} ${m.body} ${m.fromName} ${m.toName}`.toLowerCase().includes(search.toLowerCase()));

  const open = (m: (typeof mine)[number]) => {
    setSelected(m);
    if (m.unread && m.fromName !== user.name) updateGeneric('messages', m.id, { unread: false });
  };

  const send = () => {
    if (!form.to || !form.subject.trim() || !form.body.trim()) { setError('Choose a recipient and add a subject and message.'); return; }
    const toName = form.to.split(' (')[0];
    addGeneric('messages', { fromName: user.name, fromRole: user.role === 'parent' ? 'Parent' : user.role === 'teacher' ? 'Teacher' : 'Admin', toName, toRole: form.to.includes('Parent') || form.to === 'All Parents' ? 'Parent' : form.to.includes('Faculty') || form.to.includes('Class Teacher') || form.to.includes('Faculty ·') ? 'Teacher' : 'Admin', subject: form.subject.trim(), body: form.body.trim(), date: new Date().toISOString().slice(0, 16).replace('T', ' '), unread: true, child: '—' });
    toast('Message sent', 'success', `Your message to ${toName} was delivered to their portal inbox (demo).`);
    setCompose(false); setForm({ to: '', subject: '', body: '' }); setError(''); setTab('sent');
  };

  return (
    <div>
      <PageHeader
        eyebrow={user.role === 'parent' ? 'Parent portal' : user.role === 'teacher' ? 'Faculty workspace' : 'School workspace'}
        title={user.role === 'parent' ? 'Teacher Communication' : user.role === 'admin' ? 'Communication' : 'Parent Communication'}
        subtitle="Secure messages between teachers and parents, plus important school notices. Messages stay inside the school workspace."
        actions={<Button onClick={() => { setCompose(true); setError(''); setForm({ to: toOptions[0] ?? '', subject: '', body: '' }); }}><PencilLine className="h-4 w-4" />Compose message</Button>}
      />
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="flex gap-1 rounded-xl bg-canvas p-1">{([['inbox', 'Inbox'], ['sent', 'Sent']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cn('rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>)}</div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search messages…" />
        </div>
        {shown.length === 0 ? <EmptyState icon={MessageSquare} title={tab === 'inbox' ? 'Your inbox is empty' : 'No sent messages yet'} description="Compose a message to start a conversation with a parent or teacher." action={<Button onClick={() => { setCompose(true); setForm({ to: toOptions[0] ?? '', subject: '', body: '' }); }}><PencilLine className="h-4 w-4" />Compose message</Button>} /> : (
          <div className="divide-y divide-line">
            {shown.map((m) => (
              <button key={m.id} onClick={() => open(m)} className="flex w-full items-start gap-3.5 px-4 py-4 text-left transition hover:bg-canvas/70">
                <Avatar name={tab === 'inbox' ? String(m.fromName) : String(m.toName)} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-ink">{tab === 'inbox' ? String(m.fromName) : `To: ${String(m.toName)}`}</span><span className="text-[11px] text-muted">{String(m.fromRole)}</span>{m.unread && tab === 'inbox' && <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />}{m.child && m.child !== 'All' && m.child !== '—' && <Badge tone="gray">Re: {String(m.child)}</Badge>}</div>
                  <div className="mt-0.5 text-[13px] font-semibold text-ink/85">{String(m.subject)}</div>
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{String(m.body)}</p>
                </div>
                <div className="hidden shrink-0 text-right text-[11px] text-muted sm:block">{String(m.date).split(' ')[0]}<br />{String(m.date).split(' ')[1]}</div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal open={compose} onClose={() => setCompose(false)} title="Compose message" description="Messages are stored in the demo workspace. No real email or SMS is sent." size="md"
        footer={<><Button variant="secondary" onClick={() => setCompose(false)}>Cancel</Button><Button onClick={send}><Send className="h-4 w-4" />Send message</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
          <div><label className="label">To</label><Select value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}>{toOptions.map((o) => <option key={o} value={o}>{o}</option>)}</Select></div>
          <div><label className="label">Subject</label><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="field" placeholder="e.g. Meeting request for Rahul" /></div>
          <div><label className="label">Message</label><Textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write your message…" /></div>
        </div>
      </Modal>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected ? String(selected.subject) : ''} description={selected ? `From ${String(selected.fromName)} · ${String(selected.date)}` : ''} width="max-w-lg">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-elevated p-3.5"><Avatar name={String(selected.fromName)} size="md" /><div><div className="text-[13px] font-bold text-ink">{String(selected.fromName)}</div><div className="text-[11.5px] text-muted">{String(selected.fromRole)} → {String(selected.toName)} ({String(selected.toRole)})</div></div></div>
            <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink/85">{String(selected.body)}</p>
            <div className="flex justify-end"><Button variant="secondary" onClick={() => { setCompose(true); setForm({ to: toOptions.find((o) => o.startsWith(String(selected.fromName))) ?? toOptions[0], subject: `Re: ${String(selected.subject)}`, body: '' }); setSelected(null); }}><PencilLine className="h-4 w-4" />Reply</Button></div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* -------------------------- Global notifications ------------------------- */
export function GlobalNotificationsPage() {
  const store = useERP();
  const { addGeneric, toast } = store;
  const rows = (store.generic.globalNotifications ?? []).filter((r) => r.tenantId === 'platform');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState('All schools');
  const [channels, setChannels] = useState({ inapp: true, email: true, push: false, sms: false });
  const [error, setError] = useState('');
  const schools = store.schools;
  const recipients = audience === 'All schools' || audience === 'Billing admins' ? schools.length : audience === 'Professional & Enterprise' ? schools.filter((c) => c.plan !== 'starter').length : schools.filter((c) => c.status !== 'active').length;

  const send = () => {
    if (!title.trim() || !message.trim()) { setError('Add a title and message before sending.'); return; }
    const selected = Object.entries(channels).filter(([, v]) => v).map(([k]) => ({ inapp: 'In-app', email: 'Email', push: 'Push', sms: 'SMS' }[k as keyof typeof channels]));
    if (!selected.length) { setError('Choose at least one channel.'); return; }
    addGeneric('globalNotifications', { title: title.trim(), audience, channels: selected.join(', '), sentAt: new Date().toISOString().slice(0, 16).replace('T', ' '), delivered: `${recipients} / ${recipients} schools`, status: 'Delivered' });
    toast('Broadcast sent', 'success', `${title.trim()} was queued for ${recipients} school(s) through ${selected.join(', ')}. Delivery is simulated in this demo.`);
    setTitle(''); setMessage(''); setError('');
  };

  return (
    <div>
      <PageHeader eyebrow="Platform operations" title="Global Notifications" subtitle="Send service notices, product updates and billing reminders to schools. Delivery is simulated in this demo." />
      <div className="grid gap-5 xl:grid-cols-[1.05fr_1.2fr]">
        <Card>
          <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#142B4A] text-brand-300"><Megaphone className="h-4 w-4" /></div><div><h3 className="font-display text-[15px] font-bold">New broadcast</h3><p className="text-xs text-muted">Targeted platform-wide message</p></div></div>
          <div className="mt-5 space-y-4">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
            <div><label className="label">Audience</label><Select value={audience} onChange={(e) => setAudience(e.target.value)}><option>All schools</option><option>Professional &amp; Enterprise</option><option>Billing admins</option><option>Schools with failed payments</option></Select><div className="mt-1.5 text-[11.5px] text-muted">{recipients} school(s) match this audience.</div></div>
            <div><label className="label">Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="e.g. Scheduled maintenance on 28 December" /></div>
            <div><label className="label">Message</label><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a clear, short notice for school administrators…" /></div>
            <div><label className="label">Channels</label><div className="grid grid-cols-2 gap-2">{(['inapp', 'email', 'push', 'sms'] as const).map((c) => <button type="button" key={c} onClick={() => setChannels({ ...channels, [c]: !channels[c] })} className={cn('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-semibold transition', channels[c] ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200' : 'border-line bg-surface text-muted hover:bg-elevated')}>{c === 'inapp' ? <Bell className="h-3.5 w-3.5" /> : c === 'email' ? <Mail className="h-3.5 w-3.5" /> : c === 'push' ? <Smartphone className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}{c === 'inapp' ? 'In-app' : c[0].toUpperCase() + c.slice(1)}</button>)}</div></div>
            <div className="rounded-xl border border-line bg-elevated p-3.5"><div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Preview</div><div className="mt-1.5 text-[13px] font-bold text-ink">{title || 'Your title appears here'}</div><p className="mt-1 text-[12.5px] leading-relaxed text-muted">{message || 'Your message preview will appear here as you type.'}</p></div>
            <div className="flex justify-end"><Button onClick={send}><Send className="h-4 w-4" />Send broadcast</Button></div>
          </div>
        </Card>
        <Card padded={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Recent broadcasts</h3><p className="mt-0.5 text-xs text-muted">Delivery summary per school</p></div><Badge tone="gray">{rows.length} sent</Badge></div>
          <div className="divide-y divide-line">
            {rows.map((r) => (
              <div key={r.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3"><div className="text-[13px] font-bold text-ink">{String(r.title)}</div><StatusPill status={String(r.status)} /></div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted"><span>{String(r.audience)}</span><span>·</span><span>{String(r.channels)}</span><span>·</span><span>{String(r.sentAt)}</span></div>
                <div className="mt-2 text-[11.5px] font-medium text-brand-700 dark:text-brand-300">Delivered to {String(r.delivered)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ----------------------------- Platform settings -------------------------- */
export function PlatformSettingsPage() {
  const store = useERP();
  const { addGeneric, toast } = store;
  const existing = (store.generic.platformSettings ?? [])[0];
  const [form, setForm] = useState({
    platformName: String(existing?.platformName ?? 'Vasdol EduSphere'), supportEmail: String(existing?.supportEmail ?? 'support@edusphere.io'), trialDays: String(existing?.trialDays ?? '30'), currency: String(existing?.currency ?? 'INR (₹)'), sessionHours: String(existing?.sessionHours ?? '8'), minPassword: String(existing?.minPassword ?? '10'), enforce2fa: String(existing?.enforce2fa ?? 'false'),
  });
  const integrations = [
    { name: 'Razorpay', purpose: 'Subscription billing and school fee payments', env: 'RAZORPAY_KEY_ID · RAZORPAY_KEY_SECRET · RAZORPAY_WEBHOOK_SECRET', status: 'Not connected' },
    { name: 'Google Maps / Mapbox', purpose: 'Live GPS map tiles, geocoding and ETA', env: 'MAPS_API_KEY', status: 'Not connected' },
    { name: 'Firebase Cloud Messaging', purpose: 'Parent and staff mobile push notifications', env: 'FCM_SERVER_KEY', status: 'Not connected' },
    { name: 'SMS gateway (MSG91 / Twilio)', purpose: 'Transport absence fallback and OTP', env: 'SMS_API_KEY · SMS_SENDER_ID', status: 'Not connected' },
    { name: 'Transactional email (SES / Postmark)', purpose: 'Receipts, invoices and announcements', env: 'EMAIL_API_KEY', status: 'Not connected' },
    { name: 'Redis + Celery', purpose: 'Absence windows, notification retries and scheduled jobs', env: 'REDIS_URL', status: 'Not connected' },
  ];

  const save = () => {
    const payload = { ...form, enforce2fa: form.enforce2fa === 'true' };
    if (existing) store.updateGeneric('platformSettings', existing.id, payload);
    else addGeneric('platformSettings', payload);
    toast('Settings saved', 'success', 'Platform settings were updated in the demo workspace.');
  };

  return (
    <div>
      <PageHeader eyebrow="Platform governance" title="System Settings" subtitle="Defaults for new tenants, session policy and third-party integrations. Integration status reflects real configuration on the backend." actions={<Button onClick={save}>Save settings</Button>} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-display text-[15px] font-bold">General & onboarding defaults</h3>
          <p className="mt-0.5 text-xs text-muted">Applied when a new school is provisioned.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><label className="label">Platform name</label><input className="field" value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} /></div>
            <div><label className="label">Support email</label><input className="field" type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></div>
            <div><label className="label">Default trial length (days)</label><input className="field" type="number" min={7} max={90} value={form.trialDays} onChange={(e) => setForm({ ...form, trialDays: e.target.value })} /></div>
            <div><label className="label">Billing currency</label><Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}><option>INR (₹)</option><option>USD ($)</option><option>AED (د.إ)</option></Select></div>
            <div><label className="label">Session idle timeout (hours)</label><input className="field" type="number" min={1} max={72} value={form.sessionHours} onChange={(e) => setForm({ ...form, sessionHours: e.target.value })} /></div>
            <div><label className="label">Minimum password length</label><input className="field" type="number" min={8} max={32} value={form.minPassword} onChange={(e) => setForm({ ...form, minPassword: e.target.value })} /></div>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-elevated p-3.5"><Toggle checked={form.enforce2fa === 'true'} onChange={(v) => setForm({ ...form, enforce2fa: String(v) })} label="Require two-factor authentication for Super Admins" description="Strongly recommended in production. Demo accounts do not use 2FA." /></div>
        </Card>
        <Card>
          <div className="flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Integration status</h3><p className="mt-0.5 text-xs text-muted">External services required for live payments, GPS, push, SMS and email</p></div><Badge tone="amber" dot>0 of 6 connected</Badge></div>
          <div className="mt-4 space-y-2.5">
            {integrations.map((it) => (
              <div key={it.name} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><div className="flex items-center gap-2"><span className="text-[13px] font-bold text-ink">{it.name}</span><StatusPill status={it.status} /></div><div className="mt-0.5 text-[11.5px] text-muted">{it.purpose}</div><div className="mt-1 font-mono text-[10.5px] text-muted/80">{it.env}</div></div>
                <Button size="sm" variant="secondary" onClick={() => toast(`${it.name} is not connected`, 'warning', `Set ${it.env.split(' · ')[0]} in the backend .env file, then run the connection test from the Django admin or management command.`)}>Test</Button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-muted">The app shows these services as demo-only until real keys are configured and verified on the server. No payment is processed, no GPS point is ingested and no push, SMS or email leaves this browser.</p>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------ Platform users ---------------------------- */
export function PlatformUsersPage() {
  const users = useERP((s) => s.users);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selected, setSelected] = useState<(typeof users)[number] | null>(null);
  const schools = useERP((s) => s.schools);
  const shown = users.filter((u) => (roleFilter === 'all' || u.role === roleFilter) && (!search.trim() || `${u.name} ${u.email} ${u.title}`.toLowerCase().includes(search.toLowerCase())));
  const roles: { value: Role | 'all'; label: string }[] = [{ value: 'all', label: 'All roles' }, { value: 'superadmin', label: 'Super Admin' }, { value: 'admin', label: 'School Admin' }, { value: 'teacher', label: 'Teacher' }, { value: 'hod', label: 'HOD' }, { value: 'accountant', label: 'Accountant' }, { value: 'student', label: 'Student' }, { value: 'parent', label: 'Parent' }, { value: 'driver', label: 'Driver' }];

  return (
    <div>
      <PageHeader eyebrow="Platform operations" title="User Management" subtitle="Registered accounts across the platform. Each account is bound to one role and one tenant; production user administration lives in Django." actions={<Button variant="secondary" onClick={() => downloadCSV('edusphere-users.csv', shown.map((u) => ({ Name: u.name, Email: u.email, Role: u.role, Tenant: u.tenantId, Title: u.title })))}><Download className="h-4 w-4" />Export users</Button>} />
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search users by name, email, role…" />
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-full sm:w-[170px]">{roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
        </div>
        {shown.length === 0 ? <EmptyState icon={Users} title="No users match" description="Try another role or search term." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">User</th><th className="border-b border-line px-4 py-3">Role</th><th className="border-b border-line px-4 py-3">Tenant</th><th className="border-b border-line px-4 py-3">Scope</th><th className="border-b border-line px-4 py-3">Status</th></tr></thead>
              <tbody>
                {shown.map((u) => (
                  <tr key={u.id} onClick={() => setSelected(u)} className="cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-canvas/70">
                    <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={u.name} src={u.avatar} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{u.name}</div><div className="text-[11px] text-muted">{u.email}</div></div></div></td>
                    <td className="px-4 py-3"><Badge tone={u.role === 'superadmin' ? 'violet' : 'gray'}>{u.role === 'superadmin' ? 'Super Admin' : u.role === 'hod' ? 'HOD' : u.role[0].toUpperCase() + u.role.slice(1)}</Badge></td>
                    <td className="px-4 py-3 text-[12.5px] text-muted">{schools.find((c) => c.id === u.tenantId)?.shortName ?? 'EduSphere'}</td>
                    <td className="px-4 py-3 text-[12px] text-muted">{u.title}</td>
                    <td className="px-4 py-3"><StatusPill status="Active" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} description={selected ? `${selected.email} · ${selected.id}` : ''} width="max-w-md">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-elevated p-4"><Avatar name={selected.name} src={selected.avatar} size="xl" /><div><div className="font-display text-[16px] font-bold">{selected.name}</div><div className="mt-0.5 text-[12px] text-muted">{selected.title}</div><div className="mt-2"><Badge tone="green">{selected.role === 'superadmin' ? 'Super Admin' : selected.role[0].toUpperCase() + selected.role.slice(1)}</Badge></div></div></div>
            <dl className="space-y-3 text-[13px]">{[['Tenant', schools.find((c) => c.id === selected.tenantId)?.name ?? 'EduSphere Platform'], ['Email', selected.email], ['Phone', selected.phone ?? 'Not on record'], ['Department', selected.department ?? '—'], ['Linked children', selected.childIds?.join(', ') ?? '—'], ['Assigned bus', selected.busId ?? '—']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}</dl>
            <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Demo account. Role and tenant changes are intentionally disabled in the UI; production changes require a Super Admin API call with an audit log entry.</div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
