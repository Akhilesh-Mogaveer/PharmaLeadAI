import { apiClient } from './apiClient';
import {
  BuyingCommitteeData,
  Stakeholder,
  StakeholderRole,
  StakeholderInteraction,
  CommitteeCoverage,
  CommitteeRecommendation,
  AddStakeholderPayload,
  EditStakeholderPayload,
  RecordInteractionPayload,
  StakeholderRelationship,
} from '@/types/buyingCommittee';

const COMMITTEE_STORAGE_KEY_PREFIX = 'pharmalead_buying_committee_';

const REQUIRED_ROLES: StakeholderRole[] = [
  'Decision maker',
  'Procurement',
  'Technical evaluator',
  'Finance',
  'Clinical/lab evaluator',
  'Internal champion',
];

/**
 * Isolated development mock data for OPP-301 (ABC Multispecialty Hospital)
 */
function createDefaultOpp301Committee(): BuyingCommitteeData {
  const stakeholders: Stakeholder[] = [
    {
      id: 'STK-001',
      opportunityId: 'OPP-301',
      role: 'Internal champion',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. Arvind Deshmukh',
        designation: 'Head of Medical Oncology & Director of Cancer Care',
        organization: 'ABC Multispecialty Hospital',
        department: 'Department of Medical Oncology',
        officialEmail: 'a.deshmukh@abchospitals.org',
        contactNumber: '+91 98450 12384',
        sourceRegistry: 'NMC Medical Practitioner Registry #KMC-48291 & Official Website Faculty',
        verifiedAt: '2026-11-26 10:15',
        verifiedBy: 'Ananya Rao (Key Account Specialist)',
      },
      inferred: {
        influenceLevel: 'High',
        predictedStance: 'Internal Champion',
        decisionPowerScore: 88,
        stanceRationale:
          'Advocates passionately for in-house NGS to eliminate 14-day turnaround delays of sending samples to Mumbai.',
        keyConcerns: [
          'Clinical turnaround time must be ≤ 7 days',
          'NCCN/ESMO biomarker guidelines alignment',
        ],
        buyingPriorities: [
          'Comprehensive 500+ gene profiling',
          'Solid tumor & liquid biopsy dual capability',
        ],
      },
      lastInteractionDate: '2026-11-28',
      createdAt: '2026-11-26 09:30',
      updatedAt: '2026-11-28 16:30',
    },
    {
      id: 'STK-002',
      opportunityId: 'OPP-301',
      role: 'Clinical/lab evaluator',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. Radhika Nair',
        designation: 'Director of Laboratory Medicine & Molecular Pathology',
        organization: 'ABC Multispecialty Hospital',
        department: 'Central Diagnostic & Molecular Labs',
        officialEmail: 'radhika.nair@abchospitals.org',
        contactNumber: '+91 98452 99401',
        sourceRegistry: 'NABL Lead Quality Assessor Directory & Institutional Biosafety Committee',
        verifiedAt: '2026-11-27 14:00',
        verifiedBy: 'Ananya Rao',
      },
      inferred: {
        influenceLevel: 'High',
        predictedStance: 'Supporter',
        decisionPowerScore: 82,
        stanceRationale:
          'Positive on automated library preparation; impressed by 10ng DNA input capability on low-cellularity FFPE samples.',
        keyConcerns: [
          'NABL ISO 15189 compliance documentation',
          'Consumable batch-to-batch coefficient of variance (CV < 4%)',
        ],
        buyingPriorities: [
          'Ease of protocol validation',
          'Vendor on-site application specialist support',
        ],
      },
      lastInteractionDate: '2026-11-27',
      createdAt: '2026-11-26 10:00',
      updatedAt: '2026-11-27 15:45',
    },
    {
      id: 'STK-003',
      opportunityId: 'OPP-301',
      role: 'Decision maker',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. G. K. Murthy',
        designation: 'Vice President of Medical Operations & Hospital Superintendent',
        organization: 'ABC Multispecialty Hospital',
        department: 'Executive Administration',
        officialEmail: 'gk.murthy@abchospitals.org',
        contactNumber: '+91 99001 88204',
        sourceRegistry: 'Governing Board Annual Filing & NABH Principal Signatory',
        verifiedAt: '2026-11-27 17:30',
        verifiedBy: 'Meenakshi Iyer (Sales Manager)',
      },
      inferred: {
        influenceLevel: 'High',
        predictedStance: 'Neutral',
        decisionPowerScore: 95,
        stanceRationale:
          'Supports strategic expansion of oncology center of excellence, but requires cross-department consensus before final CAPEX/OPEX signoff.',
        keyConcerns: [
          'Break-even timeline and patient volume commitments',
          'Competitive positioning vs Manipal & HCG cancer centers',
        ],
        buyingPriorities: [
          'Hospital brand elevation',
          'Accredited clinical lab capabilities',
        ],
      },
      lastInteractionDate: '2026-11-28',
      createdAt: '2026-11-26 10:15',
      updatedAt: '2026-11-28 17:00',
    },
    {
      id: 'STK-004',
      opportunityId: 'OPP-301',
      role: 'Procurement',
      verificationStatus: 'Pending Verification',
      confirmed: {
        name: 'Mr. Sanjeev Hegde',
        designation: 'Head of Central Supply Chain & Material Management',
        organization: 'ABC Multispecialty Hospital',
        department: 'Procurement & Logistics',
        officialEmail: 'procurement@abchospitals.org',
        sourceRegistry: 'Tender Notification Ref #ABCH/MED-TEND/2026/04',
      },
      inferred: {
        influenceLevel: 'Medium',
        predictedStance: 'Skeptic',
        decisionPowerScore: 68,
        stanceRationale:
          'Concerned about proprietary consumable lock-in and potential price escalation in years 2 and 3 of the assay agreement.',
        keyConcerns: [
          'High per-run reagent cost compared to outsourced labs',
          'Cold chain delivery SLA penalties (2-8°C adherence)',
        ],
        buyingPriorities: [
          'Tiered volume rebate schedule',
          '3-year locked reagent pricing matrix',
        ],
      },
      lastInteractionDate: '2026-11-27',
      createdAt: '2026-11-26 11:00',
      updatedAt: '2026-11-27 16:30',
    },
    {
      id: 'STK-005',
      opportunityId: 'OPP-301',
      role: 'Technical evaluator',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. Meera Swaminathan',
        designation: 'Lead Bioinformatician & NGS Technical Specialist',
        organization: 'ABC Multispecialty Hospital',
        department: 'Computational Genomics & Bioinformatics',
        officialEmail: 'meera.s@abchospitals.org',
        contactNumber: '+91 97400 33812',
        sourceRegistry: 'Institutional Research Review Committee Registry',
        verifiedAt: '2026-11-27 11:00',
        verifiedBy: 'Ananya Rao',
      },
      inferred: {
        influenceLevel: 'Medium',
        predictedStance: 'Supporter',
        decisionPowerScore: 74,
        stanceRationale:
          'Evaluated secondary analysis pipelines; praised automated somatic variant calling and direct integration with ClinVar and OncoKB.',
        keyConcerns: [
          'Server infrastructure requirements (local vs AWS ISO 27001 VPC)',
          'FASTQ export and raw data sovereignty compliance',
        ],
        buyingPriorities: [
          'Automated annotation pipeline',
          'Customizable clinical oncology report generation',
        ],
      },
      lastInteractionDate: '2026-11-28',
      createdAt: '2026-11-26 11:30',
      updatedAt: '2026-11-28 15:00',
    },
  ];

  const relationships: StakeholderRelationship[] = [
    {
      id: 'REL-01',
      fromStakeholderId: 'STK-001',
      toStakeholderId: 'STK-003',
      type: 'Influences',
      strength: 'Strong',
      notes: 'Dr. Deshmukh has strong clinical standing with Dr. Murthy on cancer program strategy.',
    },
    {
      id: 'REL-02',
      fromStakeholderId: 'STK-002',
      toStakeholderId: 'STK-003',
      type: 'Advises',
      strength: 'Strong',
      notes: 'Dr. Nair advises executive leadership on NABL diagnostic infrastructure validation.',
    },
    {
      id: 'REL-03',
      fromStakeholderId: 'STK-005',
      toStakeholderId: 'STK-002',
      type: 'Reports To',
      strength: 'Strong',
      notes: 'Dr. Meera reports technically to Dr. Nair in Central Laboratory operations.',
    },
    {
      id: 'REL-04',
      fromStakeholderId: 'STK-004',
      toStakeholderId: 'STK-003',
      type: 'Reports To',
      strength: 'Moderate',
      notes: 'Procurement reports commercial evaluation findings directly to VP Medical Operations.',
    },
    {
      id: 'REL-05',
      fromStakeholderId: 'STK-004',
      toStakeholderId: 'STK-001',
      type: 'Blocks / Counterweighs',
      strength: 'Moderate',
      notes: 'Procurement challenges high clinical assay cost vs outside reference lab outsourcing.',
    },
  ];

  const interactions: StakeholderInteraction[] = [
    {
      id: 'INT-01',
      opportunityId: 'OPP-301',
      stakeholderId: 'STK-001',
      stakeholderName: 'Dr. Arvind Deshmukh',
      type: 'Clinical Demo',
      date: '2026-11-28',
      recordedBy: 'Ananya Rao',
      notes:
        'Walked through 500-gene biomarker coverage. Dr. Deshmukh expressed enthusiasm for fast 5-day wet lab protocol. Requested clinical concordance study data against FoundationOne.',
      outcome: 'Positive',
      nextStep: 'Share concordance study dossier prior to Dec 2 tumour board meeting.',
    },
    {
      id: 'INT-02',
      opportunityId: 'OPP-301',
      stakeholderId: 'STK-002',
      stakeholderName: 'Dr. Radhika Nair',
      type: 'Formulary Presentation',
      date: '2026-11-27',
      recordedBy: 'Ananya Rao',
      notes:
        'Detailed lab space and thermal cycler compatibility review. Dr. Nair confirmed lab space is ready in Diagnostic Wing B.',
      outcome: 'Positive',
      nextStep: 'Provide pre-installation site checklist to facilities team.',
    },
    {
      id: 'INT-03',
      opportunityId: 'OPP-301',
      stakeholderId: 'STK-004',
      stakeholderName: 'Mr. Sanjeev Hegde',
      type: 'Commercial Negotiation',
      date: '2026-11-27',
      recordedBy: 'Ananya Rao',
      notes:
        'Procurement raised objection regarding multi-year reagent cost escalation. Requested formal 3-year pricing lock with tiered discounts for >200 samples/month.',
      outcome: 'Objection Raised',
      nextStep: 'Consult Sales Manager Meenakshi Iyer on tiered discount schedule.',
    },
    {
      id: 'INT-04',
      opportunityId: 'OPP-301',
      stakeholderId: 'STK-005',
      stakeholderName: 'Dr. Meera Swaminathan',
      type: 'Clinical Demo',
      date: '2026-11-28',
      recordedBy: 'Ananya Rao',
      notes:
        'Demonstrated automated variant calling pipeline and ClinVar export. Dr. Meera verified that software meets departmental bioinformatics security standards.',
      outcome: 'Positive',
      nextStep: 'Deliver sample synthetic VCF test files for mock report review.',
    },
  ];

  const recommendations: CommitteeRecommendation[] = [
    {
      id: 'REC-01',
      type: 'Missing Role',
      severity: 'High',
      targetRole: 'Finance',
      title: 'Missing Key Stakeholder: Finance / Hospital CFO',
      rationale:
        'ABC Hospital procurement bylaws mandate signoff from the Chief Financial Officer for transactions exceeding ₹50 Lakhs. No finance representative has been identified yet.',
      suggestedAction:
        'Request Dr. Murthy or Dr. Deshmukh to introduce Mr. P. Sundaram (Chief Financial Controller) to review the reagent rental amortization model.',
    },
    {
      id: 'REC-02',
      type: 'Unverified Key Member',
      severity: 'Medium',
      targetRole: 'Procurement',
      title: 'Verify Procurement Authority for Sanjeev Hegde',
      rationale:
        'Mr. Hegde is currently listed as Pending Verification based on tender notices. Confirm whether he holds direct signing authority or if committee sign-off is required.',
      suggestedAction:
        'Request verified contact details and obtain official procurement governance matrix during next Commercial sync.',
    },
    {
      id: 'REC-03',
      type: 'Blocker Mitigation',
      severity: 'Medium',
      title: 'Mitigate Reagent Escalation Objection with Procurement',
      rationale:
        'Mr. Sanjeev Hegde raised an objection during the Nov 27 commercial negotiation regarding price escalations in Year 2 and Year 3.',
      suggestedAction:
        'Prepare and submit a 3-year Price Stability Agreement featuring Tiered Volume Rebates (12% rebate above 150 tests/month).',
    },
  ];

  const identifiedRoles = Array.from(new Set(stakeholders.map((s) => s.role)));
  const missingRoles = REQUIRED_ROLES.filter((r) => !identifiedRoles.includes(r));
  const verifiedCount = stakeholders.filter((s) => s.verificationStatus === 'Verified').length;
  const pendingCount = stakeholders.length - verifiedCount;
  const coveragePct = Math.round((identifiedRoles.length / REQUIRED_ROLES.length) * 100);

  const coverage: CommitteeCoverage = {
    totalRequiredRoles: REQUIRED_ROLES.length,
    identifiedRoles,
    missingRoles,
    coveragePercentage: coveragePct,
    verifiedStakeholdersCount: verifiedCount,
    pendingVerificationCount: pendingCount,
    riskLevel: missingRoles.includes('Finance') ? 'High' : 'Low',
    summaryText: `${identifiedRoles.length} of ${REQUIRED_ROLES.length} critical committee roles mapped (${coveragePct}% coverage). Missing: ${missingRoles.join(', ')}.`,
  };

  return {
    opportunityId: 'OPP-301',
    organizationName: 'ABC Multispecialty Hospital',
    coverage,
    stakeholders,
    relationships,
    recommendations,
    interactions,
    lastUpdated: '2026-11-28 17:00 IST',
  };
}

