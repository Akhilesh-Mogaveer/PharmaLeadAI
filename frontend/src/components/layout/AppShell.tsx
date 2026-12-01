import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Home,
  LayoutDashboard,
  Database,
  FileUp,
  GitMerge,
  UserCheck,
  MapPin,
  Kanban,
  Sparkles,
  CheckSquare,
  BarChart3,
  ShieldCheck,
  Settings,
  Radar,
  Users,
  Layers,
  Target,
  Search,
  Bell,
  Menu,
  X,
  RotateCcw,
  Sun,
  Moon,
  ChevronDown,
  Keyboard,
  LogOut,
  Building2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import { UserRole } from '@/types';
import { cn } from '@/utils/formatters';
import { CommandPaletteModal } from '@/components/modals/CommandPaletteModal';
import { ToastContainer } from '@/components/feedback/ToastContainer';
import { ParticleField } from '@/components/effects/ParticleField';
import { AskAIWidget } from '@/components/copilot/AskAIWidget';

const ROLES: UserRole[] = ['Administrator', 'Sales Manager', 'Sales Representative', 'Business Development Manager'];
const MANAGEMENT_ROLES: UserRole[] = ['Administrator', 'Sales Manager', 'Business Development Manager'];
const LAB_IMAGE = '/assets/pharmalead-lab-background.jpeg';

const rolePersonaMeta: Record<UserRole, { name: string; subtitle: string }> = {
  Administrator: { name: 'Rohan Deshpande', subtitle: 'Platform Administrator' },
  'Sales Manager': { name: 'Meenakshi Iyer', subtitle: 'Regional Sales Manager' },
  'Sales Representative': { name: 'Ananya Rao', subtitle: 'Oncology Specialist · Bengaluru' },
  'Business Development Manager': { name: 'Vikram Malhotra', subtitle: 'Institutional Partnerships' },
};

type BadgeTone = 'amber' | 'rose' | 'teal';
type SectionKey = 'home' | 'leads' | 'intelligence' | 'opportunities' | 'compliance';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  roles: UserRole[];
  badge?: number;
  badgeTone?: BadgeTone;
}

interface Section {
  key: SectionKey;
  label: string;
  icon: React.ElementType;
  items: NavItem[];
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

/** Closes a popover when the user clicks outside it. */
function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onClose]);
  return ref;
}

/**
 * Immersive workspace shell.
 * - Full-bleed pharmaceutical lab background under a dark teal tint (all workspace pages).
 * - Floating pill navigation picks a section; each section opens a menu of its modules.
 * - The slim left rail shows the modules of the current section (no duplicate navigation).
 * - Overview floats directly on the image; every other module sits on a frosted panel for readability.
 */
