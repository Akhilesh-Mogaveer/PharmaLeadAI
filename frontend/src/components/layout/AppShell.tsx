import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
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
  ShieldAlert,
  Settings,
  Radio,
  ChevronLeft,
  ChevronRight,
  Search,
  Bell,
  HelpCircle,
  Menu,
  X,
  RotateCcw,
  Sun,
  Moon,
  Building2,
  UserCog,
  ExternalLink,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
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

const rolePersonaMeta: Record<UserRole, { name: string; subtitle: string; badgeColor: string }> = {
  Administrator: {
    name: 'Rohan Deshpande',
    subtitle: 'Enterprise Platform Admin',
    badgeColor: 'bg-slate-800 text-slate-200 border-slate-700',
  },
  'Sales Manager': {
    name: 'Meenakshi Iyer',
    subtitle: 'Regional Sales Manager — South & West',
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-800',
  },
  'Sales Representative': {
    name: 'Ananya Rao',
    subtitle: 'Key Account Specialist — Oncology (BLR)',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800',
  },
  'Business Development Manager': {
    name: 'Vikram Malhotra',
    subtitle: 'Institutional & Distributor Partnerships',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800',
  },
};

export const AppShell: React.FC = () => {
  const {
    currentRole,
    setCurrentRole,
    darkMode,
    toggleDarkMode,
    resetDemoState,
    leads,
    duplicates,
    tasks,
    flaggedDrafts,
    activities,
  } = usePharmaLead();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setHelpOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unassignedCount = leads.filter((l) => !l.assignedRepId && l.status === 'Qualified').length;
  const pendingDupCount = duplicates.filter((d) => d.status === 'Pending Review').length;
  const overdueTaskCount = tasks.filter((t) => t.status === 'Overdue').length;
  const pendingComplianceCount = flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length;

  const navItems = [
    { label: 'Overview', path: '/overview', icon: LayoutDashboard, roles: ROLES },
    { label: 'Lead Intelligence', path: '/leads', icon: Database, badge: leads.length, roles: ROLES },
    {
      label: 'Buying Intent Radar',
      path: '/intent-radar',
      icon: Radio,
      badge: 6,
      badgeTone: 'teal',
      roles: ROLES,
    },
    { label: 'Capture & Import', path: '/capture', icon: FileUp, roles: ROLES },
    {
      label: 'Duplicate Resolution',
      path: '/duplicates',
      icon: GitMerge,
      badge: pendingDupCount || undefined,
      badgeTone: 'amber',
      roles: ['Administrator', 'Sales Manager', 'Business Development Manager'] as UserRole[],
    },
    {
      label: 'Assignment Center',
      path: '/assignment',
      icon: UserCheck,
      badge: unassignedCount || undefined,
      badgeTone: 'teal',
      roles: ['Administrator', 'Sales Manager', 'Business Development Manager'] as UserRole[],
    },
    { label: 'Territory Management', path: '/territories', icon: MapPin, roles: ROLES },
    { label: 'Opportunity Pipeline', path: '/opportunities', icon: Kanban, roles: ROLES },
    { label: 'AI Sales Copilot', path: '/copilot', icon: Sparkles, badgeTone: 'indigo', roles: ROLES },
    {
      label: 'Tasks & Follow-ups',
      path: '/tasks',
      icon: CheckSquare,
      badge: overdueTaskCount || undefined,
      badgeTone: 'rose',
      roles: ROLES,
    },
    { label: 'Analytics', path: '/analytics', icon: BarChart3, roles: ROLES },
    {
      label: 'Compliance Center',
      path: '/compliance',
      icon: ShieldAlert,
      badge: pendingComplianceCount || undefined,
      badgeTone: 'amber',
      roles: ROLES,
    },
    {
      label: 'Administration',
      path: '/administration',
      icon: Settings,
      roles: ['Administrator', 'Sales Manager'] as UserRole[],
    },
  ];

  const persona = rolePersonaMeta[currentRole];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200 select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          onClick={() => navigate('/overview')}
          className="flex items-center text-left focus:outline-none transition-opacity hover:opacity-95"
          aria-label="PharmaLead AI Home"
        >
          {collapsed && !isMobile ? (
            <PharmaLeadLogo variant="mark" theme="dark" className="h-8 w-auto mx-auto" />
          ) : (
            <PharmaLeadLogo variant="horizontal" theme="dark" className="h-8 w-auto" />
          )}
        </button>

        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-md transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Role Context Pill in Sidebar */}
      {(!collapsed || isMobile) && (
        <div className="px-3 pt-3 pb-1">
          <div className="px-3 py-2 rounded-md bg-navy-850 border border-white/10">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Active Workspace</span>
              <span className="text-teal-400 font-mono">IN-COMMERCIAL</span>
            </div>
            <p className="text-xs font-medium text-white mt-0.5 truncate">
              India Life Sciences B2B
            </p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isRolePrimary = item.roles.includes(currentRole);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 px-2.5 py-2 rounded-md text-xs font-medium transition-all',
                  isActive
                    ? 'bg-teal-500/15 text-white border-l-2 border-teal-400 pl-[9px]'
                    : isRolePrimary
                    ? 'text-slate-300 hover:bg-white/5 hover:text-white'
                    : 'text-slate-400/75 hover:bg-white/5 hover:text-slate-200'
                )
              }
            >
              <Icon
                className={cn(
                  'w-4 h-4 shrink-0 transition-colors',
                  item.path === '/copilot' ? 'text-indigo-400' : 'text-slate-400 group-hover:text-teal-300'
                )}
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={cn(
                        'font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold',
                        item.badgeTone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300'
                          : item.badgeTone === 'rose'
                          ? 'bg-rose-500/20 text-rose-300'
                          : item.badgeTone === 'teal'
                          ? 'bg-teal-500/20 text-teal-300'
                          : 'bg-white/10 text-slate-300'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
              {collapsed && !isMobile && (
                <span className="pointer-events-none absolute left-full ml-2 px-2.5 py-1 rounded bg-navy-950 text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 shadow-lg border border-slate-700 z-50 transition-opacity">
                  {item.label}
                  {item.badge !== undefined ? ` (${item.badge})` : ''}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Central Demo Quick Shortcut */}
      <div className="p-3 border-t border-white/10 shrink-0">
        {!collapsed || isMobile ? (
          <button
            onClick={() => navigate('/leads/LEAD-1001')}
            className="w-full text-left p-2.5 rounded-md bg-gradient-to-r from-teal-950/90 to-navy-800 border border-teal-500/30 hover:border-teal-400/60 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-teal-300">
                Featured Demo Case
              </span>
              <span className="text-[10px] font-mono text-white bg-teal-600/40 px-1.5 rounded">
                92/100
              </span>
            </div>
            <p className="text-xs font-medium text-white mt-1 truncate">
              ABC Multispecialty Hospital
            </p>
            <p className="text-[11px] text-slate-400 truncate">Bengaluru • Oncology NGS</p>
          </button>
        ) : (
          <button
            onClick={() => navigate('/leads/LEAD-1001')}
            title="Open Featured Case: ABC Multispecialty Hospital"
            className="w-full flex items-center justify-center p-2 rounded-md bg-teal-500/15 text-teal-300 hover:bg-teal-500/25"
          >
            <Building2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] dark:bg-navy-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 68 : 248 }}
        transition={{ duration: 0.2, ease: 'easeInOut' }}
        className="hidden lg:block shrink-0 h-screen sticky top-0 z-30 shadow-sm"
      >
        {renderSidebarContent(false)}
      </motion.aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-navy-950/60"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative w-64 max-w-[80vw] h-full z-10"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search Trigger */}
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center justify-between gap-3 w-full max-w-md px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Search leads, hospitals, reps, or jump to module...</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-500 shrink-0">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Role Switcher for Demonstration */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1">
              <UserCog className="w-3.5 h-3.5 text-teal-600 hidden sm:block shrink-0" />
              <label htmlFor="demo-role-switcher" className="sr-only">
                Demonstration Role Switcher
              </label>
              <select
                id="demo-role-switcher"
                value={currentRole}
                onChange={(e) => setCurrentRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer pr-1"
                title="Switch active user role (Frontend role simulation)"
              >
                {ROLES.map((role) => (
                  <option key={role} value={role} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    Role: {role}
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Switcher */}
            <button
              onClick={toggleDarkMode}
              className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
              aria-label="Toggle color theme"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Reset Demo State */}
            <button
              onClick={resetDemoState}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700"
              title="Reset local demonstration state to baseline seeded records"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            {/* Public Website Bridge */}
            <NavLink
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-slate-800 rounded-md border border-teal-200 dark:border-teal-800/80 transition-colors"
              title="Return to Public Enterprise Website"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public Website</span>
            </NavLink>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setHelpOpen(false);
                }}
                className="relative p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {(unassignedCount + pendingComplianceCount > 0) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-teal-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-elevated z-40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Commercial Activity & Alerts
                    </span>
                    <span className="text-[11px] font-mono text-teal-600">
                      {unassignedCount} pending assign
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {activities.slice(0, 6).map((act) => (
                      <button
                        key={act.id}
                        onClick={() => {
                          setNotifOpen(false);
                          if (act.leadId) navigate(`/leads/${act.leadId}`);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {act.organizationName}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">{act.timestamp}</span>
                        </div>
                        <p className="text-xs text-teal-700 dark:text-teal-400 font-medium mt-0.5">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{act.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Help Popover */}
            <div className="relative hidden sm:block">
              <button
                onClick={() => {
                  setHelpOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                aria-label="Platform Guide"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              {helpOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-elevated p-4 z-40 space-y-2.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    PharmaLead AI — Walkthrough Guide
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    Follow the end-to-end B2B scenario for{' '}
                    <strong className="text-slate-900 dark:text-white">ABC Multispecialty Hospital (LEAD-1001)</strong>{' '}
                    across Explainable Scoring, Duplicate Resolution (91% match), Smart Assignment, Opportunity Kanban, and grounded AI Sales Copilot.
                  </p>
                  <div className="pt-1 flex flex-col gap-1.5">
                    <button
                      onClick={() => navigate('/leads/LEAD-1001')}
                      className="btn-teal w-full text-xs py-1.5"
                    >
                      Inspect LEAD-1001 Explainable Score
                    </button>
                    <button
                      onClick={() => navigate('/duplicates')}
                      className="btn-secondary w-full text-xs py-1.5"
                    >
                      Review ABC Hospital Duplicate Pair
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="hidden xl:flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-navy-900 text-teal-300 font-semibold text-xs flex items-center justify-center">
                {persona.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">{persona.name}</p>
                <p className="text-[11px] text-slate-500 max-w-[165px] truncate">{persona.subtitle}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main
          className={`flex-1 w-full ${
            location.pathname === '/overview' || location.pathname === '/app'
              ? 'p-0 max-w-none'
              : 'p-4 sm:p-6 max-w-[1600px] mx-auto'
          }`}
        >
          <Outlet />
        </main>
      </div>

      <CommandPaletteModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastContainer />
    </div>
  );
};
