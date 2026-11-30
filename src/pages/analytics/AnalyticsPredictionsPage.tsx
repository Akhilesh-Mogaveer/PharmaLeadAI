import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Clock, Sparkles, TrendingUp } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { computeFunnelMetrics, getAcquisitionTrendSeries } from '@/services/analyticsService';
import { DemoNoticeBanner } from '@/components/status/Badges';
import { formatINR } from '@/utils/formatters';

export const AnalyticsPredictionsPage: React.FC = () => {
  const { leads, opportunities, representatives, territories } = usePharmaLead();

  const acquisitionSeries = useMemo(() => getAcquisitionTrendSeries('30d'), []);
  const funnelSeries = useMemo(() => computeFunnelMetrics(leads, opportunities), [leads, opportunities]);

  const conversionByEntity = useMemo(() => {
    const types = [
      'Multispecialty Hospital',
      'Diagnostic Laboratory',
      'Specialty Clinic',
      'Distributor',
      'Research Institution',
      'Pharmacy',
    ];
    return types.map((entity) => {
      const entityLeads = leads.filter((l) => l.entityType === entity);
      const converted = entityLeads.filter(
        (l) => l.status === 'Assigned' || l.status === 'Converted'
      ).length;
      return {
        entity: entity.replace('Multispecialty ', '').replace(' Laboratory', ' Lab'),
        leads: entityLeads.length,
        progressed: converted,
      };
    });
  }, [leads]);

  const conversionBySource = useMemo(() => {
    const map: Record<string, { name: string; count: number; avgScore: number }> = {};
    leads.forEach((l) => {
      const short = l.leadSource.split(' (')[0].replace('Website Technical Inquiry', 'Web Inquiry');
      if (!map[short]) map[short] = { name: short, count: 0, avgScore: 0 };
      map[short].count += 1;
      map[short].avgScore += l.qualificationScore;
    });
    return Object.values(map).map((x) => ({
      ...x,
      avgScore: Math.round(x.avgScore / Math.max(1, x.count)),
    }));
  }, [leads]);

  const stageVelocityData = [
    { stage: 'New → Qualified', avgDays: 1.2 },
    { stage: 'Qualified → Assigned', avgDays: 0.8 },
    { stage: 'Assigned → Contacted', avgDays: 2.4 },
    { stage: 'Contacted → Demo', avgDays: 5.1 },
    { stage: 'Demo → Negotiation', avgDays: 8.6 },
    { stage: 'Negotiation → Close', avgDays: 11.4 },
  ];

  const ageingBuckets = useMemo(() => {
    const active = opportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
    return [
      { bucket: '0–3 Days', count: active.filter((o) => o.daysInStage <= 3).length, fill: '#0D9488' },
      { bucket: '4–7 Days', count: active.filter((o) => o.daysInStage > 3 && o.daysInStage <= 7).length, fill: '#1E3A6A' },
      { bucket: '8–13 Days', count: active.filter((o) => o.daysInStage > 7 && o.daysInStage < 14).length, fill: '#6366F1' },
      { bucket: '≥14 Days (Stalled)', count: active.filter((o) => o.daysInStage >= 14).length, fill: '#D97706' },
    ];
  }, [opportunities]);

  const totalPipelineLakhs = opportunities
    .filter((o) => o.stage !== 'Lost')
    .reduce((s, o) => s + o.estimatedValueLakhs, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Commercial Analytics & Pipeline Telemetry
        </h1>
        <p className="text-sm text-slate-500">
          Acquisition trends, entity & source conversion, stage cycle times, territory output, and synthetic predictive indicators.
        </p>
      </div>

      <DemoNoticeBanner message="Analytics Contract: GET /api/analytics/overview — Displays live aggregations from seeded frontend records alongside synthetic cycle-time benchmarks." />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="enterprise-card p-4">
          <span className="text-xs text-slate-500">Total Pipeline Value (Illustrative)</span>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {formatINR(totalPipelineLakhs)}
          </p>
          <p className="text-[11px] text-teal-600 mt-1">Across {opportunities.length} tracked opportunities</p>
        </div>
        <div className="enterprise-card p-4">
          <span className="text-xs text-slate-500">Avg Lead-to-Opportunity Time</span>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">2.0 Days</p>
          <p className="text-[11px] text-teal-600 mt-1">Down from 5.4 days manual baseline (synthetic)</p>
        </div>
        <div className="enterprise-card p-4">
          <span className="text-xs text-slate-500">Mean Qualification Score</span>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {Math.round(leads.reduce((s, l) => s + l.qualificationScore, 0) / Math.max(1, leads.length))}/100
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Weighted across {leads.length} institutional leads</p>
        </div>
        <div className="enterprise-card p-4">
          <span className="text-xs text-slate-500">Opportunities Aged ≥14 Days</span>
          <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
            {opportunities.filter((o) => o.daysInStage >= 14 && o.stage !== 'Won' && o.stage !== 'Lost').length}
          </p>
          <p className="text-[11px] text-amber-700 mt-1">Flagged for SLA escalation</p>
        </div>
      </div>

      {/* Row 1: Acquisition + Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-1">Lead Acquisition & Assignment Trajectory</h2>
          <p className="text-xs text-slate-500 mb-3">30-day synthetic commercial intake curve</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={acquisitionSeries} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="captured" name="Captured" stroke="#1E3A6A" fill="#1E3A6A" fillOpacity={0.14} />
                <Area type="monotone" dataKey="qualified" name="Qualified" stroke="#0D9488" fill="#0D9488" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-1">Lead Conversion Funnel</h2>
          <p className="text-xs text-slate-500 mb-3">Progression from capture to closed-won agreements</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelSeries} layout="vertical" margin={{ top: 4, right: 18, left: 24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis dataKey="stage" type="category" width={118} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Records" radius={[0, 4, 4, 0]}>
                  {funnelSeries.map((e, i) => (
                    <Cell key={i} fill={e.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Conversion by Entity, Conversion by Source, Stage Velocity & Ageing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-1">Conversion by Entity Type</h2>
          <p className="text-xs text-slate-500 mb-3">Institutional segment responsiveness</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={conversionByEntity} margin={{ top: 6, right: 8, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="entity" tick={{ fontSize: 10, fill: '#64748B' }} angle={-18} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="leads" name="Captured" fill="#1E3A6A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="progressed" name="Assigned / Won" fill="#0D9488" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-1">Average Time in Each Stage (Days)</h2>
          <p className="text-xs text-slate-500 mb-3">Cycle velocity across commercial stages</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageVelocityData} layout="vertical" margin={{ top: 4, right: 16, left: 26, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis dataKey="stage" type="category" width={118} tick={{ fontSize: 10, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="avgDays" name="Avg Days" fill="#4F46E5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-1">Opportunity Ageing Distribution</h2>
          <p className="text-xs text-slate-500 mb-3">Open pipeline dwell-time buckets</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageingBuckets} margin={{ top: 6, right: 8, left: -20, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: '#64748B' }} interval={0} angle={-12} textAnchor="end" />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Open Deals" radius={[3, 3, 0, 0]}>
                  {ageingBuckets.map((b, i) => (
                    <Cell key={i} fill={b.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Territory & Representative Performance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-teal-600" /> Territory Pipeline & Coverage Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2">Territory</th>
                  <th className="py-2">Leads</th>
                  <th className="py-2">Pipeline</th>
                  <th className="py-2">Source Quality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {territories.slice(0, 5).map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 font-medium">{t.name}</td>
                    <td className="py-2.5 font-mono">{t.activeLeadsCount}</td>
                    <td className="py-2.5 font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {formatINR(t.pipelineValueLakhs)}
                    </td>
                    <td className="py-2.5 font-mono">{t.targetCoveragePct}% target</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" /> Representative SLA & Conversion Leaderboard
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2">Specialist</th>
                  <th className="py-2">Source Mix</th>
                  <th className="py-2">Win Rate</th>
                  <th className="py-2">Avg SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {representatives.slice(0, 5).map((r, i) => (
                  <tr key={r.id}>
                    <td className="py-2.5 font-medium">
                      {r.name} <span className="text-slate-400">({r.city})</span>
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {conversionBySource[i % conversionBySource.length]?.name || 'Demo Req'}
                    </td>
                    <td className="py-2.5 font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {r.conversionRatePct}%
                    </td>
                    <td className="py-2.5 font-mono">{r.avgResponseHours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SEPARATE PREDICTIVE INTELLIGENCE SECTION — EXPLICITLY LABELLED */}
      <div className="enterprise-card p-5 border-2 border-dashed border-indigo-300 dark:border-indigo-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Predictive Conversion & Slippage Intelligence
              </h2>
              <p className="text-xs text-slate-500">
                Heuristic deal propensity & risk classification preview
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            Demonstration data — model not connected.
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300">
          The propensity percentages below are deterministic rule-derived synthetic estimates for UI demonstration—not outputs of a trained machine-learning model. Prediction Timestamp:{' '}
          <span className="font-mono">2026-11-30 13:00 IST</span> • Model Status:{' '}
          <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
            OFFLINE_MOCK_HEURISTIC
          </span>
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Opportunity</th>
                <th className="py-2.5 px-3">Illustrative Conversion Propensity</th>
                <th className="py-2.5 px-3">Slippage Risk Classification</th>
                <th className="py-2.5 px-3">Primary Influencing Heuristic Factors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {opportunities
                .filter((o) => o.stage !== 'Won' && o.stage !== 'Lost')
                .slice(0, 5)
                .map((opp) => {
                  const highRisk = opp.daysInStage >= 14;
                  return (
                    <tr key={opp.id}>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {opp.organizationName} ({opp.id})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Stage: {opp.stage} • {formatINR(opp.estimatedValueLakhs)}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">
                        {opp.winProbabilityIllustrative}% (Illustrative)
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded border font-semibold text-[11px] ${
                            highRisk
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-teal-50 text-teal-700 border-teal-200'
                          }`}
                        >
                          {highRisk ? 'High Slippage Risk' : 'Low / On-Track'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {highRisk
                          ? `Dwell time ${opp.daysInStage} days in ${opp.stage}; rep workload ≥90%`
                          : `Lead score ${opp.leadScore}/100 + verified stakeholder demo scheduled`}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
