import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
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
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  HelpCircle,
  Menu,
  X,
  RotateCcw,
  Sun,
  Moon,
  ExternalLink,
  ChevronsUpDown,
  Check,
  ChevronRight,
  Keyboard,
  LogOut,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import { UserRole } from '@/types';
import { cn } from '@/utils/formatters';
import { CommandPaletteModal } from '@/components/modals/CommandPaletteModal';
import { ToastContainer } from '@/components/feedback/ToastContainer';

const ROLES: UserRole[] = [
  'Administrator',
  'Sales Manager',
  'Sales Representative',
  'Business Development Manager',
];

const MANAGEMENT_ROLES: UserRole[] = ['Administrator', 'Sales Manager', 'Business Development Manager'];

const rolePersonaMeta: Record<UserRole, { name: string; subtitle: string }> = {
  Administrator: { name: 'Rohan Deshpande', subtitle: 'Platform Administrator' },
  'Sales Manager': { name: 'Meenakshi Iyer', subtitle: 'Regional Sales Manager' },
  'Sales Representative': { name: 'Ananya Rao', subtitle: 'Oncology Specialist · Bengaluru' },
  'Business Development Manager': { name: 'Vikram Malhotra', subtitle: 'Institutional Partnerships' },
};

type BadgeTone = 'amber' | 'rose' | 'teal';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  roles: UserRole[];
  badge?: number;
  badgeTone?: BadgeTone;
  isAi?: boolean;
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

const readCollapsed = () => {
  try {
    return localStorage.getItem('pl_sidebar_collapsed') === '1';
  } catch {
    return false;
  }
};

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

