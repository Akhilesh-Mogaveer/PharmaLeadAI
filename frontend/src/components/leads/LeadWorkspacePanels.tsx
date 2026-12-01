import React, { useMemo, useState } from 'react';
import { tx } from '@/i18n';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, History, ShieldCheck, Sparkles, AlertTriangle } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { Lead, PriorityLevel } from '@/types';
import { evaluateRepCandidatesForLead } from '@/services/assignmentService';
import { computeOpportunityRiskIntelligence } from '@/services/analyticsService';

/**
 * Phase 3 & 14 — Connected lifecycle stepper + Next-Best-Action + risk strip.
 * Every stage state is derived from the same lead / opportunity / duplicate records.
 */
export const LeadLifecycleStrip: React.FC<{ lead: Lead }> = ({ lead }) => {
  const navigate = useNavigate();
  const { opportunities, duplicates, representatives, assignmentWeights, tasks, leads } = usePharmaLead();

  const linkedOpp = opportunities.find((o) => o.leadId === lead.id);
  const pendingDup = duplicates.find(
    (d) => d.status === 'Pending Review' && (d.primaryLeadId === lead.id || d.candidateLeadId === lead.id)
  );
  const unverified = (lead.provenance || []).filter((p) => p.verificationStatus === 'Needs Human Review').length;

  const stages = [
    { get label() { return tx('auto.bd3wtb'); }, done: true },
    { get label() { return tx('auto.a38x1l'); }, done: unverified === 0, warn: unverified > 0 ? `${unverified} field(s) to verify` : undefined },
    { get label() { return tx('auto.rw1thx'); }, done: !pendingDup && lead.status !== 'Duplicate Review', warn: pendingDup ? 'Pending review' : undefined },
    { get label() { return tx('auto.1kzlujt'); }, done: lead.qualificationScore >= 60 },
    { get label() { return tx('auto.c1fxel'); }, done: Boolean(lead.assignedRepId) },
    { get label() { return tx('auto.1iqgy4a'); }, done: Boolean(linkedOpp) },
    { label: 'Won', done: linkedOpp?.stage === 'Won' },
  ];

  const topCandidate = useMemo(
    () => evaluateRepCandidatesForLead(lead, representatives, assignmentWeights).find((c) => c.eligible),
    [lead, representatives, assignmentWeights]
  );
  const risk = linkedOpp
    ? computeOpportunityRiskIntelligence([linkedOpp], leads, tasks)[0]
    : undefined;

  let nba: { text: string; cta: string; to: string };
  if (pendingDup) {
    nba = { text: `Resolve possible duplicate (${pendingDup.similarityPct}% match) before routing.`, get cta() { return tx('auto.1j0gwms'); }, to: '/duplicates' };
  } else if (unverified > 0) {
    nba = { text: `Verify ${unverified} extracted field(s) to raise data confidence.`, get cta() { return tx('auto.1x12440'); }, to: '' };
  } else if (!lead.assignedRepId) {
    nba = topCandidate
      ? { text: `Approve ${topCandidate.repName} (${topCandidate.totalMatchScore}/100 fit, eligible).`, get cta() { return tx('auto.q5eg1u'); }, to: `/assignment?leadId=${lead.id}` }
      : { text: 'No eligible representative in territory — escalate for capacity review.', get cta() { return tx('auto.q5eg1u'); }, to: `/assignment?leadId=${lead.id}` };
  } else if (!linkedOpp) {
    nba = { text: `Convert to opportunity and schedule discovery with ${lead.contactName}.`, get cta() { return tx('auto.1f74cr9'); }, to: '/opportunities' };
  } else {
    nba = { text: linkedOpp.nextActionSummary, get cta() { return tx('auto.zv78j5'); }, to: `/copilot?leadId=${lead.id}` };
  }

  return (
    <div className="enterprise-card p-4 space-y-3">
      <div className="flex items-center gap-1 overflow-x-auto">
        {stages.map((s, i) => (
          <React.Fragment key={s.label}>
            <div className="flex items-center gap-1.5 shrink-0" title={s.warn}>
              {s.done ? (
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
              ) : s.warn ? (
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              ) : (
                <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" />
              )}
              <span className={`text-[11px] font-medium ${s.done ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                {s.label}
              </span>
            </div>
            {i < stages.length - 1 && <div className="h-px w-5 bg-slate-200 dark:bg-slate-700 shrink-0" />}
          </React.Fragment>
        ))}
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-2 text-xs min-w-0">
          <Sparkles className="w-4 h-4 text-ai-500 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 dark:text-white">{tx('auto.16o4hcx')}</p>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">{nba.text}</p>
            {risk && (
              <p className="text-[11px] text-slate-500 mt-1">
                {tx('auto.7q7h4t', {  })}
                <span
                  className={
                    risk.riskLevel === 'High'
                      ? 'text-rose-600 font-semibold'
                      : risk.riskLevel === 'Medium'
                      ? 'text-amber-600 font-semibold'
                      : 'text-emerald-600 font-semibold'
                  }
                >
                  {risk.riskLevel}
                </span>{' '}
                · {risk.supportingSignals[0]} <span className="italic">{tx('auto.vp52ol')}</span>
              </p>
            )}
          </div>
        </div>
        {nba.to && (
          <button onClick={() => navigate(nba.to)} className="btn-secondary text-xs shrink-0">
            {nba.cta} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Phase 4 & 5 — Field provenance review, scoring history, and authorized override.
 */
export const LeadGovernancePanels: React.FC<{ lead: Lead }> = ({ lead }) => {
  const { currentRole, overrideLeadQualification, verifyLeadProvenanceField } = usePharmaLead();
  const canOverride = currentRole !== 'Sales Representative';
  const [newScore, setNewScore] = useState(lead.qualificationScore);
  const [newPriority, setNewPriority] = useState<PriorityLevel>(lead.priority);
  const [reason, setReason] = useState('');

  const provenance = lead.provenance || [];
  const history = lead.scoreHistory || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="enterprise-card p-5 lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-teal-600" /> {tx('auto.1se7tnm')}
          </h3>
          <span className="text-[11px] text-slate-500">
            {tx('auto.xjph5a', { v0: lead.scoreDetails.dataCompleteness })}
          </span>
        </div>
        {provenance.length === 0 ? (
          <p className="text-xs text-slate-500">{tx('auto.1ej7de4')}</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 px-3">{tx('auto.4d0paf')}</th>
                  <th className="py-2 px-3">{tx('auto.1m2g8kq')}</th>
                  <th className="py-2 px-3">{tx('auto.1xll3mm')}</th>
                  <th className="py-2 px-3">{tx('auto.oedn6j')}</th>
                  <th className="py-2 px-3">{tx('auto.3pd73')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {provenance.map((p) => {
                  const needs = p.verificationStatus !== 'Verified';
                  return (
                    <tr key={p.fieldName} className={needs ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}>
                      <td className="py-2 px-3 font-mono text-[11px]">{p.fieldName}</td>
                      <td className="py-2 px-3 text-slate-900 dark:text-white">{p.extractedValue}</td>
                      <td className="py-2 px-3 text-[11px] text-slate-500">
                        {p.originalSource} · {p.extractionMethod}
                      </td>
                      <td className="py-2 px-3 font-mono">{Math.round(p.confidence * 100)}%</td>
                      <td className="py-2 px-3">
                        {needs ? (
                          <button
                            onClick={() => verifyLeadProvenanceField(lead.id, p.fieldName)}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300"
                          >
                            {tx('auto.cl30w4')}
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-400" title={p.reviewTimestamp || ''}>
                            {tx('auto.1jnn2zp')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="enterprise-card p-5 lg:col-span-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
          <History className="w-4 h-4 text-slate-400" /> {tx('auto.1cf7gca')}
        </h3>
        <ol className="space-y-2 text-xs">
          {history.slice(0, 3).map((h, i) => (
            <li key={i} className="border-l-2 border-slate-200 dark:border-slate-700 pl-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {h.score}/100 · {tx(`status.priority.${h.priority}`, { defaultValue: h.priority })}
                </span>
                <span className="font-mono text-[10px] text-slate-400">{h.timestamp}</span>
              </div>
              <p className="text-[11px] text-slate-500">{h.engineLabel} — {h.actor}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">{h.note}</p>
            </li>
          ))}
          {history.length === 0 && <li className="text-slate-500">{tx('auto.gmzkjt')}</li>}
        </ol>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
          <p className="font-semibold text-slate-900 dark:text-white">{tx('auto.1fcjoon')}</p>
          {!canOverride ? (
            <p className="text-[11px] text-slate-500">
              {tx('auto.ur0cqk')}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newScore}
                  onChange={(e) => setNewScore(Number(e.target.value))}
                  className="input-field text-xs"
                  aria-label={tx('auto.viawm7')}
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
                  className="input-field text-xs"
                  aria-label={tx('auto.1p95l63')}
                >
                  <option value="Hot">{tx('auto.qzyiyc')}</option>
                  <option value="Warm">{tx('auto.1a8od4')}</option>
                  <option value="Cold">{tx('auto.tja4hb')}</option>
                </select>
              </div>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={tx('auto.1kwao11')}
                className="input-field text-xs"
              />
              <button
                disabled={reason.trim().length < 5}
                onClick={() => {
                  overrideLeadQualification(lead.id, newScore, newPriority, reason.trim());
                  setReason('');
                }}
                className="btn-teal text-xs w-full justify-center disabled:opacity-50"
              >
                {tx('auto.zzdnqk')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
