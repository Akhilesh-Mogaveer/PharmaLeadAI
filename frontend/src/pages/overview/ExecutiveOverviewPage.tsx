import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Database,
  GitMerge,
  Kanban,
  Lightbulb,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  Activity as ActivityIcon,
  Flame,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  computeFunnelMetrics,
  computeOpportunityRiskIntelligence,
  fetchAnalyticsOverviewApi,
  fetchOpportunityRiskIntelligenceApi,
} from '@/services/analyticsService';
import { AnalyticsOverviewResult, OpportunityIntelligenceResult } from '@/types/api';
import { PriorityBadge, ScorePill } from '@/components/status/Badges';
import {
  Card,
  CardHeader,
  CardLink,
  DataSourceNote,
  EmptyState,
  KpiStrip,
  KpiTile,
  PageHeader,
  ProgressBar,
  SegmentedControl,
} from '@/components/ui/primitives';
import { cn, formatINR } from '@/utils/formatters';
import { OpportunityStage, TherapeuticArea } from '@/types';

/** The application's existing opportunity workflow, in order. */
const PIPELINE_STAGES: OpportunityStage[] = [
  'New',
  'Qualified',
  'Assigned',
  'Contacted',
  'Meeting Scheduled',
  'Negotiation',
  'Won',
  'Lost',
];

const AREAS: ('All' | TherapeuticArea)[] = ['All', 'Oncology', 'Diagnostics', 'Cardiology', 'Vaccines', 'Neurology'];
const QUALIFIED_THRESHOLD = 65;
const STALL_DAYS = 14;

const activityTone: Record<string, string> = {
  Capture: 'bg-slate-400',
  Enrichment: 'bg-sky-500',
  Scoring: 'bg-intel-500',
  Duplicate: 'bg-amber-500',
  Assignment: 'bg-intel-600',
  Opportunity: 'bg-navy-700',
  Compliance: 'bg-rose-500',
  Copilot: 'bg-ai-500',
};