/**
 * Fallback generator for other opportunities
 */
function createGenericCommittee(opportunityId: string, orgName: string): BuyingCommitteeData {
  const stakeholders: Stakeholder[] = [
    {
      id: `STK-${opportunityId}-01`,
      opportunityId,
      role: 'Decision maker',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. Suresh Babu',
        designation: 'Medical Director & Chief of Clinical Services',
        organization: orgName,
        department: 'Clinical Administration',
        officialEmail: 'medical.director@hospital.org',
        sourceRegistry: 'State Health Authority Medical Registry',
        verifiedAt: '2026-11-25 11:00',
        verifiedBy: 'System Auto-Verification',
      },
      inferred: {
        influenceLevel: 'High',
        predictedStance: 'Neutral',
        decisionPowerScore: 90,
        stanceRationale: 'Evaluates therapeutic program quality and department expansion ROI.',
        keyConcerns: ['Clinical efficacy', 'Physician adoption'],
        buyingPriorities: ['Accreditation compliance', 'Patient safety metrics'],
      },
      createdAt: '2026-11-25',
      updatedAt: '2026-11-25',
    },
    {
      id: `STK-${opportunityId}-02`,
      opportunityId,
      role: 'Internal champion',
      verificationStatus: 'Verified',
      confirmed: {
        name: 'Dr. Anita Desai',
        designation: 'Senior Consultant & Clinical Specialist',
        organization: orgName,
        department: 'Specialty Medicine',
        officialEmail: 'anita.desai@hospital.org',
        sourceRegistry: 'Hospital Web Portal & Medical Council Verification',
        verifiedAt: '2026-11-26 14:00',
        verifiedBy: 'Assigned Territory Specialist',
      },
      inferred: {
        influenceLevel: 'High',
        predictedStance: 'Internal Champion',
        decisionPowerScore: 85,
        stanceRationale: 'Proactively requested latest clinical literature and formulary trial protocol.',
        keyConcerns: ['Stock availability', 'Cold-chain reliability'],
        buyingPriorities: ['Therapeutic innovation', 'Peer-reviewed clinical evidence'],
      },
      createdAt: '2026-11-25',
      updatedAt: '2026-11-26',
    },
    {
      id: `STK-${opportunityId}-03`,
      opportunityId,
      role: 'Procurement',
      verificationStatus: 'Pending Verification',
      confirmed: {
        name: 'Mr. V. Narayanan',
        designation: 'Senior Purchase Officer',
        organization: orgName,
        department: 'Central Stores & Purchase',
        sourceRegistry: 'Tender Documentation & Public Enquiries',
      },
      inferred: {
        influenceLevel: 'Medium',
        predictedStance: 'Neutral',
        decisionPowerScore: 65,
        stanceRationale: 'Handles rate contracts, supplier GST compliance, and payment credit terms.',
        keyConcerns: ['Credit period (60 vs 90 days)', 'Late delivery penalties'],
        buyingPriorities: ['Rate stability', 'Batch release certificates'],
      },
      createdAt: '2026-11-26',
      updatedAt: '2026-11-26',
    },
  ];

  const relationships: StakeholderRelationship[] = [
    {
      id: 'REL-GEN-01',
      fromStakeholderId: `STK-${opportunityId}-02`,
      toStakeholderId: `STK-${opportunityId}-01`,
      type: 'Influences',
      strength: 'Strong',
      notes: 'Clinical recommendation submitted to Medical Director.',
    },
    {
      id: 'REL-GEN-02',
      fromStakeholderId: `STK-${opportunityId}-03`,
      toStakeholderId: `STK-${opportunityId}-01`,
      type: 'Reports To',
      strength: 'Moderate',
      notes: 'Purchase recommendations reviewed by Medical Director.',
    },
  ];

  const interactions: StakeholderInteraction[] = [
    {
      id: `INT-${opportunityId}-01`,
      opportunityId,
      stakeholderId: `STK-${opportunityId}-02`,
      stakeholderName: 'Dr. Anita Desai',
      type: 'Formulary Presentation',
      date: '2026-11-27',
      recordedBy: 'Territory Specialist',
      notes: 'Presented product dossier and comparative trial results. Very receptive to onboarding onto formulary.',
      outcome: 'Positive',
      nextStep: 'Provide sample packaging and commercial quotation.',
    },
  ];

  const identifiedRoles = Array.from(new Set(stakeholders.map((s) => s.role)));
  const missingRoles = REQUIRED_ROLES.filter((r) => !identifiedRoles.includes(r));
  const verifiedCount = stakeholders.filter((s) => s.verificationStatus === 'Verified').length;

  const coverage: CommitteeCoverage = {
    totalRequiredRoles: REQUIRED_ROLES.length,
    identifiedRoles,
    missingRoles,
    coveragePercentage: Math.round((identifiedRoles.length / REQUIRED_ROLES.length) * 100),
    verifiedStakeholdersCount: verifiedCount,
    pendingVerificationCount: stakeholders.length - verifiedCount,
    riskLevel: 'Medium',
    summaryText: `${identifiedRoles.length} of ${REQUIRED_ROLES.length} roles mapped. Missing: ${missingRoles.join(', ')}.`,
  };

  const recommendations: CommitteeRecommendation[] = [
    {
      id: `REC-${opportunityId}-01`,
      type: 'Missing Role',
      severity: 'High',
      targetRole: 'Finance',
      title: 'Identify Finance Evaluator',
      rationale: 'Commercial approval requires commercial review from institutional accounts or finance controller.',
      suggestedAction: 'Engage procurement officer to introduce finance lead.',
    },
    {
      id: `REC-${opportunityId}-02`,
      type: 'Missing Role',
      severity: 'Medium',
      targetRole: 'Technical evaluator',
      title: 'Engage Technical Evaluator / Pharmacist',
      rationale: 'Hospital requires chief pharmacist or technical lab reviewer to validate storage and handling SOPs.',
      suggestedAction: 'Schedule technical specification review with pharmacy head.',
    },
  ];

  return {
    opportunityId,
    organizationName: orgName,
    coverage,
    stakeholders,
    relationships,
    recommendations,
    interactions,
    lastUpdated: '2026-11-28 12:00 IST',
  };
}

