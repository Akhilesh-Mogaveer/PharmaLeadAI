import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Gauge, Kanban, Loader2, PieChart, RefreshCw, Sparkles, Timer, UserCheck, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { intlLocale } from '@/i18n';
import {
  computeFunnelMetrics,
  computeOpportunityRiskIntelligence,
  computeRepWorkloadData,
  computeSourceAttribution,
  fetchAnalyticsOverviewApi,
  fetchMonitoringHealthApi,
  fetchMonitoringPerformanceApi,
  fetchOpportunityRiskIntelligenceApi,
  rankCommercialLeadsApi,
  runMonitoringDriftApi,
} from '@/services/analyticsService';
import {
  AnalyticsOverviewResult,
  DriftReportResult,
  LeadRankingResult,
  MonitoringPerformanceResult,
  OpportunityIntelligenceResult,
} from '@/types/api';
import { extractApiErrorMessage } from '@/services/apiClient';
import {
  Card,
  CardHeader,
  DataSourceNote,
  EmptyState,
  KpiStrip,
  KpiTile,
  PageHeader,
  ProgressBar,
  SegmentedControl,
} from '@/components/ui/primitives';
import { ChartTooltip, LegendDot, axisProps, chartColors, gridStroke } from '@/components/ui/chart';
import { cn, formatINR } from '@/utils/formatters';
import { OpportunityStage } from '@/types';

const STAGES: OpportunityStage[] = ['New', 'Qualified', 'Assigned', 'Contacted', 'Meeting Scheduled', 'Negotiation', 'Won', 'Lost'];

const SCORE_BANDS = [
  { label: '0–39', min: 0, max: 39, color: chartColors.slate, tier: 'nurture' },
  { label: '40–64', min: 40, max: 64, color: chartColors.amber, tier: 'cold' },
  { label: '65–79', min: 65, max: 79, color: chartColors.indigo, tier: 'warm' },
  { label: '80–100', min: 80, max: 100, color: chartColors.teal, tier: 'hot' },
];

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

