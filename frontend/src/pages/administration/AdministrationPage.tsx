import React, { useEffect, useMemo, useState } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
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
import { AuthUser } from '@/types/api';
import { fetchUsersList, setUserActivationApi } from '@/services/authService';
import { extractApiErrorMessage } from '@/services/apiClient';

const ROLE_PREVIEWS: {
  role: UserRole;
  summary: string;
  modules: string[];
}[] = [
  {
    role: 'Administrator',
    summary: 'Platform configuration, scoring & assignment weights, catalogue, and audit logs.',
    modules: ['All Modules', 'Scoring & Assignment Weights', 'Audit Logs'],
  },
  {
    role: 'Sales Manager',
    summary: 'Regional overview, smart assignment approvals, workload balancing, and pipeline.',
    modules: ['Overview & Leads', 'Assignment Center', 'Analytics'],
  },
  {
    role: 'Sales Representative',
    summary: 'Scoped to assigned accounts, pre-call Copilot briefs, tasks, and opportunities.',
    modules: ['Assigned Leads', 'AI Sales Copilot', 'Opportunity Pipeline'],
  },
];

export const AdministrationPage: React.FC = () => {
  const { t } = useTranslation();
  const {
    currentRole,
    isDemoSession,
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
  const [platformUsers, setPlatformUsers] = useState<AuthUser[]>([]);
  const [usersError, setUsersError] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'users') return;
    let active = true;
    fetchUsersList()
      .then((list) => {
        if (active) {
          setPlatformUsers(list);
          setUsersError(null);
        }
      })
      .catch((err) => {
        if (active) setUsersError(extractApiErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [tab]);

  const handleToggleUserActive = async (u: AuthUser) => {
    try {
      const updated = await setUserActivationApi(u.id, !u.is_active);
      setPlatformUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      pushToast('User Status Updated', `${u.email} is now ${updated.is_active ? 'Active' : 'Inactive'}.`);
    } catch (err) {
      pushToast('Update Blocked', extractApiErrorMessage(err), 'error');
    }
  };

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
        <p className="eyebrow mb-1.5">{t('nav.groups.governance')}</p>
        <h1 className="page-title">{t('pages.administration.title')}</h1>
        <p className="page-subtitle">{t('pages.administration.subtitle')}</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'weights', get label() { return tx('auto.z84ug8'); } },
            { id: 'users', get label() { return tx('auto.ri95fd'); } },
            { id: 'catalogue', get label() { return tx('auto.17kbta1'); } },
            { id: 'audit', get label() { return tx('auto.1vfkyyl'); } },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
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
                  <h2 className="text-sm font-bold">{tx('auto.1uu9ywu')}</h2>
                  <p className="text-xs text-slate-500">{tx('auto.9dmj47')}</p>
                </div>
              </div>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                  scoringSum === 100 ? 'bg-teal-50 text-teal-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {tx('auto.1rhbm4j', { v0: scoringSum })}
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
                    <span>{tx(`status.weight.${key}`, { defaultValue: label })}</span>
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
                {tx('auto.wy3kij', { v0: scoringSum })}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSWeights(scoringWeights)}
                className="btn-secondary text-xs"
              >
                {tx('auto.19x7uzn')}
              </button>
              <button
                disabled={scoringSum !== 100}
                onClick={() => setConfirmDialog('scoring')}
                className="btn-teal text-xs"
              >
                {tx('auto.x1xlpk')}
              </button>
            </div>
          </div>

          {/* Assignment Ranking Weights */}
          <div className="enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <div>
                  <h2 className="text-sm font-bold">{tx('auto.1glk0g8')}</h2>
                  <p className="text-xs text-slate-500">{tx('auto.fr3cd3')}</p>
                </div>
              </div>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                  assignmentSum === 100 ? 'bg-teal-50 text-teal-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {tx('auto.yqbj2l', { v0: assignmentSum })}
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
                    <span>{tx(`status.weight.${key}`, { defaultValue: label })}</span>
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
                {tx('auto.1bf5x5q', { v0: assignmentSum })}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setAWeights(assignmentWeights)}
                className="btn-secondary text-xs"
              >
                {tx('auto.19x7uzn')}
              </button>
              <button
                disabled={assignmentSum !== 100}
                onClick={() => setConfirmDialog('assignment')}
                className="btn-ai text-xs"
              >
                {tx('auto.lemgoc')}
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
              <h2 className="text-sm font-bold">{tx('auto.1w9z39r')}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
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
                      disabled={!isDemoSession && !active}
                      onClick={() => setCurrentRole(rp.role)}
                      className={active ? 'btn-teal text-xs w-full' : 'btn-secondary text-xs w-full disabled:opacity-50'}
                    >
                      {active ? tx('auto.8falyz') : isDemoSession ? tx('auto.178vtrr', { v0: rp.role }) : 'Sign in as Role'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Backend IAM Platform Users Table */}
          <div className="enterprise-card overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-bold">Registered IAM Accounts (`/api/v1/users`)</h2>
              </div>
              {usersError && <span className="text-xs text-rose-600">{usersError}</span>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-2.5 px-4">User</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {platformUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold">{u.full_name}</div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3">{u.role}</td>
                      <td className="py-2.5 px-3">
                        <span className={u.is_active ? 'badge-success' : 'badge-danger'}>
                          {u.is_active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {currentRole === 'Administrator' ? (
                          <button
                            type="button"
                            onClick={() => void handleToggleUserActive(u)}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Admin only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {platformUsers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No IAM user records returned.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Representative Capacity & User Management Table */}
          <div className="enterprise-card overflow-hidden">
            <div className="p-4 border-b flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold">{tx('auto.sjd7d9')}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-3 px-4">{tx('auto.1j0650s')}</th>
                    <th className="py-3 px-3">{tx('auto.hdkw2n')}</th>
                    <th className="py-3 px-3">{tx('auto.4ir0i0')}</th>
                    <th className="py-3 px-3">{tx('auto.1i25vmz')}</th>
                    <th className="py-3 px-4">{tx('auto.acrvos')}</th>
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
                          aria-label={tx('auto.1ojok8e', { v0: r.name })}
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
                          aria-label={tx('auto.1n28hl5', { v0: r.name })}
                          className="input-field text-xs py-1 w-40"
                        >
                          <option value="Available">{tx('auto.vp7tiw')}</option>
                          <option value="Near Capacity">{tx('auto.33y3kx')}</option>
                          <option value="At Capacity">{tx('auto.1hiz4gs')}</option>
                          <option value="On Leave">{tx('auto.rzsd4f')}</option>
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
                <h2 className="text-sm font-bold">{tx('auto.1ckzos9')}</h2>
              </div>
              <span className="text-xs text-slate-500">
                {tx('auto.ipayj8')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-3 px-4">{tx('auto.jnjzyr')}</th>
                    <th className="py-3 px-3">{tx('auto.7rbxxy')}</th>
                    <th className="py-3 px-3">{tx('auto.1dvb4ms')}</th>
                    <th className="py-3 px-3">{tx('auto.9b5ylv')}</th>
                    <th className="py-3 px-4">{tx('auto.3pd73')}</th>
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
                          {p.active ? tx('auto.anqtsg') : tx('auto.1cnmmj7')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="enterprise-card p-5 space-y-3">
            <h2 className="text-sm font-bold">{tx('auto.1dornfj', { v0: territories.length })}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {territories.map((t) => (
                <div key={t.id} className="p-3 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-mono text-[10px] text-teal-600">{t.id}</span>
                  <p className="font-semibold mt-0.5">{t.name}</p>
                  <p className="text-slate-500 mt-0.5">{tx('auto.18oe6ym', { v0: t.cities.join(', ') })}</p>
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
              <Bell className="w-4 h-4 text-teal-600" /> {tx('auto.i33iia')}
            </h2>
            {(
              [
                ['hotLeadAlert', 'Immediate alert on high-priority (score ≥ 80) hospital demo requests'],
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
                    pushToast(tx('auto.270hl4'), tx('auto.1091q26', { v0: tx(`status.notif.${k}`, { defaultValue: label }) }));
                  }}
                  className="mt-0.5 rounded border-slate-300 text-teal-600"
                />
                <span>{tx(`status.notif.${k}`, { defaultValue: label })}</span>
              </label>
            ))}
          </div>

          <div className="lg:col-span-8 enterprise-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold">{tx('auto.1376hg5')}</h2>
              <div className="relative sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder={tx('auto.3pt6f')}
                  className="input-field pl-8 text-xs py-1.5"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-2 px-3">{tx('auto.bkblj7')}</th>
                    <th className="py-2 px-3">{tx('auto.1e0unve')}</th>
                    <th className="py-2 px-3">{tx('auto.2wk0tb')}</th>
                    <th className="py-2 px-3">{tx('auto.43f6md')}</th>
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
                <h3 className="text-sm font-bold">{tx('auto.10qwcss')}</h3>
              </div>
              <button onClick={() => setConfirmDialog(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {confirmDialog === 'scoring'
                ? tx('auto.1w19tnc')
                : tx('auto.19ie1xk')}
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDialog(null)} className="btn-secondary text-xs">
                {tx('auto.ew9em3')}
              </button>
              <button
                onClick={() => {
                  if (confirmDialog === 'scoring') updateScoringWeights(sWeights);
                  else updateAssignmentWeights(aWeights);
                  setConfirmDialog(null);
                }}
                className="btn-teal text-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {tx('auto.1psox9l')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
