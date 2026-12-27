import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Bus, CheckCheck, ChevronRight, CreditCard, GraduationCap, Mail, Megaphone, RefreshCw, Settings2, Smartphone, MessageSquare, Siren, TriangleAlert } from 'lucide-react';
import type { AppNotification, Channel, DeliveryState } from '../types';
import { useAuth } from '../store/auth';
import { useERP, useRoleNotifications } from '../store/erp';
import { cn, timeAgo } from '../lib/utils';
import { Avatar } from './Avatar';
import { Badge, Button, Drawer, EmptyState, SearchInput, Toggle } from './ui';

const CATEGORY_ICON = {
  transport: Bus, fee: CreditCard, academic: GraduationCap, exam: GraduationCap, system: Settings2, emergency: Siren, announcement: Megaphone,
};
const SEVERITY_STYLE = {
  critical: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  success: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
};

const CHANNELS: { key: Channel; label: string; icon: typeof Bell }[] = [
  { key: 'inapp', label: 'In-app', icon: Bell },
  { key: 'push', label: 'Push', icon: Smartphone },
  { key: 'sms', label: 'SMS', icon: MessageSquare },
  { key: 'email', label: 'Email', icon: Mail },
];

const DELIVERY_LABEL: Record<DeliveryState, string> = { delivered: 'Delivered', queued: 'Queued', failed: 'Failed', not_connected: 'Not connected' };

export function DeliveryChips({ n }: { n: AppNotification }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CHANNELS.filter((c) => n.channels.includes(c.key)).map((c) => {
        const state = n.delivery[c.key] ?? 'queued';
        const Icon = c.icon;
        return (
          <span
            key={c.key} title={`${c.label}: ${DELIVERY_LABEL[state]}${state !== 'delivered' ? ' · delivery simulated in demo' : ''}`}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
              state === 'delivered' && 'border-brand-200/70 bg-brand-50/70 text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300',
              state === 'failed' && 'border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300',
              state === 'queued' && 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300',
              state === 'not_connected' && 'border-line bg-canvas text-muted',
            )}
          >
            <Icon className="h-2.5 w-2.5" />{c.label}
            {state === 'failed' && <span className="font-normal opacity-80">· failed</span>}
          </span>
        );
      })}
    </div>
  );
}

export function NotificationItem({ n, onNavigate, compact = false }: { n: AppNotification; onNavigate?: (link: string) => void; compact?: boolean }) {
  const markRead = useERP((s) => s.markNotificationRead);
  const retry = useERP((s) => s.retryNotification);
  const toast = useERP((s) => s.toast);
  const [retrying, setRetrying] = useState(false);
  const Icon = CATEGORY_ICON[n.category] ?? Bell;
  const hasFailed = Object.values(n.delivery).some((v) => v === 'failed');

  const retryDelivery = () => {
    setRetrying(true);
    setTimeout(() => {
      retry(n.id);
      setRetrying(false);
      toast('Notification delivery retried', 'success', 'Failed channels were re-queued. Delivery status is stored on the notification.');
    }, 650);
  };

  const open = () => {
    markRead(n.id);
    if (n.link && onNavigate) onNavigate(n.link);
  };

  return (
    <div className={cn('group relative rounded-2xl border p-3.5 transition-colors', n.read ? 'border-line bg-surface' : 'border-brand-200/70 bg-brand-50/40 dark:border-brand-500/20 dark:bg-brand-500/[0.06]', compact && 'p-3')}>
      <div className="flex gap-3">
        <div className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', SEVERITY_STYLE[n.severity])}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button onClick={() => { markRead(n.id); if (n.link && onNavigate) onNavigate(n.link); }} className="text-left text-[13px] font-semibold leading-snug text-ink hover:text-brand-700 dark:hover:text-brand-300">
              {n.title}
            </button>
            {!n.read && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{n.message}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[10.5px] font-medium text-muted/80">{timeAgo(n.createdAt)}</span>
            <DeliveryChips n={n} />
            {hasFailed && (
              <button onClick={retryDelivery} disabled={retrying} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10">
                <RefreshCw className={cn('h-3 w-3', retrying && 'animate-spin')} />{retrying ? 'Retrying…' : 'Retry failed'}
              </button>
            )}
            {n.link && onNavigate && (
              <button onClick={open} className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Open<ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const notifications = useRoleNotifications(user.tenantId, user.role, user.id);
  const markAllRead = useERP((s) => s.markAllNotificationsRead);
  const settings = useERP((s) => s.settings);
  const updateSettings = useERP((s) => s.updateSettings);
  const [tab, setTab] = useState<'all' | 'unread' | 'transport'>('all');
  const [prefs, setPrefs] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  const shown = useMemo(() => notifications.filter((n) => (tab === 'unread' ? !n.read : tab === 'transport' ? n.category === 'transport' : true)), [notifications, tab]);

  return (
    <Drawer
      open={open} onClose={onClose} title="Notifications" description={unread ? `${unread} unread update${unread === 1 ? '' : 's'}` : 'You are all caught up'}
      width="max-w-[480px]"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setPrefs((v) => !v)}><Settings2 className="h-3.5 w-3.5" />Preferences</Button>
          <Button variant="secondary" size="sm" onClick={() => markAllRead(user.tenantId, user.role, user.id)} disabled={!unread}><CheckCheck className="h-3.5 w-3.5" />Mark all read</Button>
        </>
      }
    >
      {user.role !== 'driver' && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-elevated p-3">
          <Avatar name={user.name} src={user.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12.5px] font-semibold text-ink">{user.name}</div>
            <div className="truncate text-[11px] text-muted">{user.title}</div>
          </div>
          <Badge tone="gray">Demo delivery</Badge>
        </div>
      )}
      {prefs && (
        <div className="mb-4 space-y-3 rounded-2xl border border-line bg-surface p-4">
          <div className="text-[12px] font-bold uppercase tracking-wider text-muted">Notification preferences</div>
          <Toggle checked={settings.pushEnabled} onChange={(v) => updateSettings({ pushEnabled: v })} label="Mobile push notifications" description="Boarding, drop-off and absence alerts. Push gateway is simulated in this demo." />
          <Toggle checked={settings.smsFallback} onChange={(v) => updateSettings({ smsFallback: v })} label="SMS fallback" description="Send an SMS when push delivery fails. SMS gateway is simulated in this demo." />
          <Toggle checked={settings.emailEnabled} onChange={(v) => updateSettings({ emailEnabled: v })} label="Email notifications" description="Fee reminders, results and announcements." />
        </div>
      )}
      <div className="mb-3 flex gap-1 rounded-xl bg-canvas p-1">
        {(['all', 'unread', 'transport'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn('flex-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold capitalize transition', tab === t ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
            {t === 'transport' ? 'Transport' : t}{t === 'unread' && unread > 0 ? ` · ${unread}` : ''}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={BellOff} title={tab === 'unread' ? 'No unread notifications' : 'Nothing here yet'} description="New alerts for your account will appear here with delivery status for each channel." />
      ) : (
        <div className="space-y-2.5">
          {shown.map((n) => <NotificationItem key={n.id} n={n} onNavigate={(link) => { onClose(); navigate(link); }} />)}
        </div>
      )}
      <p className="mt-4 text-[11px] leading-relaxed text-muted/80">
        In-app notifications are live in this demo. Push, SMS and email delivery states are simulated until the mobile push, SMS and email gateways are connected on the backend.
      </p>
    </Drawer>
  );
}
