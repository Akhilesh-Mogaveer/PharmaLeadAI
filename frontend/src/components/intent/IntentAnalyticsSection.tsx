import React from 'react';
import { tx } from '@/i18n';
import { IntentRadarAnalytics } from '@/types/intentRadar';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import { formatINR } from '@/utils/formatters';

interface IntentAnalyticsSectionProps {
  analytics: IntentRadarAnalytics;
  isMockFallback: boolean;
}

export const IntentAnalyticsSection: React.FC<IntentAnalyticsSectionProps> = ({
  analytics,
  isMockFallback,
}) => {
  const radarData = analytics.categories.map((c) => ({
    category: c.category.replace(' announcements', '').replace(' laboratory', ' Lab'),
    intentScore: c.avgIntentScore,
  }));

  const totalBudgetLakhs = analytics.categories.reduce((s, c) => s + c.totalEstimatedLakhs, 0);

  return (
    <div className="space-y-4">
      {/* Compact KPI Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="enterprise-card p-4">
          <p className="text-xs font-medium text-slate-500">{tx('auto.ahn7nk')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {analytics.totalSignals}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{tx('auto.82jdmj')}</p>
        </div>

        <div className="enterprise-card p-4">
          <p className="text-xs font-medium text-slate-500">{tx('auto.1ofjoft')}</p>
          <p className="text-2xl font-semibold text-rose-600 dark:text-rose-400 mt-1.5 tabular-nums">
            {analytics.surgingCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{tx('auto.hqiuxc')}</p>
        </div>

        <div className="enterprise-card p-4">
          <p className="text-xs font-medium text-slate-500">{tx('auto.h4je24')}</p>
          <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-1.5 tabular-nums">
            {analytics.unlinkedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{tx('auto.kfwayl')}</p>
        </div>

        <div className="enterprise-card p-4">
          <p className="text-xs font-medium text-slate-500">{tx('auto.1xu8l4m')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {formatINR(totalBudgetLakhs)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{tx('auto.g41o72')}</p>
        </div>
      </div>

      {/* Radar Chart + Territory Concentration Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="enterprise-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="card-title">{tx('auto.1uhjpe5')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{tx('auto.1yd7gr4')}</p>
            </div>
            <span className="text-[11px] font-mono text-slate-400">{analytics.lastScannedAt}</span>
          </div>

          <div className="h-52 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
                <PolarGrid stroke="#CBD5E1" strokeDasharray="3 3" />
                <PolarAngleAxis
                  dataKey="category"
                  tick={{ fill: '#64748B', fontSize: 10, fontWeight: 500 }}
                />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#94A3B8" fontSize={9} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Radar
                  name="Mean Intent"
                  dataKey="intentScore"
                  stroke="#0D9488"
                  fill="#0D9488"
                  fillOpacity={0.22}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5 lg:col-span-7 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="card-title">{tx('auto.11t3nmi')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {tx('auto.1nom89e', { v0: analytics.locations.length })}
              </p>
            </div>
            {isMockFallback && (
              <span className="text-[11px] font-mono text-slate-400">{tx('auto.lg91da')}</span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2 px-3">{tx('auto.t78nbx')}</th>
                  <th className="py-2 px-3">{tx('auto.177ed2m')}</th>
                  <th className="py-2 px-3">{tx('auto.8llpli')}</th>
                  <th className="py-2 px-3">{tx('auto.1ogcm7b')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.locations.map((loc) => (
                  <tr key={loc.city} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {loc.city} <span className="text-slate-400 font-normal">({loc.state})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {loc.signalCount}
                    </td>
                    <td className="py-2.5 px-3">
                      {loc.highIntentCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          {loc.highIntentCount} high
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
        </div>
      </div>
    </div>
  );
};
