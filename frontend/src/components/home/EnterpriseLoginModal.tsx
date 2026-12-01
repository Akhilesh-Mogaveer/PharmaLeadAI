import React, { useEffect, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Briefcase, Building2, Lock, UserCheck, UserCog, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { UserRole } from '@/types';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface EnterpriseLoginModalProps {
  open: boolean;
  onClose: () => void;
}

/** Demo personas — sample people, not real accounts. Authorization is enforced by the backend. */
const PERSONAS: { role: UserRole; name: string; icon: React.ElementType }[] = [
  { role: 'Sales Manager', name: 'Meenakshi Iyer', icon: Briefcase },
  { role: 'Sales Representative', name: 'Ananya Rao', icon: UserCheck },
  { role: 'Business Development Manager', name: 'Vikram Malhotra', icon: Building2 },
  { role: 'Administrator', name: 'Rohan Deshpande', icon: UserCog },
];

export const EnterpriseLoginModal: React.FC<EnterpriseLoginModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { setCurrentRole } = usePharmaLead();
  const titleId = useId();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const choose = (role: UserRole) => {
    setCurrentRole(role);
    onClose();
    navigate('/overview');
  };

  return (
    <AnimatePresence>
    {open && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        className="absolute inset-0 bg-navy-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-xl popover p-6 my-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <PharmaLeadLogo variant="horizontal" height={26} />
            <h2 id={titleId} className="section-title mt-4">{t('login.title')}</h2>
            <p className="text-body text-ink-secondary mt-1">{t('login.subtitle')}</p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-1.5 -mt-1" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="mt-5 divide-y divide-line border border-line rounded-lg overflow-hidden">
          {PERSONAS.map((p, i) => {
            const Icon = p.icon;
            return (
              <motion.li
                key={p.role}
                initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.12 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              >
                <button
                  type="button"
                  onClick={() => choose(p.role)}
                  className="group w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted focus-visible:bg-surface-muted transition-colors"
                >
                  <span className="w-9 h-9 rounded-md bg-surface-subtle border border-line flex items-center justify-center shrink-0 transition-colors group-hover:bg-intel-50 group-hover:border-intel-500/40">
                    <Icon className="w-4 h-4 text-ink-secondary transition-colors group-hover:text-intel-600" aria-hidden />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[13px] font-semibold text-ink">{t(`roles.${p.role}`)}</span>
                      <span className="text-meta text-ink-tertiary">{p.name}</span>
                    </span>
                    <span className="block text-meta text-ink-secondary mt-0.5">{t(`login.desc.${p.role}`)}</span>
                  </span>
                  <span className="sr-only">{t('login.open')}</span>
                  <ArrowRight className="w-4 h-4 text-ink-tertiary group-hover:text-intel-600 transition-all motion-safe:group-hover:translate-x-1 shrink-0" aria-hidden />
                </button>
              </motion.li>
            );
          })}
        </ul>

        <p className="mt-4 flex items-center gap-1.5 text-meta text-ink-secondary">
          <Lock className="w-3.5 h-3.5" aria-hidden />
          {t('login.securityNote')}
        </p>
      </motion.div>
    </div>
    )}
    </AnimatePresence>
  );
};