export const AppShell: React.FC = () => {
  const {
    currentRole,
    setCurrentRole,
    darkMode,
    toggleDarkMode,
    resetDemoState,
    backendConnected,
    leads,
    duplicates,
    tasks,
    flaggedDrafts,
    activities,
  } = usePharmaLead();

  const { t, i18n } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<null | 'notif' | 'profile' | SectionKey>(null);

  const location = useLocation();
  const navigate = useNavigate();

  const closeMenu = () => setOpenMenu(null);
  const notifRef = useDismiss(openMenu === 'notif', closeMenu);
  const profileRef = useDismiss(openMenu === 'profile', closeMenu);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node))
        setOpenMenu((m) => (m === 'notif' || m === 'profile' ? m : null));
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (!typing && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unassignedCount = leads.filter((l) => !l.assignedRepId && l.status !== 'Duplicate Review').length;
  const pendingDupCount = duplicates.filter((d) => d.status === 'Pending Review').length;
  const overdueTaskCount = tasks.filter((x) => x.status === 'Overdue').length;
  const pendingComplianceCount = flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length;
  const attentionCount = unassignedCount + pendingDupCount + overdueTaskCount + pendingComplianceCount;

  const item = useMemo(
    () => ({
      overview: { label: t('nav.overview'), path: '/overview', icon: LayoutDashboard, roles: ROLES },
      leads: { label: t('nav.leads'), path: '/leads', icon: Database, roles: ROLES },
      capture: { label: t('nav.capture'), path: '/capture', icon: FileUp, roles: ROLES },
      duplicates: { label: t('nav.duplicates'), path: '/duplicates', icon: GitMerge, roles: MANAGEMENT_ROLES, badge: pendingDupCount || undefined, badgeTone: 'amber' as BadgeTone },
      intent: { label: t('nav.intent'), path: '/intent-radar', icon: Radar, roles: ROLES },
      copilot: { label: t('nav.copilot'), path: '/copilot', icon: Sparkles, roles: ROLES },
      analytics: { label: t('nav.analytics'), path: '/analytics', icon: BarChart3, roles: ROLES },
      assignment: { label: t('nav.assignment'), path: '/assignment', icon: UserCheck, roles: MANAGEMENT_ROLES, badge: unassignedCount || undefined, badgeTone: 'teal' as BadgeTone },
      territories: { label: t('nav.territories'), path: '/territories', icon: MapPin, roles: ROLES },
      pipeline: { label: t('nav.pipeline'), path: '/opportunities', icon: Kanban, roles: ROLES },
      tasks: { label: t('nav.tasks'), path: '/tasks', icon: CheckSquare, roles: ROLES, badge: overdueTaskCount || undefined, badgeTone: 'rose' as BadgeTone },
      compliance: { label: t('nav.compliance'), path: '/compliance', icon: ShieldCheck, roles: ROLES, badge: pendingComplianceCount || undefined, badgeTone: 'amber' as BadgeTone },
      administration: { label: t('nav.administration'), path: '/administration', icon: Settings, roles: ['Administrator', 'Sales Manager'] as UserRole[] },
    }),
    [t, pendingDupCount, unassignedCount, overdueTaskCount, pendingComplianceCount]
  );

  const sections: Section[] = useMemo(
    () => [
      { key: 'home', label: t('nav.sections.home'), icon: Home, items: [item.overview] },
      { key: 'leads', label: t('nav.sections.leads'), icon: Users, items: [item.leads, item.capture, item.duplicates] },
      { key: 'intelligence', label: t('nav.sections.intelligence'), icon: Layers, items: [item.intent, item.copilot, item.analytics] },
      { key: 'opportunities', label: t('nav.sections.opportunities'), icon: Target, items: [item.pipeline, item.assignment, item.territories, item.tasks] },
      { key: 'compliance', label: t('nav.sections.compliance'), icon: ShieldCheck, items: [item.compliance, item.administration] },
    ],
    [t, item]
  );

  const allItems = sections.flatMap((s) => s.items);
  const activeItem =
    allItems.find((i) => location.pathname === i.path) || allItems.find((i) => location.pathname.startsWith(i.path + '/'));
  const activeSection = sections.find((s) => activeItem && s.items.includes(activeItem)) || sections[0];
  const isOverview = activeSection.key === 'home';
  const persona = rolePersonaMeta[currentRole];

  /** Rail: on Home it offers one shortcut per area (as in the reference); elsewhere the current section's modules. */
  const railItems: NavItem[] = isOverview
    ? [item.overview, item.leads, item.intent, item.pipeline, item.compliance, item.administration]
    : [item.overview, ...activeSection.items];

  const badgeDot = (tone?: BadgeTone) =>
    tone === 'amber' ? 'bg-amber-400' : tone === 'rose' ? 'bg-rose-400' : 'bg-brand-cyan';

  const glassBtn =
    'relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/90 dark:bg-navy-900/85 text-ink border border-white/70 dark:border-white/10 shadow-[0_6px_18px_-8px_rgba(3,42,48,0.7)] hover:bg-white dark:hover:bg-navy-850 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan';

  return (
    <div className="min-h-screen text-ink">
      {/* Full-bleed lab background on every workspace page; lightly tinted on the Overview so the photo stays clearly visible */}
      <div aria-hidden className="fixed inset-0 -z-10 pointer-events-none bg-brand-950 overflow-hidden">
        <img src={LAB_IMAGE} alt="" className="anim-ken-burns w-full h-full object-cover object-center" />
        {isOverview ? (
          <div className="absolute inset-0 bg-gradient-to-b from-brand-950/30 via-transparent to-brand-950/35" />
        ) : (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-brand-950/55 via-brand-950/25 to-brand-950/70" />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-950/45 via-transparent to-brand-950/40" />
          </>
        )}
        {/* Floating molecular particles over the lab photograph */}
        <ParticleField rgb="125, 243, 238" density={isOverview ? 0.35 : 0.22} linkDistance={150} opacity={isOverview ? 0.6 : 0.4} glow />
      </div>

      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary">
        {t('shell.skip')}
      </a>

      {/* ============ TOP BAR ============ */}
      <header className="sticky top-0 z-30">
        <div className="anim-slide-down flex items-center gap-3 px-3 sm:px-5 lg:px-6 h-[76px]">
          <button type="button" onClick={() => setMobileOpen(true)} className={cn(glassBtn, 'lg:hidden')} aria-label={t('shell.openNav')}>
            <Menu className="w-[18px] h-[18px]" />
          </button>

          <button type="button" onClick={() => navigate('/overview')} className="flex items-center shrink-0 rounded-md" aria-label={`PharmaLead AI — ${t('nav.overview')}`}>
            <PharmaLeadLogo variant="horizontal" theme="dark" height={34} className="hidden sm:block" />
            <PharmaLeadLogo variant="mark" theme="dark" height={32} className="sm:hidden" />
          </button>

          {/* Floating pill navigation (sections) */}
          <nav ref={navRef} aria-label={t('nav.main')} className="hidden lg:flex flex-1 justify-center min-w-0">
            <ul className="flex items-center gap-0.5 rounded-full bg-white/90 dark:bg-navy-900/85 backdrop-blur-md border border-white/70 dark:border-white/10 p-1 shadow-[0_10px_30px_-12px_rgba(3,42,48,0.8)]">
              {sections.map((s) => {
                const Icon = s.icon;
                const active = s.key === activeSection.key;
                const single = s.items.length === 1;
                return (
                  <li key={s.key} className="relative">
                    <button
                      type="button"
                      onClick={() => (single ? navigate(s.items[0].path) : setOpenMenu((m) => (m === s.key ? null : s.key)))}
                      aria-expanded={single ? undefined : openMenu === s.key}
                      aria-current={active ? 'page' : undefined}
                      title={s.label}
                      className={cn(
                        'flex items-center gap-2 h-9 px-3 xl:px-4 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan',
                        active
                          ? 'bg-gradient-to-b from-brand-800 to-brand-950 text-white shadow-[0_0_0_1px_rgba(32,214,208,0.55),0_0_16px_rgba(32,214,208,0.45)]'
                          : 'text-ink hover:bg-surface-subtle'
                      )}
                    >
                      <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-white' : 'text-ink-secondary')} aria-hidden />
                      <span className="hidden xl:inline">{s.label}</span>
                      {!single && <ChevronDown className={cn('w-3 h-3 hidden xl:block opacity-60 transition-transform', openMenu === s.key && 'rotate-180')} aria-hidden />}
                    </button>
                    {openMenu === s.key && !single && (
                      <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-60 popover p-1.5 z-40" role="menu">
                        <p className="eyebrow px-2.5 pt-1 pb-1.5">{s.label}</p>
                        {s.items.map((it) => {
                          const ItIcon = it.icon;
                          return (
                            <NavLink
                              key={it.path}
                              to={it.path}
                              role="menuitem"
                              className={({ isActive }) => cn('menu-item', isActive && 'text-ink bg-surface-subtle')}
                            >
                              <ItIcon className="w-4 h-4 text-intel-600" aria-hidden />
                              <span className="flex-1 truncate">{it.label}</span>
                              {it.badge !== undefined && <span className={cn('w-1.5 h-1.5 rounded-full', badgeDot(it.badgeTone))} aria-hidden />}
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Round actions */}
          <div className="ml-auto lg:ml-0 flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setSearchOpen(true)} className={glassBtn} aria-label={t('shell.searchAria')} title={`${t('shell.search')} (Ctrl K)`}>
              <Search className="w-[18px] h-[18px]" />
            </button>
            <LanguageSelector variant="compact" triggerClassName={glassBtn} />

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'notif' ? null : 'notif'))}
                className={glassBtn}
                aria-label={`${t('shell.notifications')}${attentionCount ? ` · ${t('shell.openItems', { count: attentionCount })}` : ''}`}
                aria-expanded={openMenu === 'notif'}
              >
                <Bell className="w-[18px] h-[18px]" />
                {attentionCount > 0 && <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-intel-500 ring-2 ring-white" />}
              </button>
              {openMenu === 'notif' && (
                <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] popover z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                    <span className="card-title">{t('shell.needsAttention')}</span>
                    <span className="text-meta text-ink-secondary">{t('shell.openItems', { count: attentionCount })}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-px bg-line border-b border-line">
                    {[
                      { label: t('shell.unassignedLeads'), value: unassignedCount, path: '/assignment' },
                      { label: t('shell.duplicateReviews'), value: pendingDupCount, path: '/duplicates' },
                      { label: t('shell.overdueTasks'), value: overdueTaskCount, path: '/tasks' },
                      { label: t('shell.complianceHolds'), value: pendingComplianceCount, path: '/compliance' },
                    ].map((n) => (
                      <button type="button" key={n.path} onClick={() => navigate(n.path)} className="bg-surface hover:bg-surface-muted px-4 py-2.5 text-left">
                        <span className="block text-[15px] font-semibold tabular-nums text-ink">{n.value}</span>
                        <span className="block text-meta text-ink-secondary">{n.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="eyebrow px-4 pt-3 pb-1">{t('shell.recentActivity')}</p>
                  <ul className="max-h-64 overflow-y-auto pb-1.5">
                    {activities.slice(0, 5).map((act) => (
                      <li key={act.id}>
                        <button type="button" onClick={() => act.leadId && navigate(`/leads/${act.leadId}`)} className="w-full text-left px-4 py-2 hover:bg-surface-muted">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-medium text-ink truncate">{act.organizationName}</span>
                            <span className="text-meta text-ink-tertiary shrink-0">{act.timestamp}</span>
                          </span>
                          <span className="block text-meta text-ink-secondary mt-0.5 truncate">{act.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-navy-800 to-navy-950 text-white font-semibold text-[14px] flex items-center justify-center border border-white/30 shadow-[0_6px_18px_-8px_rgba(3,42,48,0.9)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
                aria-label={t('shell.account', { name: persona.name })}
                aria-expanded={openMenu === 'profile'}
              >
                {initials(persona.name).slice(0, 1)}
              </button>
              {openMenu === 'profile' && (
                <div className="absolute right-0 mt-2 w-72 popover z-40 p-1.5">
                  <div className="px-2.5 py-2">
                    <p className="text-[13px] font-semibold text-ink">{persona.name}</p>
                    <p className="text-meta text-ink-secondary">{persona.subtitle}</p>
                    <span className="badge-teal mt-2">{t(`roles.${currentRole}`)}</span>
                  </div>
                  <div className="px-2.5 pb-2" title={t('shell.roleTitle')}>
                    <label htmlFor="demo-role-switcher" className="field-label">{t('shell.role')}</label>
                    <select id="demo-role-switcher" value={currentRole} onChange={(e) => setCurrentRole(e.target.value as UserRole)} className="input-field">
                      {ROLES.map((role) => (
                        <option key={role} value={role}>{t(`roles.${role}`)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mx-2.5 mb-2 rounded-md bg-surface-muted border border-line px-2.5 py-2">
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
                      <Building2 className="w-3.5 h-3.5 text-intel-600" aria-hidden /> {t('shell.workspaceName')} · {t('shell.workspaceSub')}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-meta text-ink-secondary">
                      <span className={cn('w-1.5 h-1.5 rounded-full', backendConnected ? 'bg-emerald-500' : 'bg-slate-400')} aria-hidden />
                      {backendConnected ? t('shell.backendConnected') : t('shell.backendOffline')}
                    </p>
                  </div>
                  <div className="my-1 border-t border-line" />
                  <button type="button" onClick={toggleDarkMode} className="menu-item">
                    {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} {darkMode ? t('shell.lightTheme') : t('shell.darkTheme')}
                  </button>
                  <button type="button" onClick={() => navigate('/leads/LEAD-1001')} className="menu-item">
                    <Keyboard className="w-3.5 h-3.5" /> {t('shell.guidedDemo')} · LEAD-1001
                  </button>
                  <p className="px-2.5 pt-1 pb-1.5 text-meta text-ink-tertiary">Ctrl K · / · Esc</p>
                  <button type="button" onClick={() => { closeMenu(); resetDemoState(); }} className="menu-item">
                    <RotateCcw className="w-3.5 h-3.5" /> {t('shell.resetDemo')}
                  </button>
                  <button type="button" onClick={() => navigate('/')} className="menu-item">
                    <LogOut className="w-3.5 h-3.5" /> {t('shell.exitWebsite')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ============ LEFT RAIL (contextual modules) ============ */}
      <aside
        aria-label={activeSection.label}
        className="anim-fade-in hidden lg:flex fixed left-0 top-[92px] z-20 w-16 flex-col items-center gap-1.5 py-3 rounded-r-2xl bg-brand-950/70 backdrop-blur-md border border-l-0 border-white/10 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7)]"
      >
        {railItems.map((it, i) => {
          const Icon = it.icon;
          return (
            <React.Fragment key={it.path}>
              {i === 1 && !isOverview && <span className="w-6 my-0.5 border-t border-white/15" aria-hidden />}
              <NavLink
                to={it.path}
                end={it.path === '/overview'}
                aria-label={it.label}
                className={({ isActive }) =>
                  cn(
                    'group relative w-11 h-11 rounded-xl flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan',
                    isActive
                      ? 'bg-gradient-to-r from-brand-cyan/35 to-brand-cyan/10 text-white shadow-[inset_3px_0_0_0_#20D6D0,0_0_18px_rgba(32,214,208,0.35)]'
                      : 'text-teal-50/80 hover:text-white hover:bg-white/10'
                  )
                }
              >
                <Icon className="w-5 h-5" aria-hidden />
                {it.badge !== undefined && <span className={cn('absolute top-2 right-2 w-1.5 h-1.5 rounded-full', badgeDot(it.badgeTone))} aria-hidden />}
                <span className="pointer-events-none absolute left-full ml-3 px-2 py-1 rounded-md bg-brand-950 text-white text-[12px] whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 shadow-elevated border border-white/10 transition-opacity">
                  {it.label}
                  {it.badge !== undefined ? ` · ${it.badge}` : ''}
                </span>
              </NavLink>
            </React.Fragment>
          );
        })}
      </aside>

      {/* ============ MOBILE DRAWER ============ */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label={t('nav.main')}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-brand-950/60" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: reduceMotion ? 0 : -280 }}
              animate={{ x: 0 }}
              exit={{ x: reduceMotion ? 0 : -280 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              className="relative w-72 max-w-[84vw] h-full z-10 bg-gradient-to-b from-brand-900 to-navy-900 text-slate-200 flex flex-col"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
                <PharmaLeadLogo variant="horizontal" theme="dark" height={28} />
                <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-300 hover:text-white rounded-md" aria-label={t('shell.closeNav')}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-4" aria-label={t('nav.main')}>
                {sections.map((s) => (
                  <div key={s.key}>
                    <p className="px-2.5 mb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-teal-100/50">{s.label}</p>
                    <ul className="space-y-0.5">
                      {s.items.map((it) => {
                        const Icon = it.icon;
                        return (
                          <li key={it.path}>
                            <NavLink
                              to={it.path}
                              className={({ isActive }) =>
                                cn('flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] font-medium', isActive ? 'bg-brand-cyan/15 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white')
                              }
                            >
                              <Icon className="w-4 h-4 text-brand-cyan/90" aria-hidden />
                              <span className="flex-1 truncate">{it.label}</span>
                              {it.badge !== undefined && <span className="text-[10px] font-mono font-semibold text-brand-cyan">{it.badge}</span>}
                            </NavLink>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ============ CONTENT ============ */}
      <main id="main-content" tabIndex={-1} className="w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:pl-24 lg:pr-6 pb-8 pt-2 focus:outline-none">
        <motion.div
          // Re-mount the page when the language changes so every string (including tx() values) refreshes.
          key={`${location.pathname}:${i18n.language}`}
          initial={reduceMotion ? false : { opacity: 0 }} // fade only: a transform here would also trap fixed pop-ups
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={cn(
            !isOverview &&
              // No backdrop blur here: a blurred ancestor would trap full-screen drawers and dialogs inside this panel.
              'rounded-2xl bg-canvas/[0.97] border border-white/40 dark:border-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] p-4 sm:p-6'
          )}
        >
          <Outlet />
        </motion.div>
      </main>

      <CommandPaletteModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AskAIWidget personaName={persona.name} />
      <ToastContainer />
    </div>
  );
};
