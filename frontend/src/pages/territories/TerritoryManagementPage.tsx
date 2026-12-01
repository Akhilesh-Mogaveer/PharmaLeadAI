import React, { useMemo, useState } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { MapPin, Users, ArrowRight, Activity } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { formatINR } from '@/utils/formatters';

const HUB_NODES = [
  { city: 'Mumbai', zone: 'West Zone', x: 108, y: 120, labelDx: 12, labelDy: 4, anchor: 'start' as const, territory: 'Western Metro (Mumbai)' },
  { city: 'Mangaluru', zone: 'South Zone', x: 126, y: 256, labelDx: -10, labelDy: 4, anchor: 'end' as const, territory: 'Coastal & Malnad Karnataka' },
  { city: 'Bengaluru', zone: 'South Zone', x: 212, y: 244, labelDx: 12, labelDy: 4, anchor: 'start' as const, territory: 'Karnataka Metro (Bengaluru)' },
];

export const TerritoryManagementPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { territories, representatives, leads, opportunities } = usePharmaLead();

  const [zoneFilter, setZoneFilter] = useState<'All' | 'South Zone' | 'West Zone' | 'North Zone'>('All');
  const [selectedCity, setSelectedCity] = useState<string>('Bengaluru');

  const filteredTerritories = useMemo(
    () => (zoneFilter === 'All' ? territories : territories.filter((t) => t.region === zoneFilter)),
    [territories, zoneFilter]
  );

  const filteredReps = useMemo(
    () => (zoneFilter === 'All' ? representatives : representatives.filter((r) => r.region === zoneFilter)),
    [representatives, zoneFilter]
  );

  const cityStats = useMemo(() => {
    const cityLeads = leads.filter((l) => l.city === selectedCity);
    const cityOpps = opportunities.filter((o) => o.city === selectedCity && o.stage !== 'Lost');
    const cityReps = representatives.filter((r) => r.city === selectedCity);
    return {
      leadsCount: cityLeads.length,
      oppsCount: cityOpps.length,
      pipelineLakhs: cityOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0),
      reps: cityReps,
    };
  }, [selectedCity, leads, opportunities, representatives]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.operations')}</p>
          <h1 className="page-title">{t('pages.territories.title')}</h1>
          <p className="page-subtitle">{t('pages.territories.subtitle')}</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
          {(['All', 'South Zone', 'West Zone', 'North Zone'] as const).map((z) => (
            <button
              key={z}
              onClick={() => setZoneFilter(z)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                zoneFilter === z
                  ? 'bg-navy-900 text-white dark:bg-teal-600'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {z === 'All' ? tx('common.all') : tx(`status.region.${z}`, { defaultValue: z })}
            </button>
          ))}
        </div>
      </div>

      {/* Top Row: Clean Light Schematic + Territory Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Static Hub Schematic */}
        <div className="enterprise-card p-5 lg:col-span-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="card-title">{tx('auto.4jq9ql')}</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tx('auto.l0jsxy')}
              </p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
              {tx('auto.19vvixi')}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800">
            <svg viewBox="0 0 340 350" className="w-full h-56">
              <g stroke="#CBD5E1" className="dark:stroke-slate-700" strokeWidth="1.25" strokeDasharray="3 3">
                <line x1="108" y1="120" x2="126" y2="256" />
                <line x1="108" y1="120" x2="212" y2="244" />
                <line x1="126" y1="256" x2="212" y2="244" />
              </g>

              {HUB_NODES.map((node) => {
                const count = leads.filter((l) => l.city === node.city).length;
                const active = selectedCity === node.city;
                const dimmed = zoneFilter !== 'All' && node.zone !== zoneFilter;

                return (
                  <g
                    key={node.city}
                    onClick={() => setSelectedCity(node.city)}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.25 : 1}
                  >
                    {active && (
                      <circle cx={node.x} cy={node.y} r={14} fill="#0D9488" fillOpacity={0.18} />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={active ? 7 : 5}
                      fill={active ? '#0D9488' : '#0B1730'}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <text
                      x={node.x + node.labelDx}
                      y={node.y + node.labelDy}
                      textAnchor={node.anchor}
                      fill={active ? '#0F766E' : '#475569'}
                      fontSize="10"
                      fontWeight={active ? '600' : '500'}
                    >
                      {node.city} ({count})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                {tx('auto.1s19grw', { v0: selectedCity })}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tx('auto.1rhsxpz', { v0: cityStats.leadsCount, v1: cityStats.oppsCount, v2: formatINR(cityStats.pipelineLakhs) })}
              </p>
            </div>
            <button
              onClick={() => navigate(`/leads?city=${encodeURIComponent(selectedCity)}`)}
              className="btn-teal text-xs py-1.5 shrink-0"
            >
              {tx('auto.qhs753')} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Territory Summary Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredTerritories.map((terr) => {
            // Same definitions as Overview & Analytics: open = not Won/Lost; capacity from current rep profiles.
            const terrLeads = leads.filter((l) => l.territory === terr.name);
            const terrLeadIds = new Set(terrLeads.map((l) => l.id));
            const liveLeads = terrLeads.length;
            const liveOpps = opportunities.filter(
              (o) =>
                (terrLeadIds.has(o.leadId) || terr.assignedRepIds.includes(o.assignedRepId)) &&
                o.stage !== 'Won' &&
                o.stage !== 'Lost'
            );
            const liveVal = liveOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0);
            const terrReps = representatives.filter((r) => terr.assignedRepIds.includes(r.id));
            const cap = terrReps.reduce((s, r) => s + r.maxCapacity, 0);
            const utilization = cap > 0 ? Math.round((terrReps.reduce((s, r) => s + r.activeLeads, 0) / cap) * 100) : 0;
            const isSelected = terr.cities.includes(selectedCity);

            return (
              <button
                key={terr.id}
                onClick={() => setSelectedCity(terr.cities[0] || selectedCity)}
                className={`text-left enterprise-card p-4 space-y-2.5 text-xs transition-all ${
                  isSelected
                    ? 'border-teal-600 ring-1 ring-teal-600'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {tx(`status.region.${terr.region}`, { defaultValue: terr.region })}
                    </span>
                    <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white mt-0.5">
                      {terr.name}
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    {liveVal > 0 ? formatINR(liveVal) : '—'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">{terr.cities.join(', ')}</p>

                <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    {tx('territories.leadsCount', { count: liveLeads })}
                  </span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{liveOpps.length}</strong> {tx('auto.7g68b1')}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-500">{tx('auto.serueh')}</span>
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                      {utilization}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        utilization >= 90 ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${Math.min(100, utilization)}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Representative Directory */}
      <div className="enterprise-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="card-title flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400" />
            {tx('auto.ae9gic', { v0: filteredReps.length })}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">{tx('auto.hn4tno')}</th>
                <th className="py-2.5 px-3">{tx('auto.4bq95b')}</th>
                <th className="py-2.5 px-3">{tx('auto.1xb5go9')}</th>
                <th className="py-2.5 px-3">{tx('auto.fatsjg')}</th>
                <th className="py-2.5 px-3">{tx('auto.ltmq9z')}</th>
                <th className="py-2.5 px-3">{tx('auto.13rkbwl')}</th>
                <th className="py-2.5 px-4">{tx('auto.tv0wfq')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredReps.map((rep) => {
                const pct = Math.round((rep.activeLeads / rep.maxCapacity) * 100);
                return (
                  <tr key={rep.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{rep.name}</div>
                      <div className="text-[11px] text-slate-500">{rep.roleTitle}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                        {rep.primarySpecialty}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{rep.city}</div>
                      <div className="text-[11px] text-slate-500">{rep.territory}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                          {rep.activeLeads}/{rep.maxCapacity}
                        </span>
                        <div className="w-14 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-teal-600'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-medium">{rep.activeOpportunities}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Activity className="w-3 h-3 text-teal-600" />
                        {tx('auto.5bxql8', { v0: rep.conversionRatePct, v1: rep.avgResponseHours })}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          rep.availability === 'Available'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : rep.availability === 'Near Capacity'
                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            rep.availability === 'Available'
                              ? 'bg-emerald-500'
                              : rep.availability === 'Near Capacity'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                        />
                        {rep.availability}
                      </span>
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
