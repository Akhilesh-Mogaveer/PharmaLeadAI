import React, { useId, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Kanban,
  Layers,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { CountUp } from '@/components/effects/CountUp';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { cn, formatINR } from '@/utils/formatters';
import { OpportunityStage, TherapeuticArea } from '@/types';

/** The application's existing opportunity workflow, in order. */
const OPEN_STAGES: OpportunityStage[] = ['New', 'Qualified', 'Assigned', 'Contacted', 'Meeting Scheduled', 'Negotiation'];
const AREAS: TherapeuticArea[] = ['Oncology', 'Diagnostics', 'Cardiology', 'Vaccines', 'Neurology'];
const QUALIFIED_THRESHOLD = 65;
const STALL_DAYS = 14;

/* ---------------- Mini visuals (each one draws a real distribution, never a made-up trend) ---------------- */

const MiniBars: React.FC<{ values: number[]; tone: 'teal' | 'violet'; title: string }> = ({ values, tone, title }) => {
  const max = Math.max(1, ...values);
  return (
    <span className="flex items-end gap-[3px] xl:gap-[5px] h-8 xl:h-12" role="img" aria-label={title} title={title}>
      {values.map((v, i) => (
        <span
          key={i}
          className={cn(
            'w-[5px] xl:w-[9px] rounded-[2px]',
            v === 0
              ? 'bg-slate-200 dark:bg-white/10'
              : tone === 'teal'
                ? 'bg-gradient-to-t from-teal-500 to-brand-cyan'
                : 'bg-gradient-to-t from-violet-500 to-violet-400'
          )}
          style={{ height: `${Math.max(14, (v / max) * 100)}%` }}
        />
      ))}
    </span>
  );
};

const MiniArea: React.FC<{ values: number[]; title: string; dot?: boolean }> = ({ values, title, dot }) => {
  const id = useId().replace(/:/g, '');
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const max = Math.max(1, ...pts);
  const min = Math.min(...pts);
  const span = Math.max(1, max - min);
  const xy = pts.map((v, i) => [4 + (i / (pts.length - 1)) * 88, 34 - ((v - min) / span) * 26] as const);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg viewBox="0 0 100 40" className="w-16 h-8 xl:w-28 xl:h-12 overflow-visible" role="img" aria-label={title}>
      <title>{title}</title>
      <defs>
        <linearGradient id={`a${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#20D6D0" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#20D6D0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${lx},40 L4,40 Z`} fill={`url(#a${id})`} />
      <path d={line} fill="none" stroke="#14B8A6" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {dot && <circle cx={lx} cy={ly} r="3.2" fill="#fff" stroke="#14B8A6" strokeWidth="2" />}
    </svg>
  );
};

/* ---------------- Page ---------------- */

