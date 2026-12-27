import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useERP } from '../store/erp';
import { cn } from '../lib/utils';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function monthKey(dateISO: string) {
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}`;
}

/**
 * Month view of attendance sessions and holidays for a class.
 * Session days are coloured by attendance percentage; school holidays come from the events list.
 */
export function AttendanceCalendar({ tenantId, className, title = 'Attendance calendar', subtitle }: { tenantId: string; className?: string; title?: string; subtitle?: string }) {
  const sessions = useERP((s) => s.generic.attendanceSessions ?? []);
  const events = useERP((s) => s.generic.events ?? []);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const key = `${month.getFullYear()}-${month.getMonth()}`;

  const monthSessions = useMemo(
    () => sessions.filter((r) => r.tenantId === tenantId && (!className || r.className === className) && monthKey(String(r.date)) === key),
    [sessions, tenantId, className, key],
  );

  const holidayDays = useMemo(() => {
    const set = new Set<number>();
    events
      .filter((r) => r.tenantId === tenantId && /holiday|vacation|festival/i.test(`${r.category ?? ''} ${r.type ?? ''}`) && monthKey(String(r.date)) === key)
      .forEach((r) => set.add(new Date(String(r.date)).getDate()));
    return set;
  }, [events, tenantId, key]);

  const sessionByDay = useMemo(() => {
    const map = new Map<number, number>();
    monthSessions.forEach((r) => {
      const day = new Date(String(r.date)).getDate();
      const value = Number(r.percentage ?? 0);
      map.set(day, map.has(day) ? Math.max(map.get(day)!, value) : value);
    });
    return map;
  }, [monthSessions]);

  const average = monthSessions.length
    ? Math.round(monthSessions.reduce((sum, r) => sum + Number(r.percentage ?? 0), 0) / monthSessions.length)
    : null;

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === month.getFullYear() && today.getMonth() === month.getMonth();

  const shift = (delta: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
            <CalendarDays className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-bold text-ink">{title}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle ?? (className ? `Sessions recorded for ${className}` : 'Sessions recorded for your classes')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button onClick={() => shift(-1)} className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))} className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-brand-700 transition hover:bg-brand-50 dark:text-brand-300" title="Go to the current month">Today</button>
          <button onClick={() => shift(1)} className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="font-display text-[14px] font-bold text-ink">{MONTHS[month.getMonth()]} {month.getFullYear()}</div>
        {average !== null && <div className="text-[11.5px] text-muted">{monthSessions.length} session{monthSessions.length === 1 ? '' : 's'} · average <span className="font-bold text-ink">{average}%</span></div>}
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => <div key={d} className="pb-1 text-[10px] font-bold uppercase tracking-wider text-muted/80">{d}</div>)}
        {Array.from({ length: offset }).map((_, i) => <div key={`pad-${i}`} />)}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const pctVal = sessionByDay.get(day);
          const holiday = holidayDays.has(day);
          const isToday = isThisMonth && today.getDate() === day;
          return (
            <div
              key={day}
              title={holiday ? 'Holiday' : pctVal !== undefined ? `Attendance ${pctVal}%` : undefined}
              className={cn(
                'flex h-9 items-center justify-center rounded-lg text-[12px] font-semibold transition',
                holiday && 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-200',
                pctVal !== undefined && (pctVal >= 85 ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : pctVal >= 75 ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-200' : 'bg-danger-50 text-danger-700 dark:bg-danger-500/15 dark:text-danger-200'),
                pctVal === undefined && !holiday && 'text-ink/55',
                isToday && 'ring-2 ring-brand-500 ring-offset-1 ring-offset-surface',
              )}
            >
              {day}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-100 ring-1 ring-brand-300" />85% and above</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-warning-100 ring-1 ring-warning-300" />75–84%</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-danger-100 ring-1 ring-danger-300" />Below 75%</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal-100 ring-1 ring-teal-300" />Holiday</span>
      </div>
      {monthSessions.length === 0 && holidayDays.size === 0 && (
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">No attendance sessions or holidays are recorded for this month yet. Sessions appear here after a teacher or admin saves class attendance.</p>
      )}
    </div>
  );
}