/**
 * Recomputes committee coverage metrics when stakeholders are added, removed, or updated.
 */
function recalculateCoverage(stakeholders: Stakeholder[]): CommitteeCoverage {
  const identifiedRoles = Array.from(new Set(stakeholders.map((s) => s.role)));
  const missingRoles = REQUIRED_ROLES.filter((r) => !identifiedRoles.includes(r));
  const verifiedCount = stakeholders.filter((s) => s.verificationStatus === 'Verified').length;
  const pendingCount = stakeholders.length - verifiedCount;
  const coveragePercentage = Math.round((identifiedRoles.length / REQUIRED_ROLES.length) * 100);

  let riskLevel: 'Low' | 'Medium' | 'High' | 'Critical' = 'Low';
  if (missingRoles.includes('Decision maker') || missingRoles.includes('Finance')) {
    riskLevel = 'High';
  } else if (missingRoles.length >= 2) {
    riskLevel = 'Medium';
  }

  return {
    totalRequiredRoles: REQUIRED_ROLES.length,
    identifiedRoles,
    missingRoles,
    coveragePercentage,
    verifiedStakeholdersCount: verifiedCount,
    pendingVerificationCount: pendingCount,
    riskLevel,
    summaryText: `${identifiedRoles.length} of ${REQUIRED_ROLES.length} key buying roles covered (${coveragePercentage}%). Missing: ${
      missingRoles.length > 0 ? missingRoles.join(', ') : 'None (Full Committee Coverage)'
    }.`,
  };
}

