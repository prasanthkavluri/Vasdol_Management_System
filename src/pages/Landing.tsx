import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, BarChart3, BellRing, BusFront, CalendarCheck, Check, CheckCheck, ChevronRight, CreditCard, GraduationCap,
  IndianRupee, Layers, MapPin, Menu, Moon, QrCode, ScanLine, ShieldCheck, Sparkles, Sun, UsersRound, X, Zap,
} from 'lucide-react';
import { useERP } from '../store/erp';
import { Logo, LogoMark } from '../components/Logo';
import { cn, inr } from '../lib/utils';
import { useTilt } from '../lib/useTilt';

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const PORTAL_CARDS = [
  { role: 'super', title: 'Super Admin', desc: 'Tenants, plans, revenue, billing and platform governance.', icon: ShieldCheck },
  { role: 'admin', title: 'School Admin', desc: 'Every academic, finance, campus and transport workflow in one place.', icon: BuildingIcon },
  { role: 'principal', title: 'Principal', desc: 'School performance, attendance, exams and approvals in one clear view.', icon: BarChart3 },
  { role: 'teacher', title: 'Teacher', desc: 'Classes, marks, lesson plans and live transport absence alerts.', icon: GraduationCap },
  { role: 'student', title: 'Student', desc: 'Timetable, results, fees, digital ID and an AI study assistant.', icon: Sparkles },
  { role: 'parent', title: 'Parent', desc: 'Live bus tracking, boarding alerts, results and fee payments.', icon: UsersRound },
  { role: 'driver', title: 'Driver', desc: 'Trips, stop roster, QR boarding and drop-off verification.', icon: BusFront },
];

function BuildingIcon(props: React.ComponentProps<typeof ShieldCheck>) {
  return <Layers {...props} />;
}

