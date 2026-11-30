import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Building2, Sparkles, Kanban, UserCheck, ArrowRight, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
}

const quickRoutes = [
  { label: 'Public Enterprise Website', path: '/', hint: 'Product Overview, Solutions & Architecture' },
  { label: 'Executive Overview Dashboard', path: '/overview', hint: 'KPIs, Funnel & Territory Snapshot' },
  { label: 'ABC Multispecialty Hospital (Demo Scenario)', path: '/leads/LEAD-1001', hint: 'Explainable Score 92/100 • Bengaluru' },
  { label: 'Lead Evidence Graph (ABC Hospital)', path: '/leads/LEAD-1001/evidence', hint: 'Interactive Multi-Signal Provenance & Registry Citations' },
  { label: 'Buying Intent Radar', path: '/intent-radar', hint: 'Real-time Tenders, Expansions & Procurement Signals' },
  { label: 'Buying Committee Intelligence (OPP-301)', path: '/opportunities?oppId=OPP-301&tab=committee', hint: 'Stakeholder Hierarchy, Influence Pathways & Gap Analysis' },
  { label: 'Communication Review Studio', path: '/compliance?tab=studio', hint: 'UCPMP 2024 Pre-Flight Claim & Promotional Scanning' },
  { label: 'Lead Intelligence Workspace', path: '/leads', hint: 'Search, Filter & Bulk Assign Leads' },
  { label: 'Capture & Bulk CSV Import', path: '/capture', hint: 'Add Institutional Lead or Upload CSV' },
  { label: 'Duplicate Resolution Queue', path: '/duplicates', hint: 'Review 91% Match on ABC Hospital' },
  { label: 'Intelligent Assignment Center', path: '/assignment', hint: 'Approve Territory Specialist Rankings' },
  { label: 'Opportunity Pipeline Kanban', path: '/opportunities', hint: 'Drag-and-Drop Commercial Stages' },
  { label: 'AI Sales Copilot', path: '/copilot', hint: 'Grounded Meeting Briefs & Email Drafts' },
  { label: 'Compliance & Consent Gate', path: '/compliance', hint: 'Review Flagged Promotional Drafts' },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { leads, opportunities, representatives } = usePharmaLead();

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const matchedLeads = q
    ? leads
        .filter(
          (l) =>
            l.organizationName.toLowerCase().includes(q) ||
            l.id.toLowerCase().includes(q) ||
            l.city.toLowerCase().includes(q) ||
            l.therapeuticArea.toLowerCase().includes(q) ||
            l.contactName.toLowerCase().includes(q)
        )
        .slice(0, 5)
    : leads.slice(0, 3);

  const matchedOpps = q
    ? opportunities
        .filter(
          (o) =>
            o.organizationName.toLowerCase().includes(q) ||
            o.id.toLowerCase().includes(q) ||
            o.productInterest.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  const matchedReps = q
    ? representatives
        .filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.city.toLowerCase().includes(q) ||
            r.primarySpecialty.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  const matchedRoutes = q
    ? quickRoutes.filter(
        (r) => r.label.toLowerCase().includes(q) || r.hint.toLowerCase().includes(q)
      )
    : quickRoutes.slice(0, 5);

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-[2px] flex items-start justify-center pt-16 px-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-elevated overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Global Search and Command Navigation"
        >
          <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search leads (e.g., ABC Multispecialty, Bengaluru, Oncology), IDs, reps, or screens..."
              className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-600 rounded"
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
            {matchedLeads.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Institutional Leads
                </p>
                <div className="space-y-1">
                  {matchedLeads.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => go(`/leads/${l.id}`)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Building2 className="w-4 h-4 text-teal-600 shrink-0" />
                        <div className="truncate">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {l.organizationName}
                          </span>
                          <span className="ml-2 font-mono text-xs text-slate-500">{l.id}</span>
                          <p className="text-xs text-slate-500 truncate">
                            {l.city} • {l.therapeuticArea} • {l.contactName}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 shrink-0 ml-2">
                        Score {l.qualificationScore}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedOpps.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Opportunities
                </p>
                <div className="space-y-1">
                  {matchedOpps.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => go('/opportunities')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <Kanban className="w-4 h-4 text-indigo-600" />
                        <div>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {o.organizationName}
                          </span>
                          <p className="text-xs text-slate-500">
                            {o.id} • Stage: {o.stage} • {o.productInterest}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedReps.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Field Representatives
                </p>
                <div className="space-y-1">
                  {matchedReps.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => go('/territories')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <UserCheck className="w-4 h-4 text-teal-600" />
                        <div>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {r.name}
                          </span>
                          <p className="text-xs text-slate-500">
                            {r.primarySpecialty} • {r.city} ({r.activeLeads}/{r.maxCapacity} active)
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedRoutes.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Workspaces & Quick Jump
                </p>
                <div className="space-y-1">
                  {matchedRoutes.map((r) => (
                    <button
                      key={r.path}
                      onClick={() => go(r.path)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{r.label}</p>
                          <p className="text-xs text-slate-500">{r.hint}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
            <span>Tip: Click any record to open its explainable workspace</span>
            <span className="font-mono">ESC to close</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
