import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Menu, Moon, Network, Radar, ShieldCheck, Sun, Users, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { cn } from '@/utils/formatters';

interface EnterpriseNavbarProps {
  onOpenLogin: () => void;
}

type MenuKey = 'products' | 'solutions' | 'intelligence';
interface MenuItem {
  label: string;
  desc: string;
  to: string;
  icon?: React.ElementType;
}

export const EnterpriseNavbar: React.FC<EnterpriseNavbarProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { darkMode, toggleDarkMode } = usePharmaLead();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenMenu(null);
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('scroll', onScroll);
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const menus: Record<MenuKey, MenuItem[]> = {
    products: [
      { label: t('home.nav.evidence'), desc: t('home.nav.evidenceDesc'), to: '/leads/LEAD-1001/evidence', icon: Network },
      { label: t('home.nav.intent'), desc: t('home.nav.intentDesc'), to: '/intent-radar', icon: Radar },
      { label: t('home.nav.committee'), desc: t('home.nav.committeeDesc'), to: '/opportunities?oppId=OPP-301&tab=committee', icon: Users },
      { label: t('home.nav.compliance'), desc: t('home.nav.complianceDesc'), to: '/compliance?tab=studio', icon: ShieldCheck },
    ],
    solutions: [
      { label: t('home.nav.manufacturers'), desc: t('home.nav.manufacturersDesc'), to: '/overview' },
      { label: t('home.nav.devices'), desc: t('home.nav.devicesDesc'), to: '/intent-radar' },
      { label: t('home.nav.chains'), desc: t('home.nav.chainsDesc'), to: '/territories' },
    ],
    intelligence: [
      { label: t('home.nav.scoring'), desc: t('home.nav.scoringDesc'), to: '/leads' },
      { label: t('home.nav.briefs'), desc: t('home.nav.briefsDesc'), to: '/copilot' },
    ],
  };
  const menuKeys: MenuKey[] = ['products', 'solutions', 'intelligence'];

  return (
    <header
      ref={navRef}
      className={cn(
        'anim-slide-down fixed top-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-b transition-colors',
        scrolled ? 'border-line' : 'border-transparent'
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center rounded-md" aria-label="PharmaLead AI">
          <PharmaLeadLogo variant="horizontal" height={30} />
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label={t('nav.main')}>
          {menuKeys.map((key) => (
            <div
              key={key}
              className="relative"
              onMouseEnter={() => setOpenMenu(key)}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === key ? null : key))}
                aria-expanded={openMenu === key}
                className={cn(
                  'inline-flex items-center gap-1 h-9 px-3 rounded-md text-[13px] font-medium transition-colors',
                  openMenu === key ? 'text-ink bg-surface-subtle' : 'text-ink-secondary hover:text-ink'
                )}
              >
                {t(`home.nav.${key}`)}
                <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', openMenu === key && 'rotate-180')} aria-hidden />
              </button>
              {openMenu === key && (
                <div className="absolute left-0 top-full pt-2 w-80">
                  <ul className="popover p-1.5">
                    {menus[key].map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to + item.label}>
                          <Link
                            to={item.to}
                            onClick={() => setOpenMenu(null)}
                            className="flex items-start gap-2.5 px-2.5 py-2 rounded-md hover:bg-surface-subtle"
                          >
                            {Icon && <Icon className="w-4 h-4 mt-0.5 text-intel-600 shrink-0" aria-hidden />}
                            <span>
                              <span className="block text-[13px] font-medium text-ink">{item.label}</span>
                              <span className="block text-meta text-ink-secondary">{item.desc}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <LanguageSelector variant="compact" />
          <button
            type="button"
            onClick={toggleDarkMode}
            className="icon-btn"
            aria-label={t('home.nav.theme')}
            title={t('home.nav.theme')}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button type="button" onClick={onOpenLogin} className="btn-ghost hidden sm:inline-flex">
            {t('home.nav.login')}
          </button>
          <button type="button" onClick={() => navigate('/overview')} className="btn-primary">
            <span className="hidden sm:inline">{t('home.nav.launch')}</span>
            <span className="sm:hidden">{t('home.nav.launchShort')}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="icon-btn lg:hidden"
            aria-expanded={mobileOpen}
            aria-label={t('home.nav.menu')}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-line bg-surface px-4 py-3 space-y-3 max-h-[calc(100vh-4rem)] overflow-y-auto">
          {menuKeys.map((key) => (
            <div key={key}>
              <p className="eyebrow mb-1">{t(`home.nav.${key}`)}</p>
              <ul>
                {menus[key].map((item) => (
                  <li key={item.to + item.label}>
                    <Link to={item.to} className="block py-1.5 text-[13px] font-medium text-ink" onClick={() => setMobileOpen(false)}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="grid grid-cols-1 gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenLogin();
              }}
              className="btn-secondary w-full"
            >
              {t('home.nav.login')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
