import { useState } from 'react';
import { cn, initials } from '../lib/utils';

const TONES = ['bg-brand-100 text-brand-800', 'bg-amber-100 text-amber-800', 'bg-indigo-100 text-indigo-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800'];

export function Avatar({ name, src, size = 'md', className, ring = false }: { name: string; src?: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'; className?: string; ring?: boolean }) {
  const [failed, setFailed] = useState(false);
  const sizes = { xs: 'h-6 w-6 text-[9px]', sm: 'h-8 w-8 text-[11px]', md: 'h-10 w-10 text-xs', lg: 'h-12 w-12 text-sm', xl: 'h-16 w-16 text-lg', '2xl': 'h-24 w-24 text-2xl' };
  const tone = TONES[name.length % TONES.length];
  if (!src || failed) {
    return (
      <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', sizes[size], tone, ring && 'ring-2 ring-surface', className)}>
        {initials(name)}
      </span>
    );
  }
  return (
    <img
      src={src} alt={name} loading="lazy" onError={() => setFailed(true)}
      className={cn('shrink-0 rounded-full bg-canvas object-cover', sizes[size], ring && 'ring-2 ring-surface', className)}
    />
  );
}
