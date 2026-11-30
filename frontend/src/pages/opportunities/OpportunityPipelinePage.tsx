import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Calendar,
  User,
  Clock,
  Info,
  X,
  ExternalLink,
  GripVertical,
  Sparkles,
  CheckCircle2,
  Users,
  LayoutList,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { Opportunity, OpportunityStage } from '@/types';
import { ScorePill } from '@/components/status/Badges';
import { formatINR } from '@/utils/formatters';
import { BuyingCommitteeTab } from '@/components/committee/BuyingCommitteeTab';

const STAGES: OpportunityStage[] = [
  'New',
  'Qualified',
  'Assigned',
  'Contacted',
  'Meeting Scheduled',
  'Negotiation',
  'Won',
  'Lost',
];

export const OpportunityPipelinePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { opportunities, representatives, moveOpportunityStage } = usePharmaLead();

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('All');
  const [repFilter, setRepFilter] = useState('All');

  // Drag & Stage Confirmation State
  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    opp: Opportunity;
    targetStage: OpportunityStage;
    note: string;
  } | null>(null);

  // Details Drawer State & Tabs
  const [drawerOppId, setDrawerOppId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'committee'>('overview');
  const drawerOpp = opportunities.find((o) => o.id === drawerOppId) || null;

  // Sync with URL query parameters (e.g. /opportunities?oppId=OPP-301&tab=committee)
  useEffect(() => {
    const oppIdParam = searchParams.get('oppId');
    const tabParam = searchParams.get('tab');
    if (oppIdParam) {
      setDrawerOppId(oppIdParam);
      if (tabParam === 'committee') {
        setDrawerTab('committee');
      }
    }
  }, [searchParams]);

  const filteredOpps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (q) {
        const hit =
          o.organizationName.toLowerCase().includes(q) ||
          o.productInterest.toLowerCase().includes(q) ||
          o.id.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (areaFilter !== 'All' && o.therapeuticArea !== areaFilter) return false;
      if (repFilter !== 'All' && o.assignedRepId !== repFilter) return false;
      return true;
    });
  }, [opportunities, search, areaFilter, repFilter]);

  const openPipelineLakhs = filteredOpps
    .filter((o) => o.stage !== 'Won' && o.stage !== 'Lost')
    .reduce((s, o) => s + o.estimatedValueLakhs, 0);

  const wonRevenueLakhs = filteredOpps
    .filter((o) => o.stage === 'Won')
    .reduce((s, o) => s + o.estimatedValueLakhs, 0);

  const initiateStageMove = (opp: Opportunity, targetStage: OpportunityStage) => {
    if (opp.stage === targetStage) return;
    setPendingMove({
      opp,
      targetStage,
      note: `Progressed ${opp.organizationName} from ${opp.stage} to ${targetStage}.`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Revenue Distinction Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Commercial Opportunity Pipeline
          </h1>
          <p className="text-sm text-slate-500">
            Drag cards between stages or inspect deal velocity across all 8 B2B commercial milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <span className="text-slate-400 block text-[10px] uppercase">Illustrative Open Pipeline</span>
            <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400">
              {formatINR(openPipelineLakhs)}
            </span>
          </div>
          <div className="px-3 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800">
            <span className="text-teal-700 dark:text-teal-400 block text-[10px] uppercase">
              Closed-Won Contracted Value
            </span>
            <span className="font-mono text-sm font-bold text-teal-800 dark:text-teal-200">
              {formatINR(wonRevenueLakhs)}
            </span>
          </div>
        </div>
      </div>

      {/* Explicit Illustrative vs Booked Revenue Notice */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-indigo-600 shrink-0" />
        <span>
          <strong>Commercial Value Distinction:</strong> Stage 1–6 card values represent uncontracted{' '}
          <em>illustrative opportunity estimates</em>, distinct from executed ERP revenue. Drag any card to trigger stage-change confirmation.
        </span>
      </div>

      {/* Filters */}
      <div className="enterprise-card p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search opportunities by hospital, OPP ID, city, or product..."
            className="input-field pl-9 text-xs"
          />
        </div>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="input-field sm:w-44 text-xs"
        >
          <option value="All">All Therapeutic Areas</option>
          <option value="Oncology">Oncology</option>
          <option value="Diagnostics">Diagnostics</option>
          <option value="Cardiology">Cardiology</option>
          <option value="Vaccines">Vaccines</option>
          <option value="Neurology">Neurology</option>
        </select>
        <select
          value={repFilter}
          onChange={(e) => setRepFilter(e.target.value)}
          className="input-field sm:w-52 text-xs"
        >
          <option value="All">All Representatives</option>
          {representatives.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.city})
            </option>
          ))}
        </select>
      </div>

      {/* 8-Stage Kanban Board */}
      <div className="flex gap-3.5 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const stageOpps = filteredOpps.filter((o) => o.stage === stage);
          const stageSum = stageOpps.reduce((s, o) => s + o.estimatedValueLakhs, 0);

          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (!draggedOppId) return;
                const opp = opportunities.find((o) => o.id === draggedOppId);
                setDraggedOppId(null);
                if (opp) initiateStageMove(opp, stage);
              }}
              className="w-72 shrink-0 bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 flex flex-col max-h-[72vh]"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{stage}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border text-slate-600 dark:text-slate-300 font-semibold">
                    {stageOpps.length}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-500">
                  {formatINR(stageSum)}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                {stageOpps.length === 0 ? (
                  <div className="py-8 text-center text-[11px] text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
                    Drop card here to move to {stage}
                  </div>
                ) : (
                  stageOpps.map((opp) => (
                    <div
                      key={opp.id}
                      draggable
                      onDragStart={() => setDraggedOppId(opp.id)}
                      onClick={() => setDrawerOppId(opp.id)}
                      className={`bg-white dark:bg-slate-900 border rounded-lg p-3 shadow-card cursor-grab active:cursor-grabbing hover:border-teal-500 transition-all text-xs space-y-2 ${
                        opp.daysInStage >= 14 && stage !== 'Won' && stage !== 'Lost'
                          ? 'border-amber-400'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                          <GripVertical className="w-3 h-3" /> {opp.id}
                        </span>
                        <ScorePill score={opp.leadScore} />
                      </div>

                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                          {opp.organizationName}
                        </p>
                        <p className="text-[11px] text-teal-700 dark:text-teal-400 font-medium mt-0.5 line-clamp-1">
                          {opp.productInterest}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatINR(opp.estimatedValueLakhs)}
                        </span>
                        <span className="text-[10px] text-slate-400">Est. Value</span>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-500">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 truncate">
                            <User className="w-3 h-3" /> {opp.assignedRepName}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" /> {opp.lastActivity}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                            <Calendar className="w-3 h-3" /> Follow-up: {opp.nextFollowUp}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDrawerOppId(opp.id);
                            setDrawerTab('committee');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold text-[10px] transition-colors"
                          title="Inspect Buying Committee Stakeholders"
                        >
                          <Users className="w-3 h-3 text-indigo-600" />
                          Buying Committee
                        </button>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {opp.daysInStage}d in stage
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage-Change Confirmation Modal */}
      {pendingMove && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setPendingMove(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">Confirm Pipeline Stage Update</h3>
              <button onClick={() => setPendingMove(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Move <strong>{pendingMove.opp.organizationName}</strong> ({pendingMove.opp.id}) from{' '}
              <strong>{pendingMove.opp.stage}</strong> to <strong>{pendingMove.targetStage}</strong>?
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Audit Timeline Note</label>
              <textarea
                rows={2}
                value={pendingMove.note}
                onChange={(e) => setPendingMove({ ...pendingMove, note: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPendingMove(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  moveOpportunityStage(pendingMove.opp.id, pendingMove.targetStage, pendingMove.note);
                  setPendingMove(null);
                }}
                className="btn-teal text-xs"
              >
                Confirm Stage Transition
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Opportunity Details Drawer */}
      {drawerOpp && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerOppId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 p-6 overflow-y-auto space-y-5 transition-all duration-300 animate-in slide-in-from-right ${
              drawerTab === 'committee' ? 'max-w-4xl' : 'max-w-xl'
            }`}
          >
            {/* Drawer Top Bar */}
            <div className="flex items-start justify-between gap-2 border-b pb-4">
              <div>
                <span className="font-mono text-xs text-indigo-600 font-semibold">{drawerOpp.id}</span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {drawerOpp.organizationName}
                </h2>
                <p className="text-xs text-slate-500">
                  {drawerOpp.city} • {drawerOpp.therapeuticArea} • {drawerOpp.productInterest}
                </p>
              </div>
              <button
                onClick={() => setDrawerOppId(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Workflow Navigation Tabs inside Drawer */}
            <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setDrawerTab('overview')}
                className={`flex items-center gap-1.5 px-4 py-2 font-semibold border-b-2 transition-all ${
                  drawerTab === 'overview'
                    ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-300'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutList className="w-4 h-4" />
                Commercial Overview
              </button>
              <button
                onClick={() => setDrawerTab('committee')}
                className={`flex items-center gap-1.5 px-4 py-2 font-semibold border-b-2 transition-all ${
                  drawerTab === 'committee'
                    ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Users className="w-4 h-4" />
                Buying Committee Intelligence
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-mono">
                  Active
                </span>
              </button>
            </div>

            {/* TAB CONTENT */}
            {drawerTab === 'committee' ? (
              <BuyingCommitteeTab
                opportunityId={drawerOpp.id}
                organizationName={drawerOpp.organizationName}
              />
            ) : (
              <div className="space-y-5">
                {/* Stage Selector inside Drawer (Accessible keyboard alternative to drag) */}
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-2 text-xs">
                  <label className="font-semibold block">Update Commercial Stage</label>
                  <select
                    value={drawerOpp.stage}
                    onChange={(e) => initiateStageMove(drawerOpp, e.target.value as OpportunityStage)}
                    className="input-field text-xs"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block">Illustrative Opportunity Value</span>
                    <span className="font-mono text-base font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {formatINR(drawerOpp.estimatedValueLakhs)}
                    </span>
                  </div>
                  <div className="p-3 rounded border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block">Assigned Specialist</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {drawerOpp.assignedRepName}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 text-xs space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">Next Planned Action</p>
                  <p className="text-slate-600 dark:text-slate-300">{drawerOpp.nextActionSummary}</p>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => navigate(`/leads/${drawerOpp.leadId}`)}
                      className="btn-secondary text-xs py-1"
                    >
                      Open Lead <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => navigate(`/copilot?leadId=${drawerOpp.leadId}`)}
                      className="btn-ai text-xs py-1"
                    >
                      <Sparkles className="w-3 h-3" /> Prep Meeting Brief
                    </button>
                  </div>
                </div>

                {/* Stage History Timeline */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Stage Progression History
                  </h3>
                  <div className="space-y-3 border-l-2 border-teal-500 ml-2 pl-4 text-xs">
                    {drawerOpp.history.map((h, i) => (
                      <div key={i} className="relative">
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 bg-white dark:bg-slate-900 absolute -left-[23px] top-0.5" />
                        <div className="flex justify-between">
                          <span className="font-semibold text-slate-900 dark:text-white">{h.stage}</span>
                          <span className="font-mono text-[10px] text-slate-400">{h.changedAt}</span>
                        </div>
                        <p className="text-slate-500">By {h.changedBy}</p>
                        {h.note && <p className="text-slate-600 dark:text-slate-300 mt-0.5">{h.note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
