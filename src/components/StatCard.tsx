import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTilt } from '../lib/useTilt';

export type StatTone = 'brand' | 'teal' | 'green' | 'amber' | 'red' | 'navy';

const TONES: Record<StatTone, { chip: string; value: string }> = {
  brand: { chip: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300', value: 'text-ink' },
  teal: { chip: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300', value: 'text-ink' },
  green: { chip: 'bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-300', value: 'text-ink' },
  amber: { chip: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-300', value: 'text-warning-600 dark:text-warning-300' },
  red: { chip: 'bg-danger-50 text-danger-600 dark:bg-danger-500/15 dark:text-danger-300', value: 'text-danger-600 dark:text-danger-300' },
  navy: { chip: 'bg-navy-50 text-navy-700 dark:bg-navy-500/20 dark:text-navy-200', value: 'text-ink' },
};

/** Compact KPI card used on dashboards. Clickable when an action is given. */
export function StatCard({ label, value, hint, icon: Icon, tone = 'brand', onClick, className }: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: StatTone;
  onClick?: () => void;
  className?: string;
}) {
  const t = TONES[tone];
  const buttonTilt = useTilt<HTMLButtonElement>(8);
  const cardTilt = useTilt<HTMLDivElement>(8);
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{label}</div>
        <span className={cn('tilt-pop flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-sm', t.chip)}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className={cn('mt-1.5 font-display text-[26px] font-extrabold leading-tight tracking-tight', t.value)}>{value}</div>
      {hint && <div className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-muted">{hint}</div>}
    </>
  );
  if (onClick) {
    return (
      <button
        ref={buttonTilt.ref}
        onPointerMove={buttonTilt.onPointerMove}
        onPointerLeave={buttonTilt.onPointerLeave}
        type="button"
        onClick={onClick}
        className={cn('card tilt-card preserve-3d !p-4 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20', className)}
      >
        {body}
      </button>
    );
  }
  return (
    <div
      ref={cardTilt.ref}
      onPointerMove={cardTilt.onPointerMove}
      onPointerLeave={cardTilt.onPointerLeave}
      className={cn('card tilt-card preserve-3d !p-4', className)}
    >
      {body}
    </div>
  );
}

/** Circular progress used for attendance and score summaries. */
export function RingProgress({ value, size = 72, stroke = 7, label, tone = 'brand' }: { value: number; size?: number; stroke?: number; label?: string; tone?: 'brand' | 'teal' | 'amber' | 'red' | 'light' }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  const colors: Record<string, string> = { brand: '#356AE6', teal: '#16A6A1', amber: '#E9A23B', red: '#E05252', light: '#7FD9D5' };
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone === 'light' ? 'rgba(255,255,255,0.18)' : 'rgb(232 237 244)'} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors[tone]} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${dash} ${c}`} className="transition-all duration-700" />
      </svg>
      <span className={cn('absolute inset-0 flex flex-col items-center justify-center', tone === 'light' ? 'text-white' : 'text-ink')}>
        <span className="font-display text-[15px] font-extrabold leading-none">{Math.round(clamped)}%</span>
        {label && <span className={cn('mt-0.5 text-[8.5px] font-semibold uppercase tracking-wider', tone === 'light' ? 'text-white/60' : 'text-muted')}>{label}</span>}
      </span>
    </div>
  );
}
