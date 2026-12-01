import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityEvent,
  AssignmentApiRecord,
  AssignmentDecisionLog,
  AssignmentWeightConfig,
  AuditLogEntry,
  AuthUser,
  ConsentRecord,
  ConsentStatus,
  DuplicateCandidateGroup,
  FlaggedAIDraft,
  FollowUpTask,
  ImportBatchRecord,
  Lead,
  LeadScoringWeightConfig,
  NotificationApiRecord,
  Opportunity,
  OpportunityStage,
  Organization,
  PriorityLevel,
  ProductCatalogueItem,
  RawSubmissionRecord,
  Representative,
  TerritorySummary,
  UploadedDocumentRecord,
  UserRole,
} from '@/types';
import {
  calculateExplainableLeadScore,
  checkLeadDuplicatesApi,
  createContactApi,
  createLiveLead,
  createOrganizationApi,
  listContactsApi,
  listOrganizationsApi,
  listRawSubmissionsApi,
  listUploadedDocumentsApi,
  mapBackendLeadToFrontend,
  overrideLeadQualificationApi,
  updateLiveLeadApi,
} from '@/services/leadService';
import {
  apiClient,
  clearAuthSession,
  ENABLE_DEMO_SESSION,
  extractApiErrorMessage,
  getSessionAccessToken,
  getStoredAuthUser,
  resetBackendDemoEnvironment,
  setAuthSession,
  syncBackendRoleSession,
} from '@/services/apiClient';
import {
  fetchCurrentUser,
  loginWithEmail,
  logoutSession,
  registerUser,
  RegisterRequestPayload,
} from '@/services/authService';
import {
  approveAssignmentApi,
  createAssignmentApi,
  listAssignmentsApi,
  reassignAssignmentApi,
  rejectAssignmentApi,
} from '@/services/assignmentService';
import {
  createActivityApi,
  createOpportunityApi,
  createTaskApi,
  listActivitiesApi,
  listApprovedContentApi,
  listAuditLogsApi,
  listConsentsApi,
  listNotificationsApi,
  listProductsApi,
  listRepresentativesApi,
  listTerritoriesApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  recordConsentApi,
  reviewApprovedContentApi,
  submitApprovedContentApi,
  transitionOpportunityStageApi,
  updateTaskApi,
} from '@/services/operationsService';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

interface PharmaLeadContextValue {
  // Authentication & Session
  authUser: AuthUser | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  isDemoSession: boolean;
  sessionExpiredMessage: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterRequestPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  loginDemoRole: (role: UserRole) => Promise<boolean>;