function Sparkline({ points, color = '#16A36A' }: { points: number[]; color?: string }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const path = points.map((p, i) => `${(i / (points.length - 1)) * 100},${28 - ((p - min) / (max - min || 1)) * 24}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full">
      <polyline points={path} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function ProductPreview() {
  const tilt = useTilt<HTMLDivElement>(5);
  return (
    <div
      ref={tilt.ref}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      className="tilt-card relative mx-auto w-full max-w-[620px] rounded-[24px]"
    >
      {/* Glow plate */}
      <div className="absolute -inset-6 -z-10 rounded-[36px] bg-brand-500/10 blur-2xl" />
      <div className="overflow-hidden rounded-[24px] border border-white/10 bg-[#0f1a16] shadow-[0_40px_90px_-30px_rgba(6,32,25,0.65)]">
        {/* Browser frame */}
        <div className="flex items-center gap-2 border-b border-white/[0.07] bg-[#0a120f] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" /><span className="h-2.5 w-2.5 rounded-full bg-white/15" /><span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <div className="mx-auto flex items-center gap-1.5 rounded-md bg-white/[0.05] px-3 py-1 text-[10px] font-medium text-white/40"><ShieldCheck className="h-3 w-3 text-brand-400" />app.edusphere.io/greenfield/overview</div>
        </div>
        <div className="flex">
          {/* Mini sidebar */}
          <div className="hidden w-[138px] shrink-0 border-r border-white/[0.06] bg-[#0A1B33] p-3 sm:block">
            <div className="flex items-center gap-2 px-1 pb-4"><LogoMark className="h-6 w-6" /><span className="text-[11px] font-bold text-white">EduSphere</span></div>
            <div className="mb-3 rounded-lg border border-white/[0.07] bg-white/[0.04] px-2 py-1.5">
              <div className="text-[9px] font-semibold text-white/80">Greenfield Public School</div>
              <div className="text-[8px] text-white/35">Professional · Annual</div>
            </div>
            {[['Overview', true], ['Students', false], ['Transport', false], ['Fees', false], ['Examinations', false], ['Analytics', false]].map(([label, active]) => (
              <div key={String(label)} className={cn('mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[9.5px] font-medium', active ? 'bg-white/10 text-white' : 'text-white/40')}>
                <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-brand-400' : 'bg-white/15')} />{label}
              </div>
            ))}
          </div>
          {/* Main */}
          <div className="min-w-0 flex-1 p-3.5 sm:p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-brand-300">Monday · 19 December</div>
                <div className="mt-1 font-display text-[17px] font-extrabold text-white">Good morning, Dr. Rao</div>
              </div>
              <div className="relative rounded-lg border border-white/10 bg-white/[0.05] p-1.5"><BellRing className="h-3.5 w-3.5 text-white/60" /><span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-500 text-[7px] font-bold text-white">3</span></div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {[
                { label: 'Students', value: '2,480', delta: '+4.2%', spark: [3, 4, 3.6, 5, 4.8, 6, 6.4] },
                { label: 'Fee collection', value: '₹1.84 Cr', delta: '+11.8%', spark: [2, 3, 2.8, 4, 3.6, 5, 5.8] },
                { label: 'Attendance', value: '87.4%', delta: '+1.6%', spark: [5, 4.6, 5.2, 5, 5.6, 5.4, 6] },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-2.5">
                  <div className="text-[8.5px] font-medium text-white/40">{k.label}</div>
                  <div className="mt-0.5 font-display text-[15px] font-extrabold text-white">{k.value}</div>
                  <div className="mt-1 flex items-end gap-1.5">
                    <span className="rounded bg-brand-400/15 px-1 py-0.5 text-[7.5px] font-bold text-brand-300">{k.delta}</span>
                    <div className="min-w-0 flex-1"><Sparkline points={k.spark} color={k.label === 'Attendance' ? '#16A6A1' : '#16A36A'} /></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-5 gap-2.5">
              <div className="col-span-3 rounded-xl border border-white/[0.07] bg-white/[0.035] p-3">
                <div className="flex items-center justify-between"><span className="text-[9.5px] font-semibold text-white/70">Fee collection · last 7 months</span><span className="text-[8px] text-white/30">2026–27</span></div>
                <div className="mt-3 flex h-[92px] items-end gap-1.5">
                  {[42, 55, 48, 68, 62, 80, 74, 90, 84, 96, 88, 100].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t-[3px]" style={{ height: `${h}%`, background: i === 11 ? '#16A6A1' : i > 7 ? '#7FA8F5' : '#356AE6', opacity: i > 8 ? 1 : 0.72 }} />
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-[7.5px] text-white/25"><span>Jun</span><span>Sep</span><span>Dec</span></div>
              </div>
              <div className="col-span-2 rounded-xl border border-white/[0.07] bg-white/[0.035] p-3">
                <div className="text-[9.5px] font-semibold text-white/70">Live fleet</div>
                <div className="mt-2 space-y-2">
                  {[['BUS-04', 'Kazipet · 62%', '#16A6A1'], ['BUS-07', 'Warangal Fort · 48%', '#16A36A'], ['BUS-01', 'At depot', '#718096']].map(([bus, meta, color]) => (
                    <div key={bus} className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/[0.07]"><BusFront className="h-2.5 w-2.5" style={{ color }} /></span>
                      <div className="min-w-0"><div className="text-[8.5px] font-bold text-white/85">{bus}</div><div className="truncate text-[7.5px] text-white/35">{meta}</div></div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[62%] rounded-full bg-amber-400" /></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating transport alert */}
      <div className="absolute -bottom-7 -left-2 w-[270px] animate-fade-up rounded-2xl border border-white/20 bg-white p-3.5 shadow-[0_24px_60px_-18px_rgba(6,32,25,0.45)] sm:-left-10 sm:w-[300px]" style={{ animationDelay: '150ms' }}>
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><BellRing className="h-4 w-4" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-[#142B4A]">Transport alert · Parent app</span><span className="text-[9px] font-medium text-slate-400">08:17 AM</span></div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-600"><span className="font-semibold text-slate-800">Rahul (STU1025)</span> has not boarded <span className="font-semibold text-slate-800">BUS-04</span> at Hanamkonda pickup stop. Expected 08:15 AM.</p>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-700"><CheckCheck className="h-2.5 w-2.5" />Push failed</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-700"><Check className="h-2.5 w-2.5" />SMS delivered</span>
              <span className="ml-auto text-[8.5px] font-bold text-amber-600">Auto-retry on</span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating QR card */}
      <div className="absolute -right-3 -top-7 hidden animate-fade-up items-center gap-2.5 rounded-2xl border border-white/20 bg-white p-3 shadow-[0_24px_60px_-18px_rgba(6,32,25,0.45)] sm:flex lg:-right-8" style={{ animationDelay: '80ms' }}>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#142B4A] text-brand-300"><QrCode className="h-4.5 w-4.5" /></div>
        <div>
          <div className="text-[10px] font-bold text-[#142B4A]">Boarding verified</div>
          <div className="mt-0.5 text-[9px] text-slate-500">Aarav Kumar · BUS-04 · 08:27 AM</div>
        </div>
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>
      </div>
    </div>
  );
}

export default function Landing() {
  const settings = useERP((s) => s.settings);
  const toggleTheme = useERP((s) => s.toggleTheme);
  const plans = useERP((s) => s.plans);
  const [yearly, setYearly] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas text-ink">
      {/* Announcement bar */}
      <div className="bg-[#142B4A] px-4 py-2 text-center text-[11.5px] font-medium text-white/70">
        <span className="mr-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">New</span>
        Smart transport attendance with QR student ID verification is now available on Professional and Enterprise.
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8">
          <Link to="/" aria-label="EduSphere home"><Logo /></Link>
          <nav className="ml-4 hidden items-center gap-7 text-[13.5px] font-medium text-muted lg:flex">
            <button onClick={() => scrollTo('platform')} className="transition hover:text-ink">Platform</button>
            <button onClick={() => scrollTo('transport')} className="transition hover:text-ink">Smart transport</button>
            <button onClick={() => scrollTo('portals')} className="transition hover:text-ink">Portals</button>
            <button onClick={() => scrollTo('pricing')} className="transition hover:text-ink">Pricing</button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggleTheme} className="rounded-xl p-2 text-muted transition hover:bg-ink/5 hover:text-ink" aria-label="Toggle theme">{settings.theme === 'light' ? <Moon className="h-[17px] w-[17px]" /> : <Sun className="h-[17px] w-[17px]" />}</button>
            <Link to="/login" className="hidden rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-ink/75 transition hover:bg-ink/5 hover:text-ink sm:block">Sign in</Link>
            <Link to="/login?role=admin" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#142B4A] px-4 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-[#142B4A]">
              Start free trial <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button onClick={() => setMobileNav((v) => !v)} className="rounded-xl p-2 text-muted hover:bg-ink/5 lg:hidden" aria-label="Open menu">{mobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          </div>
        </div>
        {mobileNav && (
          <div className="border-t border-line bg-surface px-5 py-3 lg:hidden">
            {[['Platform', 'platform'], ['Smart transport', 'transport'], ['Portals', 'portals'], ['Pricing', 'pricing']].map(([label, id]) => (
              <button key={id} onClick={() => { scrollTo(id); setMobileNav(false); }} className="block w-full rounded-lg px-3 py-2.5 text-left text-[14px] font-medium text-ink/80 hover:bg-canvas">{label}</button>
            ))}
            <Link to="/login" className="mt-1 block rounded-lg px-3 py-2.5 text-[14px] font-semibold text-brand-700">Sign in to a portal</Link>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[620px] overflow-hidden">
          <div className="grid-noise absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
          <div className="orb -left-16 top-10 h-72 w-72 animate-float-slow bg-brand-400/25" />
          <div className="orb right-0 top-28 h-80 w-80 animate-float-slow bg-teal-400/20" style={{ animationDelay: '-5s' }} />
          <div className="orb left-1/3 top-72 h-56 w-56 animate-float-slow bg-amber-400/20" style={{ animationDelay: '-8s' }} />
          <div className="scene-3d absolute right-[7%] top-16 hidden opacity-70 lg:block">
            <div className="cube-3d"><span /><span /><span /><span /><span /><span /></div>
          </div>
          <div className="orbit-3d -bottom-20 left-[6%] hidden opacity-60 lg:block" />
        </div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:pb-28 lg:pt-20">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-600/15 bg-brand-50 px-3 py-1.5 text-[11.5px] font-semibold text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
              <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-70" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-500" /></span>
              The education operating system for modern institutions
            </div>
            <h1 className="mt-6 font-display text-[40px] font-extrabold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[54px] lg:text-[60px]">
              Run your entire institution from one <span className="text-gradient relative whitespace-nowrap">calm workspace.<svg viewBox="0 0 260 12" className="absolute -bottom-1 left-0 h-2.5 w-full text-amber-400" preserveAspectRatio="none"><path d="M3 8.5C56 3 168 2 257 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span>
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-muted sm:text-[17px]">
              Vasdol EduSphere brings students, teachers, attendance, fees, examinations, parent communication and <span className="font-semibold text-ink">smart school-bus transport</span> into one platform — with a focused portal for every role.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/login?role=admin" className="btn-shine inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-[14.5px] font-semibold text-white shadow-lg shadow-brand-900/20 transition hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl">
                Explore the live demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login?role=driver" className="inline-flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-5 text-[14.5px] font-semibold text-ink shadow-sm transition hover:bg-elevated">
                <ScanLine className="h-4 w-4 text-brand-600" /> See the QR scanner
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-muted">
              <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-brand-600" strokeWidth={3} />30-day free trial</span>
              <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-brand-600" strokeWidth={3} />No card required</span>
              <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-brand-600" strokeWidth={3} />A portal for every role</span>
            </div>
          </div>
          <div className="animate-fade-up pb-8 lg:pb-0" style={{ animationDelay: '120ms' }}>
            <ProductPreview />
          </div>
        </div>

        {/* Institution strip */}
        <div className="border-y border-line bg-surface/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-5 sm:px-8">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted/70">Built for institutions like</span>
            {['Greenfield Public School', 'Nova Global School', 'Sri Chaitanya Public School', 'The Heritage Academy', 'Oakridge International'].map((n) => (
              <span key={n} className="font-display text-[13px] font-bold text-ink/45">{n}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Platform bento */}
      <section id="platform" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28">
        <div className="max-w-2xl">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-300">One platform, every workflow</div>
          <h2 className="mt-3 font-display text-[32px] font-extrabold leading-tight tracking-tight sm:text-[42px]">Replace a dozen disconnected tools with one system of record.</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-muted">Each school gets its own isolated workspace, branding, data and subscription. Each role gets only the screens and permissions it needs.</p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="card relative overflow-hidden p-6 md:row-span-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"><BusFront className="h-5 w-5" /></div>
            <h3 className="mt-5 font-display text-[21px] font-bold">Smart transport attendance</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Every student gets a QR-coded digital ID. Drivers scan on boarding and drop-off. The system verifies the card, the bus and the pickup stop before it marks attendance.</p>
            <div className="mt-6 space-y-2.5">
              {[
                ['Trip started', 'BUS-04 · Route 4 · 08:02 AM', 'green'],
                ['Aarav boarded at Kazipet', 'Verified via QR · Parent push sent', 'green'],
                ['Rahul did not board', 'Window closed 08:17 AM · Alerts sent', 'red'],
                ['Drop-off at Campus Gate', 'Opens at final stop · QR required', 'gray'],
              ].map(([title, sub, tone]) => (
                <div key={title} className="flex items-center gap-3 rounded-xl border border-line bg-elevated px-3.5 py-3">
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', tone === 'green' && 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300', tone === 'red' && 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', tone === 'gray' && 'bg-ink/[0.05] text-muted')}>
                    {tone === 'green' ? <CheckCheck className="h-3.5 w-3.5" /> : tone === 'red' ? <BellRing className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                  </span>
                  <div><div className="text-[12.5px] font-semibold text-ink">{title}</div><div className="text-[11px] text-muted">{sub}</div></div>
                </div>
              ))}
            </div>
            <Link to="/login?role=driver" className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Try the driver scanner <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>

          {[
            { icon: QrCode, title: 'Absence detection that waits', body: 'A student is never marked absent before the pickup window closes. Planned leave and approved corrections are respected, with a full audit trail.' },
            { icon: BellRing, title: 'Alerts that reach parents', body: 'Boarding, drop-off, approaching bus, delays and absences go to the parent app and portal. Failed push is retried and falls back to SMS.' },
            { icon: IndianRupee, title: 'Fees that reconcile themselves', body: 'Fee structures, online payments, receipts, refunds and pending dues stay linked to each student and each department.' },
            { icon: Sparkles, title: 'AI that assists, never decides', body: 'Study plans, question papers, lesson plans and risk flags help staff act faster. High-impact calls always need a human review.' },
            { icon: ShieldCheck, title: 'Isolation you can prove', body: 'Tenant-scoped queries, role-based permissions, audit logs, rate limits and signed payment verification are built into the core.' },
          ].map((f) => (
            <div key={f.title} className="card card-3d p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><f.icon className="h-[18px] w-[18px]" /></div>
              <h3 className="mt-4 font-display text-[16.5px] font-bold">{f.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transport deep dive */}
      <section id="transport" className="scroll-mt-24 border-y border-line bg-[#142B4A] py-20 text-white lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1.5 text-[11.5px] font-semibold text-amber-200"><Zap className="h-3.5 w-3.5" /> The feature schools switch for</div>
              <h2 className="mt-5 font-display text-[32px] font-extrabold leading-tight tracking-tight sm:text-[42px]">Know where every child is — before a parent has to ask.</h2>
              <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-white/55">A closed-loop transport workflow from the driver's phone to the parent's pocket, with the class teacher and transport office kept in the loop.</p>
              <div className="mt-8 space-y-5">
                {[
                  ['01', 'Driver starts the scheduled trip', 'The assigned bus, route, stops and student roster load on a mobile-first console.'],
                  ['02', 'Student scans the ID card', 'The QR is checked for signature, institution, bus, route, stop and duplicates in under a second.'],
                  ['03', 'Absence engine waits for the window', 'Only after the pickup window closes does an unscanned student become NOT BOARDED.'],
                  ['04', 'Parents, teachers and office are alerted', 'Delivery is tracked per channel. Failed push is retried, then SMS fallback is used.'],
                  ['05', 'Drop-off is verified at the destination', 'A student cannot be dropped without a valid boarding record unless staff record a correction.'],
                ].map(([num, title, body]) => (
                  <div key={num} className="flex gap-4">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] font-mono text-[11px] font-bold text-brand-300">{num}</div>
                    <div><div className="text-[14.5px] font-semibold">{title}</div><div className="mt-0.5 text-[13px] leading-relaxed text-white/45">{body}</div></div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="dot-grid absolute -inset-6 rounded-[32px] opacity-60" />
              <div className="relative rounded-[28px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:p-7">
                <div className="flex items-center justify-between">
                  <div><div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">Driver console · BUS-04</div><div className="mt-1 font-display text-[20px] font-extrabold">Kazipet Railway Station</div></div>
                  <span className="flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[10.5px] font-bold text-amber-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />At stop</span>
                </div>
                {/* Scan result card */}
                <div className="mt-5 rounded-2xl bg-white p-4 text-[#142B4A] shadow-xl">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white"><Check className="h-6 w-6" strokeWidth={3} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between"><span className="text-[13.5px] font-bold">Boarding verified</span><span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700">VALID</span></div>
                      <div className="mt-1.5 flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#142B4A] text-[11px] font-bold text-white">AK</div>
                        <div><div className="text-[12.5px] font-semibold">Aarav Kumar</div><div className="font-mono text-[10px] text-slate-500">STU1088 · Class 5-A · Stop 2</div></div>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-center">
                        {[['Boarded', '08:27:14'], ['Method', 'QR card'], ['Parent', 'Notified']].map(([k, v]) => <div key={k}><div className="text-[8px] font-semibold uppercase tracking-wider text-slate-400">{k}</div><div className="mt-0.5 text-[10px] font-bold">{v}</div></div>)}
                      </div>
                    </div>
                  </div>
                </div>
                {/* Validation rules */}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {['Rejects invalid QR', 'Blocks duplicate scans', 'Warns on wrong bus', 'Records driver + vehicle'].map((r) => (
                    <div key={r} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-[11.5px] text-white/65"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-300" />{r}</div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3">
                  <BellRing className="h-4 w-4 shrink-0 text-rose-300" />
                  <div className="text-[11.5px] leading-relaxed text-white/70"><span className="font-bold text-white">Not boarded:</span> Rahul (STU1025) · Hanamkonda · expected 08:15 AM. Parent SMS delivered · teacher alerted.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Portals */}
      <section id="portals" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-300">A portal for every role</div>
            <h2 className="mt-3 font-display text-[32px] font-extrabold leading-tight tracking-tight sm:text-[40px]">Not one crowded dashboard. Nine focused workspaces.</h2>
          </div>
          <Link to="/login" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300">Open the demo login <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL_CARDS.map((p) => (
            <Link key={p.role} to={`/login?role=${p.role}`} className="card card-3d group flex flex-col p-6 hover:border-brand-300">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><p.icon className="h-[18px] w-[18px]" /></div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-muted transition group-hover:border-brand-500 group-hover:bg-brand-600 group-hover:text-white"><ArrowRight className="h-3.5 w-3.5" /></span>
              </div>
              <h3 className="mt-5 font-display text-[17px] font-bold">{p.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{p.desc}</p>
              <div className="mt-4 text-[12px] font-semibold text-brand-700 opacity-0 transition group-hover:opacity-100 dark:text-brand-300">Open {p.title} demo →</div>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-line bg-surface px-5 py-4 text-[12.5px] text-muted">
          <span className="font-semibold text-ink">Also included:</span>
          <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-brand-600" />HOD portal</span>
          <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-brand-600" />Accountant portal</span>
          <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-brand-600" />Class teacher workspace</span>
          <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-brand-600" />Parent &amp; student mobile app views</span>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-24 border-y border-line bg-surface/60 py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-300">Simple, transparent pricing</div>
            <h2 className="mt-3 font-display text-[32px] font-extrabold leading-tight tracking-tight sm:text-[40px]">Plans that grow from a school to a university group.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">Every plan starts with a 30-day free trial. Switch or cancel any time.</p>
            <div className="mt-7 inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1 shadow-sm">
              <button onClick={() => setYearly(false)} className={cn('rounded-lg px-4 py-2 text-[12.5px] font-semibold transition', !yearly ? 'bg-[#142B4A] text-white' : 'text-muted hover:text-ink')}>Monthly</button>
              <button onClick={() => setYearly(true)} className={cn('rounded-lg px-4 py-2 text-[12.5px] font-semibold transition', yearly ? 'bg-[#142B4A] text-white' : 'text-muted hover:text-ink')}>Yearly <span className={cn('ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold', yearly ? 'bg-amber-400/20 text-amber-300' : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300')}>2 months free</span></button>
            </div>
          </div>

          <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-3">
            {plans.map((plan) => {
              const price = yearly ? Math.round(plan.yearly / 12) : plan.monthly;
              return (
                <div key={plan.id} className={cn('relative flex flex-col rounded-3xl border bg-surface p-7', plan.popular ? 'border-brand-600 shadow-lift ring-1 ring-brand-600 lg:-mt-3 lg:mb-[-12px]' : 'border-line shadow-card')}>
                  {plan.popular && <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white">Most chosen</div>}
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-[19px] font-bold">{plan.name}</h3>
                    {plan.id === 'starter' && <IndianRupee className="h-4 w-4 text-muted" />}{plan.id === 'professional' && <Zap className="h-4 w-4 text-amber-500" />}{plan.id === 'enterprise' && <ShieldCheck className="h-4 w-4 text-brand-600" />}
                  </div>
                  <p className="mt-1.5 min-h-[40px] text-[13px] leading-relaxed text-muted">{plan.tagline}</p>
                  <div className="mt-5 flex items-end gap-1.5">
                    <span className="font-display text-[38px] font-extrabold tracking-tight">{inr(price)}</span>
                    <span className="pb-1.5 text-[12.5px] text-muted">/ month</span>
                  </div>
                  <div className="mt-1 text-[11.5px] text-muted">{yearly ? `Billed ${inr(plan.yearly)} yearly` : 'Billed monthly · switch to yearly and save 2 months'}</div>
                  <div className="my-6 h-px bg-line" />
                  <ul className="flex-1 space-y-2.5">
                    {plan.modules.map((m) => <li key={m} className="flex items-start gap-2.5 text-[13px] text-ink/80"><span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"><Check className="h-2.5 w-2.5" strokeWidth={3} /></span>{m}</li>)}
                    <li className="flex items-start gap-2.5 text-[13px] text-muted"><span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ink/[0.05]"><Check className="h-2.5 w-2.5" strokeWidth={3} /></span>Up to {plan.studentLimit.toLocaleString('en-IN')} students · {plan.teacherLimit} staff</li>
                  </ul>
                  <Link to={`/login?role=${plan.popular ? 'admin' : plan.id === 'starter' ? 'teacher' : 'super'}`} className={cn('mt-7 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl text-[13.5px] font-semibold transition', plan.popular ? 'bg-brand-600 text-white shadow-lg shadow-brand-900/20 hover:bg-brand-700' : 'border border-line bg-elevated text-ink hover:bg-canvas')}>
                    {plan.id === 'enterprise' ? 'Talk to sales' : 'Start 30-day free trial'} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {([['GPS live tracking add-on', '₹4,500 / month', MapPin], ['AI assistant add-on', '₹6,000 / month', Sparkles], ['SMS fallback pack', 'From ₹0.18 / SMS', BellRing]] as [string, string, typeof MapPin][]).map(([title, price, Icon]) => (
              <div key={String(title)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-brand-700 ring-1 ring-line dark:text-brand-300"><Icon className="h-4 w-4" /></div>
                <div className="min-w-0"><div className="text-[12.5px] font-semibold">{title}</div><div className="text-[11.5px] text-muted">{price}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="relative overflow-hidden rounded-[32px] bg-[#142B4A] px-7 py-12 text-white sm:px-12 lg:px-16 lg:py-16">
          <div className="dot-grid absolute inset-0 opacity-60" />
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-300">Your next academic year can start calmer</div>
              <h2 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">Bring your students, staff and school buses onto one platform.</h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/50">Open the demo workspace and sign in with your account. Each role opens its own focused portal.</p>
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
              <Link to="/login?role=admin" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[14px] font-bold text-[#142B4A] transition hover:bg-brand-50">Open School Admin demo <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/login?role=super" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-6 text-[14px] font-semibold text-white transition hover:bg-white/[0.12]">See the platform console</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-surface/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">A multi-tenant education ERP for schools and schools that care about calm operations, connected parents and safer journeys.</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Interactive product demo · sample data</div>
          </div>
          {[
            { title: 'Product', links: [['Platform overview', 'platform'], ['Smart transport', 'transport'], ['Role portals', 'portals'], ['Pricing', 'pricing']] },
            { title: 'Portals', links: [['School Admin', 'portals'], ['Teacher', 'portals'], ['Parent', 'portals'], ['Driver', 'portals']] },
            { title: 'Demo', links: [['Sign in', 'login'], ['Transport reminder', 'features'], ['Academic risk', 'features'], ['Parent alerts', 'portals']] },
          ].map((col) => (
            <div key={col.title}>
              <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink/70">{col.title}</div>
              <ul className="mt-4 space-y-2.5">
                {col.links.map(([label, id]) => (
                  <li key={label}>{id === 'login' ? <Link to="/login" className="text-[13px] text-muted transition hover:text-ink">{label}</Link> : <button onClick={() => scrollTo(id)} className="text-[13px] text-muted transition hover:text-ink">{label}</button>}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-5 text-[11.5px] text-muted sm:flex-row sm:px-8">
            <span>© 2026 Vasdol Technologies · EduSphere. Demo environment; external gateways are not connected.</span>
            <span className="flex items-center gap-4"><span>Made for Indian institutions</span><span>·</span><span>₹ INR pricing</span></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
