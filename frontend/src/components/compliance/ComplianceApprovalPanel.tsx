import React, { useState } from 'react';
import { tx } from '@/i18n';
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
              {tx('auto.irijg')}
            </span>
            <DraftApprovalBadge status={status} />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {tx('auto.194f2d7')}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHistory}
          className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <History className="w-3.5 h-3.5 text-slate-500" />
          {tx('auto.1ldpdw8')}
        </button>
      </div>

      {/* Authorized Reviewer Metadata Card (When Approved or in Review) */}
      {reviewerInfo && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 text-xs">
              <UserCheck className="w-4 h-4 text-teal-600" />
              {tx('auto.1vfcasx')}
            </span>
            {isApproved && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold">
                {tx('auto.z8u6z3')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400 block text-[10px]">{tx('auto.1dusjk0')}</span>
              <span className="font-semibold">{reviewerInfo.reviewerName}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">{tx('auto.1uknw20')}</span>
              <span>{reviewerInfo.reviewerRole}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">{tx('auto.q1unhb')}</span>
              <span>{reviewerInfo.delegatedAuthority}</span>
            </div>
            {reviewerInfo.approvedAt && (
              <div>
                <span className="text-slate-400 block text-[10px]">{tx('auto.h8np68')}</span>
                <span className="font-mono">{reviewerInfo.approvedAt}</span>
              </div>
            )}
          </div>


          {reviewerNotes && (
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300">
              <span className="font-semibold block text-[10px] text-slate-400 uppercase">
                {tx('auto.riy0pg')}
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
            {saving ? tx('auto.8kfkb3') : tx('auto.1mxlpez')}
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
                  ? tx('auto.120agry', { v0: unresolvedCriticalCount })
                  : tx('auto.1xdm63e')
              }
            >
              <Send className="w-3.5 h-3.5" />
              {tx('auto.jub85')}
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
              {tx('auto.h3u2jc')}
            </button>
          )}

          {isApproved && (
            <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {tx('auto.19p2298')}
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Regulatory Notice Banner */}
      <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed text-[11px]">
          <strong>{tx('auto.1bc6ap8')}</strong> {tx('auto.1ijr2qf')} <em>{tx('auto.1soes9')}</em> {tx('auto.ry8n46')}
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
              {tx('auto.jpprdx')}
            </h4>
            <p className="text-xs text-slate-500">
              {tx('auto.1r5sxrf')}
            </p>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {tx('auto.18dz7kl')}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tx('auto.1komraw')}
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
                {tx('auto.ew9em3')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitForApproval(notes);
                  setSubmissionModalOpen(false);
                }}
                className="btn-primary text-xs"
              >
                {tx('auto.1sa3575')}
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
              {tx('auto.wbtyvb')}
            </h4>
            <p className="text-xs text-slate-500">
              {tx('auto.5eh97r')}
            </p>

            <div>
              <label className="text-xs font-semibold block mb-1">
                {tx('auto.4f3o5g')}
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
                {tx('auto.ew9em3')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onApprove(notes);
                  setApprovalModalOpen(false);
                }}
                className="btn-teal text-xs"
              >
                {tx('auto.1futw03')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
