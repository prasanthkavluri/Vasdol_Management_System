import type { BusRoute } from '../types';
import { clock12, cn } from '../lib/utils';

function closestPathIndex(path: [number, number][], x: number, y: number) {
  let best = 0;
  let bestDist = Infinity;
  path.forEach(([px, py], i) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

function points(path: [number, number][]) {
  return path.map(([x, y]) => `${x},${y}`).join(' ');
}

export function BusMap({ route, stopIndex, busId = 'BUS-04', height = 'h-[340px]', speed = 0, etaMin = 0, lastUpdate = 'just now', className, showLabels = true }: { route: BusRoute; stopIndex: number; busId?: string; height?: string; speed?: number; etaMin?: number; lastUpdate?: string; className?: string; showLabels?: boolean }) {
  const stop = route.stops[Math.min(stopIndex, route.stops.length - 1)];
  const splitAt = closestPathIndex(route.path, stop.x, stop.y);
  const donePath = route.path.slice(0, splitAt + 1);
  const aheadPath = route.path.slice(splitAt);
  const arrivedFinal = stopIndex >= route.stops.length - 1;

  return (
    <div className={cn('relative isolate overflow-hidden rounded-2xl border border-line bg-[#E8EDF4] dark:bg-[#142B4A]', height, className)}>
      <svg viewBox="0 0 100 92" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={`Map of ${route.name}. Bus ${busId} is at ${stop.name}.`}>
        <defs>
          <pattern id="map-grid" width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M 5 0 L 0 0 0 5" fill="none" className="stroke-black/[0.035] dark:stroke-white/[0.035]" strokeWidth="0.18" />
          </pattern>
          <filter id="bus-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#0A1B33" floodOpacity="0.35" />
          </filter>
        </defs>
        <rect width="100" height="92" fill="url(#map-grid)" />

        {/* green cover / campus */}
        <path d="M70 8 C82 4, 96 8, 100 16 L100 38 C90 40, 78 36, 72 28 C68 22, 67 13, 70 8Z" className="fill-brand-500/10 dark:fill-brand-500/10" />
        <path d="M0 0 H28 C20 10, 10 14, 0 12Z" className="fill-sky-500/10" />

        {/* river */}
        <path d="M-2 56 C 14 48, 26 72, 44 70 S 72 54, 86 62 S 96 66, 102 62" fill="none" className="stroke-sky-300/70 dark:stroke-sky-800/50" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M-2 56 C 14 48, 26 72, 44 70 S 72 54, 86 62 S 96 66, 102 62" fill="none" className="stroke-white/30 dark:stroke-sky-400/10" strokeWidth="0.6" />

        {/* road network */}
        {[
          'M -2 20 C 18 24, 26 34, 40 30 S 66 20, 82 26 S 94 24, 102 18',
          'M -2 84 C 20 80, 38 86, 56 78 S 82 72, 102 76',
          'M 10 -2 C 14 22, 12 40, 22 56 S 34 78, 30 94',
          'M 60 -2 C 58 18, 66 30, 62 48 S 60 76, 68 94',
          'M 86 -2 C 84 18, 90 34, 86 52 S 80 74, 92 94',
          'M 40 30 C 48 38, 44 46, 52 54',
        ].map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" className="stroke-[#D7E0EC] dark:stroke-[#1B3A61]" strokeWidth={i === 1 ? '2.6' : '1.9'} strokeLinecap="round" />
            <path d={d} fill="none" className="stroke-[#F6F8FC] dark:stroke-[#1B3A61]" strokeWidth={i === 1 ? '1.9' : '1.3'} strokeLinecap="round" strokeDasharray={i === 4 ? '0.2 2.2' : undefined} />
          </g>
        ))}

        {/* blocks */}
        {[[7, 34, 9, 7], [22, 8, 11, 6], [44, 38, 9, 8], [70, 60, 10, 7], [74, 12, 12, 7], [30, 82, 10, 6], [50, 10, 8, 6]].map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="1.2" className="fill-black/[0.035] dark:fill-white/[0.035]" />
        ))}

        {/* route */}
        <polyline points={points(route.path)} fill="none" className="stroke-black/10 dark:stroke-white/10" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        {aheadPath.length > 1 && <polyline points={points(aheadPath)} fill="none" className="stroke-brand-500/60 dark:stroke-brand-400/60" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.2 2.4" />}
        {donePath.length > 1 && <polyline points={points(donePath)} fill="none" className="stroke-brand-600 dark:stroke-brand-400" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}

        {/* stops */}
        {route.stops.map((s, i) => {
          const passed = i < stopIndex;
          const current = i === stopIndex;
          const labelAbove = i % 2 === 0;
          const anchor = s.x > 70 ? 'end' : s.x < 22 ? 'start' : 'middle';
          const labelX = anchor === 'end' ? s.x + 3 : anchor === 'start' ? Math.max(1.5, s.x - 2) : s.x;
          const labelY = s.y + (labelAbove ? -6.5 : 8.5);
          return (
            <g key={s.id}>
              {current && <circle cx={s.x} cy={s.y} r="4.6" className="fill-amber-400/20"><animate attributeName="r" values="3.6;6.4;3.6" dur="2s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.6;0;0.6" dur="2s" repeatCount="indefinite" /></circle>}
              <circle cx={s.x} cy={s.y} r={current ? 2.5 : 1.9} className={cn('stroke-[1.1]', passed ? 'fill-brand-600 stroke-white dark:stroke-[#142B4A]' : current ? 'fill-amber-500 stroke-white dark:stroke-[#142B4A]' : 'fill-white stroke-brand-600 dark:fill-[#142B4A] dark:stroke-brand-300')} />
              {showLabels && (
                <g>
                  <rect x={anchor === 'end' ? labelX - Math.min(38, s.name.length * 1.42 + 4) : anchor === 'start' ? labelX - 1.8 : labelX - Math.min(38, s.name.length * 1.42 + 4) / 2} y={labelY - 3.2} width={Math.min(38, s.name.length * 1.42 + 4)} height="4.4" rx="1.6" className="fill-white/90 stroke-black/[0.06] dark:fill-[#1B3A61]/95 dark:stroke-white/10" strokeWidth="0.2" />
                  <text x={labelX} y={labelY} textAnchor={anchor} className={cn('fill-ink', current && 'font-bold')} style={{ fontSize: '2.15px', fontWeight: current ? 700 : 600, fontFamily: 'Inter Variable, sans-serif' }}>{s.name}</text>
                </g>
              )}
            </g>
          );
        })}

        {/* bus */}
        <g filter="url(#bus-shadow)">
          <circle cx={stop.x} cy={stop.y} r="3.9" className="fill-[#142B4A]" />
          <circle cx={stop.x} cy={stop.y} r="3.9" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="0.55" />
          <text x={stop.x} y={stop.y + 0.95} textAnchor="middle" fill="#fff" style={{ fontSize: '2.5px', fontWeight: 800, fontFamily: 'Manrope Variable, sans-serif' }}>{busId.replace(/[^0-9]/g, '').slice(-2) || '04'}</text>
        </g>
      </svg>

      <div className="absolute left-3 top-3 flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/5 bg-white/90 px-2.5 py-1 text-[10.5px] font-semibold text-[#142B4A] shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#142B4A]/90 dark:text-white">
          <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-70" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-500" /></span>
          Simulated GPS feed
        </span>
      </div>
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-full border border-black/5 bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#142B4A] shadow-sm backdrop-blur dark:border-white/10 dark:bg-[#142B4A]/90 dark:text-white">
          <span>{busId}</span><span className="text-black/20 dark:text-white/20">·</span><span>{stop.name}</span><span className="text-black/20 dark:text-white/20">·</span><span>{arrivedFinal ? 'At destination' : `ETA ${etaMin} min`}</span><span className="text-black/20 dark:text-white/20">·</span><span>{speed} km/h</span>
        </div>
        <div className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-medium text-[#4A5A73] backdrop-blur dark:bg-[#142B4A]/90 dark:text-white/55">Updated {lastUpdate}</div>
      </div>
      <div className="pointer-events-none absolute bottom-12 right-3 rounded-lg bg-white/85 px-2 py-1 text-[9.5px] font-medium text-[#718096] backdrop-blur dark:bg-[#142B4A]/90 dark:text-white/50">
        Next: {route.stops[Math.min(stopIndex + 1, route.stops.length - 1)].name} · {clock12(route.stops[Math.min(stopIndex + 1, route.stops.length - 1)].time)}
      </div>
    </div>
  );
}
