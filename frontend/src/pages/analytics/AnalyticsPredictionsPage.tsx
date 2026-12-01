import React, { useMemo, useState } from 'react';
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
import { AlertTriangle, Gauge, Kanban, PieChart, Timer, UserCheck, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { intlLocale } from '@/i18n';
import {
  computeFunnelMetrics,
  computeOpportunityRiskIntelligence,
  computeRepWorkloadData,
  computeSourceAttribution,
} from '@/services/analyticsService';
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
  const { leads, opportunities, representatives, territories, tasks, assignmentLogs } = usePharmaLead();
  const [acqMode, setAcqMode] = useState<'daily' | 'cumulative'>('cumulative');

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
          {t('analytics.risk.footnote')}
        </p>
      </Card>
    </div>
  );
};
