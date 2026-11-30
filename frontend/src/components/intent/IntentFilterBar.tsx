import React from 'react';
import { tx } from '@/i18n';
import {
  IntentSignalFilterState,
  SignalCategory,
  SignalUrgency,
} from '@/types/intentRadar';
import { signalCategoryMeta } from './IntentCategoryBadge';
import { Search, Filter, RotateCcw, MapPin, Radio, Clock } from 'lucide-react';

interface IntentFilterBarProps {
  filters: IntentSignalFilterState;
  availableCities: string[];
  onChange: (updates: Partial<IntentSignalFilterState>) => void;
  onReset: () => void;
}

const ALL_CATEGORIES: SignalCategory[] = [
  'Hospital expansion',
  'Diagnostic laboratory expansion',
  'Procurement announcements',
  'Public tenders',
  'New facility announcements',
  'Product requirements',
];

export const IntentFilterBar: React.FC<IntentFilterBarProps> = ({
  filters,
  availableCities,
  onChange,
  onReset,
}) => {
  const isFiltered =
    filters.search.trim().length > 0 ||
    filters.category !== 'All' ||
    filters.location !== 'All' ||
    filters.urgency !== 'All' ||
    filters.status !== 'All' ||
    filters.minIntentScore > 0;

  return (
    <div className="enterprise-card p-4 space-y-3.5">
      {/* Top Search & Facet Dropdowns */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder={tx('auto.l4cx6h')}
            className="input-field pl-9 text-xs"
          />
        </div>

        {/* Location Dropdown */}
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={filters.location}
            onChange={(e) => onChange({ location: e.target.value })}
            className="input-field text-xs sm:w-40"
          >
            <option value="All">{tx('auto.zvrkz7')}</option>
            {availableCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Status Dropdown */}
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={filters.status}
            onChange={(e) => onChange({ status: e.target.value as IntentSignalFilterState['status'] })}
            className="input-field text-xs sm:w-40"
          >
            <option value="All">{tx('auto.18zxnji')}</option>
            <option value="Unlinked">{tx('auto.apmkw')}</option>
            <option value="Linked">{tx('auto.l78oya')}</option>
            <option value="Verified">{tx('auto.3lvszi')}</option>
            <option value="Dismissed">{tx('auto.31pz6f')}</option>
          </select>
        </div>

        {/* Urgency Dropdown */}
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={filters.urgency}
            onChange={(e) => onChange({ urgency: e.target.value as 'All' | SignalUrgency })}
            className="input-field text-xs sm:w-40"
          >
            <option value="All">{tx('auto.1eyyxl2')}</option>
            <option value="Immediate">{tx('auto.cdiegi')}</option>
            <option value="Near-term (1-3 months)">{tx('auto.1ff1pj9')}</option>
            <option value="Exploratory">{tx('auto.89wvqw')}</option>
          </select>
        </div>

        {isFiltered && (
          <button
            onClick={onReset}
            className="btn-secondary text-xs py-1.5 shrink-0 flex items-center gap-1"
            title={tx('auto.g7cr20')}
          >
            <RotateCcw className="w-3 h-3" /> {tx('auto.2zps2o')}
          </button>
        )}
      </div>

      {/* Category Pills Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100 dark:border-slate-800">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1 shrink-0">
          {tx('auto.n88iun')}
        </span>
        <button
          onClick={() => onChange({ category: 'All' })}
          className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors ${
            filters.category === 'All'
              ? 'bg-navy-900 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          {tx('auto.hhybg0')}
        </button>
        {ALL_CATEGORIES.map((cat) => {
          const meta = signalCategoryMeta[cat];
          const active = filters.category === cat;
          const Icon = meta.icon;

          return (
            <button
              key={cat}
              onClick={() => onChange({ category: cat })}
              className={`px-2.5 py-1 rounded text-xs font-medium border whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                active
                  ? `${meta.bg} ${meta.border} ${meta.color} font-bold ring-1 ring-teal-500`
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {meta.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
