import React from 'react';
import {
  ConfidenceLevel,
  EntityClassification,
  EvidenceCategory,
  EvidenceFilterState,
  VerificationStatus,
} from '@/types/evidenceGraph';
import { categoryMeta } from './EvidenceCategoryBadge';
import { Search, Filter, RotateCcw, Building2, UserCheck, FileText, Award } from 'lucide-react';

interface EvidenceFilterBarProps {
  filters: EvidenceFilterState;
  onChange: (updates: Partial<EvidenceFilterState>) => void;
  onReset: () => void;
}

const ALL_ENTITY_TYPES: { type: EntityClassification; icon: React.FC<{ className?: string }> }[] = [
  { type: 'Organization', icon: Building2 },
  { type: 'Contact', icon: UserCheck },
  { type: 'Document', icon: FileText },
  { type: 'Evidence Source', icon: Award },
];

const ALL_VERIFICATION_STATUSES: VerificationStatus[] = [
  'Verified',
  'Corroborated',
  'Self-Reported',
  'Inferred',
];

const ALL_CATEGORIES: EvidenceCategory[] = [
  'institution',
  'therapeutic',
  'product',
  'clinical_trial',
  'regulatory_license',
  'procurement',
  'stakeholder',
  'consent',
];

export const EvidenceFilterBar: React.FC<EvidenceFilterBarProps> = ({
  filters,
  onChange,
  onReset,
}) => {
  const toggleEntityType = (type: EntityClassification) => {
    const list = filters.selectedEntityTypes || [];
    const active = list.includes(type);
    onChange({
      selectedEntityTypes: active ? list.filter((t) => t !== type) : [...list, type],
    });
  };

  const toggleVerificationStatus = (status: VerificationStatus) => {
    const list = filters.selectedVerificationStatuses || [];
    const active = list.includes(status);
    onChange({
      selectedVerificationStatuses: active ? list.filter((s) => s !== status) : [...list, status],
    });
  };

  const toggleCategory = (cat: EvidenceCategory) => {
    const list = filters.selectedCategories || [];
    const active = list.includes(cat);
    onChange({
      selectedCategories: active ? list.filter((c) => c !== cat) : [...list, cat],
    });
  };

  const isFiltered =
    (filters.selectedEntityTypes && filters.selectedEntityTypes.length > 0) ||
    (filters.selectedVerificationStatuses && filters.selectedVerificationStatuses.length > 0) ||
    (filters.selectedCategories && filters.selectedCategories.length > 0) ||
    filters.minConfidence !== 'All' ||
    filters.searchQuery.trim().length > 0;

  return (
    <div className="enterprise-card p-4 space-y-3.5">
      {/* Top Search & Confidence Filter Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={filters.searchQuery}
            onChange={(e) => onChange({ searchQuery: e.target.value })}
            placeholder="Search entities (e.g. hospital, contact, clinical trial, NABL, tender)..."
            className="input-field pl-9 text-xs"
          />
        </div>

        {/* Confidence Selector */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 shrink-0 font-medium flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Confidence:
          </label>
          <select
            value={filters.minConfidence}
            onChange={(e) => onChange({ minConfidence: e.target.value as 'All' | ConfidenceLevel })}
            className="input-field text-xs sm:w-36"
          >
            <option value="All">All Tiers</option>
            <option value="High">High Confidence</option>
            <option value="Medium">Medium Confidence</option>
            <option value="Low">Low Confidence</option>
          </select>
        </div>

        {isFiltered && (
          <button
            onClick={onReset}
            className="btn-secondary text-xs py-1.5 shrink-0 flex items-center gap-1 text-slate-600 dark:text-slate-300"
            title="Reset All Graph Filters"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
          </button>
        )}
      </div>

      {/* Row 2: Entity Type Filter & Verification Status Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
        {/* Entity Types */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            Entity Type:
          </span>
          {ALL_ENTITY_TYPES.map(({ type, icon: Icon }) => {
            const active = filters.selectedEntityTypes?.includes(type);
            return (
              <button
                key={type}
                onClick={() => toggleEntityType(type)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all flex items-center gap-1 ${
                  active
                    ? 'bg-navy-900 text-white border-navy-900 dark:bg-teal-600 dark:border-teal-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3 h-3 text-slate-400 dark:text-slate-300" />
                {type}
              </button>
            );
          })}
        </div>

        {/* Verification Status */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            Status:
          </span>
          {ALL_VERIFICATION_STATUSES.map((status) => {
            const active = filters.selectedVerificationStatuses?.includes(status);
            return (
              <button
                key={status}
                onClick={() => toggleVerificationStatus(status)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all ${
                  active
                    ? status === 'Verified'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : status === 'Corroborated'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-amber-600 text-white border-amber-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Domain Category Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
          Domains:
        </span>
        <button
          onClick={() => onChange({ selectedCategories: [] })}
          className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
            !filters.selectedCategories || filters.selectedCategories.length === 0
              ? 'bg-slate-800 text-white dark:bg-slate-700'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
          }`}
        >
          All
        </button>
        {ALL_CATEGORIES.map((cat) => {
          const meta = categoryMeta[cat];
          const active = filters.selectedCategories?.includes(cat);
          return (
            <button
              key={cat}
              onClick={() => toggleCategory(cat)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors flex items-center gap-1 ${
                active
                  ? `${meta.bg} ${meta.border} ${meta.color} font-semibold ring-1 ring-teal-500`
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
