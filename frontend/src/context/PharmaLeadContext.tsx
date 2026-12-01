import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ActivityEvent,
  AssignmentDecisionLog,
  AssignmentWeightConfig,
  AuditLogEntry,
  ConsentRecord,
  ConsentStatus,
  DuplicateCandidateGroup,
  FlaggedAIDraft,
  FollowUpTask,
  ImportBatchRecord,
  Lead,
  LeadScoringWeightConfig,
  Opportunity,
  OpportunityStage,
  Organization,
  PriorityLevel,
  ProductCatalogueItem,
  Representative,
  TerritorySummary,
  UserRole,
} from '@/types';
import { initialLeads } from '@/data/mockLeads';
import { initialOrganizations } from '@/data/mockOrganizations';
import { initialRepresentatives, initialTerritories } from '@/data/mockRepresentatives';
import { initialOpportunities } from '@/data/mockOpportunities';
import {
  initialActivities,
  initialAuditLogs,
  initialConsents,
  initialDuplicates,
  initialFlaggedDrafts,
  initialImportHistory,
  initialProductCatalogue,
  initialTasks,
} from '@/data/mockGovernance';
import { calculateExplainableLeadScore, mapBackendLeadToFrontend } from '@/services/leadService';
import { checkPotentialDuplicateOnCapture } from '@/services/duplicateService';
import { apiClient, resetBackendDemoEnvironment, syncBackendRoleSession } from '@/services/apiClient';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

interface PharmaLeadContextValue {
  // Session & UI state
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  backendConnected: boolean;
  loadingLive?: boolean;
  liveQueryError?: string | null;
  demoWalkthroughOpen: boolean;
  setDemoWalkthroughOpen: (open: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  resetDemoState: () => void;

  // Core Entities
  leads: Lead[];
  organizations: Organization[];
  representatives: Representative[];
  territories: TerritorySummary[];
  opportunities: Opportunity[];
  duplicates: DuplicateCandidateGroup[];
  tasks: FollowUpTask[];
  activities: ActivityEvent[];
  consents: ConsentRecord[];
  flaggedDrafts: FlaggedAIDraft[];
  auditLogs: AuditLogEntry[];
  importHistory: ImportBatchRecord[];
  products: ProductCatalogueItem[];
  assignmentLogs: AssignmentDecisionLog[];

  // Configurable Weights
  scoringWeights: LeadScoringWeightConfig;
  assignmentWeights: AssignmentWeightConfig;
  updateScoringWeights: (weights: LeadScoringWeightConfig) => void;
  updateAssignmentWeights: (weights: AssignmentWeightConfig) => void;

  // Mutations
  createLead: (payload: Partial<Lead>) => Lead;
  updateLead: (leadId: string, updates: Partial<Lead>) => void;
  bulkImportLeads: (fileName: string, rows: Partial<Lead>[], dupCount: number, errCount: number) => void;
  assignLeadToRep: (
    leadId: string,
    repId: string,
    actionType: AssignmentDecisionLog['actionType'],
    reason: string,
    recommendedRepName: string
  ) => void;
  bulkAssignLeads: (leadIds: string[], repId: string) => void;
  escalateAssignmentToQueue: (leadId: string, note: string) => void;
  resolveDuplicateGroup: (
    groupId: string,
    resolution: DuplicateCandidateGroup['status'],
    mergeKeepPrimary?: boolean
  ) => void;
  moveOpportunityStage: (oppId: string, newStage: OpportunityStage, note?: string) => void;
  createOpportunityFromLead: (leadId: string) => Opportunity | null;
  createTask: (task: Omit<FollowUpTask, 'id'>) => void;
  updateTask: (taskId: string, updates: Partial<FollowUpTask>) => void;
  toggleTaskComplete: (taskId: string) => void;
  updateConsentStatus: (consentId: string, status: ConsentStatus) => void;
  reviewFlaggedDraft: (
    draftId: string,
    decision: 'Remediated & Approved' | 'Rejected',
    updatedBody: string,
    reviewNote: string
  ) => void;
  submitDraftToComplianceQueue: (draft: Omit<FlaggedAIDraft, 'id' | 'createdAt' | 'status'>) => void;
  updateRepCapacity: (repId: string, maxCapacity: number, availability: Representative['availability']) => void;
  toggleProductActive: (productId: string) => void;
  overrideLeadQualification: (
    leadId: string,
    newScore: number,
    newPriority: PriorityLevel,
    reason: string
  ) => void;
  verifyLeadProvenanceField: (leadId: string, fieldName: string, updatedValue?: string) => void;
  logOpportunityInteraction: (oppId: string, summary: string, nextFollowUp?: string) => void;
}

const STORAGE_KEY = 'pharmalead_ai_demo_state_v4';

const defaultScoringWeights: LeadScoringWeightConfig = {
  organizationFit: 30,
  purchaseIntent: 30,
  engagement: 15,
  businessPotential: 15,
  sourceAndHistory: 10,
};

const defaultAssignmentWeights: AssignmentWeightConfig = {
  therapeuticSpecialization: 35,
  customerSegmentExpertise: 20,
  spareCapacity: 20,
  previousRelationship: 15,
  recentPerformance: 10,
};

const roleActorName: Record<UserRole, string> = {
  Administrator: 'Rohan Deshpande (System Admin)',
  'Sales Manager': 'Meenakshi Iyer (Regional Sales Manager)',
  'Sales Representative': 'Ananya Rao (Senior Oncology Specialist)',
  'Business Development Manager': 'Vikram Malhotra (Institutional BD Lead)',
};

const PharmaLeadContext = createContext<PharmaLeadContextValue | undefined>(undefined);

export const PharmaLeadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const loadSaved = () => {
    try {
      localStorage.removeItem('pharmalead_ai_demo_state_v1');
      localStorage.removeItem('pharmalead_ai_demo_state_v2');
      localStorage.removeItem('pharmalead_ai_demo_state_v3');
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.schemaVersion === 4 && Array.isArray(parsed.leads)) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return null;
  };

  const saved = loadSaved();

