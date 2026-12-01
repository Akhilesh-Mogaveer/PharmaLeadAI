import React, { useMemo, useState, useEffect } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Calendar,
  User,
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

const BOARD_STAGES: OpportunityStage[] = [
  'Qualified',
  'Meeting Scheduled',
  'Negotiation',
  'Won',
];

const ALL_STAGES: OpportunityStage[] = [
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { opportunities, representatives, moveOpportunityStage } = usePharmaLead();

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('All');
  const [repFilter, setRepFilter] = useState('All');

  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    opp: Opportunity;
    targetStage: OpportunityStage;
    note: string;
  } | null>(null);

  const [drawerOppId, setDrawerOppId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'committee'>('overview');
  const drawerOpp = opportunities.find((o) => o.id === drawerOppId) || null;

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
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.operations')}</p>
          <h1 className="page-title">{t('pages.pipeline.title')}</h1>
          <p className="page-subtitle">{t('pages.pipeline.subtitle')}</p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">{tx('auto.gy8n05')}</span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
              {formatINR(openPipelineLakhs)}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800">
            <span className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
              {tx('auto.un2q4o')}
            </span>
            <span className="font-mono text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              {formatINR(wonRevenueLakhs)}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Filters */}
      <div className="enterprise-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx('auto.11m4vq6')}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="input-field sm:w-44 py-1.5 text-xs"
        >
          <option value="All">{tx('auto.1q2ngvq')}</option>
          <option value="Oncology">{tx('auto.1o73443')}</option>
          <option value="Diagnostics">{tx('auto.1stxhg7')}</option>
          <option value="Cardiology">{tx('auto.1p7jdsa')}</option>
          <option value="Vaccines">{tx('auto.isrd5h')}</option>
          <option value="Neurology">{tx('auto.13ke485')}</option>
        </select>
        <select
          value={repFilter}
          onChange={(e) => setRepFilter(e.target.value)}
          className="input-field sm:w-48 py-1.5 text-xs"
        >
          <option value="All">{tx('auto.oli3re')}</option>
          {representatives.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.city})
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {BOARD_STAGES.map((stage) => {
          const stageOpps = filteredOpps.filter((o) =>
            stage === 'Qualified'
              ? o.stage === 'New' || o.stage === 'Qualified' || o.stage === 'Assigned' || o.stage === 'Contacted'
              : o.stage === stage
          );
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
              className="bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex flex-col"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {tx(`status.stage.${stage}`, { defaultValue: stage })}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-white dark:bg-slate-800 text-slate-500 font-medium">
                    {stageOpps.length}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-medium text-slate-500 shrink-0">
                  {formatINR(stageSum)}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                {stageOpps.length === 0 ? (
                  <div className="py-6 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    {tx('auto.17sgv9q')}
                  </div>
                ) : (
                  stageOpps.map((opp) => {
                    const isStalled = opp.daysInStage >= 14 && stage !== 'Won' && stage !== 'Lost';
                    return (
                      <div
                        key={opp.id}
                        draggable
                        onDragStart={() => setDraggedOppId(opp.id)}
                        onClick={() => {
                          setDrawerOppId(opp.id);
                          setDrawerTab('overview');
                        }}
                        className={`bg-white dark:bg-slate-900 border rounded-lg p-3 shadow-2xs cursor-grab active:cursor-grabbing hover:border-teal-500/80 transition-all text-xs space-y-2 ${
                          isStalled ? 'border-amber-300 dark:border-amber-700' : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                            <GripVertical className="w-3 h-3" /> {opp.id}
                          </span>
                          <ScorePill score={opp.leadScore} />
                        </div>

                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {opp.organizationName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {opp.productInterest}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {formatINR(opp.estimatedValueLakhs)}
                          </span>
                          <span className={`font-mono text-[10px] ${isStalled ? 'text-amber-700 font-semibold' : 'text-slate-400'}`}>
                            {opp.daysInStage}d
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1 truncate">
                            <User className="w-3 h-3 shrink-0" /> {opp.assignedRepName}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-teal-700 dark:text-teal-400 shrink-0">
                            <Calendar className="w-3 h-3" /> {opp.nextFollowUp}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDrawerOppId(opp.id);
                            setDrawerTab('committee');
                          }}
                          className="w-full inline-flex items-center justify-center gap-1 py-1 rounded-md bg-slate-50 hover:bg-ai-50 dark:bg-slate-800/70 dark:hover:bg-ai-950/50 text-slate-600 hover:text-ai-600 dark:text-slate-300 font-medium text-[11px] transition-colors"
                        >
                          <Users className="w-3 h-3" />
                          {tx('auto.1thdhuk')}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage-Change Confirmation Modal */}
      {pendingMove && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setPendingMove(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {tx('auto.j7uxk0')}
              </h3>
              <button onClick={() => setPendingMove(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {tx('auto.zaagxg')} <strong>{pendingMove.opp.organizationName}</strong>{' '}{tx('auto.1b8jx6c', { v0: pendingMove.opp.id })}
              <strong>{pendingMove.opp.stage}</strong> to <strong>{pendingMove.targetStage}</strong>?
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {tx('auto.ciqg1g')}
              </label>
              <textarea
                rows={2}
                value={pendingMove.note}
                onChange={(e) => setPendingMove({ ...pendingMove, note: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPendingMove(null)} className="btn-secondary text-xs">
                {tx('auto.ew9em3')}
              </button>
              <button
                onClick={() => {
                  moveOpportunityStage(pendingMove.opp.id, pendingMove.targetStage, pendingMove.note);
                  setPendingMove(null);
                }}
                className="btn-teal text-xs"
              >
                {tx('auto.hja6ga')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Opportunity Drawer (Overview + Buying Committee) */}
      {drawerOpp && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex justify-end"
          onClick={() => setDrawerOppId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full bg-white dark:bg-slate-900 h-full shadow-elevated border-l border-slate-200 dark:border-slate-800 p-6 overflow-y-auto space-y-5 transition-all ${
              drawerTab === 'committee' ? 'max-w-4xl' : 'max-w-xl'
            }`}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="font-mono text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                  {drawerOpp.id}
                </span>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                  {drawerOpp.organizationName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {drawerOpp.city} · {drawerOpp.therapeuticArea} · {drawerOpp.productInterest}
                </p>
              </div>
              <button
                onClick={() => setDrawerOppId(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setDrawerTab('overview')}
                className={`flex items-center gap-1.5 px-3.5 py-2 font-medium border-b-2 transition-colors ${
                  drawerTab === 'overview'
                    ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                {tx('auto.sf1rby')}
              </button>
              <button
                onClick={() => setDrawerTab('committee')}
                className={`flex items-center gap-1.5 px-3.5 py-2 font-medium border-b-2 transition-colors ${
                  drawerTab === 'committee'
                    ? 'border-ai-500 text-ai-600 dark:text-ai-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                {tx('auto.1thdhuk')}
              </button>
            </div>

            {drawerTab === 'committee' ? (
              <BuyingCommitteeTab
                opportunityId={drawerOpp.id}
                organizationName={drawerOpp.organizationName}
              />
            ) : (
              <div className="space-y-5">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-2 text-xs">
                  <label className="font-medium text-slate-700 dark:text-slate-300 block">
                    {tx('auto.7ext41')}
                  </label>
                  <select
                    value={drawerOpp.stage}
                    onChange={(e) => initiateStageMove(drawerOpp, e.target.value as OpportunityStage)}
                    className="input-field text-xs"
                  >
                    {ALL_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[11px]">{tx('auto.1mjs6jq')}</span>
                    <span className="font-mono text-base font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {formatINR(drawerOpp.estimatedValueLakhs)}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[11px]">{tx('auto.h91a0q')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {drawerOpp.assignedRepName}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs space-y-2.5">
                  <p className="font-semibold text-slate-900 dark:text-white">{tx('auto.huz6t4')}</p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {drawerOpp.nextActionSummary}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => navigate(`/leads/${drawerOpp.leadId}`)}
                      className="btn-secondary text-xs py-1.5"
                    >
                      {tx('auto.12t5pit')} <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => navigate(`/copilot?leadId=${drawerOpp.leadId}`)}
                      className="btn-ai text-xs py-1.5"
                    >
                      <Sparkles className="w-3 h-3" /> {tx('auto.1ecefgu')}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {tx('auto.u10qix')}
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
