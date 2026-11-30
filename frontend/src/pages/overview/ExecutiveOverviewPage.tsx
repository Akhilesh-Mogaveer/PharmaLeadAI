import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import {
  ArrowUpRight,
  HelpCircle,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  UserCheck,
  Building2,
  Filter,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  computeFunnelMetrics,
  computeRepWorkloadData,
  getAcquisitionTrendSeries,
} from '@/services/analyticsService';
import { PriorityBadge, ScorePill } from '@/components/status/Badges';
import { formatINR } from '@/utils/formatters';

export const ExecutiveOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentRole,
    leads,
    opportunities,
    representatives,
    tasks,
    activities,
    assignmentLogs,
  } = usePharmaLead();

  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [areaFilter, setAreaFilter] = useState<string>('All');

  // Role-adapted scoped subset when viewing as Sales Representative or BD Manager
  const scopedLeads = useMemo(() => {
    let base = leads;
    if (currentRole === 'Sales Representative') {
      base = leads.filter((l) => l.assignedRepId === 'REP-01' || (!l.assignedRepId && l.city === 'Bengaluru'));
    } else if (currentRole === 'Business Development Manager') {
      base = leads.filter(
        (l) =>
          l.entityType === 'Distributor' ||
          l.entityType === 'Multispecialty Hospital' ||
          l.entityType === 'Research Institution'
      );
    }
    if (areaFilter !== 'All') {
      base = base.filter((l) => l.therapeuticArea === areaFilter);
    }
    return base;
  }, [leads, currentRole, areaFilter]);

  const totalLeads = scopedLeads.length;
  const qualifiedLeads = scopedLeads.filter((l) => l.qualificationScore >= 65 && l.status !== 'Duplicate Review').length;
  const hotLeads = scopedLeads.filter((l) => l.priority === 'Hot').length;
  const pendingAssignments = scopedLeads.filter((l) => !l.assignedRepId && l.status === 'Qualified').length;
  const activeOpps = opportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
  const conversionRate = totalLeads > 0 ? ((opportunities.filter((o) => o.stage !== 'Lost').length / totalLeads) * 100).toFixed(1) : '0.0';

  const trendData = useMemo(() => getAcquisitionTrendSeries(dateRange), [dateRange]);
  const funnelData = useMemo(() => computeFunnelMetrics(scopedLeads, opportunities), [scopedLeads, opportunities]);
  const repWorkloadData = useMemo(() => computeRepWorkloadData(representatives), [representatives]);

  const territoryChartData = useMemo(() => {
    const cities = ['Bengaluru', 'Mumbai', 'Hyderabad', 'Chennai', 'Mangaluru', 'Mysuru', 'Delhi', 'Shivamogga'];
    return cities.map((city) => {
      const cityLeads = leads.filter((l) => l.city === city);
      return {
        city,
        leads: cityLeads.length,
        hot: cityLeads.filter((l) => l.priority === 'Hot').length,
      };
    });
  }, [leads]);

  const sourceChartData = useMemo(() => {
    const counts: Record<string, { source: string; short: string; total: number; avgScore: number }> = {};
    scopedLeads.forEach((l) => {
      const short = l.leadSource.split(' (')[0].replace('Website Technical Inquiry', 'Web Tech').replace('Product Demo Request', 'Demo Req').replace('Institutional Tender Portal', 'Tender Portal');
      if (!counts[l.leadSource]) {
        counts[l.leadSource] = { source: l.leadSource, short, total: 0, avgScore: 0 };
      }
      counts[l.leadSource].total += 1;
      counts[l.leadSource].avgScore += l.qualificationScore;
    });
    return Object.values(counts).map((c) => ({
      ...c,
      avgScore: Math.round(c.avgScore / Math.max(1, c.total)),
    }));
  }, [scopedLeads]);

  const therapeuticConversionData = useMemo(() => {
    const areas = ['Oncology', 'Diagnostics', 'Cardiology', 'Vaccines', 'Neurology'];
    return areas.map((area) => {
      const areaLeads = leads.filter((l) => l.therapeuticArea === area);
      const areaOpps = opportunities.filter((o) => o.therapeuticArea === area && o.stage !== 'Lost');
      return {
        area,
        leads: areaLeads.length,
        opportunities: areaOpps.length,
        valueLakhs: areaOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0),
      };
    });
  }, [leads, opportunities]);

  const stalledOpportunities = opportunities.filter(
    (o) => o.daysInStage >= 14 && o.stage !== 'Won' && o.stage !== 'Lost'
  );

  const kpis = [
    {
      label: 'Total Commercial Leads',
      value: totalLeads,
      delta: '+14.2% vs prior 30d',
      tooltip: 'Total B2B healthcare institutional & distributor inquiries in current view.',
      spark: [42, 48, 51, 59, 64, 72],
      onClick: () => navigate('/leads'),
    },
    {
      label: 'Qualified Leads (≥65)',
      value: qualifiedLeads,
      delta: '+18.5% qualification lift',
      tooltip: 'Leads passing organization fit, purchase intent, and consent checks.',
      spark: [28, 31, 35, 39, 44, 52],
      onClick: () => navigate('/leads?status=Qualified'),
    },
    {
      label: 'High-Priority (Hot)',
      value: hotLeads,
      delta: '+3 urgent demos',
      tooltip: 'Leads scoring ≥ 80/100 requiring <4h territory specialist response.',
      spark: [15, 18, 17, 22, 25, 29],
      onClick: () => navigate('/leads?priority=Hot'),
    },
    {
      label: 'Pending Assignments',
      value: pendingAssignments,
      delta: pendingAssignments > 0 ? 'Action required' : 'Queue clear',
      tooltip: 'Qualified leads awaiting human approval in Intelligent Assignment Center.',
      spark: [8, 7, 9, 6, 5, pendingAssignments],
      highlightAmber: pendingAssignments > 0,
      onClick: () => navigate('/assignment'),
    },
    {
      label: 'Active Opportunities',
      value: activeOpps.length,
      delta: `${formatINR(activeOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0))} pipeline`,
      tooltip: 'Open commercial deals across Qualified through Negotiation stages (illustrative value).',
      spark: [30, 34, 38, 41, 45, 49],
      onClick: () => navigate('/opportunities'),
    },
    {
      label: 'Lead-to-Pipeline Rate',
      value: `${conversionRate}%`,
      delta: '+4.1 pts vs Q3',
      tooltip: 'Share of captured leads progressing to active commercial opportunities.',
      spark: [52, 54, 57, 58, 61, 63],
      onClick: () => navigate('/analytics'),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="w-full relative min-h-[calc(100vh-4rem)] text-slate-900 dark:text-slate-100"
      style={{
        backgroundImage: `linear-gradient(to right, rgba(11, 22, 44, 0.65) 0%, rgba(11, 22, 44, 0.45) 55%, rgba(11, 22, 44, 0.20) 100%), url('/bg_image.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'right center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <div className="max-w-[1600px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Executive Commercial Overview Header Card */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-card">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Executive Commercial Overview
              </h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800">
                {currentRole} View
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              {currentRole === 'Sales Representative'
                ? 'Focused on Bengaluru Oncology & assigned institutional accounts (Ananya Rao).'
                : currentRole === 'Business Development Manager'
                ? 'Focused on institutional hospital networks, cold-chain distributors, and strategic partnerships.'
                : 'Pan-India B2B pharmaceutical lead qualification, territory capacity, and commercial pipeline velocity.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-xs">
              <Filter className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                aria-label="Filter by therapeutic area"
                className="text-xs font-semibold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">All Therapeutic Areas</option>
                <option value="Oncology" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Oncology</option>
                <option value="Diagnostics" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Diagnostics</option>
                <option value="Cardiology" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Cardiology</option>
                <option value="Vaccines" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Vaccines</option>
                <option value="Neurology" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Neurology</option>
              </select>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 shadow-xs">
              {(['7d', '30d', '90d'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setDateRange(r)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    dateRange === r
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  {r === '7d' ? 'Last 7D' : r === '30d' ? 'Last 30D' : 'Quarter (90D)'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Synthetic Demonstration Data Strip */}
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-card text-xs text-slate-600 dark:text-slate-300">
          <div className="w-2 h-2 rounded-full bg-teal-500 animate-pulse shrink-0" />
          <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <span className="leading-relaxed">
            <strong className="font-semibold text-slate-900 dark:text-white">Synthetic Demonstration Data:</strong> All KPIs, trend curves, and commercial values represent seeded Indian B2B pharmaceutical scenarios. Click any KPI or chart bar to drill into filtered records.
          </span>
        </div>

        {/* 6 Solid White KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3.5">
          {kpis.map((kpi) => (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              title={kpi.tooltip}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 text-left hover:border-teal-500/80 hover:shadow-lg transition-all group flex flex-col justify-between shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug">
                {kpi.label}
              </span>
              <span title={kpi.tooltip} className="text-slate-400 group-hover:text-teal-600">
                <HelpCircle className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {kpi.value}
              </span>
              {/* Mini trend bars */}
              <div className="flex items-end gap-0.5 h-6">
                {kpi.spark.map((v, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${Math.max(25, Math.min(100, v + 25))}%` }}
                    className={`w-1 rounded-sm ${
                      idx === kpi.spark.length - 1
                        ? kpi.highlightAmber
                          ? 'bg-amber-500'
                          : 'bg-teal-600'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span
                className={
                  kpi.highlightAmber
                    ? 'text-amber-700 dark:text-amber-400 font-medium'
                    : 'text-teal-700 dark:text-teal-400 font-medium'
                }
              >
                {kpi.delta}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </button>
        ))}
      </div>

      {/* Primary Charts Row: 1. Lead Acquisition Trend & 2. Lead Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="enterprise-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Lead Acquisition & Qualification Velocity
              </h2>
              <p className="text-xs text-slate-500">
                Captured vs qualified vs rep-assigned trajectory ({dateRange.toUpperCase()} synthetic window)
              </p>
            </div>
            <button
              onClick={() => navigate('/leads')}
              className="text-xs text-teal-700 dark:text-teal-400 font-medium hover:underline flex items-center gap-1"
            >
              View Leads <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradCaptured" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E3A6A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1E3A6A" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradQualified" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, borderColor: '#CBD5E1', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="captured"
                  name="Captured"
                  stroke="#1E3A6A"
                  strokeWidth={2}
                  fill="url(#gradCaptured)"
                />
                <Area
                  type="monotone"
                  dataKey="qualified"
                  name="Qualified"
                  stroke="#0D9488"
                  strokeWidth={2}
                  fill="url(#gradQualified)"
                />
                <Area
                  type="monotone"
                  dataKey="assigned"
                  name="Assigned"
                  stroke="#4F46E5"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Commercial Lead Funnel
              </h2>
              <p className="text-xs text-slate-500">Click any stage bar to inspect records</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={funnelData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 24, bottom: 0 }}
                onClick={(state) => {
                  if (state?.activeLabel) {
                    if (String(state.activeLabel).includes('Pipeline') || String(state.activeLabel).includes('Won')) {
                      navigate('/opportunities');
                    } else {
                      navigate('/leads');
                    }
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="stage"
                  type="category"
                  width={118}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Records" radius={[0, 4, 4, 0]} className="cursor-pointer">
                  {funnelData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Charts Row: 3. Therapeutic Conversion, 4. Territory Distribution, 5. Rep Workload, 6. Source Effectiveness */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 3. Conversion Performance by Therapeutic Area */}
        <div className="enterprise-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            3. Conversion by Therapeutic Area
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Click bar to filter Lead Intelligence</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={therapeuticConversionData}
                margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                onClick={(s) => {
                  if (s?.activeLabel) navigate(`/leads?area=${encodeURIComponent(String(s.activeLabel))}`);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="area" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="leads" name="Leads" fill="#1E3A6A" radius={[3, 3, 0, 0]} className="cursor-pointer" />
                <Bar dataKey="opportunities" name="Opportunities" fill="#0D9488" radius={[3, 3, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Territory-wise Lead Distribution */}
        <div className="enterprise-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            4. Territory City Distribution
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Click city to filter regional records</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={territoryChartData}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                onClick={(s) => {
                  if (s?.activeLabel) navigate(`/leads?city=${encodeURIComponent(String(s.activeLabel))}`);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" tick={{ fontSize: 9, fill: '#64748B' }} interval={0} angle={-22} textAnchor="end" height={36} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="leads" name="Total Leads" fill="#2A4E8C" radius={[3, 3, 0, 0]} className="cursor-pointer" />
                <Bar dataKey="hot" name="Hot Leads" fill="#0D9488" radius={[3, 3, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Representative Workload Distribution */}
        <div className="enterprise-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            5. Rep Workload & Capacity
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Active assignments vs spare capacity</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={repWorkloadData}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                onClick={() => navigate('/territories')}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#64748B' }} interval={0} angle={-20} textAnchor="end" height={36} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="activeLeads" stackId="cap" name="Active" fill="#4F46E5" className="cursor-pointer" />
                <Bar dataKey="spareCapacity" stackId="cap" name="Open Slots" fill="#CBD5E1" radius={[3, 3, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Lead Source Effectiveness */}
        <div className="enterprise-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            6. Lead Source Avg Score
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Mean qualification score by channel</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sourceChartData}
                margin={{ top: 4, right: 6, left: -20, bottom: 0 }}
                onClick={(s) => {
                  const found = sourceChartData.find((item) => item.short === s?.activeLabel);
                  if (found) navigate(`/leads?source=${encodeURIComponent(found.source)}`);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="short" tick={{ fontSize: 9, fill: '#64748B' }} interval={0} angle={-20} textAnchor="end" height={36} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="avgScore" name="Avg Score" fill="#0F766E" radius={[3, 3, 0, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Actionable Operational Panels: AI Business Insights, High-Priority Leads, Stalled Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* AI-Generated Grounded Commercial Insights */}
        <div className="enterprise-card p-5 lg:col-span-4 border-t-2 border-t-indigo-600">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Grounded Commercial Briefings
                </h2>
                <p className="text-[11px] text-slate-500">Rule-based synthesis from live CRM state</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/copilot')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Copilot
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-md bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/60">
              <p className="font-semibold text-slate-900 dark:text-white">
                Bengaluru Oncology Momentum (2 Hot Leads)
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                <strong>ABC Multispecialty Hospital (92/100)</strong> has its tumour board demo scheduled Dec 2, while{' '}
                <strong>Vidhana Oncology (88/100)</strong> is ready for Ananya Rao in Assignment Center.
              </p>
              <button
                onClick={() => navigate('/leads/LEAD-1001')}
                className="mt-2 text-indigo-700 dark:text-indigo-300 font-medium inline-flex items-center gap-1 hover:underline"
              >
                Inspect ABC Hospital Dossier <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3 rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60">
              <p className="font-semibold text-slate-900 dark:text-white">
                Capacity Bottleneck — Mumbai & Delhi
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Vikram Malhotra (100% capacity) and Arjun Mehta (91% capacity) hold {stalledOpportunities.length} opportunities stalled ≥14 days totalling ₹2.23 Cr illustrative value.
              </p>
              <button
                onClick={() => navigate('/assignment')}
                className="mt-2 text-amber-800 dark:text-amber-300 font-medium inline-flex items-center gap-1 hover:underline"
              >
                Rebalance in Assignment Center <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* High-Priority Leads */}
        <div className="enterprise-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                High-Priority Institutional Leads
              </h2>
              <p className="text-xs text-slate-500">Top explainable qualification scores</p>
            </div>
            <button
              onClick={() => navigate('/leads?priority=Hot')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              See all Hot
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {scopedLeads
              .filter((l) => l.status !== 'Duplicate Review')
              .sort((a, b) => b.qualificationScore - a.qualificationScore)
              .slice(0, 5)
              .map((lead) => (
                <div
                  key={lead.id}
                  onClick={() => navigate(`/leads/${lead.id}`)}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 -mx-2 rounded cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {lead.organizationName}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{lead.id}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {lead.city} • {lead.therapeuticArea} • {lead.assignedRepName || 'Unassigned'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ScorePill score={lead.qualificationScore} />
                    <PriorityBadge priority={lead.priority} />
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Stalled Opportunities */}
        <div className="enterprise-card p-5 lg:col-span-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Stalled Opportunities
              </h2>
            </div>
            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              ≥14d idle
            </span>
          </div>

          <div className="space-y-2.5">
            {stalledOpportunities.map((opp) => (
              <div
                key={opp.id}
                onClick={() => navigate('/opportunities')}
                className="p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:border-amber-400 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {opp.organizationName}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-amber-700">
                    {opp.daysInStage}d
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {opp.stage} • {formatINR(opp.estimatedValueLakhs)} • {opp.assignedRepName}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2">
                  {opp.nextActionSummary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Recent Assignments, Upcoming Follow-ups, Recent System Activity */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Recent Assignments */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-teal-600" />
              Recent Assignments
            </h3>
            <button
              onClick={() => navigate('/assignment')}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
            >
              Center
            </button>
          </div>
          <div className="space-y-3">
            {assignmentLogs.slice(0, 3).map((log) => (
              <div key={log.id} className="text-xs border-l-2 border-teal-500 pl-3 py-0.5">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {log.organizationName} → {log.finalRepName}
                </p>
                <p className="text-slate-500 mt-0.5 line-clamp-2">{log.reason}</p>
                <p className="text-[10px] font-mono text-slate-400 mt-1">{log.timestamp}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Follow-ups */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              Upcoming & Overdue Follow-ups
            </h3>
            <button
              onClick={() => navigate('/tasks')}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
            >
              All Tasks
            </button>
          </div>
          <div className="space-y-2.5">
            {tasks
              .filter((t) => t.status !== 'Completed')
              .slice(0, 4)
              .map((task) => (
                <div
                  key={task.id}
                  onClick={() => navigate('/tasks')}
                  className="flex items-start justify-between gap-2 text-xs p-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white truncate">{task.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {task.organizationName} • {task.assignedRepName}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      task.status === 'Overdue'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {task.dueDate}
                  </span>
                </div>
              ))}
          </div>
        </div>

        {/* Recent System Activity */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              Recent System Activity
            </h3>
            <button
              onClick={() => navigate('/compliance')}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
            >
              Audit Logs
            </button>
          </div>
          <div className="space-y-2.5">
            {activities.slice(0, 4).map((act) => (
              <div key={act.id} className="text-xs flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {act.title}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {act.organizationName} • {act.actor}
                  </p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{act.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </motion.div>
  );
};