export const ExecutiveOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const { currentRole, leads, opportunities, flaggedDrafts } = usePharmaLead();

  /* ---------- Role scoping (unchanged business rules) ---------- */
  const scopedLeads = useMemo(() => {
    if (currentRole === 'Sales Representative')
      return leads.filter((l) => l.assignedRepId === 'REP-01' || (!l.assignedRepId && l.city === 'Bengaluru'));
    if (currentRole === 'Business Development Manager')
      return leads.filter(
        (l) => l.entityType === 'Distributor' || l.entityType === 'Multispecialty Hospital' || l.entityType === 'Research Institution'
      );
    return leads;
  }, [leads, currentRole]);

  const scopedLeadIds = useMemo(() => new Set(scopedLeads.map((l) => l.id)), [scopedLeads]);

  const scopedOpportunities = useMemo(
    () =>
      opportunities.filter((o) => {
        if (currentRole === 'Sales Representative') return o.assignedRepId === 'REP-01' || scopedLeadIds.has(o.leadId);
        if (currentRole === 'Business Development Manager') return scopedLeadIds.has(o.leadId);
        return true;
      }),
    [opportunities, currentRole, scopedLeadIds]
  );

  /* ---------- KPIs (all computed from current records) ---------- */
  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);
  const totalLeads = scopedLeads.length;
  const qualifiedLeads = scopedLeads.filter((l) => l.qualificationScore >= QUALIFIED_THRESHOLD && l.status !== 'Duplicate Review');
  const hotLeads = scopedLeads.filter((l) => l.priority === 'Hot');
  const pendingAssignment = scopedLeads.filter((l) => !l.assignedRepId && l.status === 'Qualified');
  const activeOpps = scopedOpportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
  const pipelineLakhs = activeOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0);
  const stalled = activeOpps.filter((o) => o.daysInStage >= STALL_DAYS);
  const inPipelineLeads = scopedLeads.filter((l) => scopedOpportunities.some((o) => o.leadId === l.id && o.stage !== 'Lost')).length;
  const complianceHolds = flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length;
  const consentGated = scopedLeads.filter((l) => l.consentStatus !== 'Granted').length;

  const leadsByArea = AREAS.map((a) => scopedLeads.filter((l) => l.therapeuticArea === a).length);
  const sortedScores = [...scopedLeads].map((l) => l.qualificationScore).sort((a, b) => a - b);
  const hotScores = hotLeads.map((l) => l.qualificationScore).sort((a, b) => a - b);
  const oppsByStage = OPEN_STAGES.map((s) => activeOpps.filter((o) => o.stage === s).length);
  const valueByStage = OPEN_STAGES.map((s) => activeOpps.filter((o) => o.stage === s).reduce((sum, o) => sum + o.estimatedValueLakhs, 0));

  type Kpi = {
    key: string;
    icon: React.ElementType;
    label: string;
    value: React.ReactNode;
    context: string;
    attention?: boolean;
    path: string;
    viz?: React.ReactNode;
    corner?: React.ReactNode;
  };

  const kpis: Kpi[] = [
    {
      key: 'leads',
      icon: Layers,
      label: t('overview.kpi.leads'),
      value: totalLeads,
      context: t('overview.kpi.leadsCtx', { pct: pct(inPipelineLeads, totalLeads) }),
      path: '/leads',
      viz: <MiniBars tone="teal" values={leadsByArea} title={AREAS.map((a, i) => `${ts('area', a)}: ${leadsByArea[i]}`).join(' · ')} />,
    },
    {
      key: 'qualified',
      icon: CheckCircle2,
      label: t('overview.kpi.qualified'),
      value: qualifiedLeads.length,
      context: totalLeads ? t('overview.kpi.qualifiedCtx', { pct: pct(qualifiedLeads.length, totalLeads), min: QUALIFIED_THRESHOLD }) : t('overview.kpi.noLeads'),
      path: '/leads?status=Qualified',
      viz: <MiniArea dot values={sortedScores} title={`${t('overview.kpi.qualified')}: ${sortedScores.join(', ')}`} />,
    },
    {
      key: 'hot',
      icon: Flame,
      label: t('overview.kpi.hot'),
      value: hotLeads.length,
      context: t('overview.kpi.hotCtx'),
      path: '/leads?priority=Hot',
      viz: <MiniBars tone="violet" values={hotScores.length ? hotScores : [0]} title={`${t('overview.kpi.hot')}: ${hotScores.join(', ')}`} />,
    },
    {
      key: 'pending',
      icon: UserCheck,
      label: t('overview.kpi.pending'),
      value: pendingAssignment.length,
      context: pendingAssignment.length ? t('overview.kpi.pendingCtx') : t('overview.kpi.queueClear'),
      attention: pendingAssignment.length > 0,
      path: '/assignment',
    },
    {
      key: 'active',
      icon: Kanban,
      label: t('overview.kpi.active'),
      value: activeOpps.length,
      context: stalled.length ? t('overview.kpi.stalledCtx', { count: stalled.length, days: STALL_DAYS }) : t('overview.kpi.noneStalled'),
      attention: stalled.length > 0,
      path: '/opportunities',
      corner: <CalendarClock className="w-4 h-4 lg:w-5 lg:h-5 text-teal-600" aria-hidden />,
      viz: <MiniArea values={oppsByStage} title={OPEN_STAGES.map((s, i) => `${ts('stage', s)}: ${oppsByStage[i]}`).join(' · ')} />,
    },
    {
      key: 'pipeline',
      icon: Wallet,
      label: t('overview.kpi.pipeline'),
      value: formatINR(pipelineLakhs),
      context: t('common.illustrative'),
      path: '/opportunities',
      viz: <MiniBars tone="violet" values={valueByStage} title={OPEN_STAGES.map((s, i) => `${ts('stage', s)}: ${formatINR(valueByStage[i])}`).join(' · ')} />,
    },
  ];
  const leftKpis = kpis.slice(0, 4);
  const rightKpis = kpis.slice(4);

  const workflow = [
    { key: 'leads', icon: Users, path: '/leads', count: t('overview.workflow.leadsCount', { count: totalLeads }) },
    { key: 'intelligence', icon: Layers, path: '/analytics', count: t('overview.workflow.intelligenceCount', { count: qualifiedLeads.length }) },
    { key: 'opportunities', icon: Target, path: '/opportunities', count: t('overview.workflow.opportunitiesCount', { count: activeOpps.length }) },
    { key: 'compliance', icon: ShieldCheck, path: '/compliance', count: t('overview.workflow.complianceCount', { count: complianceHolds + consentGated }) },
  ] as const;

  const KpiCard = ({ k, index, side }: { k: Kpi; index: number; side: 'left' | 'right' }) => {
    const Icon = k.icon;
    return (
      <motion.button
        type="button"
        onClick={() => navigate(k.path)}
        // Phones stack the cards in one column, so they rise in; wider screens slide them in from their own side
        // by less than the page gutter, so nothing ever sticks out past the screen edge.
        initial={
          reduceMotion
            ? false
            : typeof window !== 'undefined' && window.innerWidth < 640
              ? { opacity: 0, y: 14 }
              : { opacity: 0, x: side === 'left' ? -14 : 14 }
        }
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.55, delay: 0.1 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reduceMotion ? undefined : { y: -3 }}
        className="group h-full w-full min-h-[116px] sm:min-h-0 text-left rounded-xl lg:rounded-2xl bg-white/[0.93] dark:bg-navy-900/90 backdrop-blur-md border border-white/80 dark:border-white/10 px-3 py-2.5 lg:px-5 lg:py-4 flex flex-col overflow-hidden shadow-[0_14px_34px_-18px_rgba(0,0,0,0.75)] hover:bg-white hover:shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8),0_0_0_1px_rgba(32,214,208,0.35)] dark:hover:bg-navy-850 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 lg:gap-2.5 min-w-0">
            <Icon className="w-3.5 h-3.5 lg:w-[18px] lg:h-[18px] text-ink-secondary shrink-0" aria-hidden />
            <span className="text-[11.5px] lg:text-[14.5px] font-semibold text-ink truncate">{k.label}</span>
          </span>
          {k.corner ?? (k.key === 'leads' && <ArrowUpRight className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-ink-tertiary group-hover:text-intel-600 transition-colors shrink-0" aria-hidden />)}
        </span>
        <span className="mt-auto pt-1 lg:pt-2 flex items-end justify-between gap-2 min-w-0">
          <span className="min-w-0 flex-1">
            <span className="block whitespace-nowrap text-[22px] lg:text-[30px] leading-none font-bold tracking-tight text-ink tabular-nums">{typeof k.value === 'number' ? <CountUp to={k.value} delay={0.3 + index * 0.08} /> : k.value}</span>
            <span
              className={cn(
                'mt-1.5 lg:mt-2.5 inline-flex items-center gap-1 text-[10.5px] lg:text-[13px] leading-snug [overflow-wrap:anywhere]',
                k.attention ? 'rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium px-2 py-0.5 lg:px-2.5 lg:py-1' : 'text-ink-secondary'
              )}
            >
              {k.attention && k.key === 'pending' && <Clock className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0" aria-hidden />}
              {k.context}
            </span>
          </span>
          {k.viz && <span className="shrink min-w-0 overflow-hidden flex justify-end">{k.viz}</span>}
        </span>
      </motion.button>
    );
  };

  const WorkflowNode = ({ w, className, style }: { w: (typeof workflow)[number]; className?: string; style?: React.CSSProperties }) => {
    const Icon = w.icon;
    return (
      <button
        type="button"
        onClick={() => navigate(w.path)}
        style={style}
        title={w.count}
        className={cn(
          'group flex items-center gap-2 lg:gap-3 rounded-xl lg:rounded-2xl border border-white/80 dark:border-white/10 bg-white/90 dark:bg-navy-900/85 backdrop-blur-md pl-2 pr-3 py-1.5 lg:pl-3 lg:pr-4 lg:py-2.5 text-left text-ink whitespace-nowrap shadow-[0_0_0_1px_rgba(32,214,208,0.25),0_0_26px_-4px_rgba(32,214,208,0.55)] hover:bg-white dark:hover:bg-navy-850 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan',
          className
        )}
      >
        <Icon className="w-5 h-5 lg:w-8 lg:h-8 text-teal-600 shrink-0" strokeWidth={1.8} aria-hidden />
        <span className="min-w-0">
          <span className="block text-[12px] lg:text-[15px] font-semibold leading-tight text-ink">{t(`overview.workflow.${w.key}`)}</span>
          <span className="hidden md:block text-[10px] lg:text-[11.5px] text-ink-secondary leading-snug mt-0.5">{t(`overview.workflow.${w.key}Verbs`)}</span>
        </span>
      </button>
    );
  };

  /** Node anchor points on the ring (percent of the square ring box). */
  const nodeSpots: React.CSSProperties[] = [
    { left: '64%', top: '10%' },
    { left: '22%', top: '33%' },
    { left: '80%', top: '52%' },
    { left: '22%', top: '68%' },
  ];
  const ringDots: [number, number][] = [
    [55, 12.3],
    [12.5, 48],
    [87.5, 45],
    [80, 75],
    [30, 82],
  ];

  return (
    <section aria-labelledby="overview-title" className="relative">
      <h1 id="overview-title" className="sr-only">
        {t('nav.overview')} · {t('overview.hero.title')}
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,25%)_minmax(0,1fr)_minmax(0,25%)] gap-3 lg:gap-6 sm:h-[calc(100vh-100px)] sm:min-h-[480px] sm:max-h-[860px]">
        {/* Left KPI column */}
        <div className="contents sm:grid sm:grid-rows-4 sm:gap-3 lg:gap-4 sm:min-h-0">
          {leftKpis.map((k, i) => (
            <KpiCard key={k.key} k={k} index={i} side="left" />
          ))}
        </div>

        {/* Centre: workflow ring + call to action */}
        <div className="order-last sm:order-none flex flex-col min-h-0">
          <h2 className="sr-only">{t('overview.workflow.title')}</h2>
          <div className="relative hidden sm:flex flex-1 min-h-0 items-center justify-center" style={{ containerType: 'size' }}>
            <div className="relative" style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }}>
              <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" aria-hidden>
                <defs>
                  <filter id="overview-ring-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="1.4" />
                  </filter>
                </defs>
                {/* Ring draws itself in, then a light pulse orbits it */}
                <circle className="anim-ring-draw" pathLength={1} transform="rotate(-90 50 50)" cx="50" cy="50" r="38" fill="none" stroke="rgba(32,214,208,0.7)" strokeWidth="1.8" filter="url(#overview-ring-glow)" />
                <circle className="anim-ring-draw" pathLength={1} transform="rotate(-90 50 50)" cx="50" cy="50" r="38" fill="none" stroke="#9AF5F0" strokeWidth="0.45" />
                <circle className="anim-spin-slow" cx="50" cy="50" r="31" fill="none" stroke="rgba(154,245,240,0.28)" strokeWidth="0.35" strokeDasharray="0.8 2.2" />
                <circle className="anim-spin-slow-rev" cx="50" cy="50" r="44" fill="none" stroke="rgba(154,245,240,0.16)" strokeWidth="0.3" strokeDasharray="4 6" />
                {!reduceMotion && (
                  <g className="anim-orbit">
                    <circle cx="50" cy="12" r="1.6" fill="#E6FFFD" filter="url(#overview-ring-glow)" />
                    <circle cx="50" cy="12" r="0.8" fill="#FFFFFF" />
                  </g>
                )}
                {ringDots.map(([cx, cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="0.9" fill="#E6FFFD" filter="url(#overview-ring-glow)" />
                ))}
                {ringDots.map(([cx, cy]) => (
                  <circle key={`c${cx}-${cy}`} cx={cx} cy={cy} r="0.6" fill="#E6FFFD" />
                ))}
              </svg>
              {workflow.map((w, i) => (
                <div key={w.key} className="absolute -translate-x-1/2 -translate-y-1/2" style={nodeSpots[i]}>
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.6 + i * 0.15 }}
                  >
                    <WorkflowNode w={w} className="anim-float" style={{ animationDelay: `${i * 0.9}s` }} />
                  </motion.div>
                </div>
              ))}
            </div>
          </div>

          {/* Smaller screens: workflow as a simple grid */}
          <ol className="grid grid-cols-1 gap-3 sm:hidden">
            {workflow.map((w) => (
              <li key={w.key}>
                <WorkflowNode w={w} className="w-full whitespace-normal" />
              </li>
            ))}
          </ol>

          <motion.button
            type="button"
            onClick={() => navigate('/copilot')}
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
            aria-label={`${t('overview.cta.tagline')} — ${t('overview.cta.button')}`}
            className="group mt-4 sm:mt-2 lg:mt-3 mx-auto w-full max-w-[38rem] flex items-center justify-between gap-3 lg:gap-4 rounded-2xl border-2 border-brand-cyan/60 bg-brand-950/70 backdrop-blur-md px-3 lg:px-4 py-2.5 lg:py-3.5 text-left shadow-[0_0_34px_-6px_rgba(32,214,208,0.65)] anim-glow-pulse hover:border-brand-cyan transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
          >
            <span className="flex items-center gap-3 lg:gap-4 min-w-0">
              <span className="w-9 h-9 lg:w-12 lg:h-12 rounded-xl bg-brand-900/80 border border-brand-cyan/30 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 lg:w-6 lg:h-6 text-brand-cyan" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] lg:text-[20px] font-medium text-white leading-tight">{t('overview.cta.line1')}</span>
                <span className="block text-[16px] lg:text-[24px] font-bold text-brand-cyan leading-tight">{t('overview.cta.line2')}</span>
              </span>
            </span>
            <span className="w-9 h-9 lg:w-12 lg:h-12 rounded-full bg-brand-900 border-2 border-brand-cyan text-white flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(32,214,208,0.6)] group-hover:bg-brand-cyan group-hover:text-brand-950 transition-colors">
              <ArrowRight className="w-5 h-5 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
            </span>
          </motion.button>
        </div>

        {/* Right KPI column (top two rows, as in the reference) */}
        <div className="contents sm:grid sm:grid-rows-4 sm:gap-3 lg:gap-4 sm:min-h-0">
          {rightKpis.map((k, i) => (
            <KpiCard key={k.key} k={k} index={i + 1} side="right" />
          ))}
        </div>
      </div>
    </section>
  );
};
