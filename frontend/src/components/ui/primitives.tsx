import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, FlaskConical, Inbox, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/formatters';

/* ==========================================================================
   PharmaLead AI — UI primitives
   Small, composable building blocks shared by every workspace module.
   Visual styling lives in src/styles/index.css (component layer) so that
   legacy markup using the same class names stays consistent.
   ========================================================================== */

/* ---------- Page header ---------- */
export const PageHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, eyebrow, meta, actions, className }) => (
  <header className={cn('flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between', className)}>
    <div className="min-w-0">
      {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="page-title">{title}</h1>
        {meta}
      </div>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </header>
);

/* ---------- Card ---------- */
export const Card: React.FC<
  React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'div' | 'article'; padded?: boolean }
> = ({ as: Tag = 'section', padded = false, className, children, ...rest }) => (
  <Tag className={cn('enterprise-card', padded && 'p-5', className)} {...rest}>
    {children}
  </Tag>
);

export const CardHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ElementType;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, description, icon: Icon, action, className }) => (
  <div className={cn('card-header', className)}>
    <div className="min-w-0">
      <h2 className="card-title flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />}
        <span className="truncate">{title}</span>
      </h2>
      {description && <p className="meta-text mt-0.5">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const CardLink: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="link-action">
    {children}
    <ArrowRight className="w-3 h-3" aria-hidden />
  </button>
);

/* ---------- KPI tile ---------- */
export type TrendDirection = 'up' | 'down' | 'flat';

export const KpiTile: React.FC<{
  label: string;
  value: React.ReactNode;
  context?: React.ReactNode;
  tone?: 'default' | 'attention' | 'positive';
  trend?: { direction: TrendDirection; label: string };
  icon?: React.ElementType;
  onClick?: () => void;
  className?: string;
}> = ({ label, value, context, tone = 'default', trend, icon: Icon, onClick, className }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col text-left px-4 py-3.5 min-w-0 bg-surface [overflow-wrap:anywhere]',
        onClick && 'hover:bg-surface-muted transition-colors focus-visible:z-10',
        className
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-label text-ink-secondary min-w-0">
          {Icon && <Icon className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />}
          {label}
        </span>
        {onClick && (
          <ArrowUpRight
            className="w-3.5 h-3.5 text-ink-tertiary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity shrink-0"
            aria-hidden
          />
        )}
      </span>
      <span className="metric-value mt-2">{value}</span>
      <span className="mt-1.5 flex items-start gap-1.5 min-w-0">
        {trend && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-meta font-semibold shrink-0',
              trend.direction === 'up' && 'text-emerald-600 dark:text-emerald-400',
              trend.direction === 'down' && 'text-danger-ink dark:text-rose-300',
              trend.direction === 'flat' && 'text-ink-secondary'
            )}
          >
            {trend.direction === 'up' && <ArrowUpRight className="w-3 h-3" aria-hidden />}
            {trend.direction === 'down' && <ArrowDownRight className="w-3 h-3" aria-hidden />}
            {trend.label}
          </span>
        )}
        {context && (
          <span
            className={cn(
              'text-meta leading-snug',
              tone === 'attention' ? 'text-warning-ink dark:text-amber-300 font-medium' : 'text-ink-secondary',
              tone === 'positive' && 'text-emerald-700 dark:text-emerald-300'
            )}
          >
            {context}
          </span>
        )}
      </span>
    </Tag>
  );
};

/** A single bordered strip of KPI tiles separated by hairlines (avoids a wall of oversized cards). */
export const KpiStrip: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div
    className={cn(
      'enterprise-card overflow-hidden grid gap-px bg-line',
      'grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
      className
    )}
  >
    {children}
  </div>
);

