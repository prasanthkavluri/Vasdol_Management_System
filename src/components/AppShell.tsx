import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Check, ChevronDown, ChevronRight, ChevronsUpDown, GraduationCap, LifeBuoy, LogOut, Mail, Menu, Moon, PanelLeftClose,
  PanelLeftOpen, RotateCcw, Search, ShieldCheck, Sun, UserRound, Users, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../store/auth';
import { useERP, useRoleNotifications } from '../store/erp';
import { useUi } from '../store/ui';
import { allNavItems, portalConfigFor, type NavItem } from '../config/nav';
import { cn, initials } from '../lib/utils';
import { Logo, LogoMark } from './Logo';
import { NotificationCenter } from './NotificationCenter';
import { Avatar } from './Avatar';
import { Badge, Drawer } from './ui';

/* --------------------------------- helpers -------------------------------- */

function useNavBadges(tenantId: string) {
  const user = useAuth((s) => s.user)!;
  const notifications = useRoleNotifications(tenantId, user.role, user.id);
  const attendance = useERP((s) => s.attendance);
  const trips = useERP((s) => s.trips);
  const leave = useERP((s) => s.generic.leaveRequests ?? []);
  const studentLeaves = useERP((s) => s.generic.studentLeaves ?? []);
  const students = useERP((s) => s.students);
  const activeTrip = trips.find((t) => t.tenantId === tenantId && t.status === 'active');
  const absent = activeTrip
    ? attendance.filter((a) => a.tripId === activeTrip.id && a.status === 'NOT_BOARDED' && (user.role !== 'teacher' || (students.find((s) => s.id === a.studentId)?.className && user.assignedClasses?.includes(students.find((s) => s.id === a.studentId)!.className)))).length
    : 0;
  const pendingStaff = leave.filter((l) => l.tenantId === tenantId && l.status === 'Pending').length;
  const pendingChildren = studentLeaves.filter((l) => l.tenantId === tenantId && l.status === 'Pending').length;
  return {
    unread: notifications.filter((n) => !n.read).length,
    transport: absent,
    approvals: user.role === 'teacher' || user.role === 'hod' ? pendingChildren || pendingStaff : pendingStaff + pendingChildren,
  };
}

interface SearchResult {
  key: string;
  label: string;
  sub: string;
  icon: LucideIcon;
  to: string;
}

