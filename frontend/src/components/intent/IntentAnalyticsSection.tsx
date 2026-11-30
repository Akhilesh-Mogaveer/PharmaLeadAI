import React from 'react';
import {
  IntentRadarAnalytics,
} from '@/types/intentRadar';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  Radio,
  MapPin,
  TrendingUp,
  AlertCircle,
  ShieldCheck,
  Building2,
  Calendar,
} from 'lucide-react';
import { formatINR } from '@/utils/formatters';

interface IntentAnalyticsSectionProps {
  analytics: IntentRadarAnalytics;
  isMockFallback: boolean;
}

export const IntentAnalyticsSection: React.FC<IntentAnalyticsSectionProps> = ({
  analytics,
  isMockFallback,
}) => {
  // Format radar data
  const radarData = analytics.categories.map((c) => ({
    category: c.category.replace(' announcements', '').replace(' laboratory', ' Lab'),
    intentScore: c.avgIntentScore,
    count: c.count * 15, // Scale for visual balance
  }));

  const totalBudgetLakhs = analytics.categories.reduce((s, c) => s + c.totalEstimatedLakhs, 0);

  return (
    <div className="space-y-4">
      {/* KPI Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="enterprise-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Observed Buying Signals</span>
            <Radio className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {analytics.totalSignals}
          </p>
          <p className="text-[11px] text-teal-600 mt-0.5">Scanned from public registries</p>
        </div>

        <div className="enterprise-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>High-Intent Signals (≥85)</span>
            <TrendingUp className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-rose-600 mt-1">
            {analytics.surgingCount}
          </p>
          <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">Immediate commercial priority</p>
        </div>

        <div className="enterprise-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Unlinked to CRM Leads</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
            {analytics.unlinkedCount}
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">New territory opportunities</p>
        </div>

        <div className="enterprise-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Identified Procurement Value</span>
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {formatINR(totalBudgetLakhs)}
          </p>
          <p className="text-[11px] text-indigo-600 mt-0.5">Summed RFP & expansion estimates</p>
        </div>
      </div>

      {/* Row: Radar Polar Chart + Location Breakdown Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Radar Polar Chart */}
        <div className="enterprise-card p-5 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-teal-600" />
                Multi-Axial Buying Intent by Category
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                0–100 Intent Intensity
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparative commercial intent velocity across expansions, tenders, and clinical RFIs.
            </p>
          </div>

          <div className="h-64 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} margin={{ top: 8, right: 20, bottom: 8, left: 20 }}>
                <PolarGrid stroke="#334155" strokeDasharray="3 3" opacity={0.5} />
                <PolarAngleAxis
                  dataKey="category"
                  tick={{ fill: '#94A3B8', fontSize: 10, fontWeight: 500 }}
                />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#475569" fontSize={9} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#FFF',
                  }}
                />
                <Radar
                  name="Mean Intent Score"
                  dataKey="intentScore"
                  stroke="#14B8A6"
                  fill="#0D9488"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
            <span>High Intensity: Procurement RFPs & Hospital Expansions</span>
            <span>Refreshed: {analytics.lastScannedAt}</span>
          </div>
        </div>

        {/* Location Geographic Distribution Table */}
        <div className="enterprise-card p-5 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-indigo-600" />
                Territory Signal Concentration
              </h3>
              <span className="text-[10px] font-mono text-slate-400">
                {analytics.locations.length} Cities Active
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Geographic clustering of verified notices across healthcare regional clusters.
            </p>
          </div>

          <div className="overflow-x-auto my-2">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2 px-3">City / Territory</th>
                  <th className="py-2 px-3">Signals</th>
                  <th className="py-2 px-3">High-Intent</th>
                  <th className="py-2 px-3">Dominant Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.locations.map((loc) => (
                  <tr key={loc.city} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                      {loc.city} <span className="text-slate-400 font-normal">({loc.state})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium">
                      {loc.signalCount}
                    </td>
                    <td className="py-2.5 px-3">
                      {loc.highIntentCount > 0 ? (
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                          {loc.highIntentCount} 🔥
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {loc.dominantCategory}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2 flex justify-between">
            <span>Top cluster: Bengaluru Metro (3 signals, 2 high-intent)</span>
            {isMockFallback && <span className="font-mono text-amber-600">Dev Mock Data</span>}
          </div>
        </div>
      </div>
    </div>
  );
};
