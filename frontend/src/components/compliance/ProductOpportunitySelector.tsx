import React, { useState } from 'react';
import { ApprovedProductSpec } from '@/types/complianceGuard';
import { Opportunity } from '@/types';
import {
  Package,
  Building2,
  FileBadge,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Ban,
  Info,
} from 'lucide-react';

interface ProductOpportunitySelectorProps {
  opportunities: Opportunity[];
  selectedOpportunityId: string;
  onSelectOpportunity: (oppId: string) => void;
  products: ApprovedProductSpec[];
  selectedProductId: string;
  onSelectProduct: (prodId: string) => void;
  disabled?: boolean;
}

export const ProductOpportunitySelector: React.FC<ProductOpportunitySelectorProps> = ({
  opportunities,
  selectedOpportunityId,
  onSelectOpportunity,
  products,
  selectedProductId,
  onSelectProduct,
  disabled = false,
}) => {
  const [showSpecDrawer, setShowSpecDrawer] = useState(false);

  const selectedOpp =
    opportunities.find((o) => o.id === selectedOpportunityId) || opportunities[0];
  const selectedProd =
    products.find((p) => p.id === selectedProductId) || products[0];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {/* Opportunity Selector */}
        <div>
          <label className="font-bold block mb-1 text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            Target Account / Commercial Opportunity
          </label>
          <select
            value={selectedOpportunityId}
            onChange={(e) => onSelectOpportunity(e.target.value)}
            disabled={disabled}
            className="input-field text-xs font-medium"
          >
            {opportunities.map((opp) => (
              <option key={opp.id} value={opp.id}>
                {opp.id} — {opp.organizationName} ({opp.city} • {opp.therapeuticArea})
              </option>
            ))}
          </select>
          {selectedOpp && (
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              Lead Specialist: {selectedOpp.assignedRepName} • Stage: {selectedOpp.stage}
            </p>
          )}
        </div>

        {/* Product Selector */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              Regulated Product Dossier
            </label>
            <button
              type="button"
              onClick={() => setShowSpecDrawer((v) => !v)}
              className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-0.5"
            >
              <FileBadge className="w-3 h-3" />
              {showSpecDrawer ? 'Hide Label Spec' : 'Inspect Approved Label'}
              {showSpecDrawer ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
          <select
            value={selectedProductId}
            onChange={(e) => onSelectProduct(e.target.value)}
            disabled={disabled}
            className="input-field text-xs font-semibold text-slate-900 dark:text-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.therapeuticArea})
              </option>
            ))}
          </select>
          {selectedProd && (
            <p className="text-[11px] text-teal-700 dark:text-teal-400 font-mono mt-1 truncate">
              {selectedProd.regulatoryStatus}
            </p>
          )}
        </div>
      </div>

      {/* Expandable Approved Label Specification Card */}
      {showSpecDrawer && selectedProd && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-2.5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Approved Product Label Specification — {selectedProd.name}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              {selectedProd.regulatoryStatus}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">
              Approved Clinical Indication:
            </span>
            <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed mt-0.5">
              {selectedProd.approvedIndication}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px]">
            <div>
              <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1 mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Mandatory Disclaimers:
              </span>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-300 space-y-0.5">
                {selectedProd.mandatoryDisclaimers.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>

            <div>
              <span className="font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1 mb-1">
                <Ban className="w-3.5 h-3.5 text-rose-600" />
                Prohibited Commercial Terms:
              </span>
              <div className="flex flex-wrap gap-1">
                {selectedProd.prohibitedTerms.map((t, i) => (
                  <span
                    key={i}
                    className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-[10px] font-mono"
                  >
                    "{t}"
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