/* ---------- Segmented control ---------- */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('segmented', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          data-active={value === o.value}
          onClick={() => onChange(o.value)}
          className="segmented-item"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- States ---------- */
export const EmptyState: React.FC<{
  title: string;
  description?: React.ReactNode;
  icon?: React.ElementType;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}> = ({ title, description, icon: Icon = Inbox, action, compact, className }) => (
  <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-6 px-4' : 'py-12 px-6', className)}>
    <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-subtle border border-line text-ink-tertiary">
      <Icon className="w-4 h-4" aria-hidden />
    </span>
    <p className="mt-3 text-[13px] font-medium text-ink">{title}</p>
    {description && <p className="mt-1 text-label font-normal text-ink-secondary max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ title?: string; description?: React.ReactNode; onRetry?: () => void }> = ({
  title,
  description,
  onRetry,
}) => {
  const { t } = useTranslation();
  return (
  <div role="alert" className="flex flex-col items-center justify-center text-center py-10 px-6">
    <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-danger-soft text-danger-ink border border-rose-200/80">
      <AlertTriangle className="w-4 h-4" aria-hidden />
    </span>
    <p className="mt-3 text-[13px] font-medium text-ink">{title ?? t('common.errorTitle')}</p>
    <p className="mt-1 text-label font-normal text-ink-secondary max-w-sm">{description ?? t('common.errorBody')}</p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="btn-secondary btn-sm mt-4">
        {t('common.retry')}
      </button>
    )}
  </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden className={cn('skeleton block h-4', className)} />
);

export const PageSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
  <div className="space-y-6" aria-busy="true" aria-live="polite">
    <span className="sr-only">{t('common.loading')}</span>
    <div className="space-y-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-7 w-72" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-24" />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <Skeleton className="h-72 lg:col-span-7" />
      <Skeleton className="h-72 lg:col-span-5" />
    </div>
  </div>
  );
};

/* ---------- Data provenance labelling ---------- */
/** Honest labelling for seeded / rule-based content. Never implies live or validated-ML data. */
export const DataSourceNote: React.FC<{
  kind?: 'synthetic' | 'rule-based' | 'illustrative';
  children?: React.ReactNode;
  className?: string;
}> = ({ kind = 'synthetic', children, className }) => {
  const { t } = useTranslation();
  const label =
    kind === 'synthetic' ? t('common.syntheticData') : kind === 'rule-based' ? t('common.ruleBased') : t('common.illustrative');
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-meta text-ink-secondary', className)}>
      <FlaskConical className="w-3 h-3 text-ink-tertiary shrink-0" aria-hidden />
      <span>
        {label}
        {children ? <> · {children}</> : null}
      </span>
    </span>
  );
};

/* ---------- Progress bar ---------- */
export const ProgressBar: React.FC<{
  value: number;
  max?: number;
  tone?: 'teal' | 'ai' | 'navy' | 'warning' | 'danger' | 'success';
  className?: string;
  label?: string;
}> = ({ value, max = 100, tone = 'teal', className, label }) => {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const toneCls = {
    teal: 'bg-intel-500',
    ai: 'bg-ai-500',
    navy: 'bg-navy-900 dark:bg-slate-300',
    warning: 'bg-warning',
    danger: 'bg-danger',
    success: 'bg-success',
  }[tone];
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
      className={cn('h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', toneCls)} style={{ width: `${pct}%` }} />
    </div>
  );
};

/* ---------- Drawer ---------- */
export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  width?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, width = 'max-w-xl', footer, children }) => {
  const reduce = useReducedMotion();
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            className="absolute inset-0 bg-navy-950/40 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { x: 32, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 32, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn('relative h-full w-full bg-surface border-l border-line shadow-elevated flex flex-col focus:outline-none', width)}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
              <div className="min-w-0">
                <h2 id={titleId} className="section-title truncate">{title}</h2>
                {subtitle && <p className="meta-text mt-0.5">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} className="icon-btn -mr-1.5" aria-label={t('common.closePanel')}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{children}</div>
            {footer && <div className="px-5 py-3 border-t border-line bg-surface-muted">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
