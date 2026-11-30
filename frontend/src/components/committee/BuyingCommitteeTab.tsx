import React, { useState, useEffect, useMemo } from 'react';
import {
  BuyingCommitteeData,
  Stakeholder,
  StakeholderRole,
  AddStakeholderPayload,
  EditStakeholderPayload,
  RecordInteractionPayload,
  CommitteeRecommendation,
} from '@/types/buyingCommittee';
import { buyingCommitteeService } from '@/services/buyingCommitteeService';
import { CommitteeCoverageBanner } from './CommitteeCoverageBanner';
import { CommitteeRelationshipGraph } from './CommitteeRelationshipGraph';
import { StakeholderCard } from './StakeholderCard';
import { StakeholderDetailModal } from './StakeholderDetailModal';
import { AddEditStakeholderModal } from './AddEditStakeholderModal';
import { RecordInteractionModal } from './RecordInteractionModal';
import { CommitteeRecommendationsCard } from './CommitteeRecommendationsCard';
import {
  Network,
  Users,
  Plus,
  MessageSquare,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

interface BuyingCommitteeTabProps {
  opportunityId: string;
  organizationName: string;
}

export const BuyingCommitteeTab: React.FC<BuyingCommitteeTabProps> = ({
  opportunityId,
  organizationName,
}) => {
  const [data, setData] = useState<BuyingCommitteeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View Mode: 'graph' vs 'cards'
  const [viewMode, setViewMode] = useState<'graph' | 'cards'>('graph');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | StakeholderRole>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Verified' | 'Pending Verification'>('All');

  // Selection & Modal States
  const [selectedStakeholderId, setSelectedStakeholderId] = useState<string | null>(null);
  const [detailModalStakeholder, setDetailModalStakeholder] = useState<Stakeholder | null>(null);
  const [addEditModalOpen, setAddEditModalOpen] = useState(false);
  const [stakeholderToEdit, setStakeholderToEdit] = useState<Stakeholder | null>(null);
  const [defaultRoleForAdd, setDefaultRoleForAdd] = useState<StakeholderRole | undefined>(undefined);
  const [interactionModalOpen, setInteractionModalOpen] = useState(false);
  const [interactionTargetStakeholderId, setInteractionTargetStakeholderId] = useState<string | null>(null);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadCommittee = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await buyingCommitteeService.getOpportunityCommittee(
        opportunityId,
        organizationName
      );
      setData(result);
      if (result.stakeholders.length > 0 && !selectedStakeholderId) {
        setSelectedStakeholderId(result.stakeholders[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load buying committee');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommittee();
  }, [opportunityId, organizationName]);

  // Filtered Stakeholders
  const filteredStakeholders = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    return data.stakeholders.filter((s) => {
      if (q) {
        const hit =
          s.confirmed.name.toLowerCase().includes(q) ||
          s.confirmed.designation.toLowerCase().includes(q) ||
          s.confirmed.department.toLowerCase().includes(q) ||
          s.role.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (roleFilter !== 'All' && s.role !== roleFilter) return false;
      if (statusFilter !== 'All' && s.verificationStatus !== statusFilter) return false;
      return true;
    });
  }, [data, search, roleFilter, statusFilter]);

  // Actions
  const handleAddStakeholder = async (payload: AddStakeholderPayload) => {
    const newStakeholder = await buyingCommitteeService.addStakeholder(
      opportunityId,
      payload,
      organizationName
    );
    await loadCommittee();
    setSelectedStakeholderId(newStakeholder.id);
    showToast(`Added ${newStakeholder.confirmed.name} (${newStakeholder.role}) to committee`);
  };

  const handleEditStakeholder = async (
    stakeholderId: string,
    payload: EditStakeholderPayload
  ) => {
    const updated = await buyingCommitteeService.updateStakeholder(
      opportunityId,
      stakeholderId,
      payload,
      organizationName
    );
    await loadCommittee();
    if (detailModalStakeholder?.id === stakeholderId) {
      setDetailModalStakeholder(updated);
    }
    showToast(`Updated profile for ${updated.confirmed.name}`);
  };

  const handleVerifyStakeholder = async (stakeholder: Stakeholder) => {
    const verified = await buyingCommitteeService.verifyStakeholder(
      opportunityId,
      stakeholder.id,
      'Sales Specialist (Direct Audit)',
      organizationName
    );
    await loadCommittee();
    if (detailModalStakeholder?.id === stakeholder.id) {
      setDetailModalStakeholder(verified);
    }
    showToast(`Marked ${verified.confirmed.name} as Verified Official Fact`);
  };

  const handleRecordInteraction = async (payload: RecordInteractionPayload) => {
    await buyingCommitteeService.recordInteraction(
      opportunityId,
      payload,
      'Commercial Account Rep',
      organizationName
    );
    await loadCommittee();
    showToast('Recorded stakeholder interaction touchpoint');
  };

  const handleRecommendationAction = (rec: CommitteeRecommendation) => {
    if (rec.targetRole) {
      setDefaultRoleForAdd(rec.targetRole);
      setStakeholderToEdit(null);
      setAddEditModalOpen(true);
    } else {
      setInteractionTargetStakeholderId(null);
      setInteractionModalOpen(true);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-8 h-8 text-teal-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading Buying Committee Intelligence for {organizationName}...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
        <p className="text-sm font-semibold">{error || 'Unable to retrieve committee data.'}</p>
        <button onClick={loadCommittee} className="btn-secondary text-xs">
          Try Again
        </button>
      </div>
    );
  }

  const selectedStakeholder =
    data.stakeholders.find((s) => s.id === selectedStakeholderId) || data.stakeholders[0] || null;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Buying Committee Intelligence
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800 font-mono font-semibold">
              {data.opportunityId}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Cross-department stakeholder hierarchy, influence pathways, and verification provenance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 text-xs">
            <button
              onClick={() => setViewMode('graph')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${
                viewMode === 'graph'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              Relationship Graph
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Profiles ({data.stakeholders.length})
            </button>
          </div>

          {/* Add Stakeholder Button */}
          <button
            onClick={() => {
              setStakeholderToEdit(null);
              setDefaultRoleForAdd(undefined);
              setAddEditModalOpen(true);
            }}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Stakeholder
          </button>
        </div>
      </div>

      {/* 2. Committee Coverage & Role Gaps Banner */}
      <CommitteeCoverageBanner
        coverage={data.coverage}
        onAddRoleClick={(role) => {
          setDefaultRoleForAdd(role);
          setStakeholderToEdit(null);
          setAddEditModalOpen(true);
        }}
      />

      {/* 3. Primary Workspace: Graph View vs Cards View */}
      {viewMode === 'graph' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Click any stakeholder node to highlight influence links and inspect details below.
            </span>
            <span className="font-mono text-[11px]">
              {data.stakeholders.length} Stakeholders • {data.relationships.length} Links
            </span>
          </div>

          <CommitteeRelationshipGraph
            stakeholders={data.stakeholders}
            relationships={data.relationships}
            selectedStakeholderId={selectedStakeholderId}
            onSelectStakeholder={(id) => {
              setSelectedStakeholderId(id);
              const found = data.stakeholders.find((s) => s.id === id);
              if (found) setDetailModalStakeholder(found);
            }}
          />

          {/* Quick Active Inspector below the graph */}
          {selectedStakeholder && (
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/30 dark:bg-indigo-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center font-mono">
                  {selectedStakeholder.confirmed.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {selectedStakeholder.confirmed.name}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {selectedStakeholder.role}
                    </span>
                  </div>
                  <p className="text-slate-500 text-xs">
                    {selectedStakeholder.confirmed.designation} • {selectedStakeholder.confirmed.department}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setInteractionTargetStakeholderId(selectedStakeholder.id);
                    setInteractionModalOpen(true);
                  }}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Log Touchpoint
                </button>
                <button
                  onClick={() => setDetailModalStakeholder(selectedStakeholder)}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  Open Full Dossier
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Profiles Grid View */
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, role, department..."
                className="input-field pl-9 py-1.5 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'All' | StakeholderRole)}
                className="input-field py-1.5 text-xs font-medium"
              >
                <option value="All">All Roles</option>
                <option value="Decision maker">Decision Maker</option>
                <option value="Internal champion">Internal Champion</option>
                <option value="Clinical/lab evaluator">Clinical / Lab Evaluator</option>
                <option value="Technical evaluator">Technical Evaluator</option>
                <option value="Procurement">Procurement</option>
                <option value="Finance">Finance</option>
                <option value="Other">Other</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'All' | 'Verified' | 'Pending Verification')
                }
                className="input-field py-1.5 text-xs font-medium"
              >
                <option value="All">All Statuses</option>
                <option value="Verified">Verified Facts</option>
                <option value="Pending Verification">Pending Verification</option>
              </select>
            </div>
          </div>

          {/* Cards Grid */}
          {filteredStakeholders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              No committee members match your search or filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStakeholders.map((s) => (
                <StakeholderCard
                  key={s.id}
                  stakeholder={s}
                  isSelected={s.id === selectedStakeholderId}
                  onSelect={() => {
                    setSelectedStakeholderId(s.id);
                    setDetailModalStakeholder(s);
                  }}
                  onEdit={() => {
                    setStakeholderToEdit(s);
                    setAddEditModalOpen(true);
                  }}
                  onRecordInteraction={() => {
                    setInteractionTargetStakeholderId(s.id);
                    setInteractionModalOpen(true);
                  }}
                  onVerify={() => handleVerifyStakeholder(s)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. Backend Recommendations Card */}
      <CommitteeRecommendationsCard
        recommendations={data.recommendations}
        onActionClick={handleRecommendationAction}
      />

      {/* 5. Modals */}
      <StakeholderDetailModal
        stakeholder={detailModalStakeholder}
        interactions={data.interactions}
        relationships={data.relationships}
        onClose={() => setDetailModalStakeholder(null)}
        onEdit={() => {
          setStakeholderToEdit(detailModalStakeholder);
          setAddEditModalOpen(true);
        }}
        onRecordInteraction={() => {
          if (detailModalStakeholder) {
            setInteractionTargetStakeholderId(detailModalStakeholder.id);
            setInteractionModalOpen(true);
          }
        }}
        onVerify={() => {
          if (detailModalStakeholder) {
            handleVerifyStakeholder(detailModalStakeholder);
          }
        }}
      />

      <AddEditStakeholderModal
        open={addEditModalOpen}
        stakeholderToEdit={stakeholderToEdit}
        defaultRole={defaultRoleForAdd}
        organizationName={organizationName}
        onClose={() => {
          setAddEditModalOpen(false);
          setStakeholderToEdit(null);
          setDefaultRoleForAdd(undefined);
        }}
        onSubmitAdd={handleAddStakeholder}
        onSubmitEdit={handleEditStakeholder}
      />

      <RecordInteractionModal
        open={interactionModalOpen}
        stakeholders={data.stakeholders}
        preselectedStakeholderId={interactionTargetStakeholderId}
        onClose={() => {
          setInteractionModalOpen(false);
          setInteractionTargetStakeholderId(null);
        }}
        onSubmit={handleRecordInteraction}
      />
    </div>
  );
};
