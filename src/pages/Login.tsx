import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles,
} from 'lucide-react';
import { PORTAL_HOME, useAuth } from '../store/auth';
import { useERP } from '../store/erp';
import { Logo, LogoMark } from '../components/Logo';
import { useTilt } from '../lib/useTilt';

export default function Login() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const login = useAuth((s) => s.login);
  const toast = useERP((s) => s.toast);
  const settings = useERP((s) => s.settings);
  const tilt = useTilt<HTMLDivElement>(5);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (!result.ok || !result.user) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }
    toast(`Welcome back, ${result.user.name.split(' ')[0]}`, 'success', 'Signed in to your workspace.');
    navigate(PORTAL_HOME[result.user.role]);
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Left brand panel */}
      <aside className="relative hidden w-[46%] max-w-[660px] flex-col overflow-hidden bg-[#142B4A] px-10 py-9 text-white lg:flex xl:px-14">
        <div className="dot-grid absolute inset-0 opacity-50" />
        <div className="orb -right-24 top-16 h-80 w-80 animate-float-slow bg-brand-500/35" />
        <div className="orb -bottom-24 -left-16 h-80 w-80 animate-float-slow bg-amber-500/25" style={{ animationDelay: '-4s' }} />
        <div className="orb left-1/3 top-1/2 h-52 w-52 animate-float-slow bg-teal-400/20" style={{ animationDelay: '-8s' }} />
        <div className="scene-3d pointer-events-none absolute right-10 top-24 hidden opacity-80 xl:block">
          <div className="cube-3d"><span /><span /><span /><span /><span /><span /></div>
        </div>
        <div className="orbit-3d pointer-events-none -bottom-24 right-4 hidden xl:block" />
        <div className="relative flex items-center justify-between">
          <Link to="/"><Logo light /></Link>
          <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10.5px] font-semibold text-white/50">Platform access</span>
        </div>

        <div className="relative my-auto py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-300/20 bg-brand-400/10 px-3 py-1.5 text-[11.5px] font-semibold text-brand-200"><Sparkles className="h-3.5 w-3.5" />One sign-in. A focused portal for every role.</div>
          <h1 className="mt-6 font-display text-[38px] font-extrabold leading-[1.08] tracking-tight xl:text-[46px]">Every role sees exactly what it needs. Nothing it shouldn't.</h1>
          <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-white/50">Sign in with your authorised EduSphere credentials to open your portal: platform console, school administration, principal office, teaching, student, parent, finance, or smart transport.</p>

          <div className="mt-9 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300"><ShieldCheck className="h-5 w-5" /></div>
              <div>
                <div className="text-[13px] font-bold">Role-scoped authorization</div>
                <div className="text-[11px] text-white/45">Super Admin provisions schools and administrators; institutions manage their own staff, students, and parents.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/[0.08] pt-6">
          <div className="flex items-center gap-2 text-[12px] text-white/45"><CheckCircle2 className="h-4 w-4 text-brand-300" />Tenant-isolated data</div>
          <div className="flex items-center gap-2 text-[12px] text-white/45"><CheckCircle2 className="h-4 w-4 text-brand-300" />Role-based access</div>
          <div className="flex items-center gap-2 text-[12px] text-white/45"><CheckCircle2 className="h-4 w-4 text-brand-300" />Audit trail</div>
        </div>
      </aside>

      {/* Right form */}
      <main className="relative flex flex-1 flex-col overflow-hidden px-5 py-6 sm:px-10 lg:overflow-y-auto lg:px-14">
        <div className="orb -right-16 top-10 h-64 w-64 animate-float-slow bg-brand-400/20 dark:bg-brand-500/15" />
        <div className="orb -left-20 bottom-0 h-64 w-64 animate-float-slow bg-teal-400/15" style={{ animationDelay: '-5s' }} />
        <div className="relative flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted transition hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" />Back to home</Link>
          <Link to="/" className="lg:hidden"><Logo compact /></Link>
        </div>
        <div
          ref={tilt.ref}
          onPointerMove={tilt.onPointerMove}
          onPointerLeave={tilt.onPointerLeave}
          className="tilt-card relative mx-auto my-auto flex w-full max-w-[460px] flex-col justify-center rounded-3xl border border-line/70 bg-surface/80 p-6 shadow-card backdrop-blur-xl sm:p-8"
        >
          <div className="mb-7 hidden w-fit animate-float lg:block"><LogoMark className="h-10 w-10" /></div>
          <div className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-300">Welcome to Vasdol EduSphere</div>
          <h2 className="mt-2 font-display text-[30px] font-extrabold tracking-tight sm:text-[34px]">Sign in to your <span className="text-gradient">workspace</span></h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Enter your registered email and password. Your account automatically opens your assigned portal.</p>

          {user && (
            <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-brand-200 bg-brand-50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-brand-500/20 dark:bg-brand-500/10">
              <div className="text-[12.5px] text-brand-900 dark:text-brand-100"><span className="font-bold">Already signed in as {user.name}.</span> Continue to your portal.</div>
              <button onClick={() => navigate(PORTAL_HOME[user.role])} className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg bg-brand-600 px-3 text-[12px] font-semibold text-white hover:bg-brand-700">Continue <ArrowRight className="h-3 w-3" /></button>
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="login-email">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field pl-9" placeholder="Enter your email address" autoComplete="username" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="login-password">Password</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input id="login-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="field px-9" placeholder="Enter password" autoComplete="current-password" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
            </div>
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
            <button type="submit" disabled={loading} className="btn-shine inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-[14px] font-semibold text-white shadow-lg shadow-brand-900/15 transition hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl disabled:opacity-60">
              {loading ? 'Signing in…' : 'Sign in'} {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-5 text-center text-[11.5px] leading-relaxed text-muted">
            Access is restricted to authorised accounts. The Super Admin provisions schools and administrator logins; school administrators create principal, teacher, HOD, accountant, student, parent and driver accounts.
          </p>
        </div>
      </main>
    </div>
  );
}