  const [currentRole, setCurrentRoleState] = useState<UserRole>(saved?.currentRole || 'Sales Manager');
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [loadingLive, setLoadingLive] = useState<boolean>(false);
  const [liveQueryError, setLiveQueryError] = useState<string | null>(null);
  const [demoWalkthroughOpen, setDemoWalkthroughOpen] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(saved?.darkMode || false);
  const [leads, setLeads] = useState<Lead[]>(saved?.leads || initialLeads);
  const [organizations] = useState<Organization[]>(initialOrganizations);
  const [representatives, setRepresentatives] = useState<Representative[]>(saved?.representatives || initialRepresentatives);
  const [territories] = useState<TerritorySummary[]>(initialTerritories);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(saved?.opportunities || initialOpportunities);
  const [duplicates, setDuplicates] = useState<DuplicateCandidateGroup[]>(saved?.duplicates || initialDuplicates);
  const [tasks, setTasks] = useState<FollowUpTask[]>(saved?.tasks || initialTasks);
  const [activities, setActivities] = useState<ActivityEvent[]>(saved?.activities || initialActivities);
  const [consents, setConsents] = useState<ConsentRecord[]>(saved?.consents || initialConsents);
  const [flaggedDrafts, setFlaggedDrafts] = useState<FlaggedAIDraft[]>(saved?.flaggedDrafts || initialFlaggedDrafts);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(saved?.auditLogs || initialAuditLogs);
  const [importHistory, setImportHistory] = useState<ImportBatchRecord[]>(saved?.importHistory || initialImportHistory);
  const [products, setProducts] = useState<ProductCatalogueItem[]>(saved?.products || initialProductCatalogue);
  const [scoringWeights, setScoringWeights] = useState<LeadScoringWeightConfig>(saved?.scoringWeights || defaultScoringWeights);
  const [assignmentWeights, setAssignmentWeights] = useState<AssignmentWeightConfig>(saved?.assignmentWeights || defaultAssignmentWeights);
  const [assignmentLogs, setAssignmentLogs] = useState<AssignmentDecisionLog[]>(
    saved?.assignmentLogs || [
      {
        id: 'ASN-501',
        leadId: 'LEAD-1001',
        organizationName: 'ABC Multispecialty Hospital',
        recommendedRepName: 'Ananya Rao',
        finalRepName: 'Ananya Rao',
        actionType: 'Approved Recommendation',
        reason: '96% fit — Oncology specialty + Bengaluru territory.',
        actor: 'Meenakshi Iyer',
        timestamp: '2026-11-26 10:05',
      },
      {
        id: 'ASN-502',
        leadId: 'LEAD-1007',
        organizationName: 'Sahyadri BioMed Cold-Chain Distributors',
        recommendedRepName: 'Arjun Mehta',
        finalRepName: 'Arjun Mehta',
        actionType: 'Approved Recommendation',
        reason: '92% fit — Mumbai Vaccines & Distributor coverage.',
        actor: 'Meenakshi Iyer',
        timestamp: '2026-11-16 14:20',
      },
      {
        id: 'ASN-503',
        leadId: 'LEAD-1002',
        organizationName: 'Vidhana Oncology & Daycare Centre',
        recommendedRepName: 'Ananya Rao',
        finalRepName: 'Regional Manager Queue',
        actionType: 'Escalated to Manager Queue',
        reason: 'Queued for Bengaluru Oncology review.',
        actor: 'System Router',
        timestamp: '2026-11-28 11:30',
      },
    ]
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    syncBackendRoleSession(currentRole).then(async (res) => {
      if (!active) return;
      setBackendConnected(res.connected);
      if (res.connected) {
        setLoadingLive(true);
        try {
          const [leadsRes, repsRes, oppsRes, tasksRes] = await Promise.allSettled([
            apiClient.get('/leads?page=1&page_size=100'),
            apiClient.get('/representatives'),
            apiClient.get('/opportunities?page=1&page_size=100'),
            apiClient.get('/tasks'),
          ]);

          if (!active) return;

          // 1. Live Leads
          if (leadsRes.status === 'fulfilled' && Array.isArray(leadsRes.value.data?.data)) {
            const liveLeads = leadsRes.value.data.data.map(mapBackendLeadToFrontend);
            if (liveLeads.length > 0) {
              setLeads(liveLeads);
            }
          }

          // 2. Live Opportunities
          if (oppsRes.status === 'fulfilled' && Array.isArray(oppsRes.value.data?.data)) {
            const liveOpps = oppsRes.value.data.data.map((o: any) => ({
              id: o.id,
              leadId: o.lead_id,
              organizationId: o.organization_id || '',
              organizationName: o.lead?.organization?.name || o.lead?.organization_name || 'Healthcare Account',
              city: o.lead?.city || 'Bengaluru',
              therapeuticArea: o.therapeutic_area || 'Oncology',
              productInterest: o.product_interest || 'OncoTrack NGS Suite',
              estimatedValueLakhs: Number(o.estimated_value_lakhs) || 50,
              assignedRepId: o.assigned_rep_id || '',
              assignedRepName: o.assigned_representative?.full_name || 'Assigned Representative',
              leadScore: o.lead?.qualification_score || 75,
              priority: (o.lead?.priority === 'Critical' || o.lead?.priority === 'High' ? 'Hot' : 'Warm') as PriorityLevel,
              stage: (o.stage || 'New') as OpportunityStage,
              daysInStage: 4,
              lastActivity: o.updated_at || 'Recently',
              nextFollowUp: 'Tomorrow, 10:00 AM',
              nextActionSummary: 'Follow up on technical formulary submission',
              winProbabilityIllustrative: Number(o.probability_pct) || 60,
              history: Array.isArray(o.stage_history)
                ? o.stage_history.map((h: any) => ({
                    stage: (h.new_stage || 'New') as OpportunityStage,
                    changedAt: h.changed_at,
                    changedBy: 'Sales Operations',
                    note: h.note,
                  }))
                : [],
            }));
            if (liveOpps.length > 0) {
              setOpportunities(liveOpps);
            }
          }

          // 3. Live Representatives
          if (repsRes.status === 'fulfilled' && Array.isArray(repsRes.value.data?.data)) {
            const liveReps = repsRes.value.data.data.map((r: any) => ({
              id: r.id,
              name: r.full_name,
              email: r.email,
              phone: r.phone || '+91 98450 11223',
              roleTitle: 'Territory Specialist',
              primarySpecialty: r.specializations?.[0]?.therapeutic_area || 'Oncology',
              secondarySpecialties: r.specializations?.slice(1).map((s: any) => s.therapeutic_area) || [],
              segmentFocus: ['Multispecialty Hospital', 'Research Institution'],
              city: r.city || 'Bengaluru',
              territory: r.territory_ids?.[0] || 'Karnataka Metro (Bengaluru)',
              region: 'South Zone' as const,
              activeLeads: r.active_lead_count || 0,
              maxCapacity: r.max_capacity || 10,
              activeOpportunities: 3,
              conversionRatePct: r.conversion_rate_pct || 28,
              avgResponseHours: 4,
              availability: (r.availability_status || 'Available') as any,
              existingOrgIds: [],
            }));
            if (liveReps.length > 0) {
              setRepresentatives(liveReps);
            }
          }

          // 4. Live Tasks
          if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value.data?.data)) {
            const liveTasks = tasksRes.value.data.data.map((t: any) => ({
              id: t.id,
              leadId: t.lead_id || '',
              opportunityId: t.opportunity_id || '',
              title: t.title,
              type: t.task_type || 'Follow-Up Call',
              dueDate: t.due_date || new Date().toISOString().slice(0, 10),
              assignedRepId: t.assigned_rep_id || '',
              assignedRepName: 'Field Specialist',
              priority: (t.priority === 'High' ? 'High' : 'Normal') as 'High' | 'Normal' | 'Low',
              completed: t.status === 'Completed',
              organizationName: t.lead?.organization?.name || 'Healthcare Account',
              notes: t.notes || '',
            }));
            if (liveTasks.length > 0) {
              setTasks(liveTasks);
            }
          }

          setLiveQueryError(null);
        } catch (err: any) {
          setLiveQueryError(err?.message || 'Failed to fetch live backend data');
        } finally {
          if (active) setLoadingLive(false);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [currentRole]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          schemaVersion: 4,
          currentRole,
          darkMode,
          leads,
          representatives,
          opportunities,
          duplicates,
          tasks,
          activities,
          consents,
          flaggedDrafts,
          auditLogs,
          importHistory,
          products,
          scoringWeights,
          assignmentWeights,
          assignmentLogs,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [
    currentRole,
    darkMode,
    leads,
    representatives,
    opportunities,
    duplicates,
    tasks,
    activities,
    consents,
    flaggedDrafts,
    auditLogs,
    importHistory,
    products,
    scoringWeights,
    assignmentWeights,
    assignmentLogs,
  ]);

  const pushToast = (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
    const id = `TST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, description, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const logAudit = (
    module: AuditLogEntry['module'],
    action: string,
    targetId: string,
    details: string
  ) => {
    const entry: AuditLogEntry = {
      id: `AUD-${Math.floor(9100 + Math.random() * 899)}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      actor: roleActorName[currentRole],
      actorRole: currentRole,
      module,
      action,
      targetId,
      details,
      ipMasked: '103.161.42.xxx',
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const logActivity = (
    category: ActivityEvent['category'],
    organizationName: string,
    title: string,
    description: string,
    leadId?: string
  ) => {
    const act: ActivityEvent = {
      id: `ACT-${Date.now().toString().slice(-5)}`,
      leadId,
      organizationName,
      category,
      title,
      description,
      actor: roleActorName[currentRole],
      timestamp: 'Just now',
    };
    setActivities((prev) => [act, ...prev]);
  };

  const setCurrentRole = (role: UserRole) => {
    setCurrentRoleState(role);
    pushToast(`Switched view to ${role}`, 'Navigation priorities and role-scoped indicators updated.', 'info');
  };

  const toggleDarkMode = () => setDarkMode((d) => !d);

  const resetDemoState = () => {
    localStorage.removeItem(STORAGE_KEY);
    resetBackendDemoEnvironment().then((ok) => {
      if (ok) setBackendConnected(true);
    });
    setLeads(initialLeads);
    setRepresentatives(initialRepresentatives);
    setOpportunities(initialOpportunities);
    setDuplicates(initialDuplicates);
    setTasks(initialTasks);
    setActivities(initialActivities);
    setConsents(initialConsents);
    setFlaggedDrafts(initialFlaggedDrafts);
    setAuditLogs(initialAuditLogs);
    setImportHistory(initialImportHistory);
    setProducts(initialProductCatalogue);
    setScoringWeights(defaultScoringWeights);
    setAssignmentWeights(defaultAssignmentWeights);
    pushToast(
      'Demonstration Environment Reset',
      'Restored reproducible ABC Multispecialty Hospital baseline across UI & backend.',
      'info'
    );
  };

  const territoryByCity = (city: string): { state: string; territory: string } => {
    const c = city.toLowerCase();
    if (c.includes('bengaluru') || c.includes('bangalore')) return { state: 'Karnataka', territory: 'Karnataka Metro (Bengaluru)' };
    if (c.includes('mangaluru') || c.includes('shivamogga')) return { state: 'Karnataka', territory: 'Coastal & Malnad Karnataka' };
    if (c.includes('mysuru')) return { state: 'Karnataka', territory: 'Southern Karnataka (Mysuru)' };
    if (c.includes('mumbai')) return { state: 'Maharashtra', territory: 'Western Metro (Mumbai)' };
    if (c.includes('hyderabad')) return { state: 'Telangana', territory: 'Deccan Cluster (Hyderabad)' };
    if (c.includes('chennai')) return { state: 'Tamil Nadu', territory: 'Tamil Nadu Metro (Chennai)' };
    return { state: 'Delhi NCR', territory: 'NCR Institutional (Delhi)' };
  };

  const createLead = (payload: Partial<Lead>): Lead => {
    const nextNum = 1016 + leads.length;
    const id = `LEAD-${nextNum}`;
    const city = payload.city || 'Bengaluru';
    const geo = territoryByCity(city);
    const { score, priority, details } = calculateExplainableLeadScore(payload, scoringWeights);

    const dupMatch = checkPotentialDuplicateOnCapture(
      payload.organizationName || '',
      payload.contactEmail || '',
      payload.contactPhone || '',
      leads,
      {
        registrationId: payload.registrationId,
        city,
        contactName: payload.contactName,
        address: payload.address,
      }
    );

    const isQuarantined =
      payload.status === 'Duplicate Review' ||
      Boolean(dupMatch && dupMatch.similarityPct >= 88 && dupMatch.classification === 'Probable Entity Duplicate');

    const newLead: Lead = {
      id,
      organizationId: `ORG-${200 + leads.length}`,
      organizationName: payload.organizationName || 'Untitled Healthcare Institution',
      registrationId: payload.registrationId,
      contactName: payload.contactName || 'Institutional Contact',
      contactTitle: payload.contactTitle || 'Head of Procurement / Clinical Lead',
      contactEmail: payload.contactEmail || 'contact@institution-demo.in',
      contactPhone: payload.contactPhone || '+91 80 4000 1000',
      department: payload.department || 'Clinical & Biomedical Services',
      entityType: payload.entityType || 'Multispecialty Hospital',
      therapeuticArea: payload.therapeuticArea || 'Oncology',
      productInterest: payload.productInterest || 'OncoTrack Comprehensive NGS Assay Suite',
      city,
      state: geo.state,
      territory: geo.territory,
      address: payload.address || `${city}, ${geo.state}`,
      leadSource: payload.leadSource || 'Product Demo Request',
      purchaseIntent: payload.purchaseIntent || 'High - Immediate Evaluation',
      estimatedPotentialINR: Number(payload.estimatedPotentialINR || 45),
      qualificationScore: score,
      scoreDetails: details,
      priority,
      assignedRepId: null,
      assignedRepName: null,
      status: isQuarantined ? 'Duplicate Review' : score >= 60 ? 'Qualified' : 'Enriched',
      consentStatus: payload.consentStatus || 'Granted',
      createdAt: new Date().toISOString(),
      lastActivity: 'Just now',
      notes: payload.notes || '',
      bedCapacityOrScale: payload.bedCapacityOrScale,
      procurementCycle: payload.procurementCycle,
      provenance: payload.provenance || [
        {
          fieldName: 'organizationName',
          extractedValue: payload.organizationName || 'Untitled Healthcare Institution',
          originalSource: payload.leadSource || 'Manual CRM Intake',
          extractionMethod: 'structured_portal_intake',
          confidence: 0.98,
          verificationStatus: 'Verified',
          reviewTimestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
      ],
      scoreHistory: [
        {
          version: 'rule-v2.0',
          score,
          priority,
          confidencePct: details.dataCompleteness,
          engineLabel: 'Configurable Weighted Rule-Based Engine (v2.0)',
          note: 'Initial automated qualification upon capture.',
          timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
          actor: roleActorName[currentRole],
        },
      ],
    };

    if (dupMatch && dupMatch.similarityPct >= 78) {
      const dupGroup: DuplicateCandidateGroup = {
        id: `DUP-${610 + duplicates.length}`,
        similarityPct: dupMatch.similarityPct,
        detectedReason: `${dupMatch.reason} Recommended: ${dupMatch.recommendedResolution}`,
        matchingFields: dupMatch.matchingAttributes,
        conflictingFields:
          dupMatch.conflictingAttributes.length > 0
            ? dupMatch.conflictingAttributes
            : [
                {
                  field: 'Organization Name',
                  primaryValue: dupMatch.matchedLead.organizationName,
                  candidateValue: newLead.organizationName,
                },
              ],
        primaryLeadId: dupMatch.matchedLead.id,
        candidateLeadId: id,
        status: 'Pending Review',
        detectedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setDuplicates((prev) => [dupGroup, ...prev]);
    }

    setLeads((prev) => [newLead, ...prev]);
    setConsents((prev) => [
      {
        id: `CONSENT-${520 + prev.length}`,
        leadId: id,
        contactName: newLead.contactName,
        contactEmail: newLead.contactEmail,
        organizationName: newLead.organizationName,
        purpose: 'Scientific & Product Updates',
        channel: newLead.consentStatus === 'Granted' ? 'Email & Portal' : 'Restricted - Inbound Only',
        status: newLead.consentStatus,
        capturedAt: new Date().toISOString(),
        sourceMethod: newLead.leadSource,
        history: [
          {
            action: `Captured with status "${newLead.consentStatus}" during ${newLead.leadSource}`,
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
            actor: roleActorName[currentRole],
          },
        ],
      },
      ...prev,
    ]);
    logActivity(
      'Capture',
      newLead.organizationName,
      `New Lead Captured & Scored (${score}/100 • ${priority})`,
      `${newLead.entityType} in ${newLead.city} interested in ${newLead.productInterest}.`,
      id
    );
    logAudit('Capture & Import', 'LEAD_CREATED', id, `Created lead ${newLead.organizationName} with explainable score ${score}/100.`);
    pushToast(`Lead ${id} Captured & Qualified`, `${newLead.organizationName} scored ${score}/100 (${priority}).`);

    if (backendConnected) {
      apiClient
        .post('/leads', {
          organization_id: payload.organizationId,
          entity_type: newLead.entityType,
          therapeutic_area: newLead.therapeuticArea,
          product_interest: newLead.productInterest,
          city: newLead.city,
          estimated_potential_lakhs: String(newLead.estimatedPotentialINR),
          purchase_intent: newLead.purchaseIntent,
          lead_source: newLead.leadSource,
        })
        .then((res) => {
          if (res.data?.data) {
            const mapped = mapBackendLeadToFrontend(res.data.data);
            setLeads((curr) => curr.map((l) => (l.id === id ? { ...mapped, id: l.id } : l)));
          }
        })
        .catch((e) => {
          console.debug('[PharmaLead Context] Live lead create queued locally:', e.message);
        });
    }

    return newLead;
  };

  const updateLead = (leadId: string, updates: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, ...updates, lastActivity: 'Just now' } : l))
    );
    logAudit('Lead Intelligence', 'LEAD_UPDATED', leadId, `Updated record fields on ${leadId}.`);
    pushToast(`Updated ${leadId}`, 'Lead record changes saved to frontend state.');

    if (backendConnected) {
      apiClient
        .patch(`/leads/${leadId}`, {
          stage: updates.status,
          priority: updates.priority,
          assigned_rep_id: updates.assignedRepId,
        })
        .catch((e) => {
          console.debug('[PharmaLead Context] Live lead update queued locally:', e.message);
        });
    }
  };

  const bulkImportLeads = (fileName: string, rows: Partial<Lead>[], dupCount: number, errCount: number) => {
    const created: Lead[] = rows.map((r, idx) => {
      const id = `LEAD-${1030 + leads.length + idx}`;
      const city = r.city || 'Bengaluru';
      const geo = territoryByCity(city);
      const { score, priority, details } = calculateExplainableLeadScore(r, scoringWeights);
      return {
        id,
        organizationId: `ORG-${250 + idx}`,
        organizationName: r.organizationName || `Imported Account ${idx + 1}`,
        contactName: r.contactName || 'Procurement Lead',
        contactTitle: r.contactTitle || 'Medical / Lab Coordinator',
        contactEmail: r.contactEmail || `contact${idx}@imported-demo.in`,
        contactPhone: r.contactPhone || '+91 80 4111 2200',
        department: r.department || 'Institutional Diagnostics',
        entityType: r.entityType || 'Multispecialty Hospital',
        therapeuticArea: r.therapeuticArea || 'Diagnostics',
        productInterest: r.productInterest || 'PathoRapid Multiplex PCR System',
        city,
        state: geo.state,
        territory: geo.territory,
        address: `${city}, ${geo.state}`,
        leadSource: 'CSV Bulk Import',
        purchaseIntent: r.purchaseIntent || 'Medium - Quarterly Cycle',
        estimatedPotentialINR: Number(r.estimatedPotentialINR || 36),
        qualificationScore: score,
        scoreDetails: details,
        priority,
        assignedRepId: null,
        assignedRepName: null,
        status: score >= 60 ? 'Qualified' : 'Enriched',
        consentStatus: r.consentStatus || 'Granted',
        createdAt: new Date().toISOString(),
        lastActivity: 'Just now',
        notes: r.notes || `Imported from batch ${fileName}`,
      };
    });

    setLeads((prev) => [...created, ...prev]);
    const batchId = `IMP-${810 + importHistory.length}`;
    setImportHistory((prev) => [
      {
        id: batchId,
        fileName,
        importedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        importedBy: roleActorName[currentRole],
        totalRows: rows.length + errCount,
        importedCount: created.length,
        duplicateWarnings: dupCount,
        validationErrors: errCount,
        status: dupCount > 0 || errCount > 0 ? 'Completed with Warnings' : 'Completed',
      },
      ...prev,
    ]);
    logActivity('Capture', fileName, `Bulk Imported ${created.length} Institutional Leads`, `Processed ${fileName} with automatic enrichment & scoring.`);
    logAudit('Capture & Import', 'BULK_IMPORT_COMPLETED', batchId, `Imported ${created.length} leads from ${fileName}.`);
    pushToast(`Imported ${created.length} Leads`, `Batch ${batchId} added to Lead Intelligence & Assignment queue.`);
  };

  const assignLeadToRep = (
    leadId: string,
    repId: string,
    actionType: AssignmentDecisionLog['actionType'],
    reason: string,
    recommendedRepName: string
  ) => {
    const rep = representatives.find((r) => r.id === repId);
    const lead = leads.find((l) => l.id === leadId);
    if (!rep || !lead) return;

    if (currentRole === 'Sales Representative') {
      pushToast(
        'Insufficient Role Permissions',
        'Only Sales Managers, BD Managers, or Administrators may approve or override lead assignments.',
        'error'
      );
      return;
    }

    if (lead.assignedRepId === repId && actionType !== 'Human Override') {
      pushToast(
        'Duplicate Assignment Prevented',
        `${lead.organizationName} (${lead.id}) is already assigned to ${rep.name}.`,
        'warning'
      );
      return;
    }

    const prevRepId = lead.assignedRepId;

    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              assignedRepId: rep.id,
              assignedRepName: rep.name,
              status: l.status === 'Converted' ? 'Converted' : 'Assigned',
              lastActivity: 'Just now',
            }
          : l
      )
    );

    setRepresentatives((prev) =>
      prev.map((r) => {
        if (r.id === repId && prevRepId !== repId) {
          const nextCount = r.activeLeads + 1;
          return {
            ...r,
            activeLeads: nextCount,
            availability: nextCount >= r.maxCapacity ? 'At Capacity' : nextCount >= r.maxCapacity - 1 ? 'Near Capacity' : 'Available',
          };
        }
        if (prevRepId && r.id === prevRepId && prevRepId !== repId) {
          const decCount = Math.max(0, r.activeLeads - 1);
          return {
            ...r,
            activeLeads: decCount,
            availability: decCount >= r.maxCapacity ? 'At Capacity' : 'Available',
          };
        }
        return r;
      })
    );

    // Sync any linked opportunity
    setOpportunities((prev) =>
      prev.map((o) =>
        o.leadId === leadId
          ? {
              ...o,
              assignedRepId: rep.id,
              assignedRepName: rep.name,
              stage: o.stage === 'New' || o.stage === 'Qualified' ? 'Assigned' : o.stage,
              lastActivity: 'Just now',
            }
          : o
      )
    );

    const logEntry: AssignmentDecisionLog = {
      id: `ASN-${Date.now().toString().slice(-4)}`,
      leadId,
      organizationName: lead.organizationName,
      recommendedRepName,
      finalRepName: rep.name,
      actionType,
      reason,
      actor: roleActorName[currentRole],
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setAssignmentLogs((prev) => [logEntry, ...prev]);
    logActivity('Assignment', lead.organizationName, `${actionType}: Assigned to ${rep.name}`, reason, leadId);
    logAudit('Assignment Center', actionType.toUpperCase().replace(/\s+/g, '_'), leadId, `Assigned ${lead.organizationName} to ${rep.name}. Reason: ${reason}`);
    pushToast(`Assigned to ${rep.name}`, `${lead.organizationName} (${leadId}) routed with notification logged.`);

    if (backendConnected) {
      apiClient
        .patch(`/leads/${leadId}`, {
          assigned_rep_id: repId,
          stage: 'Assigned',
        })
        .catch((e) => {
          console.debug('[PharmaLead Context] Live lead assignment update queued locally:', e.message);
        });
    }
  };

  const bulkAssignLeads = (leadIds: string[], repId: string) => {
    const rep = representatives.find((r) => r.id === repId);
    if (!rep || leadIds.length === 0) return;

    setLeads((prev) =>
      prev.map((l) =>
        leadIds.includes(l.id)
          ? {
              ...l,
              assignedRepId: rep.id,
              assignedRepName: rep.name,
              status: l.status === 'Converted' ? 'Converted' : 'Assigned',
              lastActivity: 'Just now',
            }
          : l
      )
    );
    logAudit('Lead Intelligence', 'BULK_ASSIGNMENT', rep.id, `Bulk assigned ${leadIds.length} leads to ${rep.name}.`);
    pushToast(`Bulk Assigned ${leadIds.length} Leads`, `Assigned selected records to ${rep.name}.`);
  };

  const escalateAssignmentToQueue = (leadId: string, note: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;
    const logEntry: AssignmentDecisionLog = {
      id: `ASN-${Date.now().toString().slice(-4)}`,
      leadId,
      organizationName: lead.organizationName,
      recommendedRepName: 'Territory Escalation',
      finalRepName: 'Regional Manager Queue',
      actionType: 'Escalated to Manager Queue',
      reason: note,
      actor: roleActorName[currentRole],
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setAssignmentLogs((prev) => [logEntry, ...prev]);
    logAudit('Assignment Center', 'ESCALATED_TO_MANAGER', leadId, note);
    pushToast('Sent to Regional Manager Queue', `${lead.organizationName} flagged for territory capacity exception.`, 'warning');
  };

  const resolveDuplicateGroup = (
    groupId: string,
    resolution: DuplicateCandidateGroup['status'],
    mergeKeepPrimary = true
  ) => {
    const group = duplicates.find((d) => d.id === groupId);
    if (!group) return;

    setDuplicates((prev) =>
      prev.map((d) =>
        d.id === groupId
          ? {
              ...d,
              status: resolution,
              resolvedBy: roleActorName[currentRole],
              resolvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            }
          : d
      )
    );

    if (resolution === 'Merged' && mergeKeepPrimary) {
      const candidate = leads.find((l) => l.id === group.candidateLeadId);
      setLeads((prev) =>
        prev
          .filter((l) => l.id !== group.candidateLeadId)
          .map((l) =>
            l.id === group.primaryLeadId
              ? {
                  ...l,
                  notes: `${l.notes} [Merged secondary inquiry ${group.candidateLeadId} (${candidate?.contactEmail || 'procurement desk'}) on ${new Date().toISOString().slice(0, 10)}]`,
                  lastActivity: 'Just now',
                }
              : l
          )
      );
      pushToast('Duplicate Records Merged', `${group.candidateLeadId} consolidated into golden record ${group.primaryLeadId}.`);
    } else if (resolution === 'Kept Separate' || resolution === 'False Positive') {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === group.candidateLeadId ? { ...l, status: 'Qualified', lastActivity: 'Just now' } : l
        )
      );
      pushToast(`Marked as ${resolution}`, `${group.candidateLeadId} released from quarantine to Qualified status.`, 'info');
    } else {
      pushToast('Deferred Duplicate Review', `Group ${groupId} retained for later audit.`, 'info');
    }

    logAudit('Duplicate Resolution', `DUPLICATE_${resolution.toUpperCase().replace(/\s+/g, '_')}`, groupId, `Resolved pair ${group.primaryLeadId} / ${group.candidateLeadId} as ${resolution}.`);
  };

  const moveOpportunityStage = (oppId: string, newStage: OpportunityStage, note?: string) => {
    const target = opportunities.find((o) => o.id === oppId);
    if (!target || target.stage === newStage) return;

    const probByStage: Record<OpportunityStage, number> = {
      New: 25,
      Qualified: 40,
      Assigned: 50,
      Contacted: 60,
      'Meeting Scheduled': 74,
      Negotiation: 84,
      Won: 100,
      Lost: 0,
    };

    setOpportunities((prev) =>
      prev.map((o) =>
        o.id === oppId
          ? {
              ...o,
              stage: newStage,
              daysInStage: 0,
              lastActivity: 'Just now',
              winProbabilityIllustrative: probByStage[newStage],
              history: [
                ...o.history,
                {
                  stage: newStage,
                  changedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  changedBy: roleActorName[currentRole],
                  note: note || `Stage progressed from ${o.stage} to ${newStage}`,
                },
              ],
            }
          : o
      )
    );

    if (newStage === 'Won') {
      setLeads((prev) => prev.map((l) => (l.id === target.leadId ? { ...l, status: 'Converted' } : l)));
    }

    logActivity('Opportunity', target.organizationName, `Pipeline Stage → ${newStage}`, note || `Updated ${oppId} stage to ${newStage}.`, target.leadId);
    logAudit('Opportunity Pipeline', 'OPPORTUNITY_STAGE_CHANGED', oppId, `Moved ${target.organizationName} from ${target.stage} to ${newStage}.`);
    pushToast(`${target.organizationName} → ${newStage}`, `Pipeline value and stage history updated.`);

    if (backendConnected) {
      apiClient
        .post(`/opportunities/${oppId}/stage`, {
          new_stage: newStage,
          note: note || `Stage progressed from ${target.stage} to ${newStage}`,
        })
        .catch((e) => {
          console.debug('[PharmaLead Context] Live opportunity stage update queued locally:', e.message);
        });
    }
  };

  const createOpportunityFromLead = (leadId: string): Opportunity | null => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return null;
    const existing = opportunities.find((o) => o.leadId === leadId);
    if (existing) {
      pushToast('Opportunity Already Active', `${existing.id} is already linked to ${lead.organizationName}.`, 'info');
      return existing;
    }
    const newOpp: Opportunity = {
      id: `OPP-${311 + opportunities.length}`,
      leadId: lead.id,
      organizationId: lead.organizationId,
      organizationName: lead.organizationName,
      city: lead.city,
      therapeuticArea: lead.therapeuticArea,
      productInterest: lead.productInterest,
      estimatedValueLakhs: lead.estimatedPotentialINR,
      assignedRepId: lead.assignedRepId || 'REP-01',
      assignedRepName: lead.assignedRepName || 'Pending Assignment',
      leadScore: lead.qualificationScore,
      priority: lead.priority,
      stage: lead.assignedRepId ? 'Assigned' : 'Qualified',
      daysInStage: 0,
      lastActivity: 'Just now',
      nextFollowUp: '2026-12-05',
      nextActionSummary: `Conduct initial discovery & specification review with ${lead.contactName}`,
      winProbabilityIllustrative: 50,
      history: [
        {
          stage: lead.assignedRepId ? 'Assigned' : 'Qualified',
          changedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          changedBy: roleActorName[currentRole],
          note: 'Converted from Lead Workspace',
        },
      ],
    };
    setOpportunities((prev) => [newOpp, ...prev]);
    logActivity('Opportunity', lead.organizationName, `Opportunity ${newOpp.id} Created`, `Illustrative pipeline value ₹${lead.estimatedPotentialINR} L.`, lead.id);
    logAudit('Opportunity Pipeline', 'OPPORTUNITY_CREATED', newOpp.id, `Created opportunity from ${lead.id}.`);
    pushToast(`Created Opportunity ${newOpp.id}`, `${lead.organizationName} added to Opportunity Pipeline.`);
    return newOpp;
  };

  const createTask = (task: Omit<FollowUpTask, 'id'>) => {
    const newTask: FollowUpTask = {
      ...task,
      id: `TASK-${410 + tasks.length}`,
    };
    setTasks((prev) => [newTask, ...prev]);
    pushToast('Follow-up Task Scheduled', `${newTask.title} due ${newTask.dueDate}.`);
  };

  const updateTask = (taskId: string, updates: Partial<FollowUpTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t)));
    pushToast('Task Updated', 'Schedule and task details updated.');
  };

  const toggleTaskComplete = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const completing = t.status !== 'Completed';
        return {
          ...t,
          status: completing ? 'Completed' : 'Upcoming',
          completedAt: completing ? new Date().toISOString() : undefined,
        };
      })
    );
    pushToast('Task Status Updated', 'Recorded in activity timeline.');
  };

  const updateConsentStatus = (consentId: string, status: ConsentStatus) => {
    const rec = consents.find((c) => c.id === consentId);
    setConsents((prev) =>
      prev.map((c) =>
        c.id === consentId
          ? {
              ...c,
              status,
              withdrawalTimestamp: status === 'Withdrawn' ? new Date().toISOString() : c.withdrawalTimestamp,
              history: [
                ...c.history,
                {
                  action: `Consent status updated to "${status}"`,
                  timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  actor: roleActorName[currentRole],
                },
              ],
            }
          : c
      )
    );
    if (rec) {
      setLeads((prev) => prev.map((l) => (l.id === rec.leadId ? { ...l, consentStatus: status } : l)));
      logAudit('Compliance Gate', 'CONSENT_STATUS_UPDATED', consentId, `Updated ${rec.contactName} consent to ${status}.`);
      pushToast(`Consent Updated → ${status}`, `${rec.organizationName} communication gate synced.`);
    }
  };

  const reviewFlaggedDraft = (
    draftId: string,
    decision: 'Remediated & Approved' | 'Rejected',
    updatedBody: string,
    reviewNote: string
  ) => {
    setFlaggedDrafts((prev) =>
      prev.map((d) =>
        d.id === draftId
          ? {
              ...d,
              status: decision,
              draftBody: updatedBody,
              reviewedBy: roleActorName[currentRole],
              reviewedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
              reviewNote,
            }
          : d
      )
    );
    logAudit('Compliance Gate', decision === 'Rejected' ? 'DRAFT_REJECTED' : 'DRAFT_REMEDIATED_APPROVED', draftId, reviewNote);
    pushToast(`Compliance Review: ${decision}`, `Logged human governance decision for ${draftId}.`, decision === 'Rejected' ? 'warning' : 'success');
  };

  const submitDraftToComplianceQueue = (draft: Omit<FlaggedAIDraft, 'id' | 'createdAt' | 'status'>) => {
    const id = `FLAG-${705 + flaggedDrafts.length}`;
    setFlaggedDrafts((prev) => [
      {
        ...draft,
        id,
        status: 'Blocked - Pending Review',
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    logAudit('Compliance Gate', 'COPILOT_DRAFT_FLAGGED', id, `Flagged draft for ${draft.organizationName}: ${draft.violationCategory}`);
    pushToast('Draft Routed to Compliance Gate', 'Flagged phrasing requires human review in Compliance Center.', 'warning');
  };

  const updateScoringWeights = (weights: LeadScoringWeightConfig) => {
    setScoringWeights(weights);
    logAudit('Administration', 'SCORING_WEIGHTS_UPDATED', 'CFG-SCORE', `Updated lead qualification weights: Fit ${weights.organizationFit}%, Intent ${weights.purchaseIntent}%, Eng ${weights.engagement}%, Pot ${weights.businessPotential}%, Hist ${weights.sourceAndHistory}%.`);
    pushToast('Lead Scoring Weights Saved', 'New illustrative qualification weights applied across future calculations.');
  };

  const updateAssignmentWeights = (weights: AssignmentWeightConfig) => {
    setAssignmentWeights(weights);
    logAudit('Administration', 'ASSIGNMENT_WEIGHTS_UPDATED', 'CFG-ASSIGN', `Updated assignment ranking weights: Spec ${weights.therapeuticSpecialization}%, Seg ${weights.customerSegmentExpertise}%, Cap ${weights.spareCapacity}%, Rel ${weights.previousRelationship}%, Perf ${weights.recentPerformance}%.`);
    pushToast('Assignment Ranking Weights Saved', 'Assignment Center candidate scores dynamically recalculated.');
  };

  const updateRepCapacity = (repId: string, maxCapacity: number, availability: Representative['availability']) => {
    setRepresentatives((prev) =>
      prev.map((r) => (r.id === repId ? { ...r, maxCapacity, availability } : r))
    );
    logAudit('Administration', 'REP_CAPACITY_UPDATED', repId, `Updated max capacity to ${maxCapacity} and availability to ${availability}.`);
    pushToast('Representative Roster Updated', `Capacity & availability updated for ${repId}.`);
  };

  const toggleProductActive = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, active: !p.active } : p))
    );
    logAudit('Administration', 'PRODUCT_STATUS_TOGGLED', productId, `Toggled active catalogue status for ${productId}.`);
    pushToast('Product Catalogue Updated', `Updated active status for ${productId}.`);
  };

  const overrideLeadQualification = (
    leadId: string,
    newScore: number,
    newPriority: PriorityLevel,
    reason: string
  ) => {
    if (currentRole === 'Sales Representative') {
      pushToast(
        'Insufficient Role Permissions',
        'Qualification overrides require Sales Manager, BD Manager, or Administrator authorization.',
        'error'
      );
      return;
    }
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;
    const clamped = Math.max(0, Math.min(100, Math.round(newScore)));
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');

    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== leadId) return l;
        return {
          ...l,
          qualificationScore: clamped,
          priority: newPriority,
          lastActivity: 'Just now',
          scoreDetails: {
            ...l.scoreDetails,
            totalScore: clamped,
            engineLabel: 'Authorized Human Classification Override',
            summaryExplanation: `Human override (${l.qualificationScore} → ${clamped}/100, ${newPriority}) by ${roleActorName[currentRole]}: ${reason}`,
            calculatedAt: new Date().toISOString(),
          },
          scoreHistory: [
            {
              version: 'human-override-v1',
              score: clamped,
              priority: newPriority,
              confidencePct: l.scoreDetails.dataCompleteness,
              engineLabel: 'Authorized Human Classification Override',
              note: reason,
              timestamp: ts,
              actor: roleActorName[currentRole],
            },
            ...(l.scoreHistory || []),
          ],
        };
      })
    );
    logActivity(
      'Capture',
      lead.organizationName,
      `Qualification Overridden (${lead.qualificationScore} → ${clamped}/100 • ${newPriority})`,
      reason,
      leadId
    );
    logAudit(
      'Lead Intelligence',
      'QUALIFICATION_OVERRIDDEN',
      leadId,
      `Overrode ${lead.organizationName} score ${lead.qualificationScore} → ${clamped} (${newPriority}). Reason: ${reason}`
    );
    pushToast('Qualification Override Recorded', `Updated ${leadId} to ${clamped}/100 (${newPriority}) with audit log.`);
  };

  const verifyLeadProvenanceField = (
    leadId: string,
    fieldName: string,
    updatedValue?: string
  ) => {
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== leadId) return l;
        const nextProv = (l.provenance || []).map((p) =>
          p.fieldName === fieldName
            ? {
                ...p,
                extractedValue: updatedValue ?? p.extractedValue,
                verificationStatus: 'Verified' as const,
                reviewTimestamp: ts,
              }
            : p
        );
        const boostedCompleteness = Math.min(98, l.scoreDetails.dataCompleteness + 4);
        return {
          ...l,
          provenance: nextProv,
          lastActivity: 'Just now',
          scoreDetails: {
            ...l.scoreDetails,
            dataCompleteness: boostedCompleteness,
          },
        };
      })
    );
    logAudit(
      'Lead Intelligence',
      'PROVENANCE_FIELD_VERIFIED',
      leadId,
      `Human verified extracted field "${fieldName}" on ${leadId}.`
    );
    pushToast('Field Provenance Verified', `Marked "${fieldName}" as human-verified customer fact.`);
  };

  const logOpportunityInteraction = (
    oppId: string,
    summary: string,
    nextFollowUp?: string
  ) => {
    const opp = opportunities.find((o) => o.id === oppId);
    if (!opp) return;
    setOpportunities((prev) =>
      prev.map((o) =>
        o.id === oppId
          ? {
              ...o,
              daysInStage: 0,
              lastActivity: 'Just now',
              nextFollowUp: nextFollowUp || o.nextFollowUp,
              nextActionSummary: summary,
              history: [
                ...o.history,
                {
                  stage: o.stage,
                  changedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  changedBy: roleActorName[currentRole],
                  note: `Interaction logged: ${summary}`,
                },
              ],
            }
          : o
      )
    );
    logActivity(
      'Opportunity',
      opp.organizationName,
      `Commercial Interaction Logged (${opp.id})`,
      summary,
      opp.leadId
    );
    logAudit(
      'Opportunity Pipeline',
      'OPPORTUNITY_INTERACTION_LOGGED',
      oppId,
      `Logged interaction on ${opp.organizationName}: ${summary}`
    );
    pushToast('Interaction & Follow-Up Logged', `Updated ${opp.id} timeline and reset idle days.`);
  };

  return (
    <PharmaLeadContext.Provider
      value={{
        currentRole,
        setCurrentRole,
        backendConnected,
        loadingLive,
        liveQueryError,
        demoWalkthroughOpen,
        setDemoWalkthroughOpen,
        darkMode,
        toggleDarkMode,
        toasts,
        pushToast,
        dismissToast,
        resetDemoState,
        leads,
        organizations,
        representatives,
        territories,
        opportunities,
        duplicates,
        tasks,
        activities,
        consents,
        flaggedDrafts,
        auditLogs,
        importHistory,
        products,
        assignmentLogs,
        scoringWeights,
        assignmentWeights,
        updateScoringWeights,
        updateAssignmentWeights,
        createLead,
        updateLead,
        bulkImportLeads,
        assignLeadToRep,
        bulkAssignLeads,
        escalateAssignmentToQueue,
        resolveDuplicateGroup,
        moveOpportunityStage,
        createOpportunityFromLead,
        createTask,
        updateTask,
        toggleTaskComplete,
        updateConsentStatus,
        reviewFlaggedDraft,
        submitDraftToComplianceQueue,
        updateRepCapacity,
        toggleProductActive,
        overrideLeadQualification,
        verifyLeadProvenanceField,
        logOpportunityInteraction,
      }}
    >
      {children}
    </PharmaLeadContext.Provider>
  );
};

export function usePharmaLead() {
  const ctx = useContext(PharmaLeadContext);
  if (!ctx) throw new Error('usePharmaLead must be used inside PharmaLeadProvider');
  return ctx;
}
