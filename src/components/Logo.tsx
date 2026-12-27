import { cn } from '../lib/utils';

/** Vasdol Technologies mark: a navy tile with a royal-blue and teal "V" ribbon. */
export function LogoMark({ className = 'h-9 w-9', tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  const tile = tone === 'light' ? '#1B3A61' : '#142B4A';
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill={tile} />
      <path d="M9.5 11.5h5.6L20 25.2l4.9-13.7h5.6L22.9 30h-5.8L9.5 11.5Z" fill="#5D8CF7" />
      <path d="M20 25.2 16.9 16.4l1.6-4.9L25.1 25.2 22.9 30h-5.8l.2-.5 2.7-4.3Z" fill="#16A6A1" />
      <circle cx="30.5" cy="11.5" r="2.4" fill="#ffffff" />
    </svg>
  );
}

export function Logo({ light = false, compact = false, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark tone={light ? 'light' : 'dark'} className={compact ? 'h-8 w-8' : 'h-9 w-9'} />
      {!compact && (
        <div className="leading-none">
          <div className={cn('font-display text-[19px] font-extrabold tracking-tight', light ? 'text-white' : 'text-ink')}>
            EduSphere<span className="text-teal-400">.</span>
          </div>
          <div className={cn('mt-1 text-[9px] font-semibold uppercase tracking-[0.18em]', light ? 'text-white/45' : 'text-muted')}>
            by Vasdol Technologies
          </div>
        </div>
      )}
    </div>
  );
}
