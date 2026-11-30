import React, { useState } from 'react';
import {
  DraftApprovalStatus,
  AuthorizedReviewerInfo,
} from '@/types/complianceGuard';
import { DraftApprovalBadge } from './ComplianceSeverityBadge';
import {
  ShieldCheck,
  ShieldAlert,
  Send,
  Save,
  CheckCircle2,
  Clock,
  History,
  AlertTriangle,
  Lock,
  UserCheck,
} from 'lucide-react';

interface ComplianceApprovalPanelProps {
  status: DraftApprovalStatus;
  canSubmitForApproval: boolean;
  canApprove: boolean; // Based on current user role (Administrator or Sales Manager)
  unresolvedCriticalCount: number;
  reviewerInfo?: AuthorizedReviewerInfo;
  reviewerNotes?: string;
  onSaveDraft: () => void;
  onSubmitForApproval: (notes?: string) => void;
  onApprove: (notes: string) => void;
  onOpenHistory: () => void;
  saving?: boolean;
  submitting?: boolean;
}

export const ComplianceApprovalPanel: React.FC<ComplianceApprovalPanelProps> = ({
  status,
  canSubmitForApproval,
  canApprove,
  unresolvedCriticalCount,
  reviewerInfo,
  reviewerNotes,
  onSaveDraft,
  onSubmitForApproval,
  onApprove,
  onOpenHistory,
  saving = false,
  submitting = false,
}) => {
  const [submissionModalOpen, setSubmissionModalOpen] = useState(false);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [notes, setNotes] = useState('');

  const isApproved = status === 'Approved for Transmission';
  const isPendingReview = status === 'Pending Compliance Review';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
      {/* Top Header: Current Status & Version History Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Governance Gate Status:
            </span>
            <DraftApprovalBadge status={status} />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Human-in-the-loop regulatory sign-off required before external transmission.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHistory}
          className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <History className="w-3.5 h-3.5 text-slate-500" />
          Review History & Audit Trail
        </button>
      </div>

      {/* Authorized Reviewer Metadata Card (When Approved or in Review) */}
      {reviewerInfo && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 text-xs">
              <UserCheck className="w-4 h-4 text-teal-600" />
              Authorized Regulatory Reviewer
            </span>
            {isApproved && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold">
                ✓ Cryptographically Signed
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400 block text-[10px]">Reviewer:</span>
              <span className="font-semibold">{reviewerInfo.reviewerName}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Statutory Role:</span>
              <span>{reviewerInfo.reviewerRole}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Delegated Authority:</span>
              <span>{reviewerInfo.delegatedAuthority}</span>
            </div>
            {reviewerInfo.approvedAt && (
              <div>
                <span className="text-slate-400 block text-[10px]">Approval Timestamp:</span>
                <span className="font-mono">{reviewerInfo.approvedAt}</span>
              </div>
            )}
          </div>

          {reviewerInfo.digitalSignatureHash && (
            <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 text-[10px]">
              <span className="text-slate-400 block">Digital Verification Hash:</span>
              <span className="font-mono text-slate-500 break-all">
                {reviewerInfo.digitalSignatureHash}
              </span>
            </div>
          )}

          {reviewerNotes && (
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300">
              <span className="font-semibold block text-[10px] text-slate-400 uppercase">
                Reviewer Governance Note:
              </span>
              {reviewerNotes}
            </div>
          )}
        </div>
      )}

      {/* Action Buttons Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={saving || isApproved}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!isApproved && !isPendingReview && (
            <button
              type="button"
              onClick={() => {
                setNotes('');
                setSubmissionModalOpen(true);
              }}
              disabled={!canSubmitForApproval || submitting}
              className={`btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5 ${
                !canSubmitForApproval ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              title={
                !canSubmitForApproval
                  ? `Cannot submit: Resolve ${unresolvedCriticalCount} critical policy blockers first.`
                  : 'Submit draft for formal regulatory review'
              }
            >
              <Send className="w-3.5 h-3.5" />
              Submit for Approval
            </button>
          )}

          {isPendingReview && canApprove && (
            <button
              type="button"
              onClick={() => {
                setNotes('Verified compliant with UCPMP 2024 and CDSCO labeling requirements.');
                setApprovalModalOpen(true);
              }}
              className="btn-teal text-xs py-1.5 px-3.5 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve & Certify Transmission
            </button>
          )}

          {isApproved && (
            <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Certified Ready for Outbound Dispatch
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Regulatory Notice Banner */}
      <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed text-[11px]">
          <strong>Statutory Dispatch Policy:</strong> PharmaLead AI operates as a compliance drafting studio. Outbound communications are <em>never automatically transmitted</em> by automated agents. An authorized regulatory officer must provide documented approval prior to dispatch.
        </p>
      </div>

      {/* Submission Modal */}
      {submissionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSubmissionModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95"
          >
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Submit Draft for Compliance Sign-off
            </h4>
            <p className="text-xs text-slate-500">
              This will lock the draft and queue it for the Institutional Regulatory Affairs Committee.
            </p>

            <div>
              <label className="text-xs font-semibold block mb-1">
                Author Submission Note (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Applied recommended UCPMP §4.2 fix; verified gene count aligns with package insert."
                rows={3}
                className="input-field text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSubmissionModalOpen(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitForApproval(notes);
                  setSubmissionModalOpen(false);
                }}
                className="btn-primary text-xs"
              >
                Confirm Submission
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Modal */}
      {approvalModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApprovalModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95"
          >
            <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-teal-600" />
              Authorize & Sign Promotional Communication
            </h4>
            <p className="text-xs text-slate-500">
              You are certifying that this communication satisfies all statutory UCPMP fair balance requirements and product label disclosures.
            </p>

            <div>
              <label className="text-xs font-semibold block mb-1">
                Governance Officer Audit Note
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="input-field text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setApprovalModalOpen(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onApprove(notes);
                  setApprovalModalOpen(false);
                }}
                className="btn-teal text-xs"
              >
                Sign & Authorize Transmission
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