export const ExecutiveOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const {
    authUser,
    currentRole,
    loadingLive,
    liveQueryError,
    leads,
    opportunities,
    tasks,
    representatives,
    territories,
    duplicates,
    flaggedDrafts,
    activities,
  } = usePharmaLead();

  const [areaFilter, setAreaFilter] = useState<(typeof AREAS)[number]>('All');
  const [priorityTab, setPriorityTab] = useState<'top' | 'pending' | 'stalled'>('top');
  const [backendOverview, setBackendOverview] = useState<AnalyticsOverviewResult | null>(null);
  const [backendRiskIntel, setBackendRiskIntel] = useState<OpportunityIntelligenceResult | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchAnalyticsOverviewApi(),
      fetchOpportunityRiskIntelligenceApi(),
    ]).then(([ovRes, riskRes]) => {
      if (!active) return;
      if (ovRes.status === 'fulfilled') {
        setBackendOverview(ovRes.value);
        setOverviewError(null);
      } else {
        setOverviewError('Unable to load backend analytics overview.');
      }
      if (riskRes.status === 'fulfilled') {
        setBackendRiskIntel(riskRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [leads.length, opportunities.length]);

  /* ---------- Role + therapeutic scoping ---------- */
  const myRepId = authUser?.representative_id || null;
  const scopedLeads = useMemo(() => {
    let base = leads;
    if (currentRole === 'Sales Representative' && myRepId) {
      base = leads.filter((l) => l.assignedRepId === myRepId);
    } else if (currentRole === 'Business Development Manager') {
      base = leads.filter(
        (l) =>
          l.entityType === 'Distributor' ||
          l.entityType === 'Multispecialty Hospital' ||
          l.entityType === 'Research Institution'
      );
    }
    if (areaFilter !== 'All') base = base.filter((l) => l.therapeuticArea === areaFilter);
    return base;
  }, [leads, currentRole, myRepId, areaFilter]);

  const scopedLeadIds = useMemo(() => new Set(scopedLeads.map((l) => l.id)), [scopedLeads]);

  const scopedOpportunities = useMemo(
    () =>
      opportunities.filter((o) => {
        if (areaFilter !== 'All' && o.therapeuticArea !== areaFilter) return false;
        if (currentRole === 'Sales Representative' && myRepId) {
          return o.assignedRepId === myRepId || scopedLeadIds.has(o.leadId);
        }
        if (currentRole === 'Business Development Manager') return scopedLeadIds.has(o.leadId);
        return true;
      }),
    [opportunities, currentRole, myRepId, areaFilter, scopedLeadIds]
  );

  const scopedTasks = useMemo(
    () => tasks.filter((t) => scopedLeadIds.has(t.leadId) || scopedOpportunities.some((o) => o.leadId === t.leadId)),
    [tasks, scopedLeadIds, scopedOpportunities]
  );

  /* ---------- KPIs (backed by /analytics/overview when viewing All unfiltered) ---------- */
  const useBackendTotals =
    Boolean(backendOverview) &&
    areaFilter === 'All' &&
    (currentRole === 'Administrator' || currentRole === 'Sales Manager');
  const totalLeads = useBackendTotals ? backendOverview!.total_leads : scopedLeads.length;
  const qualifiedLeads = useBackendTotals
    ? backendOverview!.qualified_leads
    : scopedLeads.filter((l) => l.qualificationScore >= QUALIFIED_THRESHOLD && l.status !== 'Duplicate Review').length;
  const hotLeads = useBackendTotals
    ? backendOverview!.high_priority_leads
    : scopedLeads.filter((l) => l.priority === 'Hot').length;
  const pendingAssignment = scopedLeads.filter((l) => !l.assignedRepId && l.status === 'Qualified');
  const activeOpps = scopedOpportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
  const pipelineLakhs = useBackendTotals
    ? backendOverview!.pipeline_value_lakhs
    : activeOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0);
  const wonLakhs = scopedOpportunities.filter((o) => o.stage === 'Won').reduce((s, o) => s + o.estimatedValueLakhs, 0);
  const stalled = activeOpps.filter((o) => o.daysInStage >= STALL_DAYS);
  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

  /* ---------- Funnel (computed from current records) ---------- */
  const funnel = useMemo(() => computeFunnelMetrics(scopedLeads, scopedOpportunities), [scopedLeads, scopedOpportunities]);
  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));

  /* ---------- Pipeline by stage ---------- */
  const stageSummary = useMemo(
    () =>
      PIPELINE_STAGES.map((stage) => {
        const items = scopedOpportunities.filter((o) => o.stage === stage);
        return { stage, count: items.length, valueLakhs: items.reduce((s, o) => s + o.estimatedValueLakhs, 0) };
      }),
    [scopedOpportunities]
  );
  const stageMaxValue = Math.max(1, ...stageSummary.map((s) => s.valueLakhs));

  /* ---------- Risk (rule-based) ---------- */
  const risks = useMemo(
    () =>
      computeOpportunityRiskIntelligence(scopedOpportunities, leads, tasks).sort((a, b) => {
        const rank = { High: 0, Medium: 1, Low: 2 } as const;
        return rank[a.riskLevel] - rank[b.riskLevel] || b.valueLakhs - a.valueLakhs;
      }),
    [scopedOpportunities, leads, tasks]
  );

  /* ---------- Territory performance (derived live, not from static seed totals) ---------- */
  const territoryRows = useMemo(
    () =>
      territories.map((terr) => {
        const tLeads = scopedLeads.filter((l) => l.territory === terr.name);
        const tLeadIds = new Set(tLeads.map((l) => l.id));
        const tOpps = scopedOpportunities.filter(
          (o) => (tLeadIds.has(o.leadId) || terr.assignedRepIds.includes(o.assignedRepId)) && o.stage !== 'Won' && o.stage !== 'Lost'
        );
        const reps = representatives.filter((r) => terr.assignedRepIds.includes(r.id));
        const load = reps.reduce((s, r) => s + r.activeLeads, 0);
        const cap = reps.reduce((s, r) => s + r.maxCapacity, 0);
        return {
          id: terr.id,
          name: terr.name,
          region: terr.region,
          reps: reps.map((r) => r.name).join(', ') || t('overview.territory.unstaffed'),
          leads: tLeads.length,
          qualified: tLeads.filter((l) => l.qualificationScore >= QUALIFIED_THRESHOLD).length,
          openOpps: tOpps.length,
          valueLakhs: tOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0),
          utilization: pct(load, cap),
        };
      }),
    [territories, scopedLeads, scopedOpportunities, representatives, t]
  );

  /* ---------- Derived insights: every statement is traceable to a record count ---------- */
  const insights = useMemo(() => {
    const out: { icon: React.ElementType; text: React.ReactNode; path: string; tone: 'teal' | 'amber' | 'ai' | 'rose' }[] = [];
    const byArea = new Map<string, number>();
    activeOpps.forEach((o) => byArea.set(o.therapeuticArea, (byArea.get(o.therapeuticArea) || 0) + o.estimatedValueLakhs));
    const topArea = [...byArea.entries()].sort((a, b) => b[1] - a[1])[0];
    if (topArea && pipelineLakhs > 0) {
      out.push({
        icon: Target,
        tone: 'teal',
        path: '/opportunities',
        text: t('overview.insights.topArea', { area: ts('area', topArea[0]), pct: pct(topArea[1], pipelineLakhs), value: formatINR(topArea[1]) }),
      });
    }
    const busiest = [...territoryRows].sort((a, b) => b.utilization - a.utilization)[0];
    if (busiest && busiest.utilization >= 80) {
      out.push({
        icon: MapPin,
        tone: 'amber',
        path: '/territories',
        text: t('overview.insights.busyTerritory', { name: busiest.name, pct: busiest.utilization }),
      });
    }
    const pendingDup = duplicates.filter((d) => d.status === 'Pending Review').length;
    if (pendingDup > 0) {
      out.push({
        icon: GitMerge,
        tone: 'amber',
        path: '/duplicates',
        text: t('overview.insights.duplicates', { count: pendingDup }),
      });
    }
    const consentGated = scopedLeads.filter((l) => l.consentStatus !== 'Granted').length;
    if (consentGated > 0) {
      out.push({
        icon: ShieldCheck,
        tone: 'rose',
        path: '/compliance',
        text: t('overview.insights.consent', { count: consentGated }),
      });
    }
    const holds = flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length;
    if (holds > 0) {
      out.push({
        icon: ShieldCheck,
        tone: 'rose',
        path: '/compliance',
        text: t('overview.insights.holds', { count: holds }),
      });
    }
    if (pendingAssignment.length > 0) {
      out.push({
        icon: UserCheck,
        tone: 'ai',
        path: '/assignment',
        text: t('overview.insights.assign', { count: pendingAssignment.length }),
      });
    }
    return out.slice(0, 5);
  }, [activeOpps, pipelineLakhs, territoryRows, duplicates, scopedLeads, flaggedDrafts, pendingAssignment.length, t]);

  const topLeads = useMemo(
    () =>
      [...scopedLeads]
        .filter((l) => l.status !== 'Duplicate Review')
        .sort((a, b) => b.qualificationScore - a.qualificationScore)
        .slice(0, 5),
    [scopedLeads]
  );

  const upcomingTasks = useMemo(
    () =>
      [...scopedTasks]
        .filter((t) => t.status !== 'Completed')
        .sort((a, b) => (a.status === 'Overdue' ? -1 : 0) - (b.status === 'Overdue' ? -1 : 0) || a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [scopedTasks]
  );

  const scopeLabel =
    currentRole === 'Sales Representative' || currentRole === 'Business Development Manager'
      ? t(`overview.scope.${currentRole}`)
      : t('overview.scope.default');

  const insightTone = {
    teal: 'bg-intel-50 text-intel-600 dark:bg-teal-950/50 dark:text-teal-300',
    amber: 'bg-warning-soft text-warning-ink dark:bg-amber-950/50 dark:text-amber-300',
    ai: 'bg-ai-50 text-ai-600 dark:bg-indigo-950/50 dark:text-indigo-300',
    rose: 'bg-danger-soft text-danger-ink dark:bg-rose-950/50 dark:text-rose-300',
  };

  return (
    <div className="space-y-6">
      {(liveQueryError || overviewError) && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {liveQueryError || overviewError}
        </div>
      )}
      {loadingLive && leads.length === 0 && (
        <div className="enterprise-card p-6 text-xs text-ink-secondary">
          Synchronizing live CRM metrics, funnel statistics, and opportunity intelligence from FastAPI...
        </div>
      )}
      {backendRiskIntel?.methodology_notice && (
        <p className="text-[11px] text-ink-tertiary">
          Backend Intelligence: {backendRiskIntel.engine_mode} — {backendRiskIntel.overdue_task_count} overdue task(s) monitored.
        </p>
      )}
      <PageHeader
        eyebrow={t('nav.overview')}
        title={t('overview.title')}
        meta={<span className="badge-teal">{t(`roles.${currentRole}`)}</span>}
        subtitle={
          <>
            {scopeLabel}. <DataSourceNote className="align-middle" />
          </>
        }
        actions={
          <>
            <label htmlFor="overview-area" className="sr-only">
              {t('overview.areaFilter')}
            </label>
            <select
              id="overview-area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as (typeof AREAS)[number])}
              className="input-field w-auto min-w-[190px]"
            >
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {a === 'All' ? t('overview.allAreas') : ts('area', a)}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => navigate('/copilot')} className="btn-ai">
              <Sparkles className="w-3.5 h-3.5" /> {t('overview.askCopilot')}
            </button>
          </>
        }
      />

      {/* KPIs — single strip, each tile drills into its records */}
      <KpiStrip>
        <KpiTile
          icon={Database}
          label={t('overview.kpi.leads')}
          value={totalLeads}
          context={t('overview.kpi.leadsCtx', { pct: pct(funnel[4]?.count ?? 0, totalLeads) })}
          onClick={() => navigate('/leads')}
        />
        <KpiTile
          icon={CheckCircle2}
          label={t('overview.kpi.qualified')}
          value={qualifiedLeads}
          context={totalLeads ? t('overview.kpi.qualifiedCtx', { pct: pct(qualifiedLeads, totalLeads), min: QUALIFIED_THRESHOLD }) : t('overview.kpi.noLeads')}
          onClick={() => navigate('/leads?status=Qualified')}
        />
        <KpiTile
          icon={Flame}
          label={t('overview.kpi.hot')}
          value={hotLeads}
          context={t('overview.kpi.hotCtx')}
          onClick={() => navigate('/leads?priority=Hot')}
        />
        <KpiTile
          icon={UserCheck}
          label={t('overview.kpi.pending')}
          value={pendingAssignment.length}
          tone={pendingAssignment.length ? 'attention' : 'positive'}
          context={pendingAssignment.length ? t('overview.kpi.pendingCtx') : t('overview.kpi.queueClear')}
          onClick={() => navigate('/assignment')}
        />
        <KpiTile
          icon={Kanban}
          label={t('overview.kpi.active')}
          value={activeOpps.length}
          tone={stalled.length ? 'attention' : 'default'}
          context={stalled.length ? t('overview.kpi.stalledCtx', { count: stalled.length, days: STALL_DAYS }) : t('overview.kpi.noneStalled')}
          onClick={() => navigate('/opportunities')}
        />
        <KpiTile
          icon={Wallet}
          label={t('overview.kpi.pipeline')}
          value={formatINR(pipelineLakhs)}
          context={wonLakhs > 0 ? t('overview.kpi.wonCtx', { value: formatINR(wonLakhs) }) : t('common.illustrative')}
          onClick={() => navigate('/opportunities')}
        />
      </KpiStrip>

      {/* Funnel + pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader
            title={t('overview.funnel.title')}
            description={t('overview.funnel.desc')}
            action={<CardLink onClick={() => navigate('/analytics')}>{t('overview.linkAnalytics')}</CardLink>}
          />
          <ol className="px-5 pb-5 space-y-2.5">
            {funnel.map((row, i) => {
              const prev = i > 0 ? funnel[i - 1].count : null;
              const conv = prev ? pct(row.count, prev) : null;
              return (
                <li key={row.stage} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] sm:grid-cols-[11rem_1fr_4.5rem] items-center gap-3">
                  <span className="text-label text-ink truncate">{t(`analytics.funnelStage.${row.stage}`, { defaultValue: row.stage })}</span>
                  <span className="relative h-7 rounded-md bg-surface-subtle overflow-hidden">
                    <span
                      className="absolute inset-y-0 left-0 rounded-md transition-[width] duration-500 ease-out"
                      style={{ width: `${row.count === 0 ? 0 : Math.max(4, (row.count / funnelMax) * 100)}%`, backgroundColor: row.fill }}
                    />
                    <span
                      className={cn(
                        'absolute inset-y-0 left-2.5 flex items-center text-[12px] font-semibold tabular-nums',
                        row.count / funnelMax > 0.18 ? 'text-white' : 'text-ink'
                      )}
                    >
                      {row.count}
                    </span>
                  </span>
                  <span className="text-meta tabular-nums text-right text-ink-secondary">
                    {conv === null ? '—' : `${conv}%`}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card className="xl:col-span-5 flex flex-col">
          <CardHeader
            title={t('overview.pipelineCard.title')}
            description={t('overview.pipelineCard.desc', { count: activeOpps.length, value: formatINR(pipelineLakhs) })}
            action={<CardLink onClick={() => navigate('/opportunities')}>{t('overview.linkPipeline')}</CardLink>}
          />
          <ul className="px-5 pb-4 space-y-1 flex-1">
            {stageSummary.map((row) => (
              <li key={row.stage}>
                <button
                  type="button"
                  onClick={() => navigate('/opportunities')}
                  className={cn(
                    'w-full grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 py-1.5 px-1.5 -mx-1.5 rounded-md text-left hover:bg-surface-muted transition-colors',
                    row.count === 0 && 'opacity-55'
                  )}
                >
                  <span className="text-label text-ink truncate">{ts('stage', row.stage)}</span>
                  <ProgressBar
                    value={row.valueLakhs}
                    max={stageMaxValue}
                    tone={row.stage === 'Won' ? 'success' : row.stage === 'Lost' ? 'danger' : 'teal'}
                    label={`${row.stage} value`}
                  />
                  <span className="text-meta tabular-nums text-ink-secondary w-[5.5rem] text-right">
                    <strong className="text-ink font-semibold">{row.count}</strong> · {row.count ? formatINR(row.valueLakhs) : '—'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Priority actions + risk */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader
            title={t('overview.actions.title')}
            action={
              <SegmentedControl
                ariaLabel={t('overview.actions.title')}
                value={priorityTab}
                onChange={setPriorityTab}
                options={[
                  { value: 'top', label: t('overview.actions.tabTop') },
                  { value: 'pending', label: t('overview.actions.tabUnassigned', { count: pendingAssignment.length }) },
                  { value: 'stalled', label: t('overview.actions.tabStalled', { count: stalled.length }) },
                ]}
              />
            }
            className="flex-col sm:flex-row"
          />
          <div className="px-2 pb-2">
            {priorityTab === 'top' &&
              (topLeads.length === 0 ? (
                <EmptyState compact title={t('overview.actions.emptyLeads')} description={t('overview.actions.emptyLeadsDesc')} />
              ) : (
                <ul>
                  {topLeads.map((lead) => (
                    <li key={lead.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md hover:bg-surface-muted text-left transition-colors"
                      >
                        <span className="min-w-0 flex items-center gap-3">
                          <span className="w-8 h-8 rounded-md bg-surface-subtle border border-line flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4 text-ink-tertiary" aria-hidden />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="text-[13px] font-medium text-ink truncate">{lead.organizationName}</span>
                              <span className="font-mono text-meta text-ink-tertiary shrink-0 hidden sm:inline">{lead.id}</span>
                            </span>
                            <span className="block text-meta text-ink-secondary truncate mt-0.5">
                              {lead.city} · {ts('area', lead.therapeuticArea)} · {lead.assignedRepName || t('common.unassigned')}
                            </span>
                          </span>
                        </span>
                        <span className="flex items-center gap-2.5 shrink-0">
                          <ScorePill score={lead.qualificationScore} />
                          <PriorityBadge priority={lead.priority} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}

            {priorityTab === 'pending' &&
              (pendingAssignment.length === 0 ? (
                <EmptyState compact icon={CheckCircle2} title={t('overview.actions.queueClear')} description={t('overview.actions.queueClearDesc')} />
              ) : (
                <ul>
                  {pendingAssignment.slice(0, 5).map((lead) => (
                    <li key={lead.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/assignment?leadId=${lead.id}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md hover:bg-surface-muted text-left transition-colors"
                      >
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium text-ink truncate">{lead.organizationName}</span>
                          <span className="block text-meta text-ink-secondary truncate mt-0.5">
                            {lead.city} · {ts('area', lead.therapeuticArea)} · {t('overview.actions.potential', { value: formatINR(lead.estimatedPotentialINR) })}
                          </span>
                        </span>
                        <span className="link-action shrink-0">
                          {t('overview.actions.review')} <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}

            {priorityTab === 'stalled' &&
              (stalled.length === 0 ? (
                <EmptyState compact icon={CheckCircle2} title={t('overview.actions.nothingStalled')} description={t('overview.actions.nothingStalledDesc', { days: STALL_DAYS })} />
              ) : (
                <ul>
                  {stalled.map((opp) => (
                    <li key={opp.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/opportunities?oppId=${opp.id}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md hover:bg-surface-muted text-left transition-colors"
                      >
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden />
                            <span className="text-[13px] font-medium text-ink truncate">{opp.organizationName}</span>
                          </span>
                          <span className="block text-meta text-ink-secondary truncate mt-0.5">
                            {ts('stage', opp.stage)} · {formatINR(opp.estimatedValueLakhs)} · {opp.assignedRepName}
                          </span>
                        </span>
                        <span className="badge-warning shrink-0">{t('overview.actions.daysInStage', { days: opp.daysInStage })}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            title={t('overview.risk.title')}
            description={<DataSourceNote kind="rule-based" />}
            action={<CardLink onClick={() => navigate('/analytics')}>{t('overview.linkDetails')}</CardLink>}
          />
          {risks.length === 0 ? (
            <EmptyState compact icon={CheckCircle2} title={t('overview.risk.empty')} />
          ) : (
            <ul className="px-5 pb-4 space-y-3">
              {risks.slice(0, 3).map((r) => (
                <li key={r.opportunityId} className="rounded-md border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-ink truncate">{r.organizationName}</p>
                      <p className="text-meta text-ink-secondary mt-0.5">
                        <span className="font-mono">{r.opportunityId}</span> · {ts('stage', r.stage)} · {formatINR(r.valueLakhs)}
                      </p>
                    </div>
                    <span
                      className={
                        r.riskLevel === 'High' ? 'badge-danger' : r.riskLevel === 'Medium' ? 'badge-warning' : 'badge-success'
                      }
                    >
                      {ts('risk', r.riskLevel)}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-0.5">
                    {r.supportingSignals.slice(0, 2).map((s) => (
                      <li key={s} className="text-meta text-ink-secondary flex gap-1.5">
                        <span className="mt-[5px] w-1 h-1 rounded-full bg-ink-tertiary shrink-0" aria-hidden />
                        {s}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Territory performance + insights */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7 overflow-hidden">
          <CardHeader
            title={t('overview.territory.title')}
            description={t('overview.territory.desc')}
            action={<CardLink onClick={() => navigate('/territories')}>{t('overview.linkTerritories')}</CardLink>}
          />
          <div className="overflow-x-auto">
            <table className="data-table min-w-[560px]">
              <thead>
                <tr>
                  <th scope="col" className="pl-5">{t('overview.territory.colTerritory')}</th>
                  <th scope="col" className="text-right">{t('overview.territory.colLeads')}</th>
                  <th scope="col" className="text-right">{t('overview.territory.colQualified')}</th>
                  <th scope="col" className="text-right">{t('overview.territory.colPipeline')}</th>
                  <th scope="col" className="pr-5 w-40">{t('overview.territory.colCapacity')}</th>
                </tr>
              </thead>
              <tbody>
                {territoryRows.map((row) => (
                  <tr key={row.id} className="cursor-pointer" onClick={() => navigate('/territories')}>
                    <td className="pl-5">
                      <p className="font-medium text-ink">{row.name}</p>
                      <p className="text-meta text-ink-secondary">{ts('region', row.region)} · {row.reps}</p>
                    </td>
                    <td className="text-right">{row.leads}</td>
                    <td className="text-right">{row.qualified}</td>
                    <td className="text-right">
                      {row.openOpps ? (
                        <>
                          {formatINR(row.valueLakhs)} <span className="text-meta text-ink-tertiary">· {row.openOpps}</span>
                        </>
                      ) : (
                        <span className="text-ink-tertiary">—</span>
                      )}
                    </td>
                    <td className="pr-5">
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={row.utilization}
                          tone={row.utilization >= 85 ? 'warning' : 'teal'}
                          label={`${row.name} · ${t('overview.territory.colCapacity')}`}
                        />
                        <span className="text-meta tabular-nums text-ink-secondary w-9 text-right">{row.utilization}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            icon={Lightbulb}
            title={t('overview.insights.title')}
            description={t('overview.insights.desc')}
          />
          {insights.length === 0 ? (
            <EmptyState compact title={t('overview.insights.empty')} />
          ) : (
            <ul className="px-3 pb-3">
              {insights.map((ins, i) => {
                const Icon = ins.icon;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => navigate(ins.path)}
                      className="w-full flex items-start gap-3 px-2 py-2 rounded-md hover:bg-surface-muted text-left transition-colors"
                    >
                      <span className={cn('w-7 h-7 rounded-md flex items-center justify-center shrink-0', insightTone[ins.tone])}>
                        <Icon className="w-3.5 h-3.5" aria-hidden />
                      </span>
                      <span className="text-[12.5px] leading-relaxed text-ink-secondary pt-0.5">
                        {ins.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Activity + follow-ups */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader icon={ActivityIcon} title={t('overview.activity.title')} />
          <ol className="px-5 pb-5 relative">
            {activities.slice(0, 6).map((act, i, arr) => (
              <li key={act.id} className="relative pl-6 pb-4 last:pb-0">
                {i < arr.length - 1 && <span className="absolute left-[5px] top-3 bottom-0 w-px bg-line" aria-hidden />}
                <span
                  className={cn('absolute left-0 top-1.5 w-[11px] h-[11px] rounded-full ring-[3px] ring-surface', activityTone[act.category] || 'bg-slate-400')}
                  aria-hidden
                />
                <div className="flex items-baseline justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => act.leadId && navigate(`/leads/${act.leadId}`)}
                    className="text-[13px] font-medium text-ink hover:text-intel-600 text-left truncate"
                  >
                    {act.title}
                  </button>
                  <span className="text-meta text-ink-tertiary shrink-0">{act.timestamp}</span>
                </div>
                <p className="text-meta text-ink-secondary mt-0.5 line-clamp-2">
                  <span className="text-ink">{act.organizationName}</span> · {act.description}
                </p>
                <p className="text-meta text-ink-tertiary mt-0.5">
                  {ts('activity', act.category)} · {act.actor}
                </p>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            icon={CalendarClock}
            title={t('overview.followups.title')}
            action={<CardLink onClick={() => navigate('/tasks')}>{t('overview.followups.allTasks')}</CardLink>}
          />
          {upcomingTasks.length === 0 ? (
            <EmptyState compact icon={CheckCircle2} title={t('overview.followups.empty')} />
          ) : (
            <ul className="px-2 pb-2">
              {upcomingTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => navigate('/tasks')}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md hover:bg-surface-muted text-left transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-ink truncate">{task.title}</span>
                      <span className="block text-meta text-ink-secondary truncate mt-0.5">
                        {task.organizationName} · {task.assignedRepName}
                      </span>
                    </span>
                    <span className={cn('shrink-0 font-mono', task.status === 'Overdue' ? 'badge-danger' : 'badge-neutral')}>
                      {task.status === 'Overdue' ? `${ts('task', 'Overdue')} · ` : ''}
                      {task.dueDate}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};
