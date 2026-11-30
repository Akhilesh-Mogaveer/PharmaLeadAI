import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  IntentRadarAnalytics,
  IntentSignal,
  IntentSignalFilterState,
} from '@/types/intentRadar';
import {
  convertSignalToOpportunity,
  dismissIntentSignal,
  fetchIntentAnalytics,
  fetchIntentSignals,
  linkSignalToLead,
  verifyIntentSignal,
} from '@/services/intentRadarService';
import { IntentSignalCard } from '@/components/intent/IntentSignalCard';
import { IntentSignalDrawer } from '@/components/intent/IntentSignalDrawer';
import { IntentAnalyticsSection } from '@/components/intent/IntentAnalyticsSection';
import { IntentFilterBar } from '@/components/intent/IntentFilterBar';
import { LinkLeadModal } from '@/components/intent/LinkLeadModal';
import { ConvertOpportunityModal } from '@/components/intent/ConvertOpportunityModal';
import {
  Radio,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  Filter,
} from 'lucide-react';
import { downloadCSV } from '@/utils/formatters';

const initialFilters: IntentSignalFilterState = {
  search: '',
  category: 'All',
  location: 'All',
  urgency: 'All',
  status: 'All',
  minIntentScore: 0,
};

export const BuyingIntentRadarPage: React.FC = () => {
  const navigate = useNavigate();
  const { leads, representatives, createLead, pushToast } = usePharmaLead();

  const [signals, setSignals] = useState<IntentSignal[]>([]);
  const [analytics, setAnalytics] = useState<IntentRadarAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter state
  const [filters, setFilters] = useState<IntentSignalFilterState>(initialFilters);
  const [analyticsOpen, setAnalyticsOpen] = useState(true);

  // Modal / Drawer state
  const [activeSignal, setActiveSignal] = useState<IntentSignal | null>(null);
  const [linkingSignal, setLinkingSignal] = useState<IntentSignal | null>(null);
  const [convertingSignal, setConvertingSignal] = useState<IntentSignal | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [signalsRes, analyticsRes] = await Promise.all([
        fetchIntentSignals(),
        fetchIntentAnalytics(),
      ]);
      setSignals(signalsRes.data);
      setAnalytics(analyticsRes.data);
      setIsMockFallback(signalsRes.isMockFallback || analyticsRes.isMockFallback);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load intent radar signals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered signals computation
  const availableCities = useMemo(() => {
    const set = new Set(signals.map((s) => s.city));
    return Array.from(set).sort();
  }, [signals]);

  const filteredSignals = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return signals.filter((s) => {
      if (filters.status === 'Dismissed') {
        if (!s.dismissed) return false;
      } else {
        if (s.dismissed) return false;
      }

      if (filters.category !== 'All' && s.category !== filters.category) return false;
      if (filters.location !== 'All' && s.city !== filters.location) return false;
      if (filters.urgency !== 'All' && s.inferred.urgency !== filters.urgency) return false;
      if (filters.minIntentScore > 0 && s.inferred.intentScore < filters.minIntentScore) return false;

      if (filters.status === 'Unlinked' && s.matchedLeadId) return false;
      if (filters.status === 'Linked' && !s.matchedLeadId) return false;
      if (filters.status === 'Verified' && s.verificationStatus !== 'Verified') return false;

      if (q) {
        const hit =
          s.organizationName.toLowerCase().includes(q) ||
          s.headline.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.observed.factualExcerpt.toLowerCase().includes(q) ||
          s.inferred.targetProductCategory.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [signals, filters]);

  // Actions
  const handleVerify = async (signal: IntentSignal) => {
    try {
      const res = await verifyIntentSignal(
        signal.id,
        'Field Medical Affairs & Regulatory Desk',
        'Corroborated against verified gazette/filing portal notice.'
      );
      if (res.success) {
        setSignals((prev) =>
          prev.map((s) =>
            s.id === signal.id
              ? {
                  ...s,
                  verificationStatus: 'Verified',
                  verifiedBy: res.verifiedBy,
                  verifiedAt: res.verifiedAt,
                }
              : s
          )
        );
        if (activeSignal && activeSignal.id === signal.id) {
          setActiveSignal((prev) => (prev ? { ...prev, verificationStatus: 'Verified' } : null));
        }
        pushToast('Signal Verified', `Marked ${signal.organizationName} signal as verified evidence.`, 'success');
      }
    } catch {
      pushToast('Verification Failed', 'Could not record verification to backend.', 'error');
    }
  };

  const handleLinkLead = async (signalId: string, leadId: string, leadName: string) => {
    try {
      const res = await linkSignalToLead(signalId, { leadId }, leadName);
      if (res.success) {
        setSignals((prev) =>
          prev.map((s) =>
            s.id === signalId ? { ...s, matchedLeadId: leadId, matchedLeadName: leadName } : s
          )
        );
        pushToast('Lead Associated', `Associated signal with ${leadName} (${leadId}).`, 'success');
      }
    } catch {
      pushToast('Link Failed', 'Could not associate lead.', 'error');
    }
  };

  const handleCreateNewLeadAndLink = (signal: IntentSignal) => {
    const created = createLead({
      organizationName: signal.organizationName,
      city: signal.city,
      therapeuticArea: (signal.inferred.targetTherapeuticArea as any) || 'Oncology',
      productInterest: signal.inferred.targetProductCategory,
      leadSource: 'Institutional Tender Portal',
      purchaseIntent: 'High - Immediate Evaluation',
      estimatedPotentialINR: signal.inferred.estimatedBudgetINR,
      notes: `Intake from Buying Intent Radar: ${signal.headline} (${signal.observed.sourceName}).`,
    });
    handleLinkLead(signal.id, created.id, created.organizationName);
    pushToast(`New Lead Captured: ${created.id}`, `Created ${created.organizationName} in CRM.`, 'success');
  };

  const handleConvertOpportunity = async (
    signalId: string,
    payload: {
      estimatedValueLakhs: number;
      productInterest: string;
      assignedRepId: string;
      initialStageNote: string;
    }
  ) => {
    try {
      const res = await convertSignalToOpportunity(signalId, payload);
      if (res.success) {
        setSignals((prev) =>
          prev.map((s) => (s.id === signalId ? { ...s, linkedOpportunityId: res.opportunityId } : s))
        );
        pushToast(
          'Opportunity Initialized',
          `Created commercial deal ${res.opportunityId} in Opportunity Pipeline.`,
          'success'
        );
      }
    } catch {
      pushToast('Conversion Failed', 'Could not create pipeline opportunity.', 'error');
    }
  };

  const handleDismiss = async (signal: IntentSignal) => {
    try {
      await dismissIntentSignal(signal.id);
      setSignals((prev) =>
        prev.map((s) => (s.id === signal.id ? { ...s, dismissed: true } : s))
      );
      pushToast('Signal Dismissed', `Dismissed signal for ${signal.organizationName}.`);
    } catch {
      pushToast('Dismiss Failed', 'Could not dismiss signal.', 'error');
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'PharmaLead_Buying_Intent_Radar.csv',
      [
        'Signal ID',
        'Organization',
        'City',
        'State',
        'Category',
        'Headline',
        'Observed Date',
        'Source',
        'Verification Status',
        'Intent Score',
        'Urgency',
        'Projected Budget Lakhs',
        'Target Product',
      ],
      filteredSignals.map((s) => [
        s.id,
        s.organizationName,
        s.city,
        s.state,
        s.category,
        s.headline,
        s.observedDate,
        s.source,
        s.verificationStatus,
        s.inferred.intentScore,
        s.inferred.urgency,
        s.inferred.estimatedBudgetINR,
        s.inferred.targetProductCategory,
      ])
    );
    pushToast('Signals Exported', `Generated CSV export for ${filteredSignals.length} filtered signals.`);
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-teal-600" />
              Pharmaceutical Buying Intent Radar
            </h1>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
              Live Registry Surveillance
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time procurement notices, hospital expansions, public GeM tenders, and institutional buying triggers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAnalyticsOpen(!analyticsOpen)}
            className="btn-secondary text-xs py-1.5 flex items-center gap-1.5"
          >
            {analyticsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {analyticsOpen ? 'Hide Analytics Radar' : 'Show Analytics Radar'}
          </button>
          <button onClick={handleExportCSV} className="btn-secondary text-xs py-1.5 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export Feed CSV
          </button>
          <button onClick={loadData} disabled={loading} className="btn-secondary text-xs py-1.5" title="Refresh Feed">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mock Indicator Banner */}
      {isMockFallback && (
        <div className="p-3 rounded-lg bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-teal-900 dark:text-teal-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
            <span>
              <strong>Contract: GET /api/intent-radar/signals</strong> — Powered by isolated development mock data grounded in verified Indian hospital expansions and GeM procurement notices.
            </span>
          </div>
          <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-200/60 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200 shrink-0">
            DEVELOPMENT_MOCK_DATA
          </span>
        </div>
      )}

      {/* Error state */}
      {errorMessage && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={loadData} className="btn-secondary text-xs py-1">
            Retry Connection
          </button>
        </div>
      )}

      {/* Collapsible Analytics Section */}
      {analytics && analyticsOpen && (
        <IntentAnalyticsSection analytics={analytics} isMockFallback={isMockFallback} />
      )}

      {/* Search & Filter Bar */}
      <IntentFilterBar
        filters={filters}
        availableCities={availableCities}
        onChange={(updates) => setFilters((prev) => ({ ...prev, ...updates }))}
        onReset={() => setFilters(initialFilters)}
      />

      {/* Signals Feed Header */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          Showing {filteredSignals.length} Observed Buying Signals
        </span>
        <span>
          Sorted by: <strong>Observation Recency & Intent Intensity</strong>
        </span>
      </div>

      {/* Loading Skeleton */}
      {loading && signals.length === 0 && (
        <div className="space-y-4 animate-pulse">
          <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredSignals.length === 0 && (
        <div className="enterprise-card p-12 text-center space-y-3">
          <Radio className="w-10 h-10 text-slate-400 mx-auto stroke-1" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            No Buying Signals Found
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            No observed signals match your active category, location, or urgency filters. Try resetting your search filters.
          </p>
          <button
            onClick={() => setFilters(initialFilters)}
            className="btn-secondary text-xs py-1.5 inline-flex items-center gap-1.5"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Signal Cards Feed */}
      <div className="space-y-4">
        {filteredSignals.map((signal) => (
          <IntentSignalCard
            key={signal.id}
            signal={signal}
            onInspect={(s) => setActiveSignal(s)}
            onVerify={handleVerify}
            onLinkLead={(s) => setLinkingSignal(s)}
            onConvertOpp={(s) => setConvertingSignal(s)}
            onDismiss={handleDismiss}
          />
        ))}
      </div>

      {/* Details Slide-Over Drawer */}
      <IntentSignalDrawer
        signal={activeSignal}
        onClose={() => setActiveSignal(null)}
        onVerify={handleVerify}
        onLinkLead={(s) => setLinkingSignal(s)}
        onConvertOpp={(s) => setConvertingSignal(s)}
        onDismiss={handleDismiss}
      />

      {/* Link to Lead Modal */}
      <LinkLeadModal
        signal={linkingSignal}
        leads={leads}
        onClose={() => setLinkingSignal(null)}
        onLink={handleLinkLead}
        onCreateNewLeadAndLink={handleCreateNewLeadAndLink}
      />

      {/* Convert to Opportunity Modal */}
      <ConvertOpportunityModal
        signal={convertingSignal}
        representatives={representatives}
        onClose={() => setConvertingSignal(null)}
        onConvert={handleConvertOpportunity}
      />
    </div>
  );
};