function useSearchResults(query: string) {
  const user = useAuth((s) => s.user)!;
  const portal = portalConfigFor(user.role);
  const store = useERP();
  return useMemo(() => {
    const base = `/app/${portal.portal}`;
    const items = allNavItems(portal);
    const q = query.trim().toLowerCase();
    const pages: SearchResult[] = items
      .filter((it) => !q || it.label.toLowerCase().includes(q) || it.path.toLowerCase().includes(q))
      .map((it) => ({ key: `nav-${it.path}`, label: it.label, sub: portal.portalLabel, icon: it.icon, to: `${base}/${it.path}` }));
    const people: SearchResult[] = [];
    if (q.length >= 2) {
      const studentsItem = items.find((it) => it.path === 'students');
      const teachersItem = items.find((it) => it.path === 'teachers');
      const usersItem = items.find((it) => it.path === 'users');
      const childrenItem = items.find((it) => it.path === 'children');
      if (studentsItem) {
        store.students
          .filter((s) => s.tenantId === user.tenantId && `${s.name} ${s.id} ${s.className} ${s.rollNo}`.toLowerCase().includes(q))
          .slice(0, 5)
          .forEach((s) => people.push({ key: `stu-${s.id}`, label: s.name, sub: `${s.className} · ${s.id}`, icon: GraduationCap, to: `${base}/students` }));
      }
      if (teachersItem) {
        store.teachers
          .filter((t) => t.tenantId === user.tenantId && `${t.name} ${t.email} ${t.department} ${t.designation}`.toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((t) => people.push({ key: `tch-${t.id}`, label: t.name, sub: `${t.designation} · ${t.department}`, icon: Users, to: `${base}/teachers` }));
      }
      if (usersItem && user.role === 'superadmin') {
        store.users
          .filter((u) => `${u.name} ${u.email} ${u.title}`.toLowerCase().includes(q))
          .slice(0, 5)
          .forEach((u) => people.push({ key: `usr-${u.id}`, label: u.name, sub: `${u.email} · ${u.role}`, icon: UserRound, to: `${base}/users` }));
      }
      if (childrenItem) {
        (user.childIds ?? [])
          .map((id) => store.students.find((s) => s.id === id && s.tenantId === user.tenantId))
          .filter(Boolean)
          .forEach((s) => {
            if (s && `${s.name} ${s.className} ${s.id}`.toLowerCase().includes(q)) {
              people.push({ key: `child-${s.id}`, label: s.name, sub: `${s.className} · ${s.id}`, icon: GraduationCap, to: `${base}/children` });
            }
          });
      }
    }
    return { pages: q ? pages.slice(0, 8) : pages.slice(0, 6), people, hasQuery: !!q };
  }, [query, portal, user, store.students, store.teachers, store.users]);
}

function ResultList({ query, onPick }: { query: string; onPick: (to: string) => void }) {
  const { pages, people, hasQuery } = useSearchResults(query);
  if (!pages.length && !people.length) {
    return (
      <div className="px-3 py-8 text-center">
        <div className="text-[13px] font-semibold text-ink">No results for “{query.trim()}”</div>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">Check the spelling, or search for a module name such as Students, Fees or Timetable.</p>
      </div>
    );
  }
  const Row = ({ r }: { r: SearchResult }) => {
    const Icon = r.icon;
    return (
      <button onClick={() => onPick(r.to)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-canvas">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-ink">{r.label}</span>
          <span className="block truncate text-[11px] text-muted">{r.sub}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted/60" />
      </button>
    );
  };
  return (
    <div className="p-1.5">
      {pages.length > 0 && (
        <>
          <div className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{hasQuery ? 'Pages' : 'Quick links'}</div>
          {pages.map((r) => <Row key={r.key} r={r} />)}
        </>
      )}
      {people.length > 0 && (
        <>
          <div className="px-2.5 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">People</div>
          {people.map((r) => <Row key={r.key} r={r} />)}
        </>
      )}
    </div>
  );
}

/* ---------------------------------- sidebar -------------------------------- */

function SidebarContent({ collapsed, onToggleCollapse, onNavigate, mobile = false }: { collapsed: boolean; onToggleCollapse: () => void; onNavigate?: () => void; mobile?: boolean }) {
  const user = useAuth((s) => s.user)!;
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();
  const portal = portalConfigFor(user.role);
  const badges = useNavBadges(user.tenantId);
  const schools = useERP((s) => s.schools);
  const school = schools.find((c) => c.id === user.tenantId);
  const isPlatform = user.tenantId === 'platform' || user.role === 'superadmin';
  const base = `/app/${portal.portal}`;
  const [navQuery, setNavQuery] = useState('');

  const isActive = (item: NavItem) => {
    const [p, q] = item.path.split('?');
    if (`${base}/${p}` !== location.pathname) return false;
    if (q) return location.search.includes(q);
    return true;
  };

  const filtered = useMemo(() => {
    if (!navQuery.trim()) return portal.sections;
    const q = navQuery.toLowerCase();
    return portal.sections
      .map((s) => ({ ...s, items: s.items.filter((it) => it.label.toLowerCase().includes(q)) }))
      .filter((s) => s.items.length);
  }, [portal.sections, navQuery]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#142B4A] text-white">
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className={cn('relative flex items-center gap-2 px-4 pb-3 pt-5', collapsed && !mobile && 'justify-center px-2')}>
        <Link to="/" onClick={onNavigate} className="min-w-0" aria-label="Vasdol EduSphere home">
          <Logo light compact={collapsed && !mobile} />
        </Link>
        {mobile && (
          <button onClick={onNavigate} className="ml-auto rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {(!collapsed || mobile) && (
        <div className="relative px-4 pt-1">
          <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.055] px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[11px] font-extrabold text-white">
              {isPlatform ? <ShieldCheck className="h-4 w-4" /> : initials(school?.shortName ?? user.tenantId)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-semibold text-white/95">{isPlatform ? 'Vasdol EduSphere' : school?.shortName ?? user.tenantId}</div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-white/45">{isPlatform ? 'Platform owner console' : school?.name ?? 'School workspace'}</div>
            </div>
          </div>
        </div>
      )}

      {(!collapsed || mobile) && portal.sections.length > 2 && (
        <div className="relative px-4 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
            <input
              value={navQuery}
              onChange={(e) => setNavQuery(e.target.value)}
              placeholder="Find a module…"
              aria-label="Find a module"
              className="h-9 w-full rounded-xl border border-white/[0.08] bg-white/[0.05] pl-8 pr-2 text-[12px] text-white outline-none transition placeholder:text-white/35 focus:border-teal-400/60 focus:bg-white/[0.08]"
            />
          </div>
        </div>
      )}

      <nav className={cn('no-scrollbar relative mt-3 flex-1 overflow-y-auto pb-4', collapsed && !mobile ? 'px-2' : 'px-3')} aria-label={`${portal.name} navigation`}>
        {filtered.map((section) => (
          <div key={section.title} className="mb-2.5">
            {collapsed && !mobile ? (
              <div className="mx-auto mb-2 mt-3 h-px w-7 bg-white/10 first:mt-0" />
            ) : (
              <div className="px-3 pb-1.5 pt-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/38">{section.title}</div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const count = item.badge ? badges[item.badge] : 0;
                const iconOnly = collapsed && !mobile;
                return (
                  <NavLink
                    key={item.path}
                    to={`${base}/${item.path}`}
                    onClick={onNavigate}
                    title={iconOnly ? item.label : undefined}
                    aria-label={iconOnly ? item.label : undefined}
                    className={cn('nav-item', iconOnly && 'justify-center px-0 py-2.5', isActive(item) && 'nav-item-active')}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
                    {!iconOnly && <span className="truncate">{item.label}</span>}
                    {count > 0 && (iconOnly ? (
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-400 ring-2 ring-[#142B4A]" />
                    ) : (
                      <span className={cn('ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none', item.badge === 'transport' ? 'bg-rose-500 text-white' : item.badge === 'approvals' ? 'bg-warning-500 text-white' : 'bg-white/15 text-white')}>
                        {count}
                      </span>
                    ))}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="px-3 py-6 text-center text-[12px] leading-relaxed text-white/45">No module matches “{navQuery}”. Clear the search to see all modules.</div>}
      </nav>

      <div className={cn('relative border-t border-white/10 p-3', collapsed && !mobile && 'px-2')}>
        <div className={cn('flex items-center gap-2.5 rounded-xl px-2 py-2', collapsed && !mobile && 'justify-center px-0')}>
          <Avatar name={user.name} src={user.avatar} size="sm" />
          {(!collapsed || mobile) && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-semibold text-white/95">{user.name}</div>
              <div className="truncate text-[10.5px] text-white/45">{portal.portalLabel}</div>
            </div>
          )}
          {(!collapsed || mobile) && (
            <button onClick={() => { logout(); navigate('/login'); }} className="rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
        {!mobile && (
          <button
            onClick={onToggleCollapse}
            className={cn('mt-1 hidden w-full items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-medium text-white/50 transition hover:bg-white/[0.07] hover:text-white lg:flex', collapsed && 'justify-center px-0')}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : undefined}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" />Collapse sidebar</>}
          </button>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- app shell ------------------------------- */

const SIDEBAR_KEY = 'edusphere-sidebar-collapsed';

export function AppShell({ children }: { children: ReactNode }) {
  const user = useAuth((s) => s.user)!;
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();
  const portal = portalConfigFor(user.role);
  const base = `/app/${portal.portal}`;
  const badges = useNavBadges(user.tenantId);
  const store = useERP();
  const { settings, toggleTheme, resetDemo, toast, schools, students } = store;
  const setActiveChild = useUi((s) => s.setActiveChild);
  const activeChildByParent = useUi((s) => s.activeChildByParent);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [schoolOpen, setSchoolOpen] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const profileRef = useRef<HTMLDivElement>(null);
  const menusRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  const navItems = allNavItems(portal);
  const currentItem = navItems.find((it) => `${base}/${it.path.split('?')[0]}` === location.pathname);
  const mobileItems = navItems.filter((it) => it.mobile).slice(0, 5);
  const isDriver = portal.portal === 'driver';
  const isPlatform = user.tenantId === 'platform' || user.role === 'superadmin';
  const school = schools.find((c) => c.id === user.tenantId);
  const hasProfile = navItems.some((it) => it.path === 'profile');
  const childList = user.role === 'parent'
    ? (user.childIds ?? []).map((id) => students.find((s) => s.id === id && s.tenantId === user.tenantId)).filter((s): s is NonNullable<typeof s> => !!s)
    : [];
  const activeChild = childList.find((c) => c.id === activeChildByParent[user.id]) ?? childList[0];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  useEffect(() => {
    document.title = `${currentItem?.label ?? portal.name} · Vasdol EduSphere`;
  }, [currentItem?.label, portal.name]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
    setSchoolOpen(false);
    setChildOpen(false);
    setSearchOpen(false);
    setMobileSearchOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setSchoolOpen(false);
        setChildOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileSearchOpen(true);
        } else {
          searchRef.current?.focus();
          setSearchOpen(true);
        }
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) setTimeout(() => mobileSearchRef.current?.focus(), 30);
  }, [mobileSearchOpen]);

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      const next = !v;
      try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  const pickResult = (to: string) => {
    navigate(to);
    setQuery('');
    setSearchOpen(false);
    setMobileSearchOpen(false);
  };

  const helpLinks = navItems.filter((it) => /helpdesk|support|ticket|settings|profile|notifications/i.test(it.label)).slice(0, 5);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-200 lg:block', collapsed ? 'w-[80px]' : 'w-[272px]')}>
        <SidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-navy-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="page-enter absolute inset-y-0 left-0 w-[286px] shadow-pop">
            <SidebarContent collapsed={false} onToggleCollapse={toggleCollapsed} onNavigate={() => setMobileOpen(false)} mobile />
          </aside>
        </div>
      )}

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[80px]' : 'lg:pl-[272px]')}>
        {/* Top navigation */}
        <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-muted transition hover:bg-canvas hover:text-ink lg:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <LogoMark className="h-7 w-7 shrink-0 lg:hidden" />

            {/* Page title and breadcrumb */}
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="hidden shrink-0 text-[13px] font-medium text-muted lg:inline">{portal.name}</span>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted/50 lg:inline" />
              <span className="truncate font-display text-[16px] font-bold text-ink sm:text-[17px]">{currentItem?.label ?? portal.name}</span>
            </div>

            <div ref={menusRef} className="flex items-center gap-1 sm:gap-1.5">
              {/* Global search (desktop) */}
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }}
                  onFocus={() => setSearchOpen(true)}
                  placeholder="Search modules, students…"
                  aria-label="Global search"
                  className="h-10 w-[190px] rounded-xl border border-line bg-canvas/70 pl-9 pr-8 text-[13px] text-ink outline-none transition-[width,border-color,box-shadow] duration-200 placeholder:text-muted/70 focus:w-[240px] focus:border-brand-400 focus:bg-surface focus:ring-4 focus:ring-brand-500/10 xl:w-[250px] xl:focus:w-[310px]"
                />
                <span className="kbd pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 xl:inline">/</span>
                {searchOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[340px] animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
                    <ResultList query={query} onPick={pickResult} />
                  </div>
                )}
              </div>

              {/* Search trigger (mobile) */}
              <button onClick={() => { setMobileSearchOpen(true); setQuery(''); }} className="rounded-xl p-2 text-muted transition hover:bg-canvas hover:text-ink md:hidden" aria-label="Search">
                <Search className="h-[18px] w-[18px]" />
              </button>

              {/* Child switcher for parents */}
              {childList.length > 0 && activeChild && (
                <div className="relative">
                  <button
                    onClick={() => { setChildOpen((v) => !v); setProfileOpen(false); setSchoolOpen(false); setSearchOpen(false); }}
                    className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-1.5 py-1.5 transition hover:bg-canvas sm:px-2"
                    aria-label="Switch child"
                  >
                    <Avatar name={activeChild.name} src={activeChild.photo} size="xs" />
                    <span className="hidden max-w-[84px] truncate text-[12px] font-semibold text-ink sm:inline">{activeChild.name.split(' ')[0]}</span>
                    <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:inline" />
                  </button>
                  {childOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
                      <div className="border-b border-line px-4 py-3">
                        <div className="text-[13px] font-bold text-ink">Switch child</div>
                        <div className="mt-0.5 text-[11.5px] text-muted">Dashboard, attendance and fees follow the selected child.</div>
                      </div>
                      <div className="p-1.5">
                        {childList.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => { setActiveChild(user.id, c.id); setChildOpen(false); }}
                            className={cn('menu-item', c.id === activeChild.id && 'bg-brand-50 font-semibold text-brand-700')}
                          >
                            <Avatar name={c.name} src={c.photo} size="xs" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{c.name}</span>
                              <span className="block text-[10.5px] text-muted">{c.className} · {c.id}</span>
                            </span>
                            {c.id === activeChild.id && <Check className="h-4 w-4 text-brand-600" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* School selector */}
              <div className="relative hidden lg:block">
                <button
                  onClick={() => { setSchoolOpen((v) => !v); setProfileOpen(false); setChildOpen(false); setSearchOpen(false); }}
                  className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1.5 text-left transition hover:bg-canvas"
                  aria-label="School selector"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-[10px] font-extrabold text-white">
                    {isPlatform ? <ShieldCheck className="h-3.5 w-3.5" /> : initials(school?.shortName ?? user.tenantId)}
                  </span>
                  <span className="hidden max-w-[128px] xl:block">
                    <span className="block truncate text-[12px] font-semibold leading-tight text-ink">{school?.shortName ?? 'EduSphere Platform'}</span>
                    <span className="block truncate text-[10px] leading-tight text-muted">{isPlatform ? 'Platform owner' : school?.code ?? 'School workspace'}</span>
                  </span>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted" />
                </button>
                {schoolOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
                    {isPlatform ? (
                      <>
                        <div className="border-b border-line px-4 py-3">
                          <div className="text-[13px] font-bold text-ink">Registered schools</div>
                          <div className="mt-0.5 text-[11.5px] text-muted">{schools.length ? `${schools.length} school${schools.length === 1 ? '' : 's'} on the platform` : 'No schools registered yet'}</div>
                        </div>
                        <div className="max-h-64 overflow-y-auto p-1.5">
                          {schools.slice(0, 8).map((c) => (
                            <button key={c.id} onClick={() => { setSchoolOpen(false); navigate('/app/super/schools'); }} className="menu-item">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-white" style={{ backgroundColor: c.color }}>{c.shortName.slice(0, 2).toUpperCase()}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-semibold text-ink">{c.name}</span>
                                <span className="block truncate text-[10.5px] text-muted">{c.code} · {c.city} · {c.plan}</span>
                              </span>
                              <Badge tone={c.status === 'active' ? 'green' : c.status === 'trial' ? 'blue' : 'gray'}>{c.status}</Badge>
                            </button>
                          ))}
                          {schools.length === 0 && <div className="px-3 py-4 text-center text-[12px] leading-relaxed text-muted">Add your first school to start onboarding.</div>}
                        </div>
                        <div className="border-t border-line p-1.5">
                          <button onClick={() => { setSchoolOpen(false); navigate('/app/super/schools'); }} className="menu-item font-semibold text-brand-700">
                            <ShieldCheck className="h-4 w-4" />Manage schools
                          </button>
                        </div>
                      </>
                    ) : school ? (
                      <>
                        <div className="border-b border-line px-4 py-3.5">
                          <div className="text-[13px] font-bold text-ink">{school.name}</div>
                          <div className="mt-0.5 text-[11.5px] text-muted">{school.code} · {school.city}, {school.state}</div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <Badge tone={school.status === 'active' ? 'green' : 'blue'}>{school.status}</Badge>
                            <Badge tone="gray">{school.plan} plan</Badge>
                            <Badge tone="teal">{school.billingCycle}</Badge>
                          </div>
                        </div>
                        <div className="p-1.5">
                          {user.role === 'admin' && (
                            <button onClick={() => { setSchoolOpen(false); navigate('/app/admin/school'); }} className="menu-item font-semibold text-brand-700">
                              <ShieldCheck className="h-4 w-4" />School management
                            </button>
                          )}
                          {user.role === 'admin' && (
                            <button onClick={() => { setSchoolOpen(false); navigate('/app/admin/settings'); }} className="menu-item">
                              <PanelLeftOpen className="h-4 w-4" />School settings
                            </button>
                          )}
                          {user.role !== 'admin' && (
                            <div className="px-3 py-2 text-[11.5px] leading-relaxed text-muted">You are signed in to this school workspace. Contact your school admin to change school details.</div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="px-4 py-4 text-[12px] leading-relaxed text-muted">Your account is not linked to a school record yet. Contact your school admin.</div>
                    )}
                  </div>
                )}
              </div>

              {/* Help */}
              <button onClick={() => { setHelpOpen(true); setSearchOpen(false); setProfileOpen(false); setSchoolOpen(false); setChildOpen(false); }} className="rounded-xl p-2 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Help and support">
                <LifeBuoy className="h-[18px] w-[18px]" />
              </button>

              {/* Notifications */}
              <button onClick={() => { setNotifOpen(true); setSearchOpen(false); setProfileOpen(false); setSchoolOpen(false); setChildOpen(false); }} className="relative rounded-xl p-2 text-muted transition hover:bg-canvas hover:text-ink" aria-label={`Notifications, ${badges.unread} unread`}>
                <Bell className="h-[18px] w-[18px]" />
                {badges.unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-500 px-1 text-[9px] font-bold text-white ring-2 ring-surface">{badges.unread > 9 ? '9+' : badges.unread}</span>}
              </button>

              {/* Profile */}
              <div className="relative" ref={profileRef}>
                <button onClick={() => { setProfileOpen((v) => !v); setSchoolOpen(false); setChildOpen(false); setSearchOpen(false); }} className="flex items-center gap-1.5 rounded-xl p-1 pr-1 transition hover:bg-canvas sm:pr-1.5" aria-label="Account menu">
                  <Avatar name={user.name} src={user.avatar} size="sm" />
                  <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:block" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
                    <div className="border-b border-line px-4 py-3.5">
                      <div className="text-[13.5px] font-bold text-ink">{user.name}</div>
                      <div className="mt-0.5 truncate text-[11.5px] text-muted">{user.email}</div>
                      <div className="mt-2 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{portal.portalLabel} portal</div>
                    </div>
                    <div className="p-1.5">
                      {hasProfile && (
                        <button onClick={() => { setProfileOpen(false); navigate(`${base}/profile`); }} className="menu-item">
                          <UserRound className="h-4 w-4" />My profile
                        </button>
                      )}
                      <button onClick={() => { toggleTheme(); setProfileOpen(false); }} className="menu-item">
                        {settings.theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}{settings.theme === 'light' ? 'Dark theme' : 'Light theme'}
                      </button>
                      <button
                        onClick={() => {
                          resetDemo();
                          setProfileOpen(false);
                          toast('Workspace reloaded', 'success', 'The latest records were loaded from the school database.');
                          navigate(`${base}/overview`);
                        }}
                        className="menu-item"
                      >
                        <RotateCcw className="h-4 w-4" />Reload workspace data
                      </button>
                      <div className="my-1 h-px bg-line" />
                      <button onClick={() => { logout(); navigate('/login'); }} className="menu-item text-danger-600 hover:bg-danger-50 dark:text-danger-300 dark:hover:bg-danger-500/10">
                        <LogOut className="h-4 w-4" />Sign out / switch portal
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main key={location.pathname} className={cn('page-enter mx-auto w-full max-w-[1500px] px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10', mobileItems.length > 1 ? 'pb-28' : 'pb-10')}>
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      {mobileItems.length > 1 && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_-16px_rgb(20_43_74_/_0.25)] backdrop-blur-xl lg:hidden" aria-label="Primary mobile navigation">
          <div className="mx-auto flex max-w-md items-center justify-around">
            {mobileItems.map((item) => {
              const Icon = item.icon;
              const active = `${base}/${item.path}` === location.pathname;
              const center = isDriver && item.path === 'scan';
              if (center) {
                return (
                  <Link key={item.path} to={`${base}/${item.path}`} className="flex min-w-[58px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-semibold text-muted" aria-label={item.label}>
                    <span className="flex h-11 w-11 -translate-y-3 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-lg shadow-brand-900/25">
                      <Icon className="h-5 w-5" strokeWidth={2} />
                    </span>
                    <span className="-mt-2.5">{item.short ?? item.label}</span>
                  </Link>
                );
              }
              return (
                <Link
                  key={item.path}
                  to={`${base}/${item.path}`}
                  className={cn('relative flex min-w-[56px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-semibold transition', active ? 'text-brand-600 dark:text-brand-300' : 'text-muted')}
                >
                  {active && <span className="absolute -top-[7px] h-[3px] w-6 rounded-full bg-brand-500" />}
                  <span className={cn('flex h-7 w-9 items-center justify-center rounded-lg transition', active && 'bg-brand-50 dark:bg-brand-500/15')}>
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                  </span>
                  <span className="max-w-[64px] truncate">{item.short ?? item.label.split(' ')[0]}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* Mobile search overlay */}
      {mobileSearchOpen && (
        <div className="fixed inset-0 z-[95] md:hidden">
          <div className="absolute inset-0 animate-fade-in bg-navy-950/55 backdrop-blur-sm" onClick={() => setMobileSearchOpen(false)} />
          <div className="relative m-3 animate-fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
            <div className="flex items-center gap-2 border-b border-line p-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  ref={mobileSearchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search modules, students, teachers…"
                  aria-label="Global search"
                  className="field pl-9"
                />
              </div>
              <button onClick={() => setMobileSearchOpen(false)} className="rounded-xl p-2 text-muted transition hover:bg-canvas hover:text-ink" aria-label="Close search">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto">
              <ResultList query={query} onPick={pickResult} />
            </div>
          </div>
        </div>
      )}

      {/* Help drawer */}
      <Drawer open={helpOpen} onClose={() => setHelpOpen(false)} title="Help & support" description="Quick answers and the right place to get help." width="max-w-md">
        <div className="space-y-5">
          <div className="rounded-2xl border border-brand-200/70 bg-brand-50/60 p-4 dark:border-brand-500/20 dark:bg-brand-500/10">
            <div className="text-[13px] font-bold text-ink">Tip for your role</div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {user.role === 'teacher' && 'Open Attendance or Marks Entry from the bottom bar or the sidebar. Pick a class, fill the values and save. Your students list only shows classes assigned to you.'}
              {user.role === 'parent' && 'Use the child switcher at the top to change the active child. Attendance, fees, results and the dashboard follow the selected child.'}
              {user.role === 'student' && 'Your timetable, attendance, results and exam schedule open from the bottom bar. The bell shows your latest alerts.'}
              {user.role === 'admin' && 'Start with Students, Teachers and Classes & Sections. Fee Management records payments and receipts. User Management creates Principal, HOD and Accountant logins.'}
              {user.role === 'principal' && 'The dashboard shows attendance, results and fee collection across the school. Leave Approvals reviews parent and staff requests.'}
              {user.role === 'superadmin' && 'Create a school in School Management. The school admin can then sign in and set up teachers, students and classes.'}
              {!['teacher', 'parent', 'student', 'admin', 'principal', 'superadmin'].includes(user.role) && 'Use the sidebar to open your modules. Search modules with the search box at the top.'}
            </p>
          </div>
          {helpLinks.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Shortcuts</div>
              <div className="space-y-1.5">
                {helpLinks.map((it) => {
                  const Icon = it.icon;
                  return (
                    <button key={it.path} onClick={() => { setHelpOpen(false); navigate(`${base}/${it.path}`); }} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-[13px] font-semibold text-ink transition hover:border-brand-300 hover:bg-canvas">
                      <Icon className="h-4 w-4 text-brand-600" />{it.label}
                      <ChevronRight className="ml-auto h-3.5 w-3.5 text-muted" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-line bg-elevated p-4">
            <div className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-muted" /><div className="text-[13px] font-bold text-ink">Contact support</div></div>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">Send a message to the Vasdol Technologies support desk. Include your school code and the page you were using.</p>
            <a href="mailto:support@vasdolitechnologies.com?subject=EduSphere%20support%20request" className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-navy-900 px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-navy-800">
              <Mail className="h-3.5 w-3.5" />support@vasdolitechnologies.com
            </a>
          </div>
          <p className="text-[11.5px] leading-relaxed text-muted">All school records are stored in the school database. Use “Reload workspace data” in the profile menu to load the latest records again. Reloading does not delete any data.</p>
        </div>
      </Drawer>

      <NotificationCenter open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
}
