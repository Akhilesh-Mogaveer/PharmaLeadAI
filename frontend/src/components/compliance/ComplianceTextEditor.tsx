import React, { useState } from 'react';
import { ComplianceFinding } from '@/types/complianceGuard';
import {
  Eye,
  Edit3,
  AlertOctagon,
  Sparkles,
  User,
  Mail,
  Tag,
  CheckCircle2,
} from 'lucide-react';

interface ComplianceTextEditorProps {
  recipient: string;
  onRecipientChange: (val: string) => void;
  subject: string;
  onSubjectChange: (val: string) => void;
  body: string;
  onBodyChange: (val: string) => void;
  findings: ComplianceFinding[];
  selectedFindingId: string | null;
  onSelectFinding: (id: string) => void;
  disabled?: boolean;
}

export const ComplianceTextEditor: React.FC<ComplianceTextEditorProps> = ({
  recipient,
  onRecipientChange,
  subject,
  onSubjectChange,
  body,
  onBodyChange,
  findings,
  selectedFindingId,
  onSelectFinding,
  disabled = false,
}) => {
  const [activeView, setActiveView] = useState<'editor' | 'highlight'>('highlight');

  // Extract phrases to highlight from unresolved findings
  const activeFindingsWithText = findings.filter(
    (f) => f.status === 'Unresolved' && f.problematicText && f.problematicText.trim().length > 0
  );

  /**
   * Renders body text with interactive color-coded highlights for problematic phrases
   */
  const renderHighlightedBody = () => {
    if (activeFindingsWithText.length === 0) {
      return <div className="whitespace-pre-wrap font-sans text-slate-800 dark:text-slate-200">{body}</div>;
    }

    // Sort phrases by occurrence in body
    const lowerBody = body.toLowerCase();
    const segments: Array<{ text: string; finding?: ComplianceFinding }> = [];
    let currentIndex = 0;

    // Collect all matches
    const matches: Array<{ start: number; end: number; finding: ComplianceFinding }> = [];
    activeFindingsWithText.forEach((f) => {
      const phrase = (f.problematicText || '').toLowerCase();
      let pos = lowerBody.indexOf(phrase);
      while (pos !== -1) {
        matches.push({ start: pos, end: pos + phrase.length, finding: f });
        pos = lowerBody.indexOf(phrase, pos + 1);
      }
    });

    matches.sort((a, b) => a.start - b.start);

    // Build segments
    matches.forEach((m) => {
      if (m.start >= currentIndex) {
        if (m.start > currentIndex) {
          segments.push({ text: body.slice(currentIndex, m.start) });
        }
        segments.push({ text: body.slice(m.start, m.end), finding: m.finding });
        currentIndex = m.end;
      }
    });

    if (currentIndex < body.length) {
      segments.push({ text: body.slice(currentIndex) });
    }

    return (
      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200 select-text">
        {segments.map((seg, idx) => {
          if (!seg.finding) {
            return <span key={idx}>{seg.text}</span>;
          }

          const isSelected = seg.finding.id === selectedFindingId;
          const isCritical = seg.finding.severity === 'Critical';

          return (
            <mark
              key={idx}
              onClick={() => onSelectFinding(seg.finding!.id)}
              className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold transition-all inline-block my-0.5 ${
                isCritical
                  ? isSelected
                    ? 'bg-rose-300 dark:bg-rose-800 text-rose-950 dark:text-rose-100 ring-2 ring-rose-500 shadow-sm'
                    : 'bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200 border-b-2 border-rose-500 hover:bg-rose-200'
                  : isSelected
                  ? 'bg-amber-300 dark:bg-amber-800 text-amber-950 dark:text-amber-100 ring-2 ring-amber-500 shadow-sm'
                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-b-2 border-amber-500 hover:bg-amber-200'
              }`}
              title={`Click to inspect finding: ${seg.finding.category} (${seg.finding.regulatoryCode})`}
            >
              <span className="text-[10px] uppercase font-mono mr-1 opacity-70">
                [{isCritical ? 'CRITICAL' : 'VIOLATION'}]
              </span>
              {seg.text}
            </mark>
          );
        })}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Editor Header / Recipient & Subject Row */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-teal-600" />
            Outbound HCP/HCO Communication Editor
          </span>

          {/* Toggle between interactive highlighted view and editable textarea */}
          <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveView('highlight')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-all ${
                activeView === 'highlight'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Interactive Findings ({activeFindingsWithText.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('editor')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-all ${
                activeView === 'editor'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Text
            </button>
          </div>
        </div>

        {/* Recipient Input */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 w-16 font-semibold shrink-0">To:</span>
          <input
            type="text"
            value={recipient}
            onChange={(e) => onRecipientChange(e.target.value)}
            disabled={disabled}
            placeholder="e.g. Dr. Arvind Deshmukh <a.deshmukh@abchospitals.org>"
            className="input-field py-1 text-xs flex-1 font-mono"
          />
        </div>

        {/* Subject Input */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 w-16 font-semibold shrink-0">Subject:</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value)}
            disabled={disabled}
            placeholder="Email subject line..."
            className="input-field py-1 text-xs flex-1 font-semibold text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Editor Body Area */}
      <div className="p-4 flex-1 min-h-[340px] overflow-y-auto">
        {activeView === 'highlight' ? (
          <div className="space-y-3">
            {activeFindingsWithText.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                  Highlighted phrases represent potential policy violations. Click any highlighted phrase to inspect regulatory details.
                </span>
                <span className="text-[11px] font-mono font-bold">
                  {activeFindingsWithText.length} Flags Highlighted
                </span>
              </div>
            )}
            {renderHighlightedBody()}
          </div>
        ) : (
          <textarea
            value={body}
            onChange={(e) => onBodyChange(e.target.value)}
            disabled={disabled}
            rows={14}
            className="w-full h-full p-3 font-sans text-sm leading-relaxed border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-transparent text-slate-900 dark:text-white resize-y"
            placeholder="Draft your clinical or commercial email message here..."
          />
        )}
      </div>

      {/* Bottom Status / Word count footer */}
      <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
        <span>
          {body.trim().split(/\s+/).filter(Boolean).length} words • {body.length} characters
        </span>
        <span className="font-mono">
          {findings.length === 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              ✓ Clean Draft
            </span>
          ) : (
            <span className="text-rose-600 dark:text-rose-400 font-semibold">
              {findings.filter((f) => f.status === 'Unresolved').length} Unresolved Issues
            </span>
          )}
        </span>
      </div>
    </div>
  );
};
