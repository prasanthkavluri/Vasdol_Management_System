import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight, Building2, CheckCheck, Download, FileBarChart, GraduationCap, Palette, Plus, Save, UserCog, Users, Wallet, X,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { StatCard } from '../../components/StatCard';
import { Badge, Button, Card, Drawer, EmptyState, PageHeader, Progress, SearchInput, Select, StatusPill, Toggle } from '../../components/ui';
import { cn, downloadCSV, fmtDate, inr, num, todayISO } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP, useTenant } from '../../store/erp';
import { DEFAULT_SETTINGS } from '../../data/seed';
import { tenantClassOptions } from '../../lib/school';
import type { GenericRecord, Role } from '../../types';

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: 'Super Admin', admin: 'School Admin', principal: 'Principal', teacher: 'Teacher',
  hod: 'HOD', accountant: 'Accountant', student: 'Student', parent: 'Parent', driver: 'Driver',
};

const SCHOOL_COLORS = ['#356AE6', '#16A6A1', '#142B4A', '#2B5CC9', '#0F8481', '#E9A23B', '#E05252', '#6C7FD8'];

/* ============================ School Management =========================== */

export function SchoolManagementPage() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { tenantStudents, tenantTeachers } = useTenant(user.tenantId);
  const school = store.schools.find((c) => c.id === user.tenantId);
  const classRecords = (store.generic.classes ?? []).filter((r) => r.tenantId === user.tenantId);
  const users = store.users.filter((u) => u.tenantId === user.tenantId);

  const [form, setForm] = useState({
    name: school?.name ?? '', shortName: school?.shortName ?? '', city: school?.city ?? '', state: school?.state ?? '', color: school?.color ?? '#356AE6',
  });
  const [error, setError] = useState('');

  const classGroups = useMemo(() => {
    const map = new Map<string, { className: string; sections: number; strength: number; advisors: string[] }>();
    classRecords.forEach((r) => {
      const name = String(r.className ?? '').trim();
      if (!name) return;
      const g = map.get(name) ?? { className: name, sections: 0, strength: 0, advisors: [] };
      g.sections += 1;
      g.strength += Number(r.students ?? 0) || tenantStudents.filter((s) => s.className === `${name}-${String(r.section)}`).length;
      if (r.advisor) g.advisors.push(String(r.advisor));
      map.set(name, g);
    });
    return Array.from(map.values());
  }, [classRecords, tenantStudents]);

  if (!school) {
    return (
      <div>
        <PageHeader eyebrow="School workspace" title="School Management" subtitle="Your school record is not available yet." />
        <Card><EmptyState icon={Building2} title="School record not found" description="Your login is not linked to a school record. Ask the platform owner to create or verify your school." /></Card>
      </div>
    );
  }

  const save = () => {
    setError('');
    const res = store.updateSchool(user.tenantId, form);
    if (!res.ok) { setError(res.message); return; }
    store.toast('School profile saved', 'success', 'School details were updated for your workspace.');
  };

  const reset = () => {
    setError('');
    setForm({ name: school.name, shortName: school.shortName, city: school.city, state: school.state, color: school.color });
  };

  const exportSummary = () => downloadCSV(`${school.code}-school-summary.csv`, classGroups.map((g) => ({
    Class: g.className, Sections: g.sections, Students: g.strength, ClassTeachers: g.advisors.join('; ') || '—',
  })));

  return (
    <div>
      <PageHeader
        eyebrow="School workspace"
        title="School Management"
        subtitle="Manage your school identity, see the academic structure and check the workspace at a glance."
        actions={<Button variant="secondary" onClick={exportSummary} disabled={!classGroups.length}><Download className="h-4 w-4" />Export summary</Button>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={num(tenantStudents.length)} hint="Active student records" icon={GraduationCap} tone="brand" />
        <StatCard label="Teachers" value={num(tenantTeachers.length)} hint="Faculty profiles" icon={Users} tone="teal" />
        <StatCard label="Classes" value={String(classGroups.length)} hint={`${classRecords.length} sections configured`} icon={Building2} tone="navy" />
        <StatCard label="User accounts" value={num(users.length)} hint="All roles in this school" icon={UserCog} tone="green" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Building2 className="h-4 w-4" /></span>
              <div><h3 className="font-display text-[15px] font-bold text-ink">School profile</h3><p className="mt-0.5 text-xs leading-relaxed text-muted">These details appear on receipts, reports, ID cards and messages.</p></div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="school-name">School name</label><input id="school-name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Greenfield Public School" /></div>
              <div><label className="label" htmlFor="school-short">Short name</label><input id="school-short" className="field" value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} placeholder="e.g. GPS" /></div>
              <div><label className="label" htmlFor="school-code">School code</label><input id="school-code" className="field bg-elevated" value={school.code} readOnly disabled /></div>
              <div><label className="label" htmlFor="school-city">City</label><input id="school-city" className="field" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Warangal" /></div>
              <div><label className="label" htmlFor="school-state">State</label><input id="school-state" className="field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="e.g. Telangana" /></div>
              <div className="sm:col-span-2">
                <span className="label">School colour</span>
                <div className="flex flex-wrap gap-2">
                  {SCHOOL_COLORS.map((c) => (
                    <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} aria-label={`Use colour ${c}`} className={cn('h-8 w-8 rounded-xl ring-2 ring-offset-2 ring-offset-surface transition', form.color === c ? 'ring-brand-500' : 'ring-transparent hover:ring-line')} style={{ backgroundColor: c }}>
                      {form.color === c && <span className="flex h-full w-full items-center justify-center text-white"><Palette className="h-3.5 w-3.5" /></span>}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11.5px] text-muted">Used for the school badge in the sidebar and across reports.</p>
              </div>
            </div>
            {error && <div className="mt-4 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-[12.5px] font-medium text-danger-700 dark:border-danger-500/25 dark:bg-danger-500/10 dark:text-danger-200">{error}</div>}
            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button variant="secondary" onClick={reset}>Reset changes</Button>
              <Button onClick={save}><Save className="h-4 w-4" />Save profile</Button>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div><h3 className="font-display text-[15px] font-bold text-ink">Academic structure</h3><p className="mt-0.5 text-xs text-muted">Classes and sections configured for this school</p></div>
              <Button size="sm" variant="secondary" onClick={() => navigate('/app/admin/classes')}>Manage classes <ArrowRight className="h-3.5 w-3.5" /></Button>
            </div>
            {classGroups.length === 0 ? (
              <EmptyState icon={Building2} title="No classes configured" description="Add classes and sections to start allocating students and teachers." action={<Button size="sm" onClick={() => navigate('/app/admin/classes')}>Open Classes &amp; Sections</Button>} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Class</th><th className="border-b border-line px-5 py-3">Sections</th><th className="border-b border-line px-5 py-3">Strength</th><th className="border-b border-line px-5 py-3">Class teachers</th></tr></thead>
                  <tbody>
                    {classGroups.map((g) => (
                      <tr key={g.className} className="border-b border-line/70 last:border-0">
                        <td className="px-5 py-3 text-[13px] font-semibold text-ink">{g.className}</td>
                        <td className="px-5 py-3 text-[12.5px] text-muted">{g.sections}</td>
                        <td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{g.strength}</td>
                        <td className="px-5 py-3 text-[12px] text-muted">{g.advisors.length ? g.advisors.join(', ') : 'Not assigned'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[14px] font-extrabold text-white" style={{ backgroundColor: school.color }}>{school.shortName.slice(0, 2).toUpperCase()}</span>
              <div className="min-w-0">
                <h3 className="font-display text-[18px] font-extrabold text-ink">{school.name}</h3>
                <div className="mt-0.5 text-[12.5px] text-muted">{school.city}, {school.state} · {school.code}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={school.status === 'active' ? 'green' : school.status === 'trial' ? 'blue' : 'gray'} dot>{school.status}</Badge>
                  <Badge tone="gray">{school.plan} plan</Badge>
                  <Badge tone="teal">{school.billingCycle} billing</Badge>
                </div>
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-line pt-4 text-[12.5px]">
              {[['School admin', `${school.adminName} · ${school.adminEmail}`], ['Joined', fmtDate(school.joinedAt)], ['Renewal date', fmtDate(school.renewalAt)], ['Verified', school.verified ? 'Verified' : 'Pending verification']].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="max-w-[62%] break-words text-right font-medium text-ink">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4 rounded-xl border border-line bg-elevated px-3.5 py-3 text-[11.5px] leading-relaxed text-muted">Plan, billing cycle and school status are managed by the Vasdol EduSphere platform team. Contact support to change your plan.</div>
          </Card>

          <Card>
            <h3 className="font-display text-[15px] font-bold text-ink">Quick actions</h3>
            <p className="mt-0.5 text-xs text-muted">Common school admin tasks</p>
            <div className="mt-3 space-y-1.5">
              {[
                { label: 'Admit a new student', hint: 'Creates the student and parent logins', to: '/app/admin/students' },
                { label: 'Add a teacher', hint: 'Creates the faculty profile and teacher login', to: '/app/admin/teachers' },
                { label: 'Create staff accounts', hint: 'Principal, HOD and accountant logins', to: '/app/admin/users' },
                { label: 'Review leave requests', hint: 'Parent leave and staff leave', to: '/app/admin/leave' },
                { label: 'Open reports', hint: 'Attendance, fees, performance and operations', to: '/app/admin/reports' },
              ].map((q) => (
                <button key={q.label} onClick={() => navigate(q.to)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition hover:border-brand-300 hover:bg-canvas">
                  <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-semibold text-ink">{q.label}</span><span className="mt-0.5 block text-[11px] text-muted">{q.hint}</span></span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ============================== School Settings ========================== */

export function SchoolSettingsPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const s = store.settings;
  const school = store.schools.find((c) => c.id === user.tenantId);
  const [form, setForm] = useState({
    attendanceThreshold: String(s.attendanceThreshold), pickupGraceMinutes: String(s.pickupGraceMinutes),
    transportCoordinator: s.transportCoordinator ?? '', pushEnabled: s.pushEnabled, smsFallback: s.smsFallback,
    emailEnabled: s.emailEnabled, theme: s.theme,
  });
  const [error, setError] = useState('');

  const save = () => {
    setError('');
    const threshold = Number(form.attendanceThreshold);
    const grace = Number(form.pickupGraceMinutes);
    if (!Number.isFinite(threshold) || threshold < 50 || threshold > 100) { setError('Attendance threshold must be between 50 and 100 percent.'); return; }
    if (!Number.isFinite(grace) || grace < 0 || grace > 30) { setError('Pickup grace time must be between 0 and 30 minutes.'); return; }
    store.updateSettings({
      attendanceThreshold: Math.round(threshold), pickupGraceMinutes: Math.round(grace),
      transportCoordinator: form.transportCoordinator.trim(), pushEnabled: form.pushEnabled,
      smsFallback: form.smsFallback, emailEnabled: form.emailEnabled, theme: form.theme,
    });
    store.toast('Settings saved', 'success', 'School rules and notification preferences were updated across this workspace.');
  };

  const resetDefaults = () => {
    setError('');
    store.updateSettings({ ...DEFAULT_SETTINGS });
    setForm({
      attendanceThreshold: String(DEFAULT_SETTINGS.attendanceThreshold), pickupGraceMinutes: String(DEFAULT_SETTINGS.pickupGraceMinutes),
      transportCoordinator: DEFAULT_SETTINGS.transportCoordinator, pushEnabled: DEFAULT_SETTINGS.pushEnabled,
      smsFallback: DEFAULT_SETTINGS.smsFallback, emailEnabled: DEFAULT_SETTINGS.emailEnabled, theme: DEFAULT_SETTINGS.theme,
    });
    store.toast('Defaults restored', 'info', 'School settings were reset to the recommended defaults.');
  };

  return (
    <div>
      <PageHeader
        eyebrow="School workspace"
        title="Settings"
        subtitle="Set attendance rules, pickup timing and notification channels for your school. Changes apply to everyone in this workspace."
        actions={<><Button variant="secondary" onClick={resetDefaults}>Restore defaults</Button><Button onClick={save}><Save className="h-4 w-4" />Save settings</Button></>}
      />
      {error && <div className="mb-5 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-[12.5px] font-medium text-danger-700 dark:border-danger-500/25 dark:bg-danger-500/10 dark:text-danger-200">{error}</div>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-display text-[15px] font-bold text-ink">Attendance &amp; transport rules</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">Rules used to flag low attendance and to detect students who miss their pickup window.</p>
          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="set-threshold">Minimum attendance (%)</label>
              <input id="set-threshold" type="number" min={50} max={100} className="field" value={form.attendanceThreshold} onChange={(e) => setForm({ ...form, attendanceThreshold: e.target.value })} />
              <p className="mt-1.5 text-[11.5px] text-muted">Students below this value are flagged on dashboards and reports. Recommended: 75%.</p>
            </div>
            <div>
              <label className="label" htmlFor="set-grace">Pickup grace time (minutes)</label>
              <input id="set-grace" type="number" min={0} max={30} className="field" value={form.pickupGraceMinutes} onChange={(e) => setForm({ ...form, pickupGraceMinutes: e.target.value })} />
              <p className="mt-1.5 text-[11.5px] text-muted">Extra time after the pickup window closes before a student is marked not boarded.</p>
            </div>
            <div>
              <label className="label" htmlFor="set-coordinator">Transport coordinator</label>
              <input id="set-coordinator" className="field" value={form.transportCoordinator} onChange={(e) => setForm({ ...form, transportCoordinator: e.target.value })} placeholder="Name of the transport coordinator" />
              <p className="mt-1.5 text-[11.5px] text-muted">Shown on transport alerts and parent messages.</p>
            </div>
          </div>
        </Card>
        <Card>
          <h3 className="font-display text-[15px] font-bold text-ink">Notifications &amp; appearance</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">Choose how this workspace sends alerts. Push, SMS and email delivery states are simulated in the demo.</p>
          <div className="mt-5 space-y-4">
            <Toggle checked={form.pushEnabled} onChange={(v) => setForm({ ...form, pushEnabled: v })} label="Mobile push notifications" description="Parent and staff alerts for boarding, drop-off, absence, fees and announcements." />
            <Toggle checked={form.smsFallback} onChange={(v) => setForm({ ...form, smsFallback: v })} label="SMS fallback" description="Used for critical transport absences and when push delivery fails." />
            <Toggle checked={form.emailEnabled} onChange={(v) => setForm({ ...form, emailEnabled: v })} label="Email notifications" description="Fee receipts, invoices, results and announcements." />
            <div className="border-t border-line pt-4">
              <span className="label">Interface theme</span>
              <div className="flex gap-2">
                {(['light', 'dark'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setForm({ ...form, theme: t })} className={cn('flex-1 rounded-xl border px-3 py-2 text-[12.5px] font-semibold capitalize transition', form.theme === t ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-line text-muted hover:bg-canvas')}>{t} theme</button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-line bg-elevated px-3.5 py-3 text-[11.5px] leading-relaxed text-muted">You are signed in as {user.name}{school ? ` · ${school.name}` : ''}. Personal notification preferences are on your profile page.</div>
        </Card>
      </div>
    </div>
  );
}

/* ============================== User Management ========================== */

export function UserManagementPage() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { tenantStudents, tenantTeachers } = useTenant(user.tenantId);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all');
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof store.users)[number] | null>(null);
  const [form, setForm] = useState({ role: 'principal' as 'principal' | 'hod' | 'accountant', name: '', email: '', phone: '', department: '', password: '' });
  const [error, setError] = useState('');

  const tenantUsers = useMemo(() => store.users.filter((u) => u.tenantId === user.tenantId), [store.users, user.tenantId]);
  const departments = useMemo(() => store.departments.filter((d) => d.tenantId === user.tenantId), [store.departments, user.tenantId]);
  const parents = tenantUsers.filter((u) => u.role === 'parent').length;
  const teaching = tenantUsers.filter((u) => ['teacher', 'hod', 'principal'].includes(u.role)).length;

  const filtered = tenantUsers.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (search.trim() && !`${u.name} ${u.email} ${u.title} ${u.phone ?? ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = filtered.slice((Math.min(page, pages) - 1) * pageSize, Math.min(page, pages) * pageSize);

  const openAdd = () => {
    setForm({ role: 'principal', name: '', email: '', phone: '', department: departments[0]?.code ?? '', password: '' });
    setError('');
    setAddOpen(true);
  };

  const submitAdd = () => {
    setError('');
    const res = store.addUserAccount({
      name: form.name, email: form.email, role: form.role, phone: form.phone,
      department: form.role === 'hod' ? form.department : undefined, password: form.password,
    });
    if (!res.ok) { setError(res.message); return; }
    store.toast('Account created', 'success', res.login ? `Login: ${res.login.email} · password ${res.login.password}. Share it with ${form.name.trim()} securely.` : res.message);
    setAddOpen(false);
  };

  const exportUsers = () => downloadCSV(`${user.tenantId}-user-accounts.csv`, filtered.map((u) => ({ Name: u.name, Email: u.email, Role: ROLE_LABEL[u.role], Title: u.title, Phone: u.phone ?? '' })));

  const filters: { value: Role | 'all'; label: string }[] = [
    { value: 'all', label: 'All roles' }, { value: 'admin', label: 'School Admin' }, { value: 'principal', label: 'Principal' },
    { value: 'teacher', label: 'Teacher' }, { value: 'hod', label: 'HOD' }, { value: 'accountant', label: 'Accountant' },
    { value: 'student', label: 'Student' }, { value: 'parent', label: 'Parent' }, { value: 'driver', label: 'Driver' },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="School setup"
        title="User Management"
        subtitle="Every login linked to this school, grouped by role. Create Principal, HOD and Accountant accounts here; teacher, student and parent logins are created from their own pages."
        actions={<><Button variant="secondary" onClick={exportUsers} disabled={!filtered.length}><Download className="h-4 w-4" />Export CSV</Button><Button onClick={openAdd}><Plus className="h-4 w-4" />Create account</Button></>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total accounts" value={num(tenantUsers.length)} hint="Students, parents and staff" icon={UserCog} tone="brand" />
        <StatCard label="Teaching staff" value={num(teaching)} hint="Teachers, HODs and principal" icon={Users} tone="teal" />
        <StatCard label="Students" value={num(tenantStudents.length)} hint={`${tenantTeachers.length} teacher profiles`} icon={GraduationCap} tone="green" />
        <StatCard label="Parents" value={num(parents)} hint="Linked guardian accounts" icon={Users} tone="navy" />
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, email, title or phone…" />
          <Select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value as Role | 'all'); setPage(1); }} className="w-full sm:w-[180px]" aria-label="Filter by role">
            {filters.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </Select>
        </div>
        {current.length === 0 ? (
          <EmptyState icon={Users} title={tenantUsers.length === 0 ? 'No accounts yet' : 'No accounts match'} description={tenantUsers.length === 0 ? 'Create a Principal or Accountant login, or admit a student to create the first accounts.' : 'Try a different role or clear the search to see all accounts.'} action={tenantUsers.length === 0 ? <Button onClick={openAdd}><Plus className="h-4 w-4" />Create account</Button> : undefined} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">User</th><th className="border-b border-line px-4 py-3">Role</th><th className="border-b border-line px-4 py-3">Title / department</th><th className="border-b border-line px-4 py-3">Phone</th><th className="border-b border-line px-4 py-3">Status</th></tr></thead>
                <tbody>
                  {current.map((u) => (
                    <tr key={u.id} onClick={() => setSelected(u)} className="cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-canvas/70">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={u.name} src={u.avatar} size="sm" /><div className="min-w-0"><div className="truncate text-[12.5px] font-semibold text-ink">{u.name}</div><div className="truncate text-[11px] text-muted">{u.email}</div></div></div></td>
                      <td className="px-4 py-3"><Badge tone={u.role === 'principal' ? 'violet' : u.role === 'admin' ? 'dark' : u.role === 'teacher' || u.role === 'hod' ? 'blue' : u.role === 'accountant' ? 'teal' : 'gray'}>{ROLE_LABEL[u.role]}</Badge></td>
                      <td className="px-4 py-3 text-[12px] text-muted">{u.title}</td>
                      <td className="px-4 py-3 text-[12px] text-muted">{u.phone ?? '—'}</td>
                      <td className="px-4 py-3"><StatusPill status="Active" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
              <div className="text-[12px] text-muted">Showing <span className="font-semibold text-ink">{filtered.length ? (Math.min(page, pages) - 1) * pageSize + 1 : 0}–{Math.min(Math.min(page, pages) * pageSize, filtered.length)}</span> of {filtered.length}</div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <span className="text-[12px] font-semibold text-muted">Page {Math.min(page, pages)} of {pages}</span>
                <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Teacher logins', hint: 'Created with each teacher profile', to: '/app/admin/teachers', icon: Users },
          { label: 'Student & parent logins', hint: 'Created when a student is admitted', to: '/app/admin/students', icon: GraduationCap },
          { label: 'Driver logins', hint: 'Created from Fleet & Drivers', to: '/app/admin/fleet', icon: UserCog },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <button key={q.label} onClick={() => navigate(q.to)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left shadow-card transition hover:border-brand-300">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-semibold text-ink">{q.label}</span><span className="block text-[11px] text-muted">{q.hint}</span></span>
              <ArrowRight className="h-3.5 w-3.5 text-muted" />
            </button>
          );
        })}
      </div>

      {/* Create account drawer */}
      <Drawer open={addOpen} onClose={() => setAddOpen(false)} title="Create staff account" description="Only Principal, HOD and Accountant accounts are created here." width="max-w-lg"
        footer={<><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button onClick={submitAdd}><Plus className="h-4 w-4" />Create account</Button></>}
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-[12.5px] font-medium text-danger-700 dark:border-danger-500/25 dark:bg-danger-500/10 dark:text-danger-200">{error}</div>}
          <div>
            <label className="label" htmlFor="acc-role">Role</label>
            <Select id="acc-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}>
              <option value="principal">Principal</option>
              <option value="hod">Head of Department (HOD)</option>
              <option value="accountant">Accountant</option>
            </Select>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{form.role === 'principal' ? 'The principal sees school-wide attendance, results, teacher activity and approvals.' : form.role === 'hod' ? 'An HOD sees only the department selected below.' : 'The accountant sees fee collection, receipts, expenses and reconciliation.'}</p>
          </div>
          <div><label className="label" htmlFor="acc-name">Full name</label><input id="acc-name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dr. Meera Nair" /></div>
          <div><label className="label" htmlFor="acc-email">Email (used to sign in)</label><input id="acc-email" type="email" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@school.edu.in" /></div>
          {form.role === 'hod' && (
            <div>
              <label className="label" htmlFor="acc-dept">Department</label>
              {departments.length > 0 ? (
                <Select id="acc-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>{departments.map((d) => <option key={d.id} value={d.code}>{d.name} ({d.code})</option>)}</Select>
              ) : (
                <input id="acc-dept" className="field" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="e.g. High School" />
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="acc-phone">Phone (optional)</label><input id="acc-phone" className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98480 00000" /></div>
            <div><label className="label" htmlFor="acc-pass">Initial password</label><input id="acc-pass" className="field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Default: changeme123" /></div>
          </div>
          <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Share the login details privately. The new user can sign in from the login page and opens their own role portal automatically.</div>
        </div>
      </Drawer>

      {/* Detail drawer */}
      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} description={selected ? `${ROLE_LABEL[selected.role]} · account ${selected.id}` : ''} width="max-w-md">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-elevated p-4">
              <Avatar name={selected.name} src={selected.avatar} size="xl" />
              <div><div className="font-display text-[16px] font-bold text-ink">{selected.name}</div><div className="mt-0.5 text-[12px] text-muted">{selected.title}</div><div className="mt-2"><Badge tone="blue">{ROLE_LABEL[selected.role]}</Badge></div></div>
            </div>
            <dl className="space-y-3 text-[13px]">
              {[
                ['Email', selected.email], ['Phone', selected.phone ?? 'Not on record'], ['Department', selected.department ?? '—'],
                ['Assigned classes', selected.assignedClasses?.join(', ') ?? '—'], ['Linked children', selected.childIds?.join(', ') ?? '—'], ['Assigned bus', selected.busId ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0"><dt className="text-muted">{k}</dt><dd className="max-w-[60%] break-words text-right font-medium text-ink">{v}</dd></div>
              ))}
            </dl>
            <div className="rounded-xl border border-line bg-elevated p-3.5 text-[11.5px] leading-relaxed text-muted">Passwords for created accounts are set when the account is created. For a password reset, contact the platform support desk.</div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ============================== Leave Management ========================= */

function dayCount(from: string, to: string) {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

export function LeaveManagementPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const [tab, setTab] = useState<'student' | 'staff'>('student');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const studentLeaves = useMemo(() => (store.generic.studentLeaves ?? []).filter((l) => l.tenantId === user.tenantId), [store.generic.studentLeaves, user.tenantId]);
  const staffLeaves = useMemo(() => (store.generic.leaveRequests ?? []).filter((l) => l.tenantId === user.tenantId), [store.generic.leaveRequests, user.tenantId]);
  const rows = tab === 'student' ? studentLeaves : staffLeaves;

  const filtered = rows.filter((l) => {
    if (status !== 'all' && String(l.status ?? '') !== status) return false;
    if (search.trim()) {
      const hay = tab === 'student' ? `${l.childName} ${l.className} ${l.reason}` : `${l.staffName} ${l.role} ${l.type} ${l.reason}`;
      if (!hay.toLowerCase().includes(search.toLowerCase())) return false;
    }
    return true;
  });
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = filtered.slice((Math.min(page, pages) - 1) * pageSize, Math.min(page, pages) * pageSize);

  const pendingAll = [...studentLeaves, ...staffLeaves].filter((l) => l.status === 'Pending').length;
  const approvedAll = [...studentLeaves, ...staffLeaves].filter((l) => l.status === 'Approved').length;

  const decide = (collection: 'studentLeaves' | 'leaveRequests', row: GenericRecord, next: 'Approved' | 'Rejected') => {
    store.updateGeneric(collection, row.id, { status: next, decidedBy: `${user.name} · ${user.title}`, decidedOn: todayISO() });
    const who = collection === 'studentLeaves' ? `${String(row.childName)}'s leave request` : `${String(row.staffName)}'s leave request`;
    store.toast(next === 'Approved' ? 'Request approved' : 'Request rejected', next === 'Approved' ? 'success' : 'info', `${who} is now marked ${next.toLowerCase()}.`);
  };

  const switchTab = (next: 'student' | 'staff') => { setTab(next); setStatus('all'); setSearch(''); setPage(1); };

  return (
    <div>
      <PageHeader
        eyebrow="Communication"
        title="Leave Management"
        subtitle="Review parent leave applications and staff leave requests. Approvals are recorded with your name and date."
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending review" value={String(pendingAll)} hint="Parent leave and staff leave" icon={CheckCheck} tone={pendingAll ? 'amber' : 'green'} />
        <StatCard label="Approved" value={String(approvedAll)} hint="This academic year" icon={CheckCheck} tone="green" />
        <StatCard label="Total requests" value={num(studentLeaves.length + staffLeaves.length)} hint={`${studentLeaves.length} parent · ${staffLeaves.length} staff`} icon={FileBarChart} tone="brand" />
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="flex gap-1 rounded-xl bg-canvas p-1">
            {([['student', `Parent leave · ${studentLeaves.length}`], ['staff', `Staff leave · ${staffLeaves.length}`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => switchTab(k)} className={cn('rounded-lg px-3 py-1.5 text-[12px] font-semibold transition', tab === k ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l}</button>
            ))}
          </div>
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={tab === 'student' ? 'Search child, class or reason…' : 'Search staff, leave type or reason…'} />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-full lg:w-[150px]" aria-label="Filter by status">
            <option value="all">All statuses</option><option value="Pending">Pending</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option>
          </Select>
        </div>

        {current.length === 0 ? (
          <EmptyState
            icon={CheckCheck}
            title={rows.length === 0 ? (tab === 'student' ? 'No parent leave requests yet' : 'No staff leave requests yet') : 'No requests match these filters'}
            description={rows.length === 0 ? (tab === 'student' ? 'Parents submit leave applications from the Parent portal. New requests appear here for review.' : 'Teachers submit leave requests from their Leave Management page. New requests appear here for review.') : 'Try another status or clear the search.'}
            action={rows.length > 0 ? <Button variant="secondary" onClick={() => { setStatus('all'); setSearch(''); }}>Clear filters</Button> : undefined}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead>
                  <tr className="table-head">
                    {tab === 'student'
                      ? <><th className="border-b border-line px-4 py-3">Child</th><th className="border-b border-line px-4 py-3">Dates</th><th className="border-b border-line px-4 py-3">Days</th><th className="border-b border-line px-4 py-3">Reason</th><th className="border-b border-line px-4 py-3">Status</th><th className="border-b border-line px-4 py-3">Action</th></>
                      : <><th className="border-b border-line px-4 py-3">Staff member</th><th className="border-b border-line px-4 py-3">Leave type</th><th className="border-b border-line px-4 py-3">Dates</th><th className="border-b border-line px-4 py-3">Reason</th><th className="border-b border-line px-4 py-3">Status</th><th className="border-b border-line px-4 py-3">Action</th></>}
                  </tr>
                </thead>
                <tbody>
                  {current.map((l) => {
                    const st = String(l.status ?? 'Pending');
                    const days = tab === 'staff' && l.days !== undefined ? Number(l.days) : dayCount(String(l.from), String(l.to));
                    const collection = tab === 'student' ? 'studentLeaves' : 'leaveRequests';
                    return (
                      <tr key={l.id} className="border-b border-line/70 align-top last:border-0">
                        <td className="px-4 py-3.5">
                          <div className="text-[12.5px] font-semibold text-ink">{tab === 'student' ? String(l.childName ?? '—') : String(l.staffName ?? '—')}</div>
                          <div className="mt-0.5 text-[11px] text-muted">{tab === 'student' ? String(l.className ?? '—') : String(l.role ?? '—')}</div>
                        </td>
                        {tab === 'staff' && <td className="px-4 py-3.5 text-[12px] text-muted">{String(l.type ?? '—')}</td>}
                        <td className="px-4 py-3.5 text-[12px] text-muted">{fmtDate(String(l.from))}{l.from !== l.to ? ` – ${fmtDate(String(l.to))}` : ''}</td>
                        {tab === 'student' && <td className="px-4 py-3.5 text-[12px] font-semibold tabular-nums">{days || '—'}</td>}
                        <td className="max-w-[260px] px-4 py-3.5 text-[12px] leading-relaxed text-ink/75"><span className="line-clamp-2" title={String(l.reason ?? '')}>{String(l.reason ?? '—')}</span></td>
                        <td className="px-4 py-3.5"><StatusPill status={st} />{l.decidedBy && <div className="mt-1 text-[10.5px] text-muted">by {String(l.decidedBy)}</div>}</td>
                        <td className="px-4 py-3.5">
                          {st === 'Pending' ? (
                            <div className="flex gap-1.5">
                              <Button size="sm" onClick={() => decide(collection, l, 'Approved')}>Approve</Button>
                              <Button size="sm" variant="secondary" onClick={() => decide(collection, l, 'Rejected')}>Reject</Button>
                            </div>
                          ) : (
                            <span className="text-[11.5px] text-muted">{st === 'Approved' ? 'Approved' : 'Rejected'}{l.decidedOn ? ` · ${fmtDate(String(l.decidedOn))}` : ''}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
              <div className="text-[12px] text-muted">Showing <span className="font-semibold text-ink">{filtered.length ? (Math.min(page, pages) - 1) * pageSize + 1 : 0}–{Math.min(Math.min(page, pages) * pageSize, filtered.length)}</span> of {filtered.length}</div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <span className="text-[12px] font-semibold text-muted">Page {Math.min(page, pages)} of {pages}</span>
                <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">Approved parent leave is visible to the class teacher and the school office. For a single-day bus absence, parents should also use “Report planned absence” on the live bus page so transport is excused.</p>
    </div>
  );
}

/* ================================ School Reports ========================= */

type ReportTab = 'attendance' | 'fees' | 'performance' | 'operations';

export function SchoolReportsPage() {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { tenantStudents, tenantTeachers, tenantFees, tenantAudit, tenantBuses, tenantRoutes, activeTrip } = useTenant(user.tenantId);
  const [tab, setTab] = useState<ReportTab>('attendance');
  const [classFilter, setClassFilter] = useState('all');
  const classOptions = useMemo(() => tenantClassOptions(store.generic.classes ?? [], user.tenantId), [store.generic.classes, user.tenantId]);
  const students = tenantStudents.filter((s) => classFilter === 'all' || s.className === classFilter);

  const avgAttendance = students.length ? Math.round(students.reduce((a, s) => a + s.attendance, 0) / students.length) : 0;
  const lowAttendance = students.filter((s) => s.attendance < 75);
  const feeDemand = students.reduce((a, s) => a + s.feeTotal, 0);
  const feeCollected = students.reduce((a, s) => a + s.feePaid, 0);
  const feeDue = feeDemand - feeCollected;
  const avgCgpa = students.length ? students.reduce((a, s) => a + s.cgpa, 0) / students.length : 0;

  const byClass = useMemo(() => {
    const classes = Array.from(new Set(tenantStudents.map((s) => s.className)));
    return classes.map((c) => {
      const list = tenantStudents.filter((s) => s.className === c);
      return {
        name: c,
        attendance: list.length ? Math.round(list.reduce((a, s) => a + s.attendance, 0) / list.length) : 0,
        cgpa: list.length ? Number((list.reduce((a, s) => a + s.cgpa, 0) / list.length).toFixed(1)) : 0,
      };
    });
  }, [tenantStudents]);

  const pendingLeaves = [...(store.generic.studentLeaves ?? []), ...(store.generic.leaveRequests ?? [])].filter((l) => l.tenantId === user.tenantId && l.status === 'Pending').length;
  const admissions = (store.generic.admissions ?? []).filter((a) => a.tenantId === user.tenantId && a.status === 'Under Review').length;
  const scheduledExams = (store.generic.examSchedule ?? []).filter((e) => e.tenantId === user.tenantId && e.status === 'Scheduled').length;
  const announcements = (store.generic.announcements ?? []).filter((a) => a.tenantId === user.tenantId && a.status === 'Published').length;

  const exportCurrent = () => {
    if (tab === 'attendance') {
      downloadCSV(`attendance-report-${classFilter}.csv`, students.map((s) => ({ Student: s.name, ID: s.id, Class: s.className, 'Attendance %': s.attendance, Status: s.attendance >= 85 ? 'Good' : s.attendance >= 75 ? 'Watch' : 'Low' })));
    } else if (tab === 'fees') {
      downloadCSV(`fee-collection-report-${classFilter}.csv`, students.map((s) => ({ Student: s.name, ID: s.id, Class: s.className, 'Total fee': s.feeTotal, Paid: s.feePaid, Balance: s.feeTotal - s.feePaid })));
    } else if (tab === 'performance') {
      downloadCSV(`performance-report-${classFilter}.csv`, students.map((s) => ({ Student: s.name, ID: s.id, Class: s.className, CGPA: s.cgpa, Backlogs: s.backlogs, Risk: s.risk })));
    } else {
      downloadCSV('operations-audit-log.csv', tenantAudit.map((a) => ({ Time: a.time, Actor: a.actor, Action: a.action, Target: a.target })));
    }
  };

  const tabs: { key: ReportTab; label: string }[] = [
    { key: 'attendance', label: 'Attendance' }, { key: 'fees', label: 'Fee collection' }, { key: 'performance', label: 'Student performance' }, { key: 'operations', label: 'Operations' },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        subtitle="Clean, exportable reports for attendance, fee collection, student performance and daily operations."
        actions={<Button variant="secondary" onClick={exportCurrent} disabled={tab === 'operations' ? !tenantAudit.length : !students.length}><Download className="h-4 w-4" />Export CSV</Button>}
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 ring-1 ring-line">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition', tab === t.key ? 'bg-brand-500 text-white shadow-sm' : 'text-muted hover:bg-canvas hover:text-ink')}>{t.label}</button>
          ))}
        </div>
        {tab !== 'operations' && (
          <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="w-full lg:w-[190px]" aria-label="Filter by class">
            <option value="all">All classes</option>
            {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        )}
      </div>

      {tab === 'attendance' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Average attendance" value={students.length ? `${avgAttendance}%` : '—'} hint={classFilter === 'all' ? 'Across all students' : `For ${classFilter}`} icon={CheckCheck} tone={avgAttendance >= 85 || !students.length ? 'green' : avgAttendance >= 75 ? 'amber' : 'red'} />
            <StatCard label="Below 75%" value={String(lowAttendance.length)} hint="Students who need attention" icon={Users} tone={lowAttendance.length ? 'amber' : 'green'} />
            <StatCard label="Students in view" value={num(students.length)} hint={`${tenantStudents.length} students in total`} icon={GraduationCap} tone="brand" />
          </div>
          {byClass.length > 0 && (
            <Card>
              <h3 className="font-display text-[15px] font-bold text-ink">Average attendance by class</h3>
              <p className="mt-0.5 text-xs text-muted">Students from all classes · target 85%</p>
              <div className="mt-4 h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byClass} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Average attendance']} />
                    <Bar dataKey="attendance" radius={[7, 7, 3, 3]} maxBarSize={46} fill="#356AE6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold text-ink">Student attendance report</h3><p className="mt-0.5 text-xs text-muted">{classFilter === 'all' ? 'All classes' : classFilter} · exported with the button above</p></div>
            {students.length === 0 ? <EmptyState icon={GraduationCap} title="No students in this view" description="Admit students or choose another class to see attendance data." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Class</th><th className="border-b border-line px-5 py-3">Attendance</th><th className="border-b border-line px-5 py-3">Status</th></tr></thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id} className="border-b border-line/70 last:border-0">
                        <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id} · Roll {s.rollNo}</div></div></div></td>
                        <td className="px-5 py-3 text-[12.5px] text-muted">{s.className}</td>
                        <td className="px-5 py-3"><div className="flex items-center gap-2"><Progress value={s.attendance} tone={s.attendance >= 85 ? 'brand' : s.attendance >= 75 ? 'amber' : 'red'} className="w-20" /><span className="text-[12px] font-semibold tabular-nums">{s.attendance}%</span></div></td>
                        <td className="px-5 py-3"><Badge tone={s.attendance >= 85 ? 'green' : s.attendance >= 75 ? 'amber' : 'red'} dot>{s.attendance >= 85 ? 'Good' : s.attendance >= 75 ? 'Watch' : 'Low'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'fees' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total demand" value={students.length ? inr(feeDemand, true) : '—'} hint="Course fee across students in view" icon={Wallet} tone="navy" />
            <StatCard label="Collected" value={inr(feeCollected, true)} hint={feeDemand ? `${Math.round((feeCollected / feeDemand) * 100)}% of demand` : 'No fee records yet'} icon={Wallet} tone="green" />
            <StatCard label="Outstanding" value={inr(feeDue, true)} hint={`${students.filter((s) => s.feeTotal - s.feePaid > 0).length} students with a balance`} icon={Wallet} tone={feeDue > 0 ? 'amber' : 'green'} />
            <StatCard label="Payments recorded" value={num(tenantFees.filter((t) => t.status === 'success').length)} hint="Successful transactions" icon={FileBarChart} tone="brand" />
          </div>
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold text-ink">Fee collection report</h3><p className="mt-0.5 text-xs text-muted">Paid and pending balance per student</p></div>
            {students.length === 0 ? <EmptyState icon={Wallet} title="No fee records in this view" description="Admit students or choose another class to see fee collection." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Class</th><th className="border-b border-line px-5 py-3">Total</th><th className="border-b border-line px-5 py-3">Paid</th><th className="border-b border-line px-5 py-3">Balance</th><th className="border-b border-line px-5 py-3">Collection</th></tr></thead>
                  <tbody>
                    {students.map((s) => {
                      const due = s.feeTotal - s.feePaid;
                      return (
                        <tr key={s.id} className="border-b border-line/70 last:border-0">
                          <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id}</div></div></div></td>
                          <td className="px-5 py-3 text-[12.5px] text-muted">{s.className}</td>
                          <td className="px-5 py-3 text-[12.5px] tabular-nums">{inr(s.feeTotal)}</td>
                          <td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums text-success-600 dark:text-success-300">{inr(s.feePaid)}</td>
                          <td className={cn('px-5 py-3 text-[12.5px] font-semibold tabular-nums', due > 0 ? 'text-warning-600 dark:text-warning-300' : 'text-muted')}>{due > 0 ? inr(due) : 'Cleared'}</td>
                          <td className="px-5 py-3"><div className="flex items-center gap-2"><Progress value={s.feeTotal ? (s.feePaid / s.feeTotal) * 100 : 0} tone={due > 0 ? 'amber' : 'brand'} className="w-20" /><span className="text-[11.5px] font-semibold tabular-nums">{s.feeTotal ? Math.round((s.feePaid / s.feeTotal) * 100) : 0}%</span></div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'performance' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Average CGPA" value={students.length ? avgCgpa.toFixed(1) : '—'} hint={classFilter === 'all' ? 'All students in view' : classFilter} icon={FileBarChart} tone="brand" />
            <StatCard label="Students at risk" value={String(students.filter((s) => s.risk !== 'Low').length)} hint="Medium and high risk flags" icon={Users} tone={students.some((s) => s.risk !== 'Low') ? 'amber' : 'green'} />
            <StatCard label="Teacher profiles" value={num(tenantTeachers.length)} hint="Faculty in this school" icon={Users} tone="teal" />
          </div>
          {byClass.length > 0 && (
            <Card>
              <h3 className="font-display text-[15px] font-bold text-ink">Average CGPA by class</h3>
              <p className="mt-0.5 text-xs text-muted">Use this to compare academic outcomes across classes</p>
              <div className="mt-4 h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byClass} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [v, 'Average CGPA']} />
                    <Bar dataKey="cgpa" radius={[7, 7, 3, 3]} maxBarSize={46} fill="#16A6A1" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold text-ink">Student performance report</h3><p className="mt-0.5 text-xs text-muted">CGPA, backlogs and risk flags</p></div>
            {students.length === 0 ? <EmptyState icon={FileBarChart} title="No students in this view" description="Admit students or choose another class to see performance data." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Student</th><th className="border-b border-line px-5 py-3">Class</th><th className="border-b border-line px-5 py-3">CGPA</th><th className="border-b border-line px-5 py-3">Backlogs</th><th className="border-b border-line px-5 py-3">Risk</th></tr></thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id} className="border-b border-line/70 last:border-0">
                        <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id}</div></div></div></td>
                        <td className="px-5 py-3 text-[12.5px] text-muted">{s.className}</td>
                        <td className="px-5 py-3 text-[12.5px] font-semibold tabular-nums">{s.cgpa.toFixed(1)}</td>
                        <td className="px-5 py-3 text-[12.5px] tabular-nums">{s.backlogs}</td>
                        <td className="px-5 py-3"><Badge tone={s.risk === 'High' ? 'red' : s.risk === 'Medium' ? 'amber' : 'green'} dot>{s.risk}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'operations' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active trip" value={activeTrip ? activeTrip.busId : 'None'} hint={activeTrip ? `Trip ${activeTrip.id} in progress` : 'No bus trip is running'} icon={Users} tone={activeTrip ? 'teal' : 'navy'} />
            <StatCard label="Fleet & routes" value={`${tenantBuses.length} / ${tenantRoutes.length}`} hint="Buses and routes configured" icon={FileBarChart} tone="brand" />
            <StatCard label="Pending approvals" value={String(pendingLeaves + admissions)} hint={`${pendingLeaves} leave · ${admissions} admissions`} icon={CheckCheck} tone={pendingLeaves + admissions ? 'amber' : 'green'} />
            <StatCard label="Exams & notices" value={`${scheduledExams} / ${announcements}`} hint="Scheduled exams and published notices" icon={FileBarChart} tone="navy" />
          </div>
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-[15px] font-bold text-ink">Recent activity</h3><p className="mt-0.5 text-xs text-muted">Latest actions recorded in this school workspace</p></div>
            {tenantAudit.length === 0 ? <EmptyState icon={FileBarChart} title="No activity recorded yet" description="Admissions, fee payments, staff changes and school updates appear here with the actor and time." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Time</th><th className="border-b border-line px-5 py-3">Actor</th><th className="border-b border-line px-5 py-3">Action</th><th className="border-b border-line px-5 py-3">Details</th></tr></thead>
                  <tbody>
                    {tenantAudit.slice(0, 12).map((a) => (
                      <tr key={a.id} className="border-b border-line/70 last:border-0">
                        <td className="whitespace-nowrap px-5 py-3 text-[11.5px] text-muted">{fmtDate(a.time, { day: '2-digit', month: 'short' })}</td>
                        <td className="px-5 py-3 text-[12px] font-semibold text-ink">{a.actor}</td>
                        <td className="px-5 py-3 text-[12px] text-ink/80">{a.action}</td>
                        <td className="px-5 py-3 text-[12px] text-muted">{a.target}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
