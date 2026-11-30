import React, { useEffect, useState } from 'react';
import { tx } from '@/i18n';
import { useNavigate, useParams } from 'react-router-dom';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  EvidenceFilterState,
  EvidenceGraphResponse,
  EvidenceNode,
} from '@/types/evidenceGraph';
import { getLeadEvidenceGraph, verifyEvidenceNode } from '@/services/evidenceGraphService';
import { EvidenceMetricsSummary } from '@/components/evidence/EvidenceMetricsSummary';
import { EvidenceFilterBar } from '@/components/evidence/EvidenceFilterBar';
import { EvidenceGraphCanvas } from '@/components/evidence/EvidenceGraphCanvas';
import { EvidenceNodeInspector } from '@/components/evidence/EvidenceNodeInspector';
import { ConflictingEvidenceSection } from '@/components/evidence/ConflictingEvidenceSection';
import {
  ArrowLeft,
  Building2,
  Share2,
  Download,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { downloadCSV } from '@/utils/formatters';

const initialFilters: EvidenceFilterState = {
  selectedCategories: [],
  selectedEntityTypes: [],
  selectedVerificationStatuses: [],
  minConfidence: 'All',
  searchQuery: '',
};

export const LeadEvidenceGraphPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { leads, pushToast } = usePharmaLead();

  const activeLead = leads.find((l) => l.id === id) || leads[0];

  const [graphData, setGraphData] = useState<EvidenceGraphResponse | null>(null);
  const [selectedNode, setSelectedNode] = useState<EvidenceNode | null>(null);
  const [filters, setFilters] = useState<EvidenceFilterState>(initialFilters);
  const [loading, setLoading] = useState<boolean>(true);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isMockFallback, setIsMockFallback] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadGraph = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await getLeadEvidenceGraph(activeLead.id, activeLead);
      setGraphData(res.data);
      setIsMockFallback(res.isMockFallback);
      // Auto-select central institution or top node
      const center = res.data.nodes.find((n) => n.category === 'institution') || res.data.nodes[0];
      setSelectedNode(center || null);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to retrieve evidence graph data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, [activeLead.id]);

  const handleVerifyNode = async (nodeId: string, reviewerName: string, note: string) => {
    setIsVerifying(true);
    try {
      const result = await verifyEvidenceNode(activeLead.id, nodeId, {
        reviewerName,
        verificationNote: note,
      });

      if (result.success && graphData) {
        // Optimistic UI update
        const updatedNodes = graphData.nodes.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                verificationStatus: 'Verified' as const,
                verifiedBy: result.verifiedBy,
                verifiedAt: result.verifiedAt,
                verificationNotes: result.notes,
              }
            : node
        );

        const verifiedCount = updatedNodes.filter((n) => n.verificationStatus === 'Verified').length;
        const newCompleteness = Math.round((verifiedCount / updatedNodes.length) * 100);

        setGraphData({
          ...graphData,
          nodes: updatedNodes,
          summary: {
            ...graphData.summary,
            verifiedCount,
            dataCompletenessPct: newCompleteness,
          },
        });

        // Update selected node inspector view
        if (selectedNode && selectedNode.id === nodeId) {
          setSelectedNode({
            ...selectedNode,
            verificationStatus: 'Verified',
            verifiedBy: result.verifiedBy,
            verifiedAt: result.verifiedAt,
            verificationNotes: result.notes,
          });
        }

        pushToast(
          tx('auto.1ftfiho'),
          tx('auto.247k92', { v0: selectedNode?.label || nodeId }),
          'success'
        );
      }
    } catch {
      pushToast(tx('auto.2505mz'), tx('auto.1yne65y'), 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleExportCSV = () => {
    if (!graphData) return;
    downloadCSV(
      `${activeLead.id}_evidence_graph_lineage.csv`,
      ['Node ID', 'Entity Type', 'Label', 'Category', 'Confidence', 'Verification Status', 'Source', 'Citation Ref', 'Weight', 'Details'],
      graphData.nodes.map((n) => [
        n.id,
        n.entityType,
        n.label,
        n.category,
        n.confidence,
        n.verificationStatus,
        n.source,
        n.citationRef || 'N/A',
        n.weight,
        n.details,
      ])
    );
    pushToast(tx('auto.1t3713a'), tx('auto.183q1w0', { v0: activeLead.organizationName }));
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Context Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/leads/${activeLead.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {tx('auto.15370j2')}
          </button>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-teal-600" />
            <h1 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
              {activeLead.organizationName} ({activeLead.id})
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick lead context switcher */}
          <select
            value={activeLead.id}
            onChange={(e) => navigate(`/leads/${e.target.value}/evidence`)}
            aria-label={tx('auto.1r4ntux')}
            className="input-field text-xs sm:w-64"
          >
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {tx('auto.16hyj8m', { v0: l.organizationName, v1: l.qualificationScore, v2: l.priority })}
              </option>
            ))}
          </select>

          <button onClick={handleExportCSV} className="btn-secondary text-xs py-1.5">
            <Download className="w-3.5 h-3.5" /> {tx('auto.1acciau')}
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              pushToast(tx('auto.1belqer'), tx('auto.117efq'));
            }}
            className="btn-secondary text-xs py-1.5"
            title={tx('auto.16xmsto')}
          >
            <Share2 className="w-3.5 h-3.5" /> {tx('auto.m2bcgo')}
          </button>
        </div>
      </div>

      {/* Error state */}
      {errorMessage && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={loadGraph} className="btn-secondary text-xs py-1">
            <RefreshCw className="w-3 h-3" /> {tx('auto.143v5nv')}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !graphData && (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 h-24 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-20 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      )}

      {/* Main Content */}
      {graphData && (
        <>
          {/* Summary Metric Strip */}
          <EvidenceMetricsSummary
            summary={graphData.summary}
            score={graphData.qualificationScore}
            priority={graphData.priority}
            isMockFallback={isMockFallback}
            onRefresh={loadGraph}
            isLoading={loading}
          />

          {/* Conflicting Evidence Surveillance Panel */}
          <ConflictingEvidenceSection
            conflicts={graphData.conflicts || []}
            onResolveConflict={(confId, claim) => {
              pushToast(
                tx('auto.h1eh7f'),
                tx('auto.ltfje2', { v0: claim })
              );
            }}
          />

          {/* Interactive Filter Bar */}
          <EvidenceFilterBar
            filters={filters}
            onChange={(updates) => setFilters((prev) => ({ ...prev, ...updates }))}
            onReset={() => setFilters(initialFilters)}
          />

          {/* Visual Graph Surface + Side Inspector Drawer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8">
              <EvidenceGraphCanvas
                nodes={graphData.nodes}
                edges={graphData.edges}
                selectedNodeId={selectedNode?.id || null}
                onSelectNode={(node) => setSelectedNode(node)}
                filters={filters}
              />
            </div>
            <div className="lg:col-span-4">
              <EvidenceNodeInspector
                node={selectedNode}
                onClose={() => setSelectedNode(null)}
                onVerifyNode={handleVerifyNode}
                isVerifying={isVerifying}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};