/**
 * Load Buying Committee Data from LocalStorage or initialize defaults.
 */
function loadCommitteeFromStore(opportunityId: string, orgName: string): BuyingCommitteeData {
  try {
    const raw = localStorage.getItem(`${COMMITTEE_STORAGE_KEY_PREFIX}${opportunityId}`);
    if (raw) {
      return JSON.parse(raw) as BuyingCommitteeData;
    }
  } catch (err) {
    console.warn('Failed to load committee from localStorage', err);
  }

  const initial =
    opportunityId === 'OPP-301'
      ? createDefaultOpp301Committee()
      : createGenericCommittee(opportunityId, orgName);

  saveCommitteeToStore(initial);
  return initial;
}

/**
 * Save Buying Committee Data to LocalStorage.
 */
function saveCommitteeToStore(data: BuyingCommitteeData): void {
  try {
    localStorage.setItem(`${COMMITTEE_STORAGE_KEY_PREFIX}${data.opportunityId}`, JSON.stringify(data));
  } catch (err) {
    console.warn('Failed to persist committee data to localStorage', err);
  }
}

/**
 * Buying Committee API Service
 */
export const buyingCommitteeService = {
  /**
   * Fetches the complete Buying Committee Intelligence package for an opportunity.
   */
  async getOpportunityCommittee(
    opportunityId: string,
    organizationName = 'Institutional Account'
  ): Promise<BuyingCommitteeData> {
    try {
      const response = await apiClient.get<BuyingCommitteeData>(
        `/api/opportunities/${opportunityId}/buying-committee`
      );
      if (response.data) return response.data;
    } catch {
      // Backend not yet available: Fall back gracefully to development mock adapter
    }

    return loadCommitteeFromStore(opportunityId, organizationName);
  },

  /**
   * Adds a new stakeholder to an opportunity's buying committee.
   */
  async addStakeholder(
    opportunityId: string,
    payload: AddStakeholderPayload,
    organizationName = 'Institutional Account'
  ): Promise<Stakeholder> {
    try {
      const response = await apiClient.post<Stakeholder>(
        `/api/opportunities/${opportunityId}/stakeholders`,
        payload
      );
      if (response.data) return response.data;
    } catch {
      // Fall back to local store
    }

    const committee = loadCommitteeFromStore(opportunityId, organizationName);
    const newId = `STK-${Date.now().toString(36).toUpperCase()}`;

    const newStakeholder: Stakeholder = {
      id: newId,
      opportunityId,
      role: payload.role,
      verificationStatus: payload.verificationStatus || 'Pending Verification',
      confirmed: {
        name: payload.name,
        designation: payload.designation,
        organization: payload.organization || organizationName,
        department: payload.department,
        officialEmail: payload.officialEmail,
        contactNumber: payload.contactNumber,
        sourceRegistry: payload.sourceRegistry || 'Direct User Submission / Rep Visit',
        verifiedAt: payload.verificationStatus === 'Verified' ? new Date().toISOString() : undefined,
      },
      inferred: {
        influenceLevel: payload.influenceLevel || 'Medium',
        predictedStance: payload.predictedStance || 'Neutral',
        decisionPowerScore: payload.influenceLevel === 'High' ? 80 : payload.influenceLevel === 'Medium' ? 60 : 40,
        stanceRationale: payload.stanceRationale || 'Newly identified stakeholder in evaluation workflow.',
        keyConcerns: ['Technical fit', 'Commercial terms'],
        buyingPriorities: ['Institutional compliance'],
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    committee.stakeholders.push(newStakeholder);
    committee.coverage = recalculateCoverage(committee.stakeholders);
    committee.lastUpdated = new Date().toISOString();
    saveCommitteeToStore(committee);

    return newStakeholder;
  },

  /**
   * Updates an existing stakeholder's details, role or verification status.
   */
  async updateStakeholder(
    opportunityId: string,
    stakeholderId: string,
    payload: EditStakeholderPayload,
    organizationName = 'Institutional Account'
  ): Promise<Stakeholder> {
    try {
      const response = await apiClient.put<Stakeholder>(
        `/api/opportunities/${opportunityId}/stakeholders/${stakeholderId}`,
        payload
      );
      if (response.data) return response.data;
    } catch {
      // Fallback
    }

    const committee = loadCommitteeFromStore(opportunityId, organizationName);
    const idx = committee.stakeholders.findIndex((s) => s.id === stakeholderId);
    if (idx === -1) throw new Error(`Stakeholder ${stakeholderId} not found`);

    const existing = committee.stakeholders[idx];

    const updated: Stakeholder = {
      ...existing,
      role: payload.role || existing.role,
      verificationStatus: payload.verificationStatus || existing.verificationStatus,
      confirmed: {
        ...existing.confirmed,
        name: payload.name ?? existing.confirmed.name,
        designation: payload.designation ?? existing.confirmed.designation,
        department: payload.department ?? existing.confirmed.department,
        officialEmail: payload.officialEmail ?? existing.confirmed.officialEmail,
        contactNumber: payload.contactNumber ?? existing.confirmed.contactNumber,
      },
      inferred: {
        ...existing.inferred,
        influenceLevel: payload.influenceLevel ?? existing.inferred.influenceLevel,
        predictedStance: payload.predictedStance ?? existing.inferred.predictedStance,
        stanceRationale: payload.stanceRationale ?? existing.inferred.stanceRationale,
      },
      updatedAt: new Date().toISOString(),
    };

    committee.stakeholders[idx] = updated;
    committee.coverage = recalculateCoverage(committee.stakeholders);
    committee.lastUpdated = new Date().toISOString();
    saveCommitteeToStore(committee);

    return updated;
  },

  /**
   * Marks a stakeholder as verified with timestamp and audit metadata.
   */
  async verifyStakeholder(
    opportunityId: string,
    stakeholderId: string,
    verifiedBy = 'Current User',
    organizationName = 'Institutional Account'
  ): Promise<Stakeholder> {
    try {
      const response = await apiClient.post<Stakeholder>(
        `/api/opportunities/${opportunityId}/stakeholders/${stakeholderId}/verify`,
        { verifiedBy }
      );
      if (response.data) return response.data;
    } catch {
      // Fallback
    }

    const committee = loadCommitteeFromStore(opportunityId, organizationName);
    const target = committee.stakeholders.find((s) => s.id === stakeholderId);
    if (!target) throw new Error(`Stakeholder ${stakeholderId} not found`);

    target.verificationStatus = 'Verified';
    target.confirmed.verifiedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
    target.confirmed.verifiedBy = verifiedBy;
    target.updatedAt = new Date().toISOString();

    committee.coverage = recalculateCoverage(committee.stakeholders);
    committee.lastUpdated = new Date().toISOString();
    saveCommitteeToStore(committee);

    return target;
  },

  /**
   * Records a stakeholder touchpoint / interaction.
   */
  async recordInteraction(
    opportunityId: string,
    payload: RecordInteractionPayload,
    recordedBy = 'Assigned Representative',
    organizationName = 'Institutional Account'
  ): Promise<StakeholderInteraction> {
    try {
      const response = await apiClient.post<StakeholderInteraction>(
        `/api/opportunities/${opportunityId}/interactions`,
        payload
      );
      if (response.data) return response.data;
    } catch {
      // Fallback
    }

    const committee = loadCommitteeFromStore(opportunityId, organizationName);
    const stakeholder = committee.stakeholders.find((s) => s.id === payload.stakeholderId);
    const stakeholderName = stakeholder ? stakeholder.confirmed.name : 'Unknown Stakeholder';

    const newInteraction: StakeholderInteraction = {
      id: `INT-${Date.now().toString(36).toUpperCase()}`,
      opportunityId,
      stakeholderId: payload.stakeholderId,
      stakeholderName,
      type: payload.type,
      date: payload.date || new Date().toISOString().slice(0, 10),
      recordedBy,
      notes: payload.notes,
      outcome: payload.outcome,
      nextStep: payload.nextStep,
    };

    committee.interactions.unshift(newInteraction);

    if (stakeholder) {
      stakeholder.lastInteractionDate = newInteraction.date;
      stakeholder.updatedAt = new Date().toISOString();
    }

    committee.lastUpdated = new Date().toISOString();
    saveCommitteeToStore(committee);

    return newInteraction;
  },

  /**
   * Clears local storage mock cache for reset
   */
  resetCommitteeStore(opportunityId: string): void {
    localStorage.removeItem(`${COMMITTEE_STORAGE_KEY_PREFIX}${opportunityId}`);
  },
};
