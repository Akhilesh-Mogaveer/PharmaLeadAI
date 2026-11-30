import React, { useMemo, useState } from 'react';
import {
  Sliders,
  Users,
  Package,
  Search,
  Bell,
  Shield,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { Representative, UserRole } from '@/types';

const ROLE_PREVIEWS: {
  role: UserRole;
  summary: string;
  modules: string[];
}[] = [
  {
    role: 'Administrator',
    summary: 'Full platform configuration, scoring & assignment weight governance, catalogue, and audit logs.',
    modules: ['All 12 Navigation Modules', 'Scoring & Assignment Weights', 'Audit & Access Logs'],
  },
  {
    role: 'Sales Manager',
    summary: 'Regional overview, lead qualification review, smart assignment approvals, workload balancing, and pipeline.',
    modules: ['Overview', 'Lead Intelligence', 'Duplicate Resolution', 'Assignment Center', 'Analytics'],
  },
  {
    role: 'Sales Representative',
    summary: 'Scoped to assigned institutional accounts, pre-call AI Copilot meeting briefs, tasks, and opportunities.',
    modules: ['Assigned Leads (Bengaluru)', 'AI Sales Copilot', 'Tasks & Follow-ups', 'Opportunity Pipeline'],
  },
  {
    role: 'Business Development Manager',
    summary: 'Focused on cold-chain distributors, hospital rate contracts, research institutions, and territory partnerships.',
    modules: ['Distributor & Institutional Leads', 'Territory Management', 'Opportunity Pipeline'],
  },
];

export const AdministrationPage: React.FC = () => {
  const {
    currentRole,
    setCurrentRole,
    scoringWeights,
    assignmentWeights,
    updateScoringWeights,
    updateAssignmentWeights,
    representatives,
    updateRepCapacity,
    territories,
    products,
    toggleProductActive,
    auditLogs,
    pushToast,
  } = usePharmaLead();

  const [tab, setTab] = useState<'weights' | 'users' | 'catalogue' | 'audit'>('weights');

  // Editable Scoring & Assignment Weights
  const [sWeights, setSWeights] = useState(scoringWeights);
  const [aWeights, setAWeights] = useState(assignmentWeights);
  const [confirmDialog, setConfirmDialog] = useState<'scoring' | 'assignment' | null>(null);

  // Notification Preferences
  const [notifPrefs, setNotifPrefs] = useState({
    hotLeadAlert: true,
    duplicateQuarantine: true,
    stalled14Days: true,
    complianceGateBlock: true,
  });

  // Audit Search
  const [auditQuery, setAuditQuery] = useState('');

  const scoringSum =
    sWeights.organizationFit +
    sWeights.purchaseIntent +
    sWeights.engagement +
    sWeights.businessPotential +
    sWeights.sourceAndHistory;

  const assignmentSum =
    aWeights.therapeuticSpecialization +
    aWeights.customerSegmentExpertise +
    aWeights.spareCapacity +
    aWeights.previousRelationship +
    aWeights.recentPerformance;

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q)
    );
  }, [auditLogs, auditQuery]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Platform Administration & Governance Configuration
        </h1>
        <p className="text-sm text-slate-500">
          Configure scoring & assignment weights, roles, specialist capacity, territories, product catalogue, and audit logs.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'weights', label: '1. Scoring & Assignment Weights' },
            { id: 'users', label: '2. Users, Roles & Rep Capacity' },
            { id: 'catalogue', label: '3. Territories, Products & Therapies' },
            { id: 'audit', label: '4. Notifications & Audit Search' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SCORING & ASSIGNMENT WEIGHTS */}
      {tab === 'weights' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Lead Scoring Weights */}
          <div className="enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-teal-600" />
                <div>
                  <h2 className="text-sm font-bold">Lead Qualification Scoring Weights</h2>
                  <p className="text-xs text-slate-500">Illustrative heuristics — must total 100 points</p>
                </div>
              </div>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                  scoringSum === 100 ? 'bg-teal-50 text-teal-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                Total: {scoringSum} / 100
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  ['organizationFit', 'Organization Fit'],
                  ['purchaseIntent', 'Purchase Intent'],
                  ['engagement', 'Stakeholder Engagement'],
                  ['businessPotential', 'Business Potential'],
                  ['sourceAndHistory', 'Source & Account History'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between font-medium">
                    <span>{label}</span>
                    <span className="font-mono">{sWeights[key]} pts</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={50}
                    value={sWeights[key]}
                    onChange={(e) => setSWeights({ ...sWeights, [key]: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </div>
              ))}
            </div>

            {scoringSum !== 100 && (
              <p className="text-xs text-rose-600">
                Validation error: Category weights must sum to exactly 100 before saving (currently {scoringSum}).
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSWeights(scoringWeights)}
                className="btn-secondary text-xs"
              >
                Revert
              </button>
              <button
                disabled={scoringSum !== 100}
                onClick={() => setConfirmDialog('scoring')}
                className="btn-teal text-xs"
              >
                Review & Save Scoring Weights
              </button>
            </div>
          </div>

          {/* Assignment Ranking Weights */}
          <div className="enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <div>
                  <h2 className="text-sm font-bold">Smart Assignment Ranking Weights</h2>
                  <p className="text-xs text-slate-500">Controls specialist ranking in Assignment Center</p>
                </div>
              </div>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                  assignmentSum === 100 ? 'bg-teal-50 text-teal-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                Total: {assignmentSum}% / 100%
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  ['therapeuticSpecialization', 'Therapeutic Specialization'],
                  ['customerSegmentExpertise', 'Customer Segment Expertise'],
                  ['spareCapacity', 'Spare Workload Capacity'],
                  ['previousRelationship', 'Previous Institutional Relationship'],
                  ['recentPerformance', 'Recent SLA & Conversion Performance'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between font-medium">
                    <span>{label}</span>
                    <span className="font-mono">{aWeights[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={55}
                    value={aWeights[key]}
                    onChange={(e) => setAWeights({ ...aWeights, [key]: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>
              ))}
            </div>

            {assignmentSum !== 100 && (
              <p className="text-xs text-rose-600">
                Validation error: Assignment weights must equal 100% before applying (currently {assignmentSum}%).
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setAWeights(assignmentWeights)}
                className="btn-secondary text-xs"
              >
                Revert
              </button>
              <button
                disabled={assignmentSum !== 100}
                onClick={() => setConfirmDialog('assignment')}
                className="btn-ai text-xs"
              >
                Review & Save Assignment Weights
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS, ROLES & REPRESENTATIVE MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-5">
          {/* Role-Based Interface Previews */}
          <div className="enterprise-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-bold">Role Management & Live Experience Previews</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 text-xs">
              {ROLE_PREVIEWS.map((rp) => {
                const active = currentRole === rp.role;
                return (
                  <div
                    key={rp.role}
                    className={`p-4 rounded-lg border flex flex-col justify-between gap-3 ${
                      active
                        ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white">{rp.role}</span>
                        {active && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-600 text-white">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500 mt-1.5 leading-relaxed">{rp.summary}</p>
                      <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {rp.modules.map((m) => (
                          <li key={m}>• {m}</li>
                        ))}
                      </ul>
                    </div>
                    <button
                      onClick={() => setCurrentRole(rp.role)}
                      className={active ? 'btn-teal text-xs w-full' : 'btn-secondary text-xs w-full'}
                    >
                      {active ? 'Currently Previewing' : `Preview ${rp.role}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Representative Capacity & User Management Table */}
          <div className="enterprise-card overflow-hidden">
            <div className="p-4 border-b flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold">User & Field Representative Capacity Configuration</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-3 px-4">Name & Email</th>
                    <th className="py-3 px-3">Territory & Specialty</th>
                    <th className="py-3 px-3">Current Active</th>
                    <th className="py-3 px-3">Max Lead Capacity</th>
                    <th className="py-3 px-4">Availability Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {representatives.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold">{r.name}</div>
                        <div className="text-[11px] text-slate-500">{r.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        {r.city} • {r.primarySpecialty}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold">{r.activeLeads}</td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={5}
                          max={25}
                          value={r.maxCapacity}
                          onChange={(e) =>
                            updateRepCapacity(r.id, Number(e.target.value), r.availability)
                          }
                          aria-label={`Max capacity for ${r.name}`}
                          className="input-field text-xs py-1 w-20 font-mono"
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={r.availability}
                          onChange={(e) =>
                            updateRepCapacity(
                              r.id,
                              r.maxCapacity,
                              e.target.value as Representative['availability']
                            )
                          }
                          aria-label={`Availability for ${r.name}`}
                          className="input-field text-xs py-1 w-40"
                        >
                          <option value="Available">Available</option>
                          <option value="Near Capacity">Near Capacity</option>
                          <option value="At Capacity">At Capacity</option>
                          <option value="On Leave">On Leave</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TERRITORIES, PRODUCT CATALOGUE & THERAPEUTIC AREAS */}
      {tab === 'catalogue' && (
        <div className="space-y-5">
          <div className="enterprise-card overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-bold">Commercial Product & IVD Assay Catalogue</h2>
              </div>
              <span className="text-xs text-slate-500">
                Active Therapeutic Areas: Oncology, Cardiology, Diagnostics, Vaccines, Neurology
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-3 px-4">SKU Code</th>
                    <th className="py-3 px-3">Product Line</th>
                    <th className="py-3 px-3">Therapeutic Area</th>
                    <th className="py-3 px-3">Regulatory Class</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-mono font-semibold">{p.code}</td>
                      <td className="py-2.5 px-3 font-medium">{p.name}</td>
                      <td className="py-2.5 px-3">{p.therapeuticArea}</td>
                      <td className="py-2.5 px-3 text-slate-500">{p.regulatoryClass}</td>
                      <td className="py-2.5 px-4">
                        <button
                          onClick={() => toggleProductActive(p.id)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                            p.active
                              ? 'bg-teal-50 text-teal-700 border-teal-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {p.active ? 'Active in Capture' : 'Archived'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="enterprise-card p-5 space-y-3">
            <h2 className="text-sm font-bold">Configured Territory Clusters ({territories.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {territories.map((t) => (
                <div key={t.id} className="p-3 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-mono text-[10px] text-teal-600">{t.id}</span>
                  <p className="font-semibold mt-0.5">{t.name}</p>
                  <p className="text-slate-500 mt-0.5">Cities: {t.cities.join(', ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: NOTIFICATION PREFERENCES & AUDIT LOG SEARCH */}
      {tab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 enterprise-card p-5 space-y-3 h-fit text-xs">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-600" /> System Alert & SLA Notifications
            </h2>
            {(
              [
                ['hotLeadAlert', 'Immediate alert on Hot (≥80) hospital demo requests'],
                ['duplicateQuarantine', 'Notify data stewards when ≥85% duplicate quarantined'],
                ['stalled14Days', 'Escalate opportunities idle ≥14 days to Sales Manager'],
                ['complianceGateBlock', 'Alert governance reviewer on UCPMP draft blocks'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-start gap-2.5 py-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifPrefs[k]}
                  onChange={() => {
                    setNotifPrefs((prev) => ({ ...prev, [k]: !prev[k] }));
                    pushToast('Notification Preference Saved', `Updated "${label}" policy.`);
                  }}
                  className="mt-0.5 rounded border-slate-300 text-teal-600"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="lg:col-span-8 enterprise-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Enterprise Audit Log Search</h2>
              <div className="relative sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Search actor, module, LEAD-1001..."
                  className="input-field pl-8 text-xs py-1.5"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-2 px-3">Timestamp</th>
                    <th className="py-2 px-3">Actor</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">{log.timestamp}</td>
                      <td className="py-2 px-3 font-medium">{log.actor}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-teal-700 dark:text-teal-400">
                        {log.action}
                      </td>
                      <td className="py-2 px-3">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog Before Saving Weight Changes */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold">Confirm Governance Weight Update</h3>
              </div>
              <button onClick={() => setConfirmDialog(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmDialog === 'scoring'
                ? 'Applying new Lead Qualification Scoring Weights will recalculate explainable scores on newly captured & imported leads and record an entry in the Administration audit log.'
                : 'Applying new Smart Assignment Ranking Weights will immediately re-rank territory candidates in the Intelligent Assignment Center and log this configuration change.'}
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDialog(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (confirmDialog === 'scoring') updateScoringWeights(sWeights);
                  else updateAssignmentWeights(aWeights);
                  setConfirmDialog(null);
                }}
                className="btn-teal text-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Log Change
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
