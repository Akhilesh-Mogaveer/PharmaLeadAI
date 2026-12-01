import React, { useEffect, useMemo, useState } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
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
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
} from 'lucide-react';
import { downloadCSV } from '@/utils/formatters';
import { DataSourceNote } from '@/components/ui/primitives';

const initialFilters: IntentSignalFilterState = {
  search: '',
  category: 'All',
  location: 'All',
  urgency: 'All',
  status: 'All',
  minIntentScore: 0,
};

export const BuyingIntentRadarPage: React.FC = () => {
  const { t } = useTranslation();
  const { leads, representatives, createLead, pushToast } = usePharmaLead();

  const [signals, setSignals] = useState<IntentSignal[]>([]);
  const [analytics, setAnalytics] = useState<IntentRadarAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [filters, setFilters] = useState<IntentSignalFilterState>(initialFilters);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);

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
        pushToast(tx('auto.k16dgn'), tx('auto.19h0z2', { v0: signal.organizationName }), 'success');
      }
    } catch {
      pushToast(tx('auto.1qth2ln'), tx('auto.1yne65y'), 'error');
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
        pushToast(tx('auto.yhvjcb'), tx('auto.ibypgx', { v0: leadName, v1: leadId }), 'success');
      }
    } catch {
      pushToast(tx('auto.1p7mc1y'), tx('auto.1t9rqgt'), 'error');
    }
  };

  const handleCreateNewLeadAndLink = async (signal: IntentSignal) => {
    const created = await createLead({
      organizationName: signal.organizationName,
      city: signal.city,
      therapeuticArea: (signal.inferred.targetTherapeuticArea as any) || 'Oncology',
      productInterest: signal.inferred.targetProductCategory,
      leadSource: 'Institutional Tender Portal',
      purchaseIntent: 'High - Immediate Evaluation',
      estimatedPotentialINR: signal.inferred.estimatedBudgetINR,
      notes: `Intake from Buying Intent Radar: ${signal.headline} (${signal.observed.sourceName}).`,
    });
    if (created) {
      await handleLinkLead(signal.id, created.id, created.organizationName);
      pushToast(tx('auto.1wkgrwp', { v0: created.id }), tx('auto.1b5cx6o', { v0: created.organizationName }), 'success');
    }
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
          tx('auto.16a9t9c'),
          tx('auto.14zvxpv', { v0: res.opportunityId }),
          'success'
        );
      }
    } catch {
      pushToast(tx('auto.1bne86i'), tx('auto.lzzycu'), 'error');
    }
  };

  const handleDismiss = async (signal: IntentSignal) => {
    try {
      await dismissIntentSignal(signal.id);
      setSignals((prev) =>
        prev.map((s) => (s.id === signal.id ? { ...s, dismissed: true } : s))
      );
      pushToast(tx('auto.6gp93c'), tx('auto.180iyy5', { v0: signal.organizationName }));
    } catch {
      pushToast(tx('auto.vf80y0'), tx('auto.a1ls81'), 'error');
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
    pushToast(tx('auto.1bffdyh'), tx('auto.opj2e7', { v0: filteredSignals.length }));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.intelligence')}</p>
          <h1 className="page-title">{t('pages.intent.title')}</h1>
          <p className="page-subtitle">{t('pages.intent.subtitle')}</p>
          <div className="mt-2">
            <DataSourceNote>{t('pages.intent.note')}</DataSourceNote>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAnalyticsOpen(!analyticsOpen)}
            className="btn-secondary text-xs py-1.5"
          >
            {analyticsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {analyticsOpen ? tx('auto.130ao89') : tx('auto.1dizor4')}
          </button>
          <button onClick={handleExportCSV} className="btn-secondary text-xs py-1.5">
            <Download className="w-3.5 h-3.5" />
            {tx('auto.8p4e4z')}
          </button>
          <button onClick={loadData} disabled={loading} className="btn-secondary text-xs py-1.5" title={tx('auto.iz754')}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={loadData} className="btn-secondary text-xs py-1">
            {tx('auto.zkouah')}
          </button>
        </div>
      )}

      {analytics && analyticsOpen && (
        <IntentAnalyticsSection analytics={analytics} isMockFallback={isMockFallback} />
      )}

      <IntentFilterBar
        filters={filters}
        availableCities={availableCities}
        onChange={(updates) => setFilters((prev) => ({ ...prev, ...updates }))}
        onReset={() => setFilters(initialFilters)}
      />

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {tx('auto.1j6rifw')} <strong className="text-slate-800 dark:text-slate-200">{filteredSignals.length}</strong> {tx('auto.pkcigw')}
        </span>
        <span>{tx('auto.143zana')}</span>
      </div>

      {loading && signals.length === 0 && (
        <div className="space-y-3 animate-pulse">
          <div className="h-36 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-36 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      )}

      {!loading && filteredSignals.length === 0 && (
        <div className="enterprise-card p-10 text-center space-y-2.5">
          <Radio className="w-8 h-8 text-slate-400 mx-auto stroke-1" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {tx('auto.fmz3za')}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {tx('auto.1bi73wu')}
          </p>
          <button onClick={() => setFilters(initialFilters)} className="btn-secondary text-xs py-1.5">
            {tx('auto.1ljj5w3')}
          </button>
        </div>
      )}

      <div className="space-y-3.5">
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

      <IntentSignalDrawer
        signal={activeSignal}
        onClose={() => setActiveSignal(null)}
        onVerify={handleVerify}
        onLinkLead={(s) => setLinkingSignal(s)}
        onConvertOpp={(s) => setConvertingSignal(s)}
        onDismiss={handleDismiss}
      />

      <LinkLeadModal
        signal={linkingSignal}
        leads={leads}
        onClose={() => setLinkingSignal(null)}
        onLink={handleLinkLead}
        onCreateNewLeadAndLink={handleCreateNewLeadAndLink}
      />

      <ConvertOpportunityModal
        signal={convertingSignal}
        representatives={representatives}
        onClose={() => setConvertingSignal(null)}
        onConvert={handleConvertOpportunity}
      />
    </div>
  );
};
