import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  X,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  Radio,
  Users,
  Network,
  Cpu,
  Building2,
  FileText,
  Lock,
  Moon,
  Sun,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Send,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { MagneticButton } from '@/components/ui/reactbits/MagneticButton';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';

interface EnterpriseNavbarProps {
  onOpenLogin: () => void;
}

export const EnterpriseNavbar: React.FC<EnterpriseNavbarProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();
  const { darkMode, toggleDarkMode } = usePharmaLead();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const closeDropdowns = () => setActiveDropdown(null);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-white/95 dark:bg-navy-950/95 backdrop-blur-md shadow-md border-b border-slate-200/80 dark:border-slate-800 py-3'
          : 'bg-white dark:bg-navy-950 border-b border-slate-200/60 dark:border-slate-850 py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Brand Logo & Mark - Official PharmaLead AI Orbit Logo */}
          <Link
            to="/"
            onClick={closeDropdowns}
            className="flex items-center focus:outline-none group transition-opacity hover:opacity-95"
            aria-label="PharmaLead AI — Pharmaceutical Sales Intelligence"
          >
            <PharmaLeadLogo variant="horizontal" className="h-8 sm:h-9" />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            {/* Products Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('products')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                className={`flex items-center gap-1 px-3 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors ${
                  activeDropdown === 'products' ? 'text-teal-600 dark:text-teal-400' : ''
                }`}
              >
                Products <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {activeDropdown === 'products' && (
                <div className="absolute top-full left-0 w-80 p-3 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-150 space-y-1">
                  <Link
                    to="/leads/LEAD-1001/evidence"
                    className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Network className="w-4 h-4 text-teal-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">Evidence Graph</p>
                      <p className="text-[11px] text-slate-500 font-normal">
                        Entity relationships and multi-signal provenance.
                      </p>
                    </div>
                  </Link>
                  <Link
                    to="/intent-radar"
                    className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Radio className="w-4 h-4 text-indigo-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">Buying Intent Radar</p>
                      <p className="text-[11px] text-slate-500 font-normal">
                        Real-time procurement tenders & expansion surveillance.
                      </p>
                    </div>
                  </Link>
                  <Link
                    to="/opportunities?oppId=OPP-301&tab=committee"
                    className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Users className="w-4 h-4 text-blue-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">Buying Committee Intelligence</p>
                      <p className="text-[11px] text-slate-500 font-normal">
                        Stakeholder influence mapping and coverage gaps.
                      </p>
                    </div>
                  </Link>
                  <Link
                    to="/compliance?tab=studio"
                    className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">Communication Compliance Guard</p>
                      <p className="text-[11px] text-slate-500 font-normal">
                        Pre-flight UCPMP 2024 & CDSCO promotional claim gate.
                      </p>
                    </div>
                  </Link>
                </div>
              )}
            </div>

            {/* Solutions Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('solutions')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                className={`flex items-center gap-1 px-3 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors ${
                  activeDropdown === 'solutions' ? 'text-teal-600 dark:text-teal-400' : ''
                }`}
              >
                Solutions <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {activeDropdown === 'solutions' && (
                <div className="absolute top-full left-0 w-72 p-3 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-150 space-y-1">
                  <div className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => navigate('/overview')}>
                    <p className="font-bold text-slate-900 dark:text-white">Pharmaceutical Manufacturers</p>
                    <p className="text-[11px] text-slate-500 font-normal">Formulary onboarding & specialist territory matching.</p>
                  </div>
                  <div className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => navigate('/intent-radar')}>
                    <p className="font-bold text-slate-900 dark:text-white">Medical Device & IVD Suppliers</p>
                    <p className="text-[11px] text-slate-500 font-normal">Diagnostic capital equipment & reagent rental pipeline.</p>
                  </div>
                  <div className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => navigate('/territories')}>
                    <p className="font-bold text-slate-900 dark:text-white">Hospital Chains & Key Accounts</p>
                    <p className="text-[11px] text-slate-500 font-normal">Multi-location institutional contracts and governance.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Intelligence Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('intelligence')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                className={`flex items-center gap-1 px-3 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors ${
                  activeDropdown === 'intelligence' ? 'text-teal-600 dark:text-teal-400' : ''
                }`}
              >
                Intelligence <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {activeDropdown === 'intelligence' && (
                <div className="absolute top-full left-0 w-72 p-3 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-150 space-y-1">
                  <div className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => navigate('/leads')}>
                    <p className="font-bold text-slate-900 dark:text-white">Predictive Lead Prioritization</p>
                    <p className="text-[11px] text-slate-500 font-normal">Explainable 0-100 institutional readiness scoring.</p>
                  </div>
                  <div className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => navigate('/copilot')}>
                    <p className="font-bold text-slate-900 dark:text-white">Grounded Clinical Briefs</p>
                    <p className="text-[11px] text-slate-500 font-normal">Pre-call doctor dossiers from verified hospital data.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Standard Links */}
            <a href="#challenges" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Challenges
            </a>
            <a href="#platform-explorer" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Platform
            </a>
            <a href="#lifecycle" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Lifecycle
            </a>
            <a href="#solutions" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Industries
            </a>
            <a href="#benefits" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Impact
            </a>
            <a href="#resources" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              Resources
            </a>
            <a href="#faq" className="px-2.5 py-2 rounded-md hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              FAQ
            </a>
          </nav>

          {/* Right Action Bar */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Theme Toggle */}
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Toggle Dark Mode"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Request Demo link */}
            <a
              href="#demo"
              className="hidden md:inline-flex items-center px-3 py-1.5 rounded-md font-semibold text-xs text-slate-700 dark:text-slate-200 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Request Demo
            </a>

            {/* Login Button */}
            <button
              onClick={onOpenLogin}
              className="px-3 py-1.5 rounded-md font-semibold text-xs text-slate-700 dark:text-slate-200 hover:text-navy-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Login
            </button>

            {/* Primary Get Started CTA with Magnetic Effect */}
            <MagneticButton strength={0.25}>
              <button
                onClick={() => navigate('/overview')}
                className="btn-primary text-xs py-2 px-3.5 sm:px-4 font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                title="Launch PharmaLead AI"
              >
                <span className="hidden sm:inline">Launch PharmaLead AI</span>
                <span className="sm:hidden">Launch AI</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </MagneticButton>

            {/* Mobile Menu Hamburger */}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 space-y-3 animate-in slide-in-from-top duration-200 text-xs">
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <PharmaLeadLogo variant="horizontal" className="h-7 w-auto" />
            <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400 font-bold">MENU</span>
          </div>
          <div className="space-y-1 pb-3 border-b border-slate-100 dark:border-slate-800">
            <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Intelligence Modules</p>
            <Link to="/leads/LEAD-1001/evidence" className="block py-1.5 font-semibold text-slate-700 dark:text-slate-200">
              Evidence Graph
            </Link>
            <Link to="/intent-radar" className="block py-1.5 font-semibold text-slate-700 dark:text-slate-200">
              Buying Intent Radar
            </Link>
            <Link to="/opportunities?oppId=OPP-301&tab=committee" className="block py-1.5 font-semibold text-slate-700 dark:text-slate-200">
              Buying Committee Intelligence
            </Link>
            <Link to="/compliance?tab=studio" className="block py-1.5 font-semibold text-slate-700 dark:text-slate-200">
              Communication Compliance Guard
            </Link>
          </div>

          <div className="space-y-2 pt-2">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLogin();
              }}
              className="w-full btn-secondary text-xs py-2"
            >
              Enterprise Login / Persona SSO
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/overview');
              }}
              className="w-full btn-primary text-xs py-2"
            >
              Launch PharmaLead AI
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
