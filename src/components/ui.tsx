import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, ChevronDown, Inbox, Loader2, Search, X } from 'lucide-react';
import { cn } from '../lib/utils';

/* ---------------------------------- Button --------------------------------- */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'amber';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export function Button({ variant = 'primary', size = 'md', className, children, loading, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-brand-600 text-white shadow-sm shadow-brand-900/20 hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-600/50',
    secondary: 'border border-line bg-surface text-ink shadow-sm hover:bg-canvas active:bg-elevated disabled:opacity-50',
    ghost: 'text-ink/75 hover:bg-ink/[0.06] hover:text-ink disabled:opacity-40',
    danger: 'bg-rose-600 text-white shadow-sm shadow-rose-900/20 hover:bg-rose-700 disabled:bg-rose-400',
    dark: 'bg-[#142B4A] text-white hover:bg-[#1B3A61] disabled:opacity-50',
    amber: 'bg-amber-500 text-white shadow-sm shadow-amber-900/20 hover:bg-amber-600 disabled:bg-amber-300',
  };
  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 gap-1.5 rounded-lg px-2.5 text-[12.5px]',
    md: 'h-10 gap-2 rounded-xl px-3.5 text-[13.5px]',
    lg: 'h-12 gap-2 rounded-xl px-5 text-[14.5px]',
    icon: 'h-9 w-9 rounded-xl',
  };
  return (
    <button
      className={cn('inline-flex shrink-0 items-center justify-center font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 disabled:cursor-not-allowed', variants[variant], sizes[size], className)}
      disabled={loading || props.disabled} {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* --------------------------------- Indicator -------------------------------- */
export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'gray' | 'teal' | 'dark';
const TONES: Record<Tone, string> = {
  green: 'bg-brand-50 text-brand-700 ring-brand-600/10 dark:bg-brand-500/15 dark:text-brand-300',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/10 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/10 dark:bg-rose-500/15 dark:text-rose-300',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/10 dark:bg-sky-500/15 dark:text-sky-300',
  violet: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10 dark:bg-indigo-500/15 dark:text-indigo-300',
  gray: 'bg-ink/[0.05] text-muted ring-ink/5 dark:bg-white/5',
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/10 dark:bg-teal-500/15 dark:text-teal-300',
  dark: 'bg-ink text-canvas',
};

export function Badge({ tone = 'gray', children, dot = false, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn('chip ring-1 ring-inset', TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const STATUS_MAP: Record<string, Tone> = {
  active: 'green', paid: 'green', success: 'green', published: 'green', approved: 'green', completed: 'green', resolved: 'green', 'in stock': 'green', confirmed: 'green', enabled: 'green', system: 'gray', verified: 'green', issued: 'green', delivered: 'green', valid: 'green', boarded: 'green', dropped: 'blue', excused: 'violet', present: 'green',
  pending: 'amber', processing: 'amber', 'under review': 'amber', open: 'amber', requested: 'amber', grading: 'amber', scheduled: 'blue', upcoming: 'blue', ready: 'teal', beta: 'amber', trial: 'blue', queued: 'amber', planned: 'gray', 'in progress': 'blue', 'in workshop': 'amber', 'document pending': 'amber', 'low stock': 'amber', medium: 'amber', probation: 'amber', warning: 'amber', 'on trip': 'blue', 'on leave': 'amber', idle: 'gray', scheduled_trip: 'gray',
  failed: 'red', overdue: 'red', rejected: 'red', expired: 'red', suspended: 'red', high: 'red', urgent: 'red', critical: 'red', 'not connected': 'gray', 'not boarded': 'red', absent: 'red', low: 'gray',
  closed: 'gray', inactive: 'gray', revoked: 'gray', archived: 'gray', draft: 'gray', 'not started': 'gray',
  info: 'blue', success_tone: 'green',
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_MAP[status.toLowerCase()] ?? 'gray';
  return <Badge tone={tone} dot className={className}>{status.replace(/_/g, ' ')}</Badge>;
}

export function Progress({ value, tone = 'brand', className }: { value: number; tone?: 'brand' | 'amber' | 'red' | 'blue'; className?: string }) {
  const colors = { brand: 'bg-brand-500', amber: 'bg-amber-500', red: 'bg-rose-500', blue: 'bg-sky-500' };
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-ink/[0.07] dark:bg-white/10', className)}>
      <div className={cn('h-full rounded-full transition-all duration-700', colors[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/* ---------------------------------- Inputs --------------------------------- */
export function Input({ className, icon: Icon, ...props }: InputHTMLAttributes<HTMLInputElement> & { icon?: typeof Search }) {
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />}
      <input className={cn('field', Icon && 'pl-9', className)} {...props} />
    </div>
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cn('field cursor-pointer appearance-none pr-8', className)} {...props}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10', className)} {...props} />;
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label?: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      {(label || description) && (
        <span>
          {label && <span className="block text-[13.5px] font-medium text-ink">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
        </span>
      )}
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cn('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-600' : 'bg-ink/15 dark:bg-white/15')}>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </button>
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn('relative min-w-0 flex-1', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field pl-9 pr-8" />
      {value && (
        <button onClick={() => onChange('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-canvas" aria-label="Clear search">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- Overlay -------------------------------- */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', '2xl': 'max-w-5xl' };
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-[#0A1B33]/55 backdrop-blur-[3px]" onClick={onClose} />
      <div className={cn('relative flex max-h-[92vh] w-full animate-fade-up flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-pop sm:rounded-3xl', widths[size])}>
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6 sm:py-5">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
              {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Close dialog"><X className="h-4.5 w-4.5" /></button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-elevated px-5 py-3.5 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-[#0A1B33]/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className={cn('absolute right-0 top-0 flex h-full w-full animate-slide-in flex-col border-l border-line bg-surface shadow-pop', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Close panel"><X className="h-4.5 w-4.5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-elevated px-5 py-3.5">{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}

/* ---------------------------------- Layout --------------------------------- */
export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">{eyebrow}</div>}
        <h1 className="font-display text-[26px] font-extrabold leading-tight text-ink sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <div className={cn('card', padded && 'p-5', className)}>{children}</div>;
}

export function SectionTitle({ title, subtitle, action, className }: { title: string; subtitle?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div>
        <h3 className="font-display text-[15px] font-bold text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }: { icon?: typeof Inbox; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted ring-1 ring-line"><Icon className="h-5 w-5" /></div>
      <h3 className="font-display text-[15px] font-bold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4">
          <div className="skeleton h-9 w-9 rounded-full" />
          {Array.from({ length: cols - 1 }).map((__, c) => <div key={c} className="skeleton h-4 flex-1" style={{ maxWidth: c === 0 ? 180 : 120 }} />)}
        </div>
      ))}
    </div>
  );
}

export function Callout({ tone = 'amber', title, children, action }: { tone?: 'amber' | 'red' | 'green' | 'blue'; title: string; children?: ReactNode; action?: ReactNode }) {
  const tones = {
    amber: 'border-amber-300/60 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100',
    red: 'border-rose-300/60 bg-rose-50 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-100',
    green: 'border-brand-300/60 bg-brand-50 text-brand-900 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-100',
    blue: 'border-sky-300/60 bg-sky-50 text-sky-900 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-100',
  };
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between', tones[tone])}>
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 opacity-80" />
        <div><div className="text-[13.5px] font-bold">{title}</div>{children && <div className="mt-0.5 text-[12.5px] leading-relaxed opacity-80">{children}</div>}</div>
      </div>
      {action}
    </div>
  );
}

export function CheckRow({ children }: { children: ReactNode }) {
  return <li className="flex items-start gap-2.5 text-[13.5px] text-ink/80"><span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"><Check className="h-2.5 w-2.5" strokeWidth={3} /></span>{children}</li>;
}