  // Session & UI state
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  backendConnected: boolean;
  loadingLive: boolean;
  liveQueryError: string | null;
  refreshWorkspaceData: () => Promise<void>;
  demoWalkthroughOpen: boolean;
  setDemoWalkthroughOpen: (open: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  resetDemoState: () => void;

  // Core Live Entities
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
  assignments: AssignmentApiRecord[];
  notifications: NotificationApiRecord[];
  unreadNotificationCount: number;
  uploadedDocuments: UploadedDocumentRecord[];
  submissions: RawSubmissionRecord[];

  // Configurable Weights
  scoringWeights: LeadScoringWeightConfig;
  assignmentWeights: AssignmentWeightConfig;
  updateScoringWeights: (weights: LeadScoringWeightConfig) => void;
  updateAssignmentWeights: (weights: AssignmentWeightConfig) => void;

  // Mutations
  createLead: (payload: Partial<Lead>) => Promise<Lead | null>;
  updateLead: (leadId: string, updates: Partial<Lead>) => Promise<void>;
  bulkImportLeads: (fileName: string, rows: Partial<Lead>[], dupCount: number, errCount: number) => void;
  assignLeadToRep: (
    leadId: string,
    repId: string,
    actionType: AssignmentDecisionLog['actionType'],
    reason: string,
    recommendedRepName: string
  ) => Promise<void>;
  approvePendingAssignment: (assignmentId: string, note?: string) => Promise<void>;
  rejectPendingAssignment: (assignmentId: string, note?: string) => Promise<void>;
  bulkAssignLeads: (leadIds: string[], repId: string) => Promise<void>;
  escalateAssignmentToQueue: (leadId: string, note: string) => void;
  resolveDuplicateGroup: (
    groupId: string,
    resolution: DuplicateCandidateGroup['status'],
    mergeKeepPrimary?: boolean
  ) => Promise<void>;
  moveOpportunityStage: (oppId: string, newStage: OpportunityStage, note?: string) => Promise<void>;
  createOpportunityFromLead: (leadId: string) => Promise<Opportunity | null>;
  createTask: (task: Omit<FollowUpTask, 'id'>) => Promise<void>;
  updateTask: (taskId: string, updates: Partial<FollowUpTask>) => Promise<void>;
  toggleTaskComplete: (taskId: string) => Promise<void>;
  updateConsentStatus: (consentId: string, status: ConsentStatus) => Promise<void>;
  reviewFlaggedDraft: (
    draftId: string,
    decision: 'Remediated & Approved' | 'Rejected',
    updatedBody: string,
    reviewNote: string
  ) => Promise<void>;
  submitDraftToComplianceQueue: (draft: Omit<FlaggedAIDraft, 'id' | 'createdAt' | 'status'>) => Promise<void>;
  updateRepCapacity: (repId: string, maxCapacity: number, availability: Representative['availability']) => void;
  toggleProductActive: (productId: string) => void;
  overrideLeadQualification: (
    leadId: string,
    newScore: number,
    newPriority: PriorityLevel,
    reason: string
  ) => Promise<void>;
  verifyLeadProvenanceField: (leadId: string, fieldName: string, updatedValue?: string) => void;
  logOpportunityInteraction: (oppId: string, summary: string, nextFollowUp?: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const UI_PREFS_KEY = 'pharmalead_ui_prefs_v5';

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

const PharmaLeadContext = createContext<PharmaLeadContextValue | undefined>(undefined);

function readUiPrefs(): { darkMode?: boolean } {
  try {
    localStorage.removeItem('pharmalead_ai_demo_state_v1');
    localStorage.removeItem('pharmalead_ai_demo_state_v2');
    localStorage.removeItem('pharmalead_ai_demo_state_v3');
    localStorage.removeItem('pharmalead_ai_demo_state_v4');
    const raw = localStorage.getItem(UI_PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const PharmaLeadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const uiPrefs = readUiPrefs();

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getStoredAuthUser());
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getSessionAccessToken()));
  const [isDemoSession, setIsDemoSession] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('pharmalead_is_demo_session') === '1';
    } catch {
      return false;
    }
  });
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [loadingLive, setLoadingLive] = useState<boolean>(false);
  const [liveQueryError, setLiveQueryError] = useState<string | null>(null);
  const [demoWalkthroughOpen, setDemoWalkthroughOpen] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(Boolean(uiPrefs.darkMode));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Live Backend Domain State (initialized clean — never from mock snapshots)
  const [leads, setLeads] = useState<Lead[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [territories, setTerritories] = useState<TerritorySummary[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidateGroup[]>([]);
  const [tasks, setTasks] = useState<FollowUpTask[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [flaggedDrafts, setFlaggedDrafts] = useState<FlaggedAIDraft[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [importHistory, setImportHistory] = useState<ImportBatchRecord[]>([]);
  const [products, setProducts] = useState<ProductCatalogueItem[]>([]);
  const [assignmentLogs, setAssignmentLogs] = useState<AssignmentDecisionLog[]>([]);
  const [assignments, setAssignments] = useState<AssignmentApiRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationApiRecord[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState<number>(0);
  const [uploadedDocuments, setUploadedDocuments] = useState<UploadedDocumentRecord[]>([]);
  const [submissions, setSubmissions] = useState<RawSubmissionRecord[]>([]);

  const [scoringWeights, setScoringWeights] = useState<LeadScoringWeightConfig>(defaultScoringWeights);
  const [assignmentWeights, setAssignmentWeights] = useState<AssignmentWeightConfig>(defaultAssignmentWeights);

  const currentRole: UserRole = authUser?.role || 'Sales Manager';
  const isAuthenticated = Boolean(authUser && getSessionAccessToken());

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `TST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    try {
      localStorage.setItem(UI_PREFS_KEY, JSON.stringify({ darkMode }));
    } catch {
      // ignore
    }
  }, [darkMode]);

  const clearWorkspaceData = useCallback(() => {
    setLeads([]);
    setOrganizations([]);
    setRepresentatives([]);
    setTerritories([]);
    setOpportunities([]);
    setDuplicates([]);
    setTasks([]);
    setActivities([]);
    setConsents([]);
    setFlaggedDrafts([]);
    setAuditLogs([]);
    setImportHistory([]);
    setProducts([]);
    setAssignmentLogs([]);
    setAssignments([]);
    setNotifications([]);
    setUnreadNotificationCount(0);
    setUploadedDocuments([]);
    setSubmissions([]);
  }, []);

  const refreshWorkspaceData = useCallback(async (userOverride?: AuthUser | null) => {
    const activeUser = userOverride ?? authUser;
    if (!activeUser || !getSessionAccessToken()) return;

    setLoadingLive(true);
    setLiveQueryError(null);
    try {
      const isAuditEligible =
        activeUser.role === 'Administrator' || activeUser.role === 'Sales Manager';

      const [
        leadsRes,
        orgsRes,
        contactsRes,
        repsRes,
        terrRes,
        prodRes,
        oppsRes,
        tasksRes,
        actsRes,
        assignRes,
        consentsRes,
        contentRes,
        notifRes,
        docsRes,
        subsRes,
        auditRes,
      ] = await Promise.allSettled([
        apiClient.get('/leads', { params: { page: 1, page_size: 100 } }),
        listOrganizationsApi(),
        listContactsApi(),
        listRepresentativesApi(),
        listTerritoriesApi(),
        listProductsApi(),
        apiClient.get('/opportunities', { params: { page: 1, page_size: 100 } }),
        apiClient.get('/tasks'),
        listActivitiesApi(),
        listAssignmentsApi(),
        listConsentsApi(),
        listApprovedContentApi(),
        listNotificationsApi(),
        listUploadedDocumentsApi(1, 50),
        listRawSubmissionsApi(),
        isAuditEligible ? listAuditLogsApi({ limit: 150 }) : Promise.resolve([]),
      ]);

      const anySuccess = [leadsRes, repsRes, terrRes, oppsRes].some((r) => r.status === 'fulfilled');
      setBackendConnected(anySuccess);

      // Build lookup maps for cross-linking
      const rawOrgs = orgsRes.status === 'fulfilled' ? orgsRes.value.items : [];
      const rawContacts = contactsRes.status === 'fulfilled' ? contactsRes.value.items : [];
      const rawReps = repsRes.status === 'fulfilled' ? repsRes.value : [];
      const rawTerrs = terrRes.status === 'fulfilled' ? terrRes.value : [];
      const rawLeadsList =
        leadsRes.status === 'fulfilled' && Array.isArray(leadsRes.value.data?.data)
          ? leadsRes.value.data.data
          : [];

      const orgMap = new Map<string, any>(rawOrgs.map((o: any) => [o.id, o]));
      const repMap = new Map<string, any>(rawReps.map((r: any) => [r.id, r]));
      const terrMap = new Map<string, any>(rawTerrs.map((t: any) => [t.id, t]));
      const contactMap = new Map<string, any>(rawContacts.map((c: any) => [c.id, c]));

      const mappedLeads: Lead[] = rawLeadsList.map((b: any) => {
        const mapped = mapBackendLeadToFrontend(b);
        const terr = b.territory_id ? terrMap.get(b.territory_id) : null;
        const rep = b.assigned_rep_id ? repMap.get(b.assigned_rep_id) : null;
        const org = b.organization_id ? orgMap.get(b.organization_id) : null;
        const contact = b.primary_contact_id ? contactMap.get(b.primary_contact_id) : null;
        return {
          ...mapped,
          organizationName: org?.name || mapped.organizationName,
          territory: terr?.name || mapped.territory,
          assignedRepName: rep?.full_name || mapped.assignedRepName,
          contactName: contact?.full_name || mapped.contactName,
          contactEmail: contact?.email || mapped.contactEmail,
          contactPhone: contact?.phone || mapped.contactPhone,
        };
      });
      setLeads(mappedLeads);

      const leadMap = new Map<string, Lead>(mappedLeads.map((l) => [l.id, l]));

      // Derive duplicate review candidates from live quarantined leads + duplicate endpoint check on first quarantined
      const quarantined = mappedLeads.filter((l) => l.status === 'Duplicate Review');
      if (quarantined.length > 0) {
        const dupChecks = await Promise.allSettled(
          quarantined.slice(0, 10).map((ql) =>
            checkLeadDuplicatesApi({
              organization_name: ql.organizationName,
              registration_number: ql.registrationId,
              contact_name: ql.contactName,
              contact_email: ql.contactEmail,
              contact_phone: ql.contactPhone,
              city: ql.city,
              exclude_lead_id: ql.id,
            }).then((res) => ({ candidate: ql, matches: res.matches || [] }))
          )
        );
        const groups: DuplicateCandidateGroup[] = [];
        for (const chk of dupChecks) {
          if (chk.status === 'fulfilled') {
            const { candidate, matches } = chk.value;
            const top = matches[0];
            if (top) {
              groups.push({
                id: `DUP-${candidate.leadCode || candidate.id.slice(0, 6)}`,
                similarityPct: Math.round(Number(top.similarity_pct || 85)),
                detectedReason: top.reason || 'Potential entity duplicate quarantined during intake.',
                matchingFields: top.matching_fields || ['Organization Name', 'City'],
                conflictingFields: top.conflicting_fields || [],
                primaryLeadId: top.lead_id || candidate.id,
                candidateLeadId: candidate.id,
                status: 'Pending Review',
                detectedAt: candidate.createdAt.slice(0, 16).replace('T', ' '),
              });
            }
          }
        }
        setDuplicates(groups);
      } else {
        setDuplicates([]);
      }

      setOrganizations(
        rawOrgs.map((o: any) => ({
          id: o.id,
          name: o.name,
          entityType: o.entity_type,
          registrationNumber: o.registration_number || 'Pending Verification',
          city: o.city,
          state: o.state,
          territory: (o.territory_id && terrMap.get(o.territory_id)?.name) || o.city,
          address: o.address || `${o.city}, ${o.state}`,
          primaryTherapeuticAreas: Array.from(
            new Set(
              mappedLeads
                .filter((l) => l.organizationId === o.id)
                .map((l) => l.therapeuticArea)
            )
          ),
          scaleIndicator: o.scale_indicator || 'Institutional B2B Account',
          annualProcurementTier: o.existing_relationship ? 'Enterprise Tier 1' : 'Institutional Tier 2',
          existingRelationship: Boolean(o.existing_relationship),
          accountOwnerId: mappedLeads.find((l) => l.organizationId === o.id)?.assignedRepId || null,
          website: o.website || '',
        }))
      );

      setTerritories(
        rawTerrs.map((t: any) => {
          const terrReps = rawReps.filter(
            (r: any) => Array.isArray(r.territory_ids) && r.territory_ids.includes(t.id)
          );
          const terrLeads = mappedLeads.filter((l) => l.territoryId === t.id);
          const totalCap = terrReps.reduce((sum: number, r: any) => sum + Number(r.max_capacity ?? 12), 0);
          const totalActive = terrReps.reduce((sum: number, r: any) => sum + Number(r.active_lead_count ?? 0), 0);
          return {
            id: t.id,
            name: t.name,
            region: t.region as TerritorySummary['region'],
            cities: Array.isArray(t.cities) ? t.cities : [],
            assignedRepIds: terrReps.map((r: any) => r.id),
            activeLeadsCount: terrLeads.length,
            qualifiedLeadsCount: terrLeads.filter((l) => l.qualificationScore >= 65).length,
            pipelineValueLakhs: terrLeads.reduce((sum, l) => sum + l.estimatedPotentialINR, 0),
            capacityUtilizationPct: totalCap > 0 ? Math.round((totalActive / totalCap) * 100) : 0,
            targetCoveragePct: 85,
          };
        })
      );

      const liveOppsRaw =
        oppsRes.status === 'fulfilled' && Array.isArray(oppsRes.value.data?.data)
          ? oppsRes.value.data.data
          : [];
      const mappedOpps: Opportunity[] = liveOppsRaw.map((o: any) => {
        const linkedLead = leadMap.get(o.lead_id);
        const rep = o.assigned_rep_id ? repMap.get(o.assigned_rep_id) : null;
        return {
          id: o.id,
          leadId: o.lead_id,
          organizationId: linkedLead?.organizationId || o.organization_id || '',
          organizationName:
            o.lead?.organization?.name || linkedLead?.organizationName || o.title || 'Healthcare Account',
          city: o.lead?.city || linkedLead?.city || 'Bengaluru',
          therapeuticArea: o.therapeutic_area || linkedLead?.therapeuticArea || 'Oncology',
          productInterest: o.product_interest || linkedLead?.productInterest || 'OncoTrack NGS Suite',
          estimatedValueLakhs: Number(o.estimated_value_lakhs || 0),
          assignedRepId: o.assigned_rep_id || '',
          assignedRepName: rep?.full_name || linkedLead?.assignedRepName || 'Pending Assignment',
          leadScore: linkedLead?.qualificationScore || o.lead?.qualification_score || 0,
          priority: (linkedLead?.priority || 'Warm') as PriorityLevel,
          stage: (o.stage || 'New') as OpportunityStage,
          daysInStage: o.updated_at
            ? Math.max(0, Math.floor((Date.now() - new Date(o.updated_at).getTime()) / 86400000))
            : 0,
          lastActivity: o.updated_at ? o.updated_at.slice(0, 10) : 'Recently',
          nextFollowUp: o.next_followup_date || 'Not Scheduled',
          nextActionSummary: o.notes || 'Review opportunity progression & stakeholder touchpoint',
          winProbabilityIllustrative: Number(o.probability_pct ?? 50),
          history: Array.isArray(o.stage_history)
            ? o.stage_history.map((h: any) => ({
                stage: (h.new_stage || 'New') as OpportunityStage,
                changedAt: h.changed_at ? String(h.changed_at).slice(0, 16).replace('T', ' ') : '',
                changedBy: 'CRM Workflow',
                note: h.note || '',
              }))
            : [],
        };
      });
      setOpportunities(mappedOpps);

      setRepresentatives(
        rawReps.map((r: any) => {
          const terrId = r.territory_ids?.[0];
          const terrObj = terrId ? terrMap.get(terrId) : null;
          const primarySpec = r.specializations?.find((s: any) => s.is_primary) || r.specializations?.[0];
          return {
            id: r.id,
            name: r.full_name,
            email: r.email,
            phone: r.phone || '',
            roleTitle: `${primarySpec?.therapeutic_area || 'Regional'} Specialist`,
            primarySpecialty: (primarySpec?.therapeutic_area || 'Oncology') as any,
            secondarySpecialties: (r.specializations || []).slice(1).map((s: any) => s.therapeutic_area),
            segmentFocus: primarySpec?.segment_focus
              ? String(primarySpec.segment_focus).split(',').map((s: string) => s.trim()) as any
              : ['Multispecialty Hospital'],
            city: r.city,
            territory: terrObj?.name || r.city,
            region: (terrObj?.region || 'South Zone') as any,
            activeLeads: Number(r.active_lead_count ?? 0),
            maxCapacity: Number(r.max_capacity ?? 12),
            activeOpportunities: mappedOpps.filter((o) => o.assignedRepId === r.id && o.stage !== 'Won' && o.stage !== 'Lost').length,
            conversionRatePct: Number(r.conversion_rate_pct ?? 0),
            avgResponseHours: 4,
            availability: (r.availability_status || 'Available') as Representative['availability'],
            existingOrgIds: rawOrgs.filter((o: any) => o.existing_relationship).map((o: any) => o.id),
          };
        })
      );

      if (prodRes.status === 'fulfilled') {
        setProducts(
          prodRes.value.map((p: any) => ({
            id: p.id,
            code: p.sku_code,
            name: p.name,
            therapeuticArea: p.therapeutic_area,
            category: p.category as ProductCatalogueItem['category'],
            targetSegments: ['Multispecialty Hospital', 'Diagnostic Laboratory'],
            regulatoryClass: p.regulatory_class || 'CDSCO Regulated',
            active: Boolean(p.is_active),
          }))
        );
      }

      if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value.data?.data)) {
        const today = new Date().toISOString().slice(0, 10);
        setTasks(
          tasksRes.value.data.data.map((t: any) => {
            const linkedLead = t.lead_id ? leadMap.get(t.lead_id) : undefined;
            const rep = t.assigned_rep_id ? repMap.get(t.assigned_rep_id) : null;
            const isCompleted = t.status === 'Completed';
            const computedStatus = isCompleted
              ? 'Completed'
              : t.due_date && t.due_date < today
              ? 'Overdue'
              : 'Upcoming';
            return {
              id: t.id,
              title: t.title,
              type: (t.task_type || 'Follow-up Call') as FollowUpTask['type'],
              leadId: t.lead_id || '',
              organizationName: linkedLead?.organizationName || 'CRM Account',
              assignedRepId: t.assigned_rep_id || '',
              assignedRepName: rep?.full_name || 'Assigned User',
              priority: (t.priority === 'High' ? 'Hot' : t.priority === 'Low' ? 'Cold' : t.priority || 'Warm') as PriorityLevel,
              dueDate: t.due_date || today,
              status: computedStatus,
              notes: t.notes || '',
              completedAt: t.completed_at || undefined,
            };
          })
        );
      }

      if (actsRes.status === 'fulfilled') {
        setActivities(
          actsRes.value.map((a: any) => {
            const linkedLead = a.lead_id ? leadMap.get(a.lead_id) : undefined;
            return {
              id: a.id,
              leadId: a.lead_id || undefined,
              organizationName: linkedLead?.organizationName || 'CRM Record',
              category: (a.activity_type === 'Email' || a.activity_type === 'Call' || a.activity_type === 'Meeting'
                ? 'Opportunity'
                : 'Capture') as ActivityEvent['category'],
              title: `${a.activity_type}: ${a.subject}`,
              description: a.notes || '',
              actor: activeUser.full_name,
              timestamp: a.occurred_at ? String(a.occurred_at).slice(0, 16).replace('T', ' ') : 'Recent',
            };
          })
        );
      }

      if (assignRes.status === 'fulfilled') {
        setAssignments(assignRes.value.items);
        setAssignmentLogs(
          assignRes.value.items.map((a) => {
            const ld = leadMap.get(a.lead_id);
            const rep = repMap.get(a.representative_id);
            return {
              id: a.id,
              leadId: a.lead_id,
              organizationName: ld?.organizationName || a.lead_id,
              recommendedRepName: rep?.full_name || a.representative_id,
              finalRepName: rep?.full_name || a.representative_id,
              actionType:
                a.assignment_status === 'Rejected'
                  ? 'Rejected'
                  : a.is_override
                  ? 'Human Override'
                  : a.assignment_status === 'Pending Approval'
                  ? 'Escalated to Manager Queue'
                  : 'Approved Recommendation',
              reason: a.override_reason || a.decision_notes || `Match score ${a.match_score}/100 (${a.assignment_status})`,
              actor: a.approved_by_id ? 'Manager Approval' : 'Assignment Engine',
              timestamp: (a.approved_at || a.created_at || '').slice(0, 16).replace('T', ' '),
            };
          })
        );
      }

      if (consentsRes.status === 'fulfilled') {
        setConsents(
          consentsRes.value.items.map((c: any) => {
            const contact = contactMap.get(c.contact_id);
            const org = contact?.organization_id ? orgMap.get(contact.organization_id) : null;
            const linkedLead = mappedLeads.find((l) => l.primaryContactId === c.contact_id);
            return {
              id: c.id,
              leadId: linkedLead?.id || c.contact_id,
              contactName: contact?.full_name || 'Contact Record',
              contactEmail: contact?.email || '',
              organizationName: org?.name || linkedLead?.organizationName || 'Healthcare Organization',
              purpose: c.purpose,
              channel: c.channel,
              status: c.consent_status as ConsentStatus,
              capturedAt: c.created_at || new Date().toISOString(),
              sourceMethod: c.source_method,
              history: [
                {
                  action: `Recorded status "${c.consent_status}" via ${c.source_method}`,
                  timestamp: (c.created_at || '').slice(0, 16).replace('T', ' '),
                  actor: 'Compliance Ledger',
                },
              ],
            };
          })
        );
      }

      if (contentRes.status === 'fulfilled') {
        setFlaggedDrafts(
          contentRes.value.items.map((item: any) => {
            const ld = item.lead_id ? leadMap.get(item.lead_id) : undefined;
            const flags = item.compliance_flags || {};
            const st =
              item.status === 'Approved'
                ? 'Remediated & Approved'
                : item.status === 'Rejected'
                ? 'Rejected'
                : 'Blocked - Pending Review';
            return {
              id: item.id,
              leadId: item.lead_id || '',
              organizationName: ld?.organizationName || 'Institutional Account',
              recipient: ld ? `${ld.contactName} <${ld.contactEmail}>` : 'Healthcare Contact',
              subject: item.subject,
              draftBody: item.body,
              flaggedPhrase: flags.flagged_phrase || flags.flaggedPhrase || 'Compliance Policy Check',
              violationCategory: flags.violation_category || flags.violationCategory || 'Compliance Policy Review',
              ruleReference: flags.rule_reference || flags.ruleReference || 'UCPMP 2024 / CDSCO Guidance',
              severity: (flags.severity || 'High') as FlaggedAIDraft['severity'],
              status: st,
              createdBy: 'Sales Copilot / Compliance Gate',
              createdAt: item.created_at || new Date().toISOString(),
              reviewedBy: item.reviewed_by_id || undefined,
              reviewedAt: item.reviewed_at || undefined,
              reviewNote: item.review_notes || undefined,
            };
          })
        );
      }

      if (notifRes.status === 'fulfilled') {
        setNotifications(notifRes.value.items);
        setUnreadNotificationCount(notifRes.value.unreadCount);
      }

      if (docsRes.status === 'fulfilled') {
        setUploadedDocuments(docsRes.value.items);
        setImportHistory(
          docsRes.value.items.map((d) => ({
            id: d.id,
            fileName: d.original_filename,
            importedAt: (d.created_at || '').slice(0, 16).replace('T', ' '),
            importedBy: activeUser.full_name,
            totalRows: 1,
            importedCount: 1,
            duplicateWarnings: 0,
            validationErrors: 0,
            status: 'Completed',
          }))
        );
      }

      if (subsRes.status === 'fulfilled') {
        setSubmissions(subsRes.value);
      }

      if (auditRes.status === 'fulfilled') {
        setAuditLogs(
          auditRes.value.map((a: any) => ({
            id: a.id,
            timestamp: (a.created_at || '').slice(0, 19).replace('T', ' '),
            actor: a.actor_email || a.actor_user_id || 'System',
            actorRole: (a.actor_role || 'Sales Manager') as UserRole,
            module: a.entity_type || 'System',
            action: a.action,
            targetId: a.entity_id,
            details: JSON.stringify(a.metadata_json || a.metadata || {}),
            ipMasked: a.correlation_id ? `req:${a.correlation_id.slice(0, 8)}` : 'backend-api',
          }))
        );
      }
    } catch (err) {
      setLiveQueryError(extractApiErrorMessage(err, 'Failed to synchronize workspace data.'));
    } finally {
      setLoadingLive(false);
    }
  }, [authUser]);

  // Verify existing session token on app mount
  useEffect(() => {
    let active = true;
    const token = getSessionAccessToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    fetchCurrentUser()
      .then(async (user) => {
        if (!active) return;
        setAuthUser(user);
        setAuthSession({ accessToken: token, user });
        await refreshWorkspaceData(user);
      })
      .catch(() => {
        if (!active) return;
        clearAuthSession();
        setAuthUser(null);
        clearWorkspaceData();
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Listen for 401 session-expired and 403 forbidden events from apiClient
  useEffect(() => {
    const onExpired = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string }>).detail;
      const msg = detail?.message || 'Your session expired. Please sign in again.';
      setAuthUser(null);
      setIsDemoSession(false);
      try {
        sessionStorage.removeItem('pharmalead_is_demo_session');
      } catch {
        // ignore
      }
      setBackendConnected(false);
      clearWorkspaceData();
      setSessionExpiredMessage(msg);
      pushToast('Session Expired', msg, 'warning');
    };
    const onForbidden = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string }>).detail;
      pushToast(
        'Authorization Error (403)',
        detail?.message || 'Your role is not authorized for this action.',
        'error'
      );
    };
    window.addEventListener('pharmalead:session-expired', onExpired);
    window.addEventListener('pharmalead:forbidden', onForbidden);
    return () => {
      window.removeEventListener('pharmalead:session-expired', onExpired);
      window.removeEventListener('pharmalead:forbidden', onForbidden);
    };
  }, [clearWorkspaceData, pushToast]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    setAuthLoading(true);
    try {
      const res = await loginWithEmail(email, password);
      setAuthUser(res.user);
      setIsDemoSession(false);
      setSessionExpiredMessage(null);
      try {
        sessionStorage.removeItem('pharmalead_is_demo_session');
      } catch {
        // ignore
      }
      await refreshWorkspaceData(res.user);
      pushToast(`Signed in as ${res.user.full_name}`, `Role: ${res.user.role}`);
      return res.user;
    } finally {
      setAuthLoading(false);
    }
  };

  const register = async (payload: RegisterRequestPayload): Promise<AuthUser> => {
    await registerUser(payload);
    return login(payload.email, payload.password);
  };

  const logout = async (): Promise<void> => {
    await logoutSession();
    setAuthUser(null);
    setIsDemoSession(false);
    try {
      sessionStorage.removeItem('pharmalead_is_demo_session');
    } catch {
      // ignore
    }
    setBackendConnected(false);
    clearWorkspaceData();
    pushToast('Signed out', 'Your authentication token was revoked.', 'info');
  };

  const loginDemoRole = async (role: UserRole): Promise<boolean> => {
    if (!ENABLE_DEMO_SESSION) {
      pushToast('Demo Login Disabled', 'Sign in with your registered email and password.', 'warning');
      return false;
    }
    setAuthLoading(true);
    try {
      const res = await syncBackendRoleSession(role);
      if (res.connected && res.user) {
        setAuthUser(res.user);
        setIsDemoSession(true);
        setSessionExpiredMessage(null);
        try {
          sessionStorage.setItem('pharmalead_is_demo_session', '1');
        } catch {
          // ignore
        }
        await refreshWorkspaceData(res.user);
        pushToast(`Demo Persona: ${res.user.full_name}`, `Role: ${res.user.role} (non-production session)`, 'info');
        return true;
      }
      pushToast(
        'Backend Unreachable',
        'Start the FastAPI backend to initialize an authenticated demo session.',
        'error'
      );
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const setCurrentRole = (role: UserRole) => {
    if (!isDemoSession && isAuthenticated) {
      pushToast(
        'Role Enforced by Authentication',
        'Sign out and sign in with another account (or enable Demo Switch) to change roles.',
        'warning'
      );
      return;
    }
    void loginDemoRole(role);
  };

  const toggleDarkMode = () => setDarkMode((d) => !d);

  const resetDemoState = () => {
    resetBackendDemoEnvironment()
      .then(async (ok) => {
        if (ok) {
          await refreshWorkspaceData();
          pushToast('Environment Reset', 'Restored seeded CRM records from backend.', 'info');
        } else {
          pushToast('Reset Failed', 'Backend demo reset endpoint is disabled or unreachable.', 'error');
        }
      });
  };

  const createLead = async (payload: Partial<Lead>): Promise<Lead | null> => {
    try {
      let orgId = payload.organizationId;
      if (!orgId) {
        const existingOrg = organizations.find(
          (o) => o.name.toLowerCase() === (payload.organizationName || '').trim().toLowerCase()
        );
        if (existingOrg) {
          orgId = existingOrg.id;
        } else {
          const newOrg = await createOrganizationApi({
            name: payload.organizationName || 'Untitled Healthcare Institution',
            entity_type: payload.entityType || 'Multispecialty Hospital',
            registration_number: payload.registrationId || undefined,
            city: payload.city || 'Bengaluru',
            state: payload.state || 'Karnataka',
            scale_indicator: payload.bedCapacityOrScale,
          });
          orgId = newOrg.id;
        }
      }

      let contactId = payload.primaryContactId || undefined;
      if (!contactId && payload.contactEmail) {
        const contact = await createContactApi({
          organization_id: orgId,
          full_name: payload.contactName || 'Institutional Contact',
          job_title: payload.contactTitle,
          department: payload.department,
          email: payload.contactEmail,
          phone: payload.contactPhone,
          consent_status: payload.consentStatus || 'Granted',
        });
        contactId = contact.id;
      }

      const created = await createLiveLead({
        ...payload,
        organizationId: orgId,
        primaryContactId: contactId,
      });
      if (created) {
        await refreshWorkspaceData();
        pushToast(
          `Lead ${created.leadCode || created.id} Created`,
          `${created.organizationName} scored ${created.qualificationScore}/100 (${created.priority}).`
        );
        return created;
      }
      return null;
    } catch (err) {
      pushToast('Failed to Create Lead', extractApiErrorMessage(err), 'error');
      throw err;
    }
  };

  const updateLead = async (leadId: string, updates: Partial<Lead>): Promise<void> => {
    try {
      const apiUpdates: Record<string, unknown> = {};
      if (updates.status !== undefined) apiUpdates.status = updates.status;
      if (updates.priority !== undefined) apiUpdates.priority = updates.priority;
      if (updates.notes !== undefined) apiUpdates.notes = updates.notes;
      if (updates.city !== undefined) apiUpdates.city = updates.city;
      if (updates.therapeuticArea !== undefined) apiUpdates.therapeutic_area = updates.therapeuticArea;
      if (updates.productInterest !== undefined) apiUpdates.product_interest = updates.productInterest;
      if (updates.estimatedPotentialINR !== undefined) {
        apiUpdates.estimated_potential_lakhs = String(updates.estimatedPotentialINR);
      }
      if (updates.consentStatus !== undefined) apiUpdates.consent_status = updates.consentStatus;
      if (updates.purchaseIntent !== undefined) apiUpdates.purchase_intent = updates.purchaseIntent;

      await updateLiveLeadApi(leadId, apiUpdates);
      await refreshWorkspaceData();
      pushToast('Lead Updated', 'Changes saved to FastAPI database.');
    } catch (err) {
      pushToast('Update Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const bulkImportLeads = (fileName: string, rows: Partial<Lead>[], dupCount: number, errCount: number) => {
    void Promise.allSettled(rows.map((r) => createLead(r))).then(async () => {
      await refreshWorkspaceData();
      pushToast(
        `Bulk Import Processed (${fileName})`,
        `${rows.length} row(s) submitted (${dupCount} dup warnings, ${errCount} errors).`
      );
    });
  };

  const assignLeadToRep = async (
    leadId: string,
    repId: string,
    actionType: AssignmentDecisionLog['actionType'],
    reason: string,
    _recommendedRepName: string
  ): Promise<void> => {
    if (currentRole === 'Sales Representative') {
      pushToast(
        'Insufficient Role Permissions',
        'Only Sales Managers, BD Managers, or Administrators may approve or override lead assignments.',
        'error'
      );
      return;
    }
    try {
      const existingApproved = assignments.find(
        (a) => a.lead_id === leadId && a.assignment_status === 'Approved'
      );
      const isOverride = actionType === 'Human Override';
      if (existingApproved) {
        await reassignAssignmentApi(existingApproved.id, {
          new_representative_id: repId,
          allow_override: isOverride,
          override_reason: isOverride ? reason : undefined,
        });
      } else {
        await createAssignmentApi({
          lead_id: leadId,
          representative_id: repId,
          allow_override: isOverride,
          override_reason: isOverride ? reason : undefined,
          auto_approve: true,
        });
      }
      await refreshWorkspaceData();
      pushToast('Assignment Approved', `Lead routed cleanly and persisted in assignment audit history.`);
    } catch (err) {
      pushToast('Assignment Failed', extractApiErrorMessage(err), 'error');
      throw err;
    }
  };

  const approvePendingAssignment = async (assignmentId: string, note?: string): Promise<void> => {
    try {
      await approveAssignmentApi(assignmentId, note);
      await refreshWorkspaceData();
      pushToast('Recommendation Approved', 'Lead ownership and representative capacity updated.');
    } catch (err) {
      pushToast('Approval Blocked', extractApiErrorMessage(err), 'error');
      throw err;
    }
  };

  const rejectPendingAssignment = async (assignmentId: string, note?: string): Promise<void> => {
    try {
      await rejectAssignmentApi(assignmentId, note);
      await refreshWorkspaceData();
      pushToast('Recommendation Rejected', 'Audit event recorded.', 'info');
    } catch (err) {
      pushToast('Rejection Failed', extractApiErrorMessage(err), 'error');
      throw err;
    }
  };

  const bulkAssignLeads = async (leadIds: string[], repId: string): Promise<void> => {
    for (const lid of leadIds) {
      await assignLeadToRep(lid, repId, 'Approved Recommendation', 'Bulk manager assignment', '');
    }
  };

  const escalateAssignmentToQueue = (leadId: string, note: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;
    pushToast('Escalated to Manager Queue', `${lead.organizationName}: ${note}`, 'warning');
  };

  const resolveDuplicateGroup = async (
    groupId: string,
    resolution: DuplicateCandidateGroup['status']
  ): Promise<void> => {
    const group = duplicates.find((d) => d.id === groupId);
    if (!group) return;
    try {
      if (resolution === 'Kept Separate' || resolution === 'False Positive') {
        await updateLiveLeadApi(group.candidateLeadId, {
          status: 'Qualified',
          notes: `Released from duplicate quarantine (${resolution}).`,
        });
      } else if (resolution === 'Merged') {
        await updateLiveLeadApi(group.candidateLeadId, {
          status: 'Disqualified',
          notes: `Merged into golden record ${group.primaryLeadId}.`,
        });
      }
      await refreshWorkspaceData();
      pushToast(`Duplicate ${resolution}`, `Updated record status in backend.`);
    } catch (err) {
      pushToast('Duplicate Resolution Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const moveOpportunityStage = async (
    oppId: string,
    newStage: OpportunityStage,
    note?: string
  ): Promise<void> => {
    try {
      await transitionOpportunityStageApi(oppId, newStage, note);
      await refreshWorkspaceData();
      pushToast('Stage Updated', `Opportunity transitioned to ${newStage}.`);
    } catch (err) {
      pushToast('Stage Transition Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const createOpportunityFromLead = async (leadId: string): Promise<Opportunity | null> => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return null;
    const existing = opportunities.find((o) => o.leadId === leadId);
    if (existing) {
      pushToast('Opportunity Already Active', `${existing.id} is already linked.`, 'info');
      return existing;
    }
    try {
      const created = await createOpportunityApi({
        lead_id: lead.id,
        title: `${lead.organizationName} — ${lead.productInterest}`,
        therapeutic_area: lead.therapeuticArea,
        product_interest: lead.productInterest,
        estimated_value_lakhs: String(lead.estimatedPotentialINR || 40),
        assigned_rep_id: lead.assignedRepId || undefined,
        stage: lead.assignedRepId ? 'Assigned' : 'Qualified',
        notes: `Created from lead ${lead.leadCode || lead.id}`,
      });
      await refreshWorkspaceData();
      pushToast('Opportunity Created', `${lead.organizationName} added to pipeline.`);
      return opportunities.find((o) => o.id === created.id) || null;
    } catch (err) {
      pushToast('Create Opportunity Failed', extractApiErrorMessage(err), 'error');
      return null;
    }
  };

  const createTask = async (task: Omit<FollowUpTask, 'id'>): Promise<void> => {
    try {
      await createTaskApi({
        title: task.title,
        task_type: task.type,
        priority: task.priority === 'Hot' ? 'High' : task.priority === 'Cold' ? 'Low' : 'Normal',
        due_date: task.dueDate,
        lead_id: task.leadId || undefined,
        assigned_rep_id: task.assignedRepId || undefined,
        notes: task.notes,
      });
      await refreshWorkspaceData();
      pushToast('Task Scheduled', `${task.title} saved.`);
    } catch (err) {
      pushToast('Task Creation Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const updateTask = async (taskId: string, updates: Partial<FollowUpTask>): Promise<void> => {
    try {
      await updateTaskApi(taskId, {
        title: updates.title,
        task_type: updates.type,
        due_date: updates.dueDate,
        status: updates.status === 'Completed' ? 'Completed' : 'Pending',
        notes: updates.notes,
      });
      await refreshWorkspaceData();
      pushToast('Task Updated', 'Task saved cleanly.');
    } catch (err) {
      pushToast('Task Update Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const toggleTaskComplete = async (taskId: string): Promise<void> => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    await updateTask(taskId, {
      status: task.status === 'Completed' ? 'Upcoming' : 'Completed',
    });
  };

  const updateConsentStatus = async (consentId: string, status: ConsentStatus): Promise<void> => {
    const rec = consents.find((c) => c.id === consentId);
    if (!rec) return;
    try {
      const contactId =
        leads.find((l) => l.id === rec.leadId)?.primaryContactId || rec.leadId;
      await recordConsentApi({
        contact_id: contactId,
        purpose: rec.purpose,
        channel: rec.channel,
        consent_status: status,
        source_method: 'Compliance Center Manual Update',
      });
      if (leads.some((l) => l.id === rec.leadId)) {
        await updateLiveLeadApi(rec.leadId, { consent_status: status });
      }
      await refreshWorkspaceData();
      pushToast(`Consent Updated → ${status}`, `${rec.organizationName} consent event persisted.`);
    } catch (err) {
      pushToast('Consent Update Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const reviewFlaggedDraft = async (
    draftId: string,
    decision: 'Remediated & Approved' | 'Rejected',
    updatedBody: string,
    reviewNote: string
  ): Promise<void> => {
    try {
      await reviewApprovedContentApi(draftId, {
        status: decision === 'Rejected' ? 'Rejected' : 'Approved',
        body: updatedBody,
        review_notes: reviewNote,
      });
      await refreshWorkspaceData();
      pushToast(`Compliance Review: ${decision}`, 'Decision persisted to backend ledger.');
    } catch (err) {
      pushToast('Review Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const submitDraftToComplianceQueue = async (
    draft: Omit<FlaggedAIDraft, 'id' | 'createdAt' | 'status'>
  ): Promise<void> => {
    try {
      await submitApprovedContentApi({
        lead_id: draft.leadId || undefined,
        content_type: 'Email Draft',
        subject: draft.subject,
        body: draft.draftBody,
        compliance_flags: {
          flagged_phrase: draft.flaggedPhrase,
          violation_category: draft.violationCategory,
          rule_reference: draft.ruleReference,
          severity: draft.severity,
        },
      });
      await refreshWorkspaceData();
      pushToast('Submitted to Compliance Gate', 'Draft persisted for human regulatory review.', 'warning');
    } catch (err) {
      pushToast('Submission Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const updateScoringWeights = (weights: LeadScoringWeightConfig) => {
    setScoringWeights(weights);
    pushToast('Scoring Weights Applied', 'Client preview weights updated.');
  };

  const updateAssignmentWeights = (weights: AssignmentWeightConfig) => {
    setAssignmentWeights(weights);
    pushToast('Assignment Weights Applied', 'Sent on subsequent canonical assignment optimizations.');
  };

  const updateRepCapacity = (
    repId: string,
    maxCapacity: number,
    availability: Representative['availability']
  ) => {
    setRepresentatives((prev) =>
      prev.map((r) => (r.id === repId ? { ...r, maxCapacity, availability } : r))
    );
    pushToast('Representative Roster Updated', `Capacity preview updated for ${repId}.`);
  };

  const toggleProductActive = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, active: !p.active } : p))
    );
    pushToast('Product Catalogue Updated', `Updated active status for ${productId}.`);
  };

  const overrideLeadQualification = async (
    leadId: string,
    newScore: number,
    newPriority: PriorityLevel,
    reason: string
  ): Promise<void> => {
    try {
      await overrideLeadQualificationApi(leadId, {
        new_score: Math.max(0, Math.min(100, Math.round(newScore))),
        new_priority: newPriority,
        reason,
      });
      await refreshWorkspaceData();
      pushToast('Qualification Override Recorded', 'Authoritative score & audit log persisted.');
    } catch (err) {
      pushToast('Override Rejected', extractApiErrorMessage(err), 'error');
    }
  };

  const verifyLeadProvenanceField = (leadId: string, fieldName: string, updatedValue?: string) => {
    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== leadId) return l;
        const nextProv = (l.provenance || []).map((p) =>
          p.fieldName === fieldName
            ? {
                ...p,
                extractedValue: updatedValue ?? p.extractedValue,
                verificationStatus: 'Verified' as const,
                reviewTimestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
              }
            : p
        );
        return { ...l, provenance: nextProv };
      })
    );
    pushToast('Provenance Verified', `Marked "${fieldName}" verified.`);
  };

  const logOpportunityInteraction = async (
    oppId: string,
    summary: string
  ): Promise<void> => {
    const opp = opportunities.find((o) => o.id === oppId);
    try {
      await createActivityApi({
        opportunity_id: oppId,
        lead_id: opp?.leadId,
        activity_type: 'Meeting',
        subject: `Interaction — ${opp?.organizationName || oppId}`,
        notes: summary,
      });
      await refreshWorkspaceData();
      pushToast('Interaction Logged', 'Saved to backend activity timeline.');
    } catch (err) {
      pushToast('Log Activity Failed', extractApiErrorMessage(err), 'error');
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    await markNotificationReadApi(notificationId);
    const res = await listNotificationsApi();
    setNotifications(res.items);
    setUnreadNotificationCount(res.unreadCount);
  };

  const markAllNotificationsRead = async () => {
    await markAllNotificationsReadApi();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadNotificationCount(0);
  };

  return (
    <PharmaLeadContext.Provider
      value={{
        authUser,
        isAuthenticated,
        authLoading,
        isDemoSession,
        sessionExpiredMessage,
        login,
        register,
        logout,
        loginDemoRole,
        currentRole,
        setCurrentRole,
        backendConnected,
        loadingLive,
        liveQueryError,
        refreshWorkspaceData,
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
        assignments,
        notifications,
        unreadNotificationCount,
        uploadedDocuments,
        submissions,
        scoringWeights,
        assignmentWeights,
        updateScoringWeights,
        updateAssignmentWeights,
        createLead,
        updateLead,
        bulkImportLeads,
        assignLeadToRep,
        approvePendingAssignment,
        rejectPendingAssignment,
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
        markNotificationRead,
        markAllNotificationsRead,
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