export const AppShell: React.FC = () => {
  const {
    authUser,
    isDemoSession,
    logout,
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
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = usePharmaLead();

  const { t, i18n } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<null | 'notif' | 'help' | 'profile' | 'workspace' | 'workspace-m'>(null);

  const location = useLocation();
  const navigate = useNavigate();

  const closeMenu = () => setOpenMenu(null);
  const notifRef = useDismiss(openMenu === 'notif', closeMenu);
  const helpRef = useDismiss(openMenu === 'help', closeMenu);
  const profileRef = useDismiss(openMenu === 'profile', closeMenu);
  const workspaceRef = useDismiss(openMenu === 'workspace', closeMenu);
  const workspaceMobileRef = useDismiss(openMenu === 'workspace-m', closeMenu);

  useEffect(() => {
    try {
      localStorage.setItem('pl_sidebar_collapsed', collapsed ? '1' : '0');
    } catch {
      /* storage unavailable — collapse state stays in memory */
    }
  }, [collapsed]);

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
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unassignedCount = leads.filter((l) => !l.assignedRepId && l.status !== 'Duplicate Review').length;
  const pendingDupCount = duplicates.filter((d) => d.status === 'Pending Review').length;
  const overdueTaskCount = tasks.filter((t) => t.status === 'Overdue').length;
  const pendingComplianceCount = flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length;
  const attentionCount = unassignedCount + pendingDupCount + overdueTaskCount + pendingComplianceCount;

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        label: null,
        items: [{ label: t('nav.overview'), path: '/overview', icon: LayoutDashboard, roles: ROLES }],
      },
      {
        label: t('nav.groups.intelligence'),
        items: [
          { label: t('nav.leads'), path: '/leads', icon: Database, roles: ROLES },
          { label: t('nav.intent'), path: '/intent-radar', icon: Radar, roles: ROLES },
          { label: t('nav.capture'), path: '/capture', icon: FileUp, roles: ROLES },
          {
            label: t('nav.duplicates'),
            path: '/duplicates',
            icon: GitMerge,
            badge: pendingDupCount || undefined,
            badgeTone: 'amber',
            roles: MANAGEMENT_ROLES,
          },
        ],
      },
      {
        label: t('nav.groups.execution'),
        items: [
          {
            label: t('nav.assignment'),
            path: '/assignment',
            icon: UserCheck,
            badge: unassignedCount || undefined,
            badgeTone: 'teal',
            roles: MANAGEMENT_ROLES,
          },
          { label: t('nav.territories'), path: '/territories', icon: MapPin, roles: ROLES },
          { label: t('nav.pipeline'), path: '/opportunities', icon: Kanban, roles: ROLES },
          { label: t('nav.copilot'), path: '/copilot', icon: Sparkles, isAi: true, roles: ROLES },
          {
            label: t('nav.tasks'),
            path: '/tasks',
            icon: CheckSquare,
            badge: overdueTaskCount || undefined,
            badgeTone: 'rose',
            roles: ROLES,
          },
        ],
      },
      {
        label: t('nav.groups.governance'),
        items: [
          { label: t('nav.analytics'), path: '/analytics', icon: BarChart3, roles: ROLES },
          {
            label: t('nav.compliance'),
            path: '/compliance',
            icon: ShieldCheck,
            badge: pendingComplianceCount || undefined,
            badgeTone: 'amber',
            roles: ROLES,
          },
          {
            label: t('nav.administration'),
            path: '/administration',
            icon: Settings,
            roles: ['Administrator', 'Sales Manager'],
          },
        ],
      },
    ],
    [pendingDupCount, unassignedCount, overdueTaskCount, pendingComplianceCount, t]
  );

  const allItems = navGroups.flatMap((g) => g.items);
  const activeItem =
    allItems.find((i) => location.pathname === i.path) ||
    allItems.find((i) => location.pathname.startsWith(i.path + '/'));
  const activeGroup = navGroups.find((g) => activeItem && g.items.includes(activeItem));
  const persona = {
    name: authUser?.full_name || rolePersonaMeta[currentRole].name,
    subtitle: authUser?.email || rolePersonaMeta[currentRole].subtitle,
  };

  const badgeClass = (tone?: BadgeTone) =>
    cn(
      'ml-auto min-w-[20px] h-[18px] px-1.5 inline-flex items-center justify-center rounded font-mono text-[10px] font-semibold',
      tone === 'amber'
        ? 'bg-amber-400/15 text-amber-300'
        : tone === 'rose'
        ? 'bg-rose-400/15 text-rose-300'
        : 'bg-teal-400/15 text-teal-300'
    );

  const renderSidebar = (isMobile: boolean) => {
    const compact = collapsed && !isMobile;
    const wsKey = isMobile ? 'workspace-m' : 'workspace';
    return (
      <div className="flex flex-col h-full bg-navy-900 text-slate-300 select-none border-r border-white/[0.06]">
        {/* Brand */}
        <div className={cn('h-14 flex items-center shrink-0 border-b border-white/[0.06]', compact ? 'justify-center px-2' : 'justify-between px-4')}>
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="flex items-center rounded-md"
            aria-label={`PharmaLead AI — ${t('nav.overview')}`}
          >
            {compact ? (
              <PharmaLeadLogo variant="mark" theme="dark" height={28} />
            ) : (
              <PharmaLeadLogo variant="horizontal" theme="dark" height={28} />
            )}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-md"
              aria-label={t('shell.closeNav')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Workspace switcher */}
        <div className={cn('pt-3 pb-1', compact ? 'px-2' : 'px-3')} ref={isMobile ? workspaceMobileRef : workspaceRef}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === wsKey ? null : wsKey))}
              aria-haspopup="menu"
              aria-expanded={openMenu === wsKey}
              title={compact ? `${t('shell.workspaceTitle')}: ${t('shell.workspaceName')}` : undefined}
              className={cn(
                'w-full flex items-center gap-2.5 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] transition-colors',
                compact ? 'justify-center p-1.5' : 'px-2.5 py-2'
              )}
            >
              <span className="w-6 h-6 rounded-[5px] bg-gradient-to-br from-teal-400 to-teal-600 text-[10px] font-bold text-navy-950 flex items-center justify-center shrink-0">
                IN
              </span>
              {!compact && (
                <>
                  <span className="flex-1 min-w-0 text-left">
                    <span className="block text-[12px] font-semibold text-white truncate">{t('shell.workspaceName')}</span>
                    <span className="block text-[10.5px] text-slate-400 truncate">{t('shell.workspaceSub')}</span>
                  </span>
                  <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden />
                </>
              )}
            </button>
            {openMenu === wsKey && (
              <div
                role="menu"
                className={cn(
                  'absolute z-50 mt-1.5 w-64 popover p-1.5 text-ink',
                  compact ? 'left-full top-0 ml-2' : 'left-0 right-0 w-auto'
                )}
              >
                <p className="eyebrow px-2.5 pt-1.5 pb-1">{t('shell.workspaceTitle')}</p>
                <div className="menu-item text-ink">
                  <span className="w-5 h-5 rounded bg-intel-500 text-[9px] font-bold text-white flex items-center justify-center">IN</span>
                  <span className="flex-1 truncate">{t('shell.workspaceName')}</span>
                  <Check className="w-3.5 h-3.5 text-intel-500" />
                </div>
                <p className="px-2.5 py-1.5 text-meta text-ink-secondary leading-relaxed">
                  {t('shell.seedNote')} {backendConnected ? t('shell.backendConnected') : t('shell.backendOffline')}
                </p>
                <div className="my-1 border-t border-line" />
                <button type="button" role="menuitem" onClick={() => { closeMenu(); resetDemoState(); }} className="menu-item">
                  <RotateCcw className="w-3.5 h-3.5" /> {t('shell.resetDemo')}
                </button>
                <button type="button" role="menuitem" onClick={() => navigate('/')} className="menu-item">
                  <ExternalLink className="w-3.5 h-3.5" /> {t('shell.publicWebsite')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className={cn('flex-1 overflow-y-auto scrollbar-none py-2', compact ? 'px-2' : 'px-3')} aria-label={t('nav.main')}>
          {navGroups.map((group, gi) => (
            <div key={gi} className={cn(gi > 0 && 'mt-4')}>
              {group.label &&
                (compact ? (
                  <div className="mx-2 mb-2 border-t border-white/[0.06]" aria-hidden />
                ) : (
                  <p className="px-2.5 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    {group.label}
                  </p>
                ))}
              <ul className="space-y-0.5">
                {group.items
                  .filter((item) => item.roles.includes(currentRole))
                  .map((item) => {
                  const Icon = item.icon;
                  const roleScoped = true;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        aria-label={compact ? `${item.label}${item.badge ? ` (${t('shell.pending', { count: item.badge })})` : ''}` : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors',
                            compact ? 'justify-center h-9' : 'h-8 px-2.5',
                            isActive
                              ? 'bg-white/[0.09] text-white'
                              : roleScoped
                              ? 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                              : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-300'
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span
                                className={cn(
                                  'absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full',
                                  item.isAi ? 'bg-ai-400' : 'bg-teal-400',
                                  compact && '-left-2'
                                )}
                                aria-hidden
                              />
                            )}
                            <Icon
                              className={cn(
                                'w-4 h-4 shrink-0',
                                item.isAi
                                  ? 'text-ai-400'
                                  : isActive
                                  ? 'text-teal-300'
                                  : 'text-slate-500 group-hover:text-slate-300'
                              )}
                              aria-hidden
                            />
                            {!compact && <span className="truncate">{item.label}</span>}
                            {!compact && item.badge !== undefined && (
                              <span className={badgeClass(item.badgeTone)}>{item.badge}</span>
                            )}
                            {compact && item.badge !== undefined && (
                              <span
                                className={cn(
                                  'absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full',
                                  item.badgeTone === 'amber' ? 'bg-amber-400' : item.badgeTone === 'rose' ? 'bg-rose-400' : 'bg-teal-400'
                                )}
                                aria-hidden
                              />
                            )}
                            {compact && (
                              <span className="pointer-events-none absolute left-full ml-3 px-2 py-1 rounded-md bg-navy-950 text-white text-[12px] whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 shadow-elevated border border-white/10 z-50 transition-opacity">
                                {item.label}
                                {item.badge !== undefined ? ` · ${item.badge}` : ''}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer: user, role, connection, collapse */}
        <div className={cn('shrink-0 border-t border-white/[0.06]', compact ? 'p-2 space-y-1' : 'p-3')}>
          {!compact ? (
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-white/[0.08] text-teal-200 font-semibold text-[11px] flex items-center justify-center shrink-0 ring-1 ring-white/10">
                {initials(persona.name)}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[12.5px] font-medium text-white truncate">{persona.name}</span>
                <span className="flex items-center gap-1.5 text-[10.5px] text-slate-400 truncate">
                  <span
                    className={cn('w-1.5 h-1.5 rounded-full shrink-0', backendConnected ? 'bg-emerald-400' : 'bg-slate-500')}
                    title={backendConnected ? t('shell.apiConnected') : t('shell.offlineMode')}
                  />
                  <span className="truncate">{t(`roles.${currentRole}`)}</span>
                </span>
              </span>
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="p-1.5 rounded-md text-slate-500 hover:text-white hover:bg-white/[0.06]"
                  aria-label={t('shell.collapse')}
                  title={`${t('shell.collapse')} (Ctrl+\\)`}
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <>
              <span
                className="mx-auto w-8 h-8 rounded-full bg-white/[0.08] text-teal-200 font-semibold text-[11px] flex items-center justify-center ring-1 ring-white/10"
                title={`${persona.name} · ${t(`roles.${currentRole}`)}`}
              >
                {initials(persona.name)}
              </span>
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="w-full flex justify-center p-2 rounded-md text-slate-500 hover:text-white hover:bg-white/[0.06]"
                aria-label={t('shell.expand')}
                title={`${t('shell.expand')} (Ctrl+\\)`}
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const iconButton =
    'relative inline-flex items-center justify-center w-8 h-8 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors';

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary"
      >
        {t('shell.skip')}
      </a>

      {/* Desktop sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 64 : 240 }}
        transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        className="hidden lg:block shrink-0 h-screen sticky top-0 z-30"
      >
        {renderSidebar(false)}
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-navy-950/50"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: reduceMotion ? 0 : -260 }}
              animate={{ x: 0 }}
              exit={{ x: reduceMotion ? 0 : -260 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              className="relative w-64 max-w-[82vw] h-full z-10"
            >
              {renderSidebar(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80 border-b border-line sticky top-0 z-20 page-container flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={cn(iconButton, 'lg:hidden -ml-1.5')}
            aria-label={t('shell.openNav')}
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>

          {/* Breadcrumb */}
          <nav aria-label={t('nav.breadcrumb')} className="hidden md:flex items-center gap-1.5 text-[13px] min-w-0 shrink">
            <span className="text-ink-secondary truncate">{activeGroup?.label || t('nav.workspace')}</span>
            {activeItem && activeItem.path !== '/overview' && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />
                <span className="font-medium text-ink truncate" aria-current="page">
                  {activeItem.label}
                </span>
              </>
            )}
            {activeItem?.path === '/overview' && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />
                <span className="font-medium text-ink" aria-current="page">{t('nav.overview')}</span>
              </>
            )}
          </nav>

          {/* Global search */}
          <div className="flex-1 flex justify-center min-w-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group flex items-center gap-2 w-full max-w-md h-8 px-2.5 text-[13px] text-ink-tertiary bg-surface-subtle hover:bg-surface border border-line hover:border-line-strong rounded-md transition-colors"
              aria-label={t('shell.searchAria')}
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span className="truncate flex-1 text-left">{t('shell.search')}</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 font-mono text-[10px] px-1.5 h-5 bg-surface border border-line rounded text-ink-secondary">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Role indicator / Demo role switcher */}
            {isDemoSession ? (
              <>
                <label htmlFor="demo-role-switcher" className="sr-only">
                  {t('shell.role')}
                </label>
                <select
                  id="demo-role-switcher"
                  value={currentRole}
                  onChange={(e) => setCurrentRole(e.target.value as UserRole)}
                  className="hidden sm:block h-8 text-[12px] font-medium text-ink bg-surface border border-line hover:border-line-strong rounded-md pl-2.5 pr-7 max-w-[190px] truncate focus:outline-none focus:border-intel-500 cursor-pointer mr-1"
                  title={`${t('shell.roleTitle')} (Non-Production Demo Session)`}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {t(`roles.${role}`)}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <span className="hidden sm:inline-flex items-center h-7 px-2.5 mr-1 rounded-md text-[11.5px] font-medium bg-surface-subtle border border-line text-ink-secondary">
                {t(`roles.${currentRole}`)}
              </span>
            )}

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'notif' ? null : 'notif'))}
                className={iconButton}
                aria-label={`${t('shell.notifications')}${attentionCount + unreadNotificationCount ? ` · ${t('shell.openItems', { count: attentionCount + unreadNotificationCount })}` : ''}`}
                aria-expanded={openMenu === 'notif'}
              >
                <Bell className="w-4 h-4" />
                {(attentionCount > 0 || unreadNotificationCount > 0) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-intel-500 ring-2 ring-surface" />
                )}
              </button>
              {openMenu === 'notif' && (
                <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] popover z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
                    <span className="card-title">{t('shell.needsAttention')}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-meta text-ink-secondary">{t('shell.openItems', { count: attentionCount })}</span>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead()}
                          className="text-[11px] font-medium text-intel-600 hover:underline"
                        >
                          Mark read ({unreadNotificationCount})
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-px bg-line border-b border-line">
                    {[
                      { label: t('shell.unassignedLeads'), value: unassignedCount, path: '/assignment' },
                      { label: t('shell.duplicateReviews'), value: pendingDupCount, path: '/duplicates' },
                      { label: t('shell.overdueTasks'), value: overdueTaskCount, path: '/tasks' },
                      { label: t('shell.complianceHolds'), value: pendingComplianceCount, path: '/compliance' },
                    ].map((n) => (
                      <button
                        type="button"
                        key={n.label}
                        onClick={() => navigate(n.path)}
                        className="bg-surface hover:bg-surface-muted px-4 py-2.5 text-left"
                      >
                        <span className="block text-[15px] font-semibold tabular-nums text-ink">{n.value}</span>
                        <span className="block text-meta text-ink-secondary">{n.label}</span>
                      </button>
                    ))}
                  </div>
                  {notifications.length > 0 && (
                    <>
                      <p className="eyebrow px-4 pt-3 pb-1">User Alerts</p>
                      <ul className="max-h-36 overflow-y-auto border-b border-line pb-1">
                        {notifications.slice(0, 5).map((nt) => (
                          <li key={nt.id}>
                            <button
                              type="button"
                              onClick={() => void markNotificationRead(nt.id)}
                              className={cn(
                                'w-full text-left px-4 py-2 hover:bg-surface-muted',
                                !nt.is_read && 'bg-intel-50/40 dark:bg-intel-950/20'
                              )}
                            >
                              <span className="flex items-center justify-between gap-2">
                                <span className="text-[12px] font-medium text-ink truncate">{nt.title}</span>
                                {!nt.is_read && <span className="w-1.5 h-1.5 rounded-full bg-intel-500 shrink-0" />}
                              </span>
                              <span className="block text-meta text-ink-secondary truncate">{nt.message}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <p className="eyebrow px-4 pt-3 pb-1">{t('shell.recentActivity')}</p>
                  <ul className="max-h-48 overflow-y-auto pb-1.5">
                    {activities.slice(0, 5).map((act) => (
                      <li key={act.id}>
                        <button
                          type="button"
                          onClick={() => act.leadId && navigate(`/leads/${act.leadId}`)}
                          className="w-full text-left px-4 py-2 hover:bg-surface-muted"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-medium text-ink truncate">{act.organizationName}</span>
                            <span className="text-meta text-ink-tertiary shrink-0">{act.timestamp}</span>
                          </span>
                          <span className="block text-meta text-ink-secondary mt-0.5 truncate">{act.title}</span>
                        </button>
                      </li>
                    ))}
                    {activities.length === 0 && (
                      <li className="px-4 py-2 text-meta text-ink-tertiary">No recent activity logged.</li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Language */}
            <LanguageSelector variant="compact" />

            {/* Theme */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className={iconButton}
              aria-label={darkMode ? t('shell.lightTheme') : t('shell.darkTheme')}
              title={darkMode ? t('shell.lightTheme') : t('shell.darkTheme')}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Help */}
            <div className="relative hidden sm:block" ref={helpRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
                className={iconButton}
                aria-label={t('shell.help')}
                aria-expanded={openMenu === 'help'}
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              {openMenu === 'help' && (
                <div className="absolute right-0 mt-2 w-80 popover z-40 p-4 space-y-3">
                  <div>
                    <p className="card-title">{t('shell.guidedDemo')}</p>
                    <p className="text-label font-normal text-ink-secondary mt-1 leading-relaxed">{t('shell.guidedDemoBody')}</p>
                    <button
                      type="button"
                      onClick={() => navigate(leads[0] ? `/leads/${leads[0].id}` : '/leads')}
                      className="btn-teal w-full mt-2.5"
                    >
                      {t('shell.openLead')}
                    </button>
                  </div>
                  <div className="border-t border-line pt-3">
                    <p className="eyebrow flex items-center gap-1.5 mb-2">
                      <Keyboard className="w-3 h-3" /> {t('shell.shortcuts')}
                    </p>
                    <dl className="space-y-1.5 text-label font-normal">
                      {[
                        [t('shell.shortcutSearch'), 'Ctrl K'],
                        [t('shell.shortcutQuick'), '/'],
                        [t('shell.shortcutSidebar'), 'Ctrl \\'],
                        [t('shell.shortcutClose'), 'Esc'],
                      ].map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between">
                          <dt className="text-ink-secondary">{k}</dt>
                          <dd>
                            <kbd className="font-mono text-[10px] px-1.5 py-0.5 bg-surface-subtle border border-line rounded text-ink">{v}</kbd>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="relative ml-1" ref={profileRef}>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
                className="flex items-center gap-2 p-0.5 rounded-full hover:ring-2 hover:ring-line transition-shadow"
                aria-label={t('shell.account', { name: persona.name })}
                aria-expanded={openMenu === 'profile'}
              >
                <span className="w-7 h-7 rounded-full bg-navy-900 text-teal-200 font-semibold text-[11px] flex items-center justify-center">
                  {initials(persona.name)}
                </span>
              </button>
              {openMenu === 'profile' && (
                <div className="absolute right-0 mt-2 w-64 popover z-40 p-1.5">
                  <div className="px-2.5 py-2">
                    <p className="text-[13px] font-semibold text-ink">{persona.name}</p>
                    <p className="text-meta text-ink-secondary">{persona.subtitle}</p>
                    <span className="badge-teal mt-2">{t(`roles.${currentRole}`)}</span>
                  </div>
                  <div className="sm:hidden px-2.5 pb-2">
                    <label htmlFor="demo-role-switcher-mobile" className="field-label">{t('shell.role')}</label>
                    <select
                      id="demo-role-switcher-mobile"
                      value={currentRole}
                      onChange={(e) => setCurrentRole(e.target.value as UserRole)}
                      className="input-field"
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>{t(`roles.${role}`)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="my-1 border-t border-line" />
                  <button type="button" onClick={() => navigate('/administration')} className="menu-item">
                    <Settings className="w-3.5 h-3.5" /> {t('nav.administration')}
                  </button>
                  <button type="button" onClick={() => { closeMenu(); resetDemoState(); }} className="menu-item">
                    <RotateCcw className="w-3.5 h-3.5" /> {t('shell.resetDemo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      void logout().then(() => navigate('/'));
                    }}
                    className="menu-item text-rose-600 dark:text-rose-400"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-[1600px] mx-auto page-container py-6 xl:py-7 focus:outline-none">
          <motion.div
            // Re-mount the page when the language changes so every string (including tx() values) refreshes.
            key={`${location.pathname}:${i18n.language}`}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPaletteModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastContainer />
    </div>
  );
};
