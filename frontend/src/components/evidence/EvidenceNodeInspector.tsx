import React, { useState } from 'react';
import { EvidenceNode } from '@/types/evidenceGraph';
import {
  EvidenceCategoryBadge,
  VerificationBadge,
  ConfidenceBadge,
} from './EvidenceCategoryBadge';
import {
  FileText,
  Clock,
  Award,
  CheckCircle2,
  Copy,
  X,
  Sparkles,
  ShieldCheck,
  Send,
  UserCheck,
} from 'lucide-react';

interface EvidenceNodeInspectorProps {
  node: EvidenceNode | null;
  onClose: () => void;
  onVerifyNode?: (nodeId: string, reviewerName: string, note: string) => Promise<void>;
  isVerifying?: boolean;
}

export const EvidenceNodeInspector: React.FC<EvidenceNodeInspectorProps> = ({
  node,
  onClose,
  onVerifyNode,
  isVerifying,
}) => {
  const [copied, setCopied] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [reviewerName, setReviewerName] = useState('Ananya Rao (Field Oncology Specialist)');
  const [verifyNote, setVerifyNote] = useState(
    'Corroborated against CDSCO Form MD-14 gazette filing and verified institutional switchboard.'
  );

  if (!node) {
    return (
      <div className="enterprise-card p-6 flex flex-col items-center justify-center text-center h-full text-slate-400 space-y-3">
        <Sparkles className="w-8 h-8 text-slate-500 stroke-1" />
        <h4 className="text-sm font-semibold text-slate-300">No Evidence Node Selected</h4>
        <p className="text-xs text-slate-500 max-w-xs">
          Select any connected entity (organization, contact, document or evidence source) on the canvas to audit its verification lineage.
        </p>
      </div>
    );
  }

  const handleCopyCitation = () => {
    if (node.citationRef) {
      navigator.clipboard.writeText(node.citationRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExecuteVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onVerifyNode) return;
    await onVerifyNode(node.id, reviewerName, verifyNote);
    setShowVerifyModal(false);
  };

  return (
    <div className="enterprise-card p-5 space-y-4 border-l-4 border-l-teal-600 bg-white dark:bg-slate-900 shadow-elevated h-full flex flex-col justify-between">
      <div className="space-y-4 overflow-y-auto max-h-[500px] pr-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {node.entityType}
              </span>
              <EvidenceCategoryBadge category={node.category} size="sm" />
              <VerificationBadge status={node.verificationStatus} />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {node.label}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{node.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            aria-label="Close Inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Reliability & Score Contribution */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Reliability Tier</span>
            <div className="mt-1">
              <ConfidenceBadge level={node.confidence} />
            </div>
          </div>
          <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
            <span className="text-teal-700 dark:text-teal-300 block text-[10px] uppercase font-semibold">Score Contribution</span>
            <p className="text-base font-mono font-bold text-teal-800 dark:text-teal-200 mt-0.5">
              +{node.weight} Points
            </p>
          </div>
        </div>

        {/* Available Information & Evidentiary Rationale */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Available Evidence Details
          </h4>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3 rounded-md border border-slate-100 dark:border-slate-800">
            {node.details}
          </p>
        </div>

        {/* Verification Source & Citation Registry */}
        <div className="space-y-2.5 text-xs">
          <div>
            <span className="text-slate-400 block text-[11px] mb-0.5">Primary Verification Source</span>
            <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              {node.source}
            </p>
          </div>

          {node.citationRef && (
            <div>
              <span className="text-slate-400 block text-[11px] mb-0.5">Evidentiary Citation Ref</span>
              <div className="flex items-center justify-between gap-2 p-2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                <span className="truncate">{node.citationRef}</span>
                <button
                  onClick={handleCopyCitation}
                  className="p-1 hover:text-teal-600 text-slate-500 transition-colors"
                  title="Copy Citation Reference"
                >
                  {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Last-Updated Date & Verification History */}
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-500">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" /> Last Updated Date:
              </span>
              <span className="font-mono text-slate-700 dark:text-slate-200 font-medium">
                {node.timestamp}
              </span>
            </div>

            {node.verifiedBy && (
              <div className="flex items-center justify-between text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-teal-600" /> Verified Authority:
                </span>
                <span className="font-semibold text-teal-700 dark:text-teal-300 truncate max-w-[170px]">
                  {node.verifiedBy}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Review & Mark as Verified Action Area */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
        {node.verificationStatus === 'Verified' ? (
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Audited & Verified under regulatory standards.</span>
          </div>
        ) : showVerifyModal ? (
          <form onSubmit={handleExecuteVerification} className="space-y-2 p-3 rounded-lg border border-teal-500/50 bg-teal-50/30 dark:bg-teal-950/20 text-xs">
            <h5 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> Submit Verification to Backend API
            </h5>
            <p className="text-[11px] text-slate-500">
              Endpoint: <code>POST /api/leads/:id/evidence/:nodeId/verify</code>
            </p>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Reviewer Persona / Authority</label>
              <input
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Verification Audit Note</label>
              <textarea
                rows={2}
                required
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                className="input-field text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowVerifyModal(false)}
                className="btn-secondary text-xs py-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isVerifying}
                className="btn-teal text-xs py-1 flex items-center gap-1"
              >
                {isVerifying ? 'Calling API...' : 'Confirm Verification'}
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setShowVerifyModal(true)}
            className="btn-teal w-full text-xs py-2 flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" /> Review & Mark as Verified
          </button>
        )}

        <button
          onClick={onClose}
          className="btn-secondary text-xs py-1.5 w-full"
        >
          Dismiss Inspector
        </button>
      </div>
    </div>
  );
};