export const AnalyticsPredictionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const { leads, opportunities, representatives, territories, tasks, assignmentLogs, pushToast } = usePharmaLead();
  const [acqMode, setAcqMode] = useState<'daily' | 'cumulative'>('cumulative');

  const [backendOverview, setBackendOverview] = useState<AnalyticsOverviewResult | null>(null);
  const [backendRiskIntel, setBackendRiskIntel] = useState<OpportunityIntelligenceResult | null>(null);
  const [mlRanking, setMlRanking] = useState<LeadRankingResult | null>(null);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [healthReport, setHealthReport] = useState<any | null>(null);
  const [perfReport, setPerfReport] = useState<MonitoringPerformanceResult | null>(null);
  const [driftReport, setDriftReport] = useState<DriftReportResult | null>(null);
  const [driftLoading, setDriftLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchAnalyticsOverviewApi(),
      fetchOpportunityRiskIntelligenceApi(),
      fetchMonitoringHealthApi(),
      fetchMonitoringPerformanceApi(),
      rankCommercialLeadsApi(25),
    ]).then(([ov, rsk, hlt, prf, rnk]) => {
      if (!active) return;
      if (ov.status === 'fulfilled') setBackendOverview(ov.value);
      else setAnalyticsError(extractApiErrorMessage(ov.reason));
      if (rsk.status === 'fulfilled') setBackendRiskIntel(rsk.value);
      if (hlt.status === 'fulfilled') setHealthReport(hlt.value);
      if (prf.status === 'fulfilled') setPerfReport(prf.value);
      if (rnk.status === 'fulfilled') setMlRanking(rnk.value);
    });
    return () => {
      active = false;
    };
  }, [leads.length]);

  const handleRunRanking = async () => {
    setRankingLoading(true);
    try {
      const rnk = await rankCommercialLeadsApi(50);
      setMlRanking(rnk);
      pushToast('ML Lead Ranking Refreshed', `Evaluated ${rnk.ranked_leads?.length ?? 0} leads.`);
    } catch (err) {
      pushToast('Ranking Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setRankingLoading(false);
    }
  };

  const handleRunDrift = async () => {
    setDriftLoading(true);
    try {
      const dr = await runMonitoringDriftApi(50);
      setDriftReport(dr);
      pushToast('Drift Check Complete', dr.drift_detected ? 'Drift alerts detected.' : 'No covariate drift detected.');
    } catch (err) {
      pushToast('Drift Check Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setDriftLoading(false);
    }
  };

  /* ---------- Headline metrics ---------- */
  const open = opportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
  const openLakhs = open.reduce((s, o) => s + o.estimatedValueLakhs, 0);
  const meanScore = Math.round(leads.reduce((s, l) => s + l.qualificationScore, 0) / Math.max(1, leads.length));
  const qualified = leads.filter((l) => l.qualificationScore >= 65 && l.status !== 'Duplicate Review');
  const qualifiedAssigned = qualified.filter((l) => l.assignedRepId);
  const stalled = open.filter((o) => o.daysInStage >= 14);
  const totalLoad = representatives.reduce((s, r) => s + r.activeLeads, 0);
  const totalCap = representatives.reduce((s, r) => s + r.maxCapacity, 0);

  /* ---------- Lead acquisition from actual capture timestamps ---------- */
  const acquisition = useMemo(() => {
    const byDay = new Map<string, { captured: number; qualified: number }>();
    leads.forEach((l) => {
      const day = (l.createdAt || '').slice(0, 10);
      if (!day) return;
      const cur = byDay.get(day) || { captured: 0, qualified: 0 };
      cur.captured += 1;
      if (l.qualificationScore >= 65) cur.qualified += 1;
      byDay.set(day, cur);
    });
    let cumC = 0;
    let cumQ = 0;
    return [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, v]) => {
        cumC += v.captured;
        cumQ += v.qualified;
        const d = new Date(day + 'T00:00:00');
        const label = isNaN(d.getTime()) ? day : d.toLocaleDateString(intlLocale(i18n.language), { day: 'numeric', month: 'short' });
        return {
          period: label,
          captured: acqMode === 'cumulative' ? cumC : v.captured,
          qualified: acqMode === 'cumulative' ? cumQ : v.qualified,
        };
      });
  }, [leads, acqMode, i18n.language]);

  const funnel = useMemo(
    () => computeFunnelMetrics(leads, opportunities).map((f) => ({ ...f, label: t(`analytics.funnelStage.${f.stage}`, { defaultValue: f.stage }) })),
    [leads, opportunities, t]
  );
  const sources = useMemo(() => computeSourceAttribution(leads, opportunities), [leads, opportunities]);
  const workload = useMemo(() => computeRepWorkloadData(representatives), [representatives]);
  const risks = useMemo(() => computeOpportunityRiskIntelligence(opportunities, leads, tasks), [opportunities, leads, tasks]);

  const scoreDistribution = useMemo(
    () =>
      SCORE_BANDS.map((b) => ({
        ...b,
        count: leads.filter((l) => l.qualificationScore >= b.min && l.qualificationScore <= b.max).length,
      })),
    [leads]
  );

  const stageSeries = useMemo(
    () =>
      STAGES.map((stage) => {
        const items = opportunities.filter((o) => o.stage === stage);
        return { stage, count: items.length, value: items.reduce((s, o) => s + o.estimatedValueLakhs, 0) };
      }),
    [opportunities]
  );

  const assignmentMix = useMemo(() => {
    const kinds = ['Approved Recommendation', 'Human Override', 'Escalated to Manager Queue', 'Rejected'] as const;
    return kinds.map((k) => ({ kind: k, count: assignmentLogs.filter((l) => l.actionType === k).length }));
  }, [assignmentLogs]);
  const totalDecisions = assignmentLogs.length;
  const acceptance = pct(assignmentMix[0].count, totalDecisions);

  const territoryValue = useMemo(
    () =>
      territories.map((terr) => {
        const tLeadIds = new Set(leads.filter((l) => l.territory === terr.name).map((l) => l.id));
        const value = open
          .filter((o) => tLeadIds.has(o.leadId) || terr.assignedRepIds.includes(o.assignedRepId))
          .reduce((s, o) => s + o.estimatedValueLakhs, 0);
        return { name: terr.name.replace(/\s*\(.*\)/, ''), full: terr.name, value, leads: tLeadIds.size };
      }),
    [territories, leads, open]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('nav.groups.intelligence')}
        title={t('analytics.title')}
        subtitle={
          <>
            {t('analytics.subtitle')} <DataSourceNote className="align-middle" />
          </>
        }
      />

      <KpiStrip>
        <KpiTile icon={Wallet} label={t('analytics.kpi.pipeline')} value={formatINR(openLakhs)} context={t('analytics.kpi.pipelineCtx', { count: open.length })} onClick={() => navigate('/opportunities')} />
        <KpiTile icon={Gauge} label={t('analytics.kpi.meanScore')} value={`${meanScore}`} context={t('analytics.kpi.meanScoreCtx', { count: leads.length })} />
        <KpiTile icon={PieChart} label={t('analytics.kpi.rate')} value={`${pct(qualified.length, leads.length)}%`} context={t('analytics.kpi.rateCtx', { n: qualified.length, total: leads.length })} onClick={() => navigate('/leads')} />
        <KpiTile
          icon={UserCheck}
          label={t('analytics.kpi.coverage')}
          value={`${pct(qualifiedAssigned.length, qualified.length)}%`}
          context={t('analytics.kpi.coverageCtx', { n: qualifiedAssigned.length, total: qualified.length })}
          tone={qualifiedAssigned.length < qualified.length ? 'attention' : 'positive'}
          onClick={() => navigate('/assignment')}
        />
        <KpiTile
          icon={Timer}
          label={t('analytics.kpi.stalled')}
          value={stalled.length}
          context={t('analytics.kpi.stalledCtx')}
          tone={stalled.length ? 'attention' : 'positive'}
          onClick={() => navigate('/opportunities')}
        />
        <KpiTile icon={Kanban} label={t('analytics.kpi.utilisation')} value={`${pct(totalLoad, totalCap)}%`} context={t('analytics.kpi.utilisationCtx', { n: totalLoad, total: totalCap })} onClick={() => navigate('/territories')} />
      </KpiStrip>

      {/* Acquisition + funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            title={t('analytics.acquisition.title')}
            description={t('analytics.acquisition.desc')}
            action={
              <SegmentedControl
                ariaLabel={t('analytics.acquisition.title')}
                value={acqMode}
                onChange={setAcqMode}
                options={[
                  { value: 'cumulative', label: t('analytics.acquisition.cumulative') },
                  { value: 'daily', label: t('analytics.acquisition.daily') },
                ]}
              />
            }
          />
          <div className="px-5 flex gap-4">
            <LegendDot color={chartColors.navy} label={t('analytics.acquisition.captured')} />
            <LegendDot color={chartColors.teal} label={t('analytics.acquisition.qualified')} />
          </div>
          <div className="h-64 px-2 pb-4 pt-2">
            {acquisition.length === 0 ? (
              <EmptyState compact title={t('analytics.acquisition.empty')} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={acquisition} margin={{ top: 8, right: 16, left: -16, bottom: 0 }} barGap={4}>
                  <CartesianGrid stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="period" {...axisProps} />
                  <YAxis allowDecimals={false} {...axisProps} />
                  <Tooltip cursor={{ fill: 'rgba(131,145,167,0.08)' }} content={<ChartTooltip />} />
                  <Bar dataKey="captured" name={t('analytics.acquisition.captured')} fill={chartColors.navy} radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="qualified" name={t('analytics.acquisition.qualified')} fill={chartColors.teal} radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title={t('analytics.funnel.title')} description={t('analytics.funnel.desc')} />
          <div className="h-[17.5rem] px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axisProps} />
                <YAxis dataKey="label" type="category" width={140} {...axisProps} />
                <Tooltip cursor={{ fill: 'rgba(131,145,167,0.08)' }} content={<ChartTooltip />} />
                <Bar dataKey="count" name={t('analytics.funnel.leads')} radius={[0, 4, 4, 0]} maxBarSize={26}>
                  {funnel.map((e, i) => (
                    <Cell key={i} fill={e.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Qualification distribution, assignment efficiency, pipeline by stage */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card>
          <CardHeader title={t('analytics.distribution.title')} description={t('analytics.distribution.desc')} />
          <ul className="px-5 pb-5 space-y-3">
            {scoreDistribution.map((b) => (
              <li key={b.label}>
                <div className="flex items-center justify-between text-label mb-1">
                  <span className="text-ink">
                    {b.label} <span className="text-ink-secondary font-normal">· {t(`analytics.distribution.${b.tier}`)}</span>
                  </span>
                  <span className="tabular-nums text-ink">{b.count}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${pct(b.count, leads.length)}%`, backgroundColor: b.color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title={t('analytics.assignment.title')} description={t('analytics.assignment.desc', { count: totalDecisions })} />
          <div className="px-5 pb-5">
            <p className="metric-value">{acceptance}%</p>
            <p className="meta-text mt-1">{t('analytics.assignment.accepted')}</p>
            <ul className="mt-4 space-y-2">
              {assignmentMix.map((m) => (
                <li key={m.kind} className="flex items-center justify-between gap-3 text-label">
                  <span className="text-ink-secondary font-normal">{ts('assignmentAction', m.kind)}</span>
                  <span className="tabular-nums text-ink">{m.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('analytics.stages.title')} description={t('analytics.stages.desc')} />
          <ul className="px-5 pb-5 space-y-1.5">
            {stageSeries.map((s) => (
              <li key={s.stage} className={cn('grid grid-cols-[7.5rem_1fr_auto] items-center gap-2', !s.count && 'opacity-50')}>
                <span className="text-label text-ink truncate">{ts('stage', s.stage)}</span>
                <ProgressBar
                  value={s.value}
                  max={Math.max(1, ...stageSeries.map((x) => x.value))}
                  tone={s.stage === 'Won' ? 'success' : s.stage === 'Lost' ? 'danger' : 'teal'}
                  label={`${s.stage} value`}
                />
                <span className="text-meta tabular-nums text-ink-secondary w-16 text-right">{s.count ? formatINR(s.value) : '—'}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Workload + territory */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader title={t('analytics.workload.title')} description={t('analytics.workload.desc')} />
          <div className="px-5 flex gap-4">
            <LegendDot color={chartColors.teal} label={t('analytics.workload.active')} />
            <LegendDot color="#D7DEE8" label={t('analytics.workload.spare')} />
          </div>
          <div className="h-60 px-2 pb-4 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workload} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axisProps} />
                <YAxis dataKey="name" type="category" width={92} {...axisProps} />
                <Tooltip cursor={{ fill: 'rgba(131,145,167,0.08)' }} content={<ChartTooltip />} />
                <Bar dataKey="activeLeads" name={t('analytics.workload.active')} stackId="w" fill={chartColors.teal} maxBarSize={22} />
                <Bar dataKey="spareCapacity" name={t('analytics.workload.spare')} stackId="w" fill="#D7DEE8" radius={[0, 4, 4, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('analytics.territory.title')} description={t('analytics.territory.desc')} />
          <div className="h-[17.25rem] px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={territoryValue} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" {...axisProps} interval={0} />
                <YAxis {...axisProps} />
                <Tooltip
                  cursor={{ fill: 'rgba(131,145,167,0.08)' }}
                  content={<ChartTooltip format={(v) => formatINR(Number(v))} />}
                />
                <Bar dataKey="value" name={t('analytics.territory.value')} fill={chartColors.navy} radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Lead source performance */}
      <Card className="overflow-hidden">
        <CardHeader title={t('analytics.sources.title')} description={t('analytics.sources.desc')} />
        <div className="overflow-x-auto">
          <table className="data-table min-w-[620px]">
            <thead>
              <tr>
                <th scope="col" className="pl-5">{t('analytics.sources.colSource')}</th>
                <th scope="col" className="text-right">{t('analytics.sources.colLeads')}</th>
                <th scope="col" className="text-right">{t('analytics.sources.colOpps')}</th>
                <th scope="col" className="text-right">{t('analytics.sources.colConv')}</th>
                <th scope="col" className="text-right pr-5">{t('analytics.sources.colValue')}</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.source} className="cursor-pointer" onClick={() => navigate(`/leads?source=${encodeURIComponent(s.source)}`)}>
                  <td className="pl-5 font-medium">{ts('source', s.source)}</td>
                  <td className="text-right">{s.leads}</td>
                  <td className="text-right">{s.opportunities}</td>
                  <td className="text-right">{pct(s.opportunities, s.leads)}%</td>
                  <td className="text-right pr-5">{s.valueLakhs ? formatINR(s.valueLakhs) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Risk */}
      <Card className="overflow-hidden">
        <CardHeader
          icon={AlertTriangle}
          title={t('analytics.risk.title')}
          description={
            <DataSourceNote kind="rule-based">{t('analytics.risk.desc')}</DataSourceNote>
          }
        />
        {risks.length === 0 ? (
          <EmptyState compact title={t('analytics.risk.empty')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col" className="pl-5">{t('analytics.risk.colOpp')}</th>
                  <th scope="col">{t('analytics.risk.colRisk')}</th>
                  <th scope="col">{t('analytics.risk.colSignals')}</th>
                  <th scope="col" className="text-right">{t('analytics.risk.colWin')}</th>
                  <th scope="col" className="pr-5">{t('analytics.risk.colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {risks.map((r) => {
                  const opp = opportunities.find((o) => o.id === r.opportunityId);
                  return (
                    <tr key={r.opportunityId} className="cursor-pointer align-top" onClick={() => navigate(`/opportunities?oppId=${r.opportunityId}`)}>
                      <td className="pl-5">
                        <p className="font-medium text-ink">{r.organizationName}</p>
                        <p className="text-meta text-ink-secondary">
                          <span className="font-mono">{r.opportunityId}</span> · {ts('stage', r.stage)} · {formatINR(r.valueLakhs)}
                        </p>
                      </td>
                      <td>
                        <span className={r.riskLevel === 'High' ? 'badge-danger' : r.riskLevel === 'Medium' ? 'badge-warning' : 'badge-success'}>
                          {ts('risk', r.riskLevel)}
                        </span>
                      </td>
                      <td>
                        <ul className="space-y-0.5">
                          {r.supportingSignals.map((s) => (
                            <li key={s} className="text-meta text-ink-secondary">{s}</li>
                          ))}
                        </ul>
                      </td>
                      <td className="text-right tabular-nums">{opp ? `${opp.winProbabilityIllustrative}%` : '—'}</td>
                      <td className="pr-5 text-meta text-ink-secondary max-w-[280px]">{r.recommendedAction}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-5 py-3 border-t border-line text-meta text-ink-secondary">
          {backendRiskIntel?.methodology_notice || t('analytics.risk.footnote')}
        </p>
      </Card>

      {analyticsError && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {analyticsError}
        </div>
      )}

      {/* Phase 6: Calibrated ML Lead Ranking & Expected Commercial Return */}
      <Card className="overflow-hidden">
        <CardHeader
          icon={Sparkles}
          title="Phase 6 — ML Conversion Ranking & Commercial Prioritization"
          description={
            <>
              Authoritative backend ranking from <span className="font-mono">/api/v1/predictions/lead-ranking</span>
              {mlRanking?.model_version ? ` (${mlRanking.model_version})` : ''}.
              {mlRanking?.is_fallback && (
                <span className="ml-2 badge-warning">Fallback: {mlRanking.fallback_reason || 'Heuristic'}</span>
              )}
              {backendOverview && (
                <span className="ml-2 text-ink-tertiary">
                  · Overview: {backendOverview.total_leads} leads, {backendOverview.lead_to_opportunity_rate_pct}% conv.
                </span>
              )}
            </>
          }
          action={
            <button
              type="button"
              disabled={rankingLoading}
              onClick={handleRunRanking}
              className="btn-secondary text-xs py-1.5"
            >
              {rankingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Refresh Ranking
            </button>
          }
        />
        {!mlRanking || mlRanking.ranked_leads.length === 0 ? (
          <EmptyState compact title="No ranked leads returned yet. Create or seed leads to run ML prioritization." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[680px]">
              <thead>
                <tr>
                  <th scope="col" className="pl-5">Rank</th>
                  <th scope="col">Account / Lead</th>
                  <th scope="col" className="text-right">90d Conv. Prob</th>
                  <th scope="col">Tier</th>
                  <th scope="col" className="text-right">Expected Potential</th>
                  <th scope="col" className="pr-5">Recommended Action</th>
                </tr>
              </thead>
              <tbody>
                {mlRanking.ranked_leads.slice(0, 12).map((item) => (
                  <tr
                    key={item.lead_id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/leads/${item.lead_id}`)}
                  >
                    <td className="pl-5 font-mono font-semibold">#{item.rank}</td>
                    <td>
                      <p className="font-medium text-ink">{item.organization_name || item.lead_id}</p>
                      <p className="text-meta text-ink-secondary font-mono">{item.lead_code || item.lead_id}</p>
                    </td>
                    <td className="text-right font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {Math.round(Number(item.conversion_probability || 0) * 100)}%
                    </td>
                    <td>
                      <span className="badge-teal">{item.tier || 'Evaluated'}</span>
                    </td>
                    <td className="text-right font-mono">
                      {item.expected_value_lakhs !== undefined ? formatINR(Number(item.expected_value_lakhs)) : '—'}
                    </td>
                    <td className="pr-5 text-meta text-ink-secondary max-w-[260px]">
                      {item.recommended_action || 'Review account details'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Phase 7: AI Model Monitoring, Artifact Readiness & Drift Detection */}
      <Card>
        <CardHeader
          icon={Activity}
          title="Phase 7 — AI Model Monitoring, Artifact Health & Covariate Drift"
          description="Live telemetry from /api/v1/monitoring/health, /performance, and /drift."
          action={
            <button
              type="button"
              disabled={driftLoading}
              onClick={handleRunDrift}
              className="btn-secondary text-xs py-1.5"
            >
              {driftLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
              Run Drift Check
            </button>
          }
        />
        <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-lg border border-line bg-surface-subtle space-y-1">
            <p className="eyebrow">AI Subsystem Readiness</p>
            <p className="text-sm font-semibold text-ink flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              Status: {healthReport?.status || 'Checking...'}
            </p>
            <p className="text-meta text-ink-secondary">
              Artifacts: {healthReport?.artifacts?.valid ? 'Verified (.joblib valid)' : 'Inspection pending'} · Version {healthReport?.artifacts?.model_version || 'v1.0.0'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-line bg-surface-subtle space-y-1">
            <p className="eyebrow">Prediction Feedback Ledger</p>
            <p className="text-sm font-semibold text-ink">
              {perfReport?.verified_feedback_count ?? 0} Verified · {perfReport?.subjective_feedback_count ?? 0} Subjective
            </p>
            <p className="text-meta text-ink-secondary">
              Ground-truth outcomes segregated from subjective rep notes ({perfReport?.model_name || 'conversion_model'}).
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-line bg-surface-subtle space-y-1">
            <p className="eyebrow">Covariate & Prediction Drift</p>
            {driftReport ? (
              <>
                <p className="text-sm font-semibold text-ink">
                  {driftReport.drift_detected ? `Drift Alert (${driftReport.overall_drift_severity || 'Moderate'})` : 'No Significant Drift'}
                </p>
                <p className="text-meta text-ink-secondary">
                  Evaluated {driftReport.sample_size ?? leads.length} active CRM leads.
                </p>
              </>
            ) : (
              <p className="text-meta text-ink-secondary">Click “Run Drift Check” to evaluate active CRM features against training baseline.</p>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};
