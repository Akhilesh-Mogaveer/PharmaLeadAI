import React, { useState } from 'react';
import { tx } from '@/i18n';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Mail,
  Phone,
  Sparkles,
  UserCheck,
  Kanban,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  FileQuestion,
  Edit3,
  ShieldCheck,
  GitMerge,
  Clock,
  X,
  Share2,
  ExternalLink,
  Users,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  ConsentBadge,
  LeadStatusBadge,
  PriorityBadge,
  ScorePill,
} from '@/components/status/Badges';
import { formatINR } from '@/utils/formatters';
import { EvidenceGraphCanvas } from '@/components/evidence/EvidenceGraphCanvas';
import { EvidenceNodeInspector } from '@/components/evidence/EvidenceNodeInspector';
import { EvidenceMetricsSummary } from '@/components/evidence/EvidenceMetricsSummary';
import { ConflictingEvidenceSection } from '@/components/evidence/ConflictingEvidenceSection';
import { getLeadEvidenceGraph, verifyEvidenceNode } from '@/services/evidenceGraphService';
import { EvidenceGraphResponse, EvidenceNode, EvidenceFilterState } from '@/types/evidenceGraph';
import { LeadGovernancePanels, LeadLifecycleStrip } from '@/components/leads/LeadWorkspacePanels';

type DetailTab = 'overview' | 'intelligence' | 'timeline' | 'opportunities' | 'governance' | 'evidence';

