import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Users, ArrowRight, Activity, Building2, Filter } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { formatINR } from '@/utils/formatters';

const HUB_NODES = [
  { city: 'Delhi', zone: 'North Zone', x: 185, y: 62, labelDx: 12, labelDy: 4, anchor: 'start' as const, territory: 'NCR Institutional (Delhi)' },
  { city: 'Mumbai', zone: 'West Zone', x: 96, y: 178, labelDx: -10, labelDy: 4, anchor: 'end' as const, territory: 'Western Metro (Mumbai)' },
  { city: 'Hyderabad', zone: 'South Zone', x: 204, y: 202, labelDx: 11, labelDy: 4, anchor: 'start' as const, territory: 'Deccan Cluster (Hyderabad)' },
  { city: 'Shivamogga', zone: 'South Zone', x: 132, y: 248, labelDx: -10, labelDy: 3, anchor: 'end' as const, territory: 'Coastal & Malnad Karnataka' },
  { city: 'Mangaluru', zone: 'South Zone', x: 114, y: 294, labelDx: -10, labelDy: 4, anchor: 'end' as const, territory: 'Coastal & Malnad Karnataka' },
  { city: 'Bengaluru', zone: 'South Zone', x: 182, y: 282, labelDx: 0, labelDy: -12, anchor: 'middle' as const, territory: 'Karnataka Metro (Bengaluru)' },
  { city: 'Mysuru', zone: 'South Zone', x: 164, y: 332, labelDx: 0, labelDy: 17, anchor: 'middle' as const, territory: 'Southern Karnataka (Mysuru)' },
  { city: 'Chennai', zone: 'South Zone', x: 244, y: 296, labelDx: 10, labelDy: 4, anchor: 'start' as const, territory: 'Tamil Nadu Metro (Chennai)' },
];

export const TerritoryManagementPage: React.FC = () => {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Territory & Field Capacity Management
          </h1>
          <p className="text-sm text-slate-500">
            Regional commercial clusters, city lead density, opportunity distribution, and specialist roster.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          {(['All', 'South Zone', 'West Zone', 'North Zone'] as const).map((z) => (
            <button
              key={z}
              onClick={() => setZoneFilter(z)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                zoneFilter === z
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      {/* Top Row: Interactive Commercial Hub Schematic + Territory Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Regional Hub Schematic */}
        <div className="enterprise-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Commercial Hub Network Schematic
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                Schematic View (Static Territory Mapping)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a city node to inspect commercial coverage. Does not represent political boundaries or live location tracking.
            </p>
          </div>

          <div className="my-3 bg-navy-950 rounded-xl p-4 border border-slate-800 relative">
            <svg viewBox="0 0 340 370" className="w-full h-64">
              {/* Schematic Network Connections */}
              <g stroke="#1E3A6A" strokeWidth="1.5" strokeDasharray="4 4">
                <line x1="185" y1="62" x2="96" y2="178" />
                <line x1="185" y1="62" x2="204" y2="202" />
                <line x1="96" y1="178" x2="204" y2="202" />
                <line x1="96" y1="178" x2="132" y2="248" />
                <line x1="204" y1="202" x2="182" y2="282" />
                <line x1="182" y1="282" x2="244" y2="296" />
                <line x1="182" y1="282" x2="164" y2="332" />
                <line x1="182" y1="282" x2="132" y2="248" />
                <line x1="132" y1="248" x2="114" y2="294" />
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
                    opacity={dimmed ? 0.3 : 1}
                  >
                    {active && (
                      <circle cx={node.x} cy={node.y} r={16} fill="#14B8A6" fillOpacity={0.22} />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={active ? 8 : 6}
                      fill={active ? '#14B8A6' : '#6366F1'}
                      stroke="#0B162C"
                      strokeWidth={2}
                    />
                    <text
                      x={node.x + node.labelDx}
                      y={node.y + node.labelDy}
                      textAnchor={node.anchor}
                      fill={active ? '#5EEAD4' : '#E2E8F0'}
                      fontSize="10"
                      fontWeight={active ? '700' : '500'}
                    >
                      {node.city} ({count})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected City Drilldown Box */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600" /> {selectedCity} Hub Summary
              </p>
              <p className="text-slate-500 mt-0.5">
                {cityStats.leadsCount} Active Leads • {cityStats.oppsCount} Opportunities (
                {formatINR(cityStats.pipelineLakhs)})
              </p>
            </div>
            <button
              onClick={() => navigate(`/leads?city=${encodeURIComponent(selectedCity)}`)}
              className="btn-teal text-xs py-1.5 shrink-0"
            >
              Filter Leads <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Territory Summary Cards */}
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sales Territories ({filteredTerritories.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredTerritories.map((terr) => {
              const liveLeads = leads.filter((l) => l.territory === terr.name).length;
              const liveOpps = opportunities.filter(
                (o) => terr.cities.includes(o.city) && o.stage !== 'Lost'
              );
              const liveVal = liveOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0);

              return (
                <div key={terr.id} className="enterprise-card p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-teal-700 dark:text-teal-400 font-semibold">
                        {terr.region}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{terr.name}</h3>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {formatINR(liveVal || terr.pipelineValueLakhs)}
                    </span>
                  </div>

                  <p className="text-slate-500">Cities: {terr.cities.join(', ')}</p>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-slate-400 block text-[10px]">Active Leads</span>
                      <span className="font-bold text-slate-900 dark:text-white">{liveLeads}</span>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-slate-400 block text-[10px]">Open Opportunities</span>
                      <span className="font-bold text-slate-900 dark:text-white">{liveOpps.length}</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-500">Rep Capacity Utilization</span>
                      <span className="font-mono font-semibold">{terr.capacityUtilizationPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          terr.capacityUtilizationPct >= 90
                            ? 'bg-amber-500'
                            : 'bg-teal-600'
                        }`}
                        style={{ width: `${terr.capacityUtilizationPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Representative Directory Table */}
      <div className="enterprise-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Field Representative Directory & Capacity Roster
            </h2>
          </div>
          <span className="text-xs text-slate-500">Contract: GET /api/representatives</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Representative</th>
                <th className="py-3 px-3">Primary Specialty</th>
                <th className="py-3 px-3">Territory & City</th>
                <th className="py-3 px-3">Workload / Capacity</th>
                <th className="py-3 px-3">Active Opps</th>
                <th className="py-3 px-3">Performance Indicators</th>
                <th className="py-3 px-4">Availability</th>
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
                      <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 font-medium">
                        {rep.primarySpecialty}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{rep.city}</div>
                      <div className="text-[11px] text-slate-500">{rep.territory}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold">
                          {rep.activeLeads} / {rep.maxCapacity}
                        </span>
                        <div className="w-16 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${pct >= 90 ? 'bg-amber-500' : 'bg-teal-600'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold">{rep.activeOpportunities}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                        <Activity className="w-3 h-3 text-teal-600" /> {rep.conversionRatePct}% win •{' '}
                        {rep.avgResponseHours}h SLA
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          rep.availability === 'Available'
                            ? 'bg-teal-50 text-teal-700 border-teal-200'
                            : rep.availability === 'Near Capacity'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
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
