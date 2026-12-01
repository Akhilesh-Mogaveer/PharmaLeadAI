import React, { useEffect, useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Loader2,
  Lock,
  Mail,
  User,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { UserRole } from '@/types';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import { ENABLE_DEMO_SESSION, extractApiErrorMessage } from '@/services/apiClient';

interface EnterpriseLoginModalProps {
  open: boolean;
  onClose: () => void;
  redirectTo?: string;
}

const DEMO_PERSONAS: { role: UserRole; name: string; icon: React.ElementType }[] = [
  { role: 'Sales Manager', name: 'Meenakshi Iyer', icon: Briefcase },
  { role: 'Sales Representative', name: 'Ananya Rao', icon: UserCheck },
  { role: 'Business Development Manager', name: 'Vikram Malhotra', icon: Building2 },
  { role: 'Administrator', name: 'Rohan Deshpande', icon: UserCog },
];

const REGISTER_ROLES: UserRole[] = [
  'Sales Representative',
  'Sales Manager',
  'Business Development Manager',
  'Administrator',
];

export const EnterpriseLoginModal: React.FC<EnterpriseLoginModalProps> = ({
  open,
  onClose,
  redirectTo = '/overview',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { login, register, loginDemoRole, sessionExpiredMessage } = usePharmaLead();
  const titleId = useId();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleName, setRoleName] = useState<UserRole>('Sales Manager');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const targetDestination = () => {
    const params = new URLSearchParams(location.search);
    const redirectParam = params.get('redirect');
    return redirectParam && redirectParam.startsWith('/') ? redirectParam : redirectTo;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    if (mode === 'register' && (!fullName.trim() || password.length < 8)) {
      setErrorMsg('Full name is required and password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          role_name: roleName,
        });
      }
      onClose();
      navigate(targetDestination(), { replace: true });
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Authentication failed. Check credentials and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoRole = async (role: UserRole) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const ok = await loginDemoRole(role);
      if (ok) {
        onClose();
        navigate(targetDestination(), { replace: true });
      } else {
        setErrorMsg('Unable to start backend demo session. Ensure FastAPI server is running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-navy-950/60" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-xl popover p-6 my-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <PharmaLeadLogo variant="horizontal" height={26} />
            <h2 id={titleId} className="section-title mt-4">
              {mode === 'login' ? t('login.title') : 'Create PharmaLead Account'}
            </h2>
            <p className="text-body text-ink-secondary mt-1">
              Authenticate via FastAPI JWT (`/api/v1/auth`). Backend enforces role permissions on every request.
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-1.5 -mt-1" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {(sessionExpiredMessage || errorMsg) && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg || sessionExpiredMessage}</span>
          </div>
        )}

        {/* Auth Mode Switcher */}
        <div className="mt-4 flex gap-1 rounded-lg bg-surface-subtle p-1 border border-line text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`flex-1 py-1.5 rounded-md transition-colors ${
              mode === 'register' ? 'bg-surface text-ink shadow-sm' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Register User
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="field-label" htmlFor="auth-fullname">Full Name</label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-ink-tertiary absolute left-2.5 top-2.5" />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. / Manager Name"
                    className="input-field pl-8"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="auth-role">Role</label>
                <select
                  id="auth-role"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value as UserRole)}
                  className="input-field"
                >
                  {REGISTER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="auth-email">Work Email</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-ink-tertiary absolute left-2.5 top-2.5" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.in"
                className="input-field pl-8"
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="auth-password">Password</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-ink-tertiary absolute left-2.5 top-2.5" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'register' ? 8 : 4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="input-field pl-8"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-teal w-full justify-center py-2"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {mode === 'login' ? 'Sign In to Workspace' : 'Register & Sign In'}
          </button>
        </form>

        {ENABLE_DEMO_SESSION && (
          <div className="mt-5 pt-4 border-t border-line">
            <p className="eyebrow mb-2 text-amber-600 dark:text-amber-400">
              Non-Production Quick-Login (Development / Demo Only)
            </p>
            <ul className="divide-y divide-line border border-line rounded-lg overflow-hidden">
              {DEMO_PERSONAS.map((p) => {
                const Icon = p.icon;
                return (
                  <li key={p.role}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoRole(p.role)}
                      className="group w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-surface-muted focus-visible:bg-surface-muted transition-colors disabled:opacity-60"
                    >
                      <span className="w-8 h-8 rounded-md bg-surface-subtle border border-line flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-ink-secondary" aria-hidden />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-[12.5px] font-semibold text-ink">{t(`roles.${p.role}`)}</span>
                          <span className="text-meta text-ink-tertiary">{p.name} · Demo</span>
                        </span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-ink-tertiary group-hover:text-intel-600 shrink-0" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <p className="mt-4 flex items-center gap-1.5 text-meta text-ink-secondary">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden />
          {t('login.securityNote')}
        </p>
      </div>
    </div>
  );
};