export const LeadDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    leads,
    opportunities,
    activities,
    consents,
    duplicates,
    updateLead,
    createOpportunityFromLead,
  } = usePharmaLead();

  const lead = leads.find((l) => l.id === id) || leads[0];
  const [activeTab, setActiveTab] = useState<DetailTab>('intelligence');
  const [whyScoreModalOpen, setWhyScoreModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Editable form state
  const [editContact, setEditContact] = useState(lead.contactName);
  const [editDepartment, setEditDepartment] = useState(lead.department);
  const [editPotential, setEditPotential] = useState(lead.estimatedPotentialINR);
  const [editNotes, setEditNotes] = useState(lead.notes);

  const linkedOpps = opportunities.filter((o) => o.leadId === lead.id);
  const linkedActivities = activities.filter(
    (a) => a.leadId === lead.id || a.organizationName === lead.organizationName
  );
  const linkedConsent = consents.find((c) => c.leadId === lead.id);
  const duplicateAlert = duplicates.find(
    (d) =>
      d.status === 'Pending Review' &&
      (d.primaryLeadId === lead.id || d.candidateLeadId === lead.id)
  );

  const chartFactors = lead.scoreDetails.factors.map((f) => ({
    name: tx(`status.factor.${f.category}`, { defaultValue: f.category }),
    earned: f.score,
    remaining: Math.max(0, f.maxScore - f.score),
    max: f.maxScore,
  }));

  const [evidenceGraphData, setEvidenceGraphData] = useState<EvidenceGraphResponse | null>(null);
  const [selectedEvidenceNode, setSelectedEvidenceNode] = useState<EvidenceNode | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [isEvidenceMock, setIsEvidenceMock] = useState(false);

  React.useEffect(() => {
    let active = true;
    const fetchGraph = async () => {
      setEvidenceLoading(true);
      const res = await getLeadEvidenceGraph(lead.id, lead);
      if (active) {
        setEvidenceGraphData(res.data);
        setIsEvidenceMock(res.isMockFallback);
        const center = res.data.nodes.find((n) => n.category === 'institution') || res.data.nodes[0];
        setSelectedEvidenceNode(center || null);
        setEvidenceLoading(false);
      }
    };
    fetchGraph();
    return () => {
      active = false;
    };
  }, [lead.id]);

  const saveEdits = (e: React.FormEvent) => {
    e.preventDefault();
    updateLead(lead.id, {
      contactName: editContact,
      department: editDepartment,
      estimatedPotentialINR: Number(editPotential),
      notes: editNotes,
    });
    setEditModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate('/leads')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {tx('auto.1uiq0um')}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setEditContact(lead.contactName);
              setEditDepartment(lead.department);
              setEditPotential(lead.estimatedPotentialINR);
              setEditNotes(lead.notes);
              setEditModalOpen(true);
            }}
            className="btn-secondary text-xs"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {tx('auto.1asuoky')}
          </button>
          <button
            onClick={() => navigate(`/assignment?leadId=${lead.id}`)}
            className="btn-secondary text-xs"
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-600" />
            {lead.assignedRepId ? tx('auto.13tinog') : tx('auto.1rxrq39')}
          </button>
          <button
            onClick={() => {
              createOpportunityFromLead(lead.id);
              navigate('/opportunities');
            }}
            className="btn-teal text-xs"
          >
            <Kanban className="w-3.5 h-3.5" />
            {linkedOpps.length > 0 ? tx('auto.14rgvc6') : tx('auto.j4qy38')}
          </button>
          <button
            onClick={() => navigate(`/leads/${lead.id}/evidence`)}
            className="btn-secondary text-xs"
          >
            <Share2 className="w-3.5 h-3.5 text-teal-600" />
            {tx('auto.cefdts')}
          </button>
          <button
            onClick={() => navigate(`/copilot?leadId=${lead.id}`)}
            className="btn-ai text-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {tx('auto.12jroqu')}
          </button>
        </div>
      </div>

      {/* Duplicate Quarantine Alert Banner if applicable */}
      {duplicateAlert && (
        <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <GitMerge className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {tx('auto.rp91h1', { v0: duplicateAlert.similarityPct })}
              </p>
              <p className="text-amber-800/90 dark:text-amber-300 mt-0.5">
                {tx('auto.1ifk1ok', { v0: duplicateAlert.detectedReason })}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/duplicates')}
            className="btn-secondary text-xs shrink-0 border-amber-300 text-amber-900"
          >
            {tx('auto.1e0m05s')}
          </button>
        </div>
      )}

      {/* Executive Lead Header Card */}
      <div className="enterprise-card p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                {lead.id}
              </span>
              <LeadStatusBadge status={lead.status} />
              <PriorityBadge priority={lead.priority} />
              <ConsentBadge status={lead.consentStatus} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-teal-600 shrink-0" />
              {lead.organizationName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{lead.entityType}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {lead.city}, {lead.state} ({lead.territory})
              </span>
              <span>•</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {tx('auto.iwn4ug', { v0: lead.therapeuticArea })}
              </span>
              {lead.registrationId && (
                <>
                  <span>•</span>
                  <span className="font-mono">{tx('auto.19wjalx', { v0: lead.registrationId })}</span>
                </>
              )}
            </div>
          </div>

          {/* Qualification Score & Rep Summary Box */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5">
            <div className="pr-4 border-r border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <span>{tx('auto.1s1h2bg')}</span>
                <button
                  onClick={() => setWhyScoreModalOpen(true)}
                  className="text-teal-600 hover:underline inline-flex items-center gap-0.5 font-semibold"
                >
                  <HelpCircle className="w-3 h-3" /> {tx('auto.mfl4pe')}
                </button>
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-teal-700 dark:text-teal-400">
                  {lead.qualificationScore}
                </span>
                <span className="text-xs text-slate-400 font-mono">/ 100</span>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {tx('auto.1kp7djw', { v0: lead.scoreDetails.dataCompleteness })}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-500">{tx('auto.uzdyfe')}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {lead.assignedRepName || tx('auto.f745fm')}
              </p>
              <p className="text-[11px] text-slate-500">
                {tx('auto.kyrml0')} <strong>{formatINR(lead.estimatedPotentialINR)}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 mt-5 overflow-x-auto">
          {(
            [
              { id: 'overview', get label() { return tx('auto.thnxru'); } },
              { id: 'intelligence', get label() { return tx('auto.1cb84wy'); } },
              { id: 'evidence', get label() { return tx('auto.cefdts'); } },
              { id: 'timeline', get label() { return tx('auto.1lrxc0j', { v0: linkedActivities.length }); } },
              { id: 'opportunities', get label() { return tx('auto.zj3pp3', { v0: linkedOpps.length }); } },
              { id: 'governance', get label() { return tx('auto.1yfs0gt'); } },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <LeadLifecycleStrip lead={lead} />

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="enterprise-card p-5 lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {tx('auto.f2rz71')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400">{tx('auto.f6jbkd')}</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {lead.contactName}
                </p>
                <p className="text-slate-500">{lead.contactTitle}</p>
              </div>
              <div>
                <p className="text-slate-400">{tx('auto.1430r53')}</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{lead.department}</p>
              </div>
              <div>
                <p className="text-slate-400">{tx('auto.1p885lv')}</p>
                <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" /> {lead.contactEmail}
                </p>
                <p className="font-medium text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> {lead.contactPhone}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{tx('auto.1jevh34')}</p>
                <p className="font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                  {lead.productInterest}
                </p>
                <p className="text-slate-500">{tx('auto.dkf0pk', { v0: lead.purchaseIntent })}</p>
              </div>
              <div>
                <p className="text-slate-400">{tx('auto.1ko3x3l')}</p>
                <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                  {lead.bedCapacityOrScale || tx('auto.132281f')}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{tx('auto.sw9rb9')}</p>
                <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                  {lead.procurementCycle || tx('auto.132281f')}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 mb-1">{tx('auto.ynr0y1')}</p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3 rounded-md">
                {lead.notes}
              </p>
            </div>
          </div>

          <div className="enterprise-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {tx('auto.eja4ew')}
            </h3>
            <div className="space-y-2.5">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{tx('auto.14hyglr')}</span>
                <span className="font-medium text-slate-900 dark:text-white">{lead.leadSource}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{tx('auto.16658lr')}</span>
                <span className="font-medium text-slate-900 dark:text-white">{lead.territory}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{tx('auto.1gxge2k')}</span>
                <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                  {formatINR(lead.estimatedPotentialINR)}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">{tx('auto.v2y2ur')}</span>
                <span className="font-medium text-right max-w-[180px] text-slate-700 dark:text-slate-300">
                  {lead.address}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXPLAINABLE INTELLIGENCE (0–100 SCORING) */}
      {activeTab === 'intelligence' && (
        <div className="space-y-4">
          {/* Natural Language Qualification Explanation Banner */}
          <div className="enterprise-card p-5 border-l-4 border-l-teal-600">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    {tx('auto.3ymubf')}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {tx('auto.93i3n6')}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white mt-1.5 leading-relaxed">
                  “{lead.scoreDetails.summaryExplanation}”
                </p>
              </div>
              <button
                onClick={() => setWhyScoreModalOpen(true)}
                className="btn-teal text-xs shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {tx('auto.1yyxd4i')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Score Contribution Chart */}
            <div className="enterprise-card p-5 lg:col-span-7">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {tx('auto.mk5byh')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {tx('auto.18rszt1')}
                  </p>
                </div>
                <ScorePill score={lead.qualificationScore} />
              </div>

              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartFactors}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 28, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" domain={[0, 32]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={126}
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                    />
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="earned" stackId="a" name="Earned Points" radius={[0, 0, 0, 0]}>
                      {chartFactors.map((_, idx) => (
                        <Cell key={idx} fill={idx < 2 ? '#0D9488' : '#1E3A6A'} />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="remaining"
                      stackId="a"
                      name="Remaining Ceiling"
                      fill="#E2E8F0"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Positive & Risk Signals */}
            <div className="lg:col-span-5 space-y-4">
              <div className="enterprise-card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 flex items-center gap-1.5 mb-2.5">
                  <CheckCircle2 className="w-4 h-4" /> {tx('auto.1wmnpn3')}
                </h3>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {lead.scoreDetails.positiveSignals.slice(0, 3).map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="enterprise-card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                  <AlertCircle className="w-4 h-4" /> {tx('auto.1lkv2il')}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {lead.scoreDetails.negativeSignals.map((s, i) => (
                    <li key={`n-${i}`} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                  {lead.scoreDetails.missingInformation.map((m, i) => (
                    <li key={`m-${i}`} className="flex items-start gap-2 text-slate-500">
                      <FileQuestion className="w-3.5 h-3.5 text-indigo-500 mt-0.5 shrink-0" />
                      <span>{tx('auto.19po56x', { v0: m })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <LeadGovernancePanels lead={lead} />
        </div>
      )}

      {/* TAB 3: EVIDENCE GRAPH */}
      {activeTab === 'evidence' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-teal-600" />
                {tx('auto.1tsd1fp')}
              </h2>
              <p className="text-xs text-slate-500">
                {tx('auto.3jpmje', { v0: lead.organizationName })}
              </p>
            </div>
            <button
              onClick={() => navigate(`/leads/${lead.id}/evidence`)}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              {tx('auto.1psibhq')} <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
            </button>
          </div>

          {evidenceGraphData && (
            <>
              <EvidenceMetricsSummary
                summary={evidenceGraphData.summary}
                score={evidenceGraphData.qualificationScore}
                priority={evidenceGraphData.priority}
                isMockFallback={isEvidenceMock}
              />

              <ConflictingEvidenceSection conflicts={evidenceGraphData.conflicts || []} />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8">
                  <EvidenceGraphCanvas
                    nodes={evidenceGraphData.nodes}
                    edges={evidenceGraphData.edges}
                    selectedNodeId={selectedEvidenceNode?.id || null}
                    onSelectNode={(n) => setSelectedEvidenceNode(n)}
                    filters={{
                      selectedCategories: [],
                      selectedEntityTypes: [],
                      selectedVerificationStatuses: [],
                      minConfidence: 'All',
                      searchQuery: '',
                    }}
                  />
                </div>
                <div className="lg:col-span-4">
                  <EvidenceNodeInspector
                    node={selectedEvidenceNode}
                    onClose={() => setSelectedEvidenceNode(null)}
                    onVerifyNode={async (nodeId, reviewer, note) => {
                      const res = await verifyEvidenceNode(lead.id, nodeId, { reviewerName: reviewer, verificationNote: note });
                      if (res.success && evidenceGraphData) {
                        const nextNodes = evidenceGraphData.nodes.map((n) =>
                          n.id === nodeId ? { ...n, verificationStatus: 'Verified' as const, verifiedBy: res.verifiedBy, verifiedAt: res.verifiedAt } : n
                        );
                        setEvidenceGraphData({ ...evidenceGraphData, nodes: nextNodes });
                        if (selectedEvidenceNode) {
                          setSelectedEvidenceNode({ ...selectedEvidenceNode, verificationStatus: 'Verified', verifiedBy: res.verifiedBy, verifiedAt: res.verifiedAt });
                        }
                      }
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: ACTIVITY TIMELINE */}
      {activeTab === 'timeline' && (
        <div className="enterprise-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {tx('auto.181u9g0')}
          </h2>
          <div className="space-y-4 border-l-2 border-slate-200 dark:border-slate-700 ml-2 pl-4">
            {linkedActivities.map((act) => (
              <div key={act.id} className="relative">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600 absolute -left-[21px] top-1 ring-4 ring-white dark:ring-slate-900" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {act.title}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {act.timestamp}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{act.description}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{tx('auto.1wy9ody', { v0: act.actor })}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: OPPORTUNITIES */}
      {activeTab === 'opportunities' && (
        <div className="enterprise-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {tx('auto.v6jd7j')}
              </h2>
              <p className="text-xs text-slate-500">
                {tx('auto.1x3hfs1')}
              </p>
            </div>
            <button
              onClick={() => {
                createOpportunityFromLead(lead.id);
              }}
              className="btn-teal text-xs"
            >
              {tx('auto.ucobf')}
            </button>
          </div>

          {linkedOpps.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {tx('auto.d261bf')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {linkedOpps.map((opp) => (
                <div
                  key={opp.id}
                  onClick={() => navigate('/opportunities')}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-indigo-600">{opp.id}</span>
                    <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 text-xs font-semibold">
                      {tx('auto.1n591gd', { v0: opp.stage })}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-2">
                    {opp.productInterest}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {tx('auto.kyrml0')} <strong>{formatINR(opp.estimatedValueLakhs)}</strong>{' '}{tx('auto.18mnnk6', { v0: opp.assignedRepName })}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 bg-slate-50 dark:bg-slate-800 p-2 rounded">
                    {tx('auto.10tll4m', { v0: opp.nextActionSummary })}
                  </p>
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/opportunities?oppId=${opp.id}&tab=committee`);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold text-xs transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      {tx('auto.3yfvws')}
                    </button>
                    <span className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                      {tx('auto.iysnvq')} <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CONSENT & GOVERNANCE */}
      {activeTab === 'governance' && (
        <div className="enterprise-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {tx('auto.94236b')}
                </h2>
                <p className="text-xs text-slate-500">
                  {tx('auto.1nhi0m7')}
                </p>
              </div>
            </div>
            <button onClick={() => navigate('/compliance')} className="btn-secondary text-xs">
              {tx('auto.1566a1d')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-400">{tx('auto.17brv3m')}</p>
              <div className="mt-1.5">
                <ConsentBadge status={lead.consentStatus} />
              </div>
            </div>
            <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-400">{tx('auto.jkysec')}</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1.5">
                {linkedConsent?.channel || tx('auto.8krdnt')}
              </p>
            </div>
            <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-400">{tx('auto.o6edwk')}</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1.5">
                {linkedConsent?.sourceMethod || lead.leadSource}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* "Why this score?" Raw Input Inspection Modal */}
      {whyScoreModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setWhyScoreModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tx('auto.bczljf')}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-xl w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {tx('auto.13ej2dy', { v0: lead.organizationName, v1: lead.qualificationScore })}
                </h3>
                <p className="text-xs text-slate-500">
                  {tx('auto.g7493t', { v0: lead.id })}
                </p>
              </div>
              <button onClick={() => setWhyScoreModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto text-xs">
              {lead.scoreDetails.factors.map((f) => (
                <div key={f.category} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      {tx('auto.ern2om', { v0: tx(`status.factor.${f.category}`, { defaultValue: f.category }), v1: f.weightPct })}
                    </span>
                    <span className="font-mono text-teal-700 dark:text-teal-400">
                      {f.score} / {f.maxScore} pts
                    </span>
                  </div>
                  <p className="text-slate-500 mt-1">{f.rationale}</p>
                  <div className="mt-2 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                    {tx('auto.i5i3xz', { v0: f.rawInputLabel, v1: f.rawInputValue })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setWhyScoreModalOpen(false)} className="btn-primary text-xs">
                {tx('auto.me9aj9')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Lead Modal */}
      {editModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setEditModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveEdits}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {tx('auto.170sjzl', { v0: lead.id })}
              </h3>
              <button type="button" onClick={() => setEditModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">{tx('auto.2dghwq')}</label>
                <input
                  required
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{tx('auto.1430r53')}</label>
                <input
                  required
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{tx('auto.sbi2xe')}</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editPotential}
                  onChange={(e) => setEditPotential(Number(e.target.value))}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{tx('auto.4f76ga')}</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditModalOpen(false)} className="btn-secondary text-xs">
                {tx('auto.ew9em3')}
              </button>
              <button type="submit" className="btn-teal text-xs">
                {tx('auto.6gmm1l')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
