import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useERP } from '../store/erp';
import type { Toast } from '../types';
import { cn } from '../lib/utils';

const TONE_STYLES: Record<Toast['tone'], { icon: typeof Info; ring: string; iconColor: string }> = {
  success: { icon: CheckCircle2, ring: 'border-brand-300/50 dark:border-brand-500/30', iconColor: 'text-brand-600 dark:text-brand-300' },
  error: { icon: XCircle, ring: 'border-rose-300/60 dark:border-rose-500/30', iconColor: 'text-rose-600 dark:text-rose-300' },
  warning: { icon: AlertTriangle, ring: 'border-amber-300/60 dark:border-amber-500/30', iconColor: 'text-amber-600 dark:text-amber-300' },
  info: { icon: Info, ring: 'border-sky-300/60 dark:border-sky-500/30', iconColor: 'text-sky-600 dark:text-sky-300' },
};

function ToastCard({ toast }: { toast: Toast }) {
  const dismiss = useERP((s) => s.dismissToast);
  useEffect(() => {
    const t = setTimeout(() => dismiss(toast.id), 4600);
    return () => clearTimeout(t);
  }, [toast.id, dismiss]);
  const style = TONE_STYLES[toast.tone];
  const Icon = style.icon;
  return (
    <div className={cn('pointer-events-auto flex w-[min(92vw,380px)] animate-fade-up items-start gap-3 rounded-2xl border bg-surface p-3.5 shadow-pop', style.ring)}>
      <Icon className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', style.iconColor)} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold leading-snug text-ink">{toast.title}</div>
        {toast.description && <div className="mt-0.5 text-[12px] leading-relaxed text-muted">{toast.description}</div>}
      </div>
      <button onClick={() => dismiss(toast.id)} className="rounded-md p-1 text-muted hover:bg-canvas hover:text-ink" aria-label="Dismiss notification"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}

export function ToastHost() {
  const toasts = useERP((s) => s.toasts);
  if (!toasts.length) return null;
  return createPortal(
    <div className="pointer-events-none fixed bottom-5 right-5 z-[220] flex flex-col gap-2">
      {toasts.map((t) => <ToastCard key={t.id} toast={t} />)}
    </div>,
    document.body,
  );
}
