import { FollowUpTask, Lead, Opportunity, Representative } from '@/types';
import { formatINR } from '@/utils/formatters';
import { tx } from '@/i18n';

const priorityLabel = (p: string) => tx(`status.priority.${p}`, { defaultValue: p });
import { computeOpportunityRiskIntelligence } from './analyticsService';

export const MISSING_RECORD_FACT = 'Information not available in the current records.';

export interface CopilotStructuredCard {
  type:
    | 'lead-summary'
    | 'recommended-action'
    | 'meeting-brief'
    | 'risk-identification'
    | 'follow-up-timeline';
  title: string;
  badge: string;
  items: { label: string; value: string }[];
  citations: string[];
}

export interface CopilotEmailDraft {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  consentCheck: 'Verified' | 'Restricted - Action Gated';
  complianceClean: boolean;
  complianceNote: string;
  supportingFacts: string[];
}

export interface CopilotResponsePayload {
  id: string;
  workflowLabel: string;
  prompt: string;
  narrative: string;
  cards: CopilotStructuredCard[];
  emailDraft?: CopilotEmailDraft;
  referencedIds: string[];
  timestamp: string;
}

/**
 * Multilingual intent matching for the rule-based Copilot.
 * Questions typed in Kannada, Hindi, Tamil, Telugu or Malayalam are mapped to the same
 * English intent tokens the engine already understands. Record values (names, IDs,
 * amounts, dates) are never translated — they are read directly from CRM records.
 */
const INTENT_LEXICON: { token: string; stems: string[] }[] = [
  // risk
  { token: 'risk', stems: ['जोखिम', 'ಅಪಾಯ', 'அபாய', 'ప్రమాద', 'അപകട'] },
  // stalled / inactive
  { token: 'stalled', stems: ['रुके', 'रुका', 'निष्क्रिय', 'ನಿಂತ', 'ನಿಷ್ಕ್ರಿಯ', 'நின்ற', 'செயலற்ற', 'నిలిచి', 'నిష్క్రియ', 'നിലച്ച', 'നിഷ്ക്രിയ'] },
  // representative / capacity / compare
  { token: 'representative', stems: ['प्रतिनिधि', 'ಪ್ರತಿನಿಧಿ', 'பிரதிநிதி', 'ప్రతినిధి', 'പ്രതിനിധി'] },
  { token: 'capacity', stems: ['क्षमता', 'ಸಾಮರ್ಥ್ಯ', 'திறன்', 'సామర్థ్య', 'ശേഷി'] },
  { token: 'compare', stems: ['तुलना', 'ಹೋಲಿಸ', 'ஒப்பிடு', 'పోల్చ', 'താരതമ്യ'] },
  // follow-ups / tasks / overdue / priorities
  { token: 'follow-up', stems: ['फॉलो', 'फ़ॉलो', 'ಫಾಲೋ', 'பின்தொடர்', 'ఫాలో', 'ഫോളോ'] },
  { token: 'task', stems: ['कार्य', 'ಕಾರ್ಯ', 'பணி', 'పని', 'ജോലി'] },
  { token: 'overdue', stems: ['विलंबित', 'ಅವಧಿ ಮೀರಿ', 'காலம் கடந்', 'గడువు మీరి', 'കാലാവധി കഴിഞ്ഞ'] },
  { token: 'priority', stems: ['प्राथमिकता', 'ಆದ್ಯತೆ', 'முன்னுரிமை', 'ప్రాధాన్య', 'മുൻഗണന'] },
  // score / qualification
  { token: 'score', stems: ['स्कोर', 'ಸ್ಕೋರ್', 'மதிப்பெண்', 'స్కోర్', 'സ്കോർ'] },
  { token: 'qualification', stems: ['योग्यता', 'ಅರ್ಹತ', 'தகுதி', 'అర్హత', 'യോഗ്യത'] },
  // meeting brief / draft / email
  { token: 'meeting brief', stems: ['मीटिंग', 'ब्रीफ़', 'ब्रीफ', 'ಸಭೆ', 'சந்திப்பு', 'సమావేశ', 'బ్రీఫ్', 'മീറ്റിംഗ്', 'ബ്രീഫ്'] },
  { token: 'draft email', stems: ['ड्राफ़्ट', 'ड्राफ्ट', 'ईमेल', 'ಕರಡು', 'ಇಮೇಲ್', 'வரைவு', 'மின்னஞ்சல்', 'డ్రాఫ్ట్', 'ఇమెయిల్', 'ഡ്രാഫ്റ്റ്', 'ഇമെയിൽ'] },
  // next-best action
  { token: 'next action', stems: ['अगला', 'अगले', 'ಮುಂದಿನ', 'அடுத்த', 'తదుపరి', 'അടുത്ത'] },
  // entities used by the record search workflow
  { token: 'oncology', stems: ['ऑन्कोलॉजी', 'ಆಂಕಾಲಜಿ', 'புற்றுநோய', 'ఆంకాలజీ', 'ഓങ്കോളജി'] },
  { token: 'bengaluru', stems: ['बेंगलुरु', 'बेंगलूरु', 'ಬೆಂಗಳೂರು', 'பெங்களூரு', 'బెంగళూరు', 'ബെംഗളൂരു'] },
];
const DAY_STEMS = ['दिन', 'ದಿನ', 'நாள', 'நாட்', 'రోజు', 'ദിവസ'];

/** Returns the lower-cased query plus English intent tokens for any native-script keywords found. */
export function normalizeMultilingualQuery(query: string): string {
  const q = query.toLowerCase();
  const tokens = INTENT_LEXICON.filter((e) => e.stems.some((stem) => q.includes(stem))).map((e) => e.token);
  if (/14/.test(q) && DAY_STEMS.some((d) => q.includes(d))) tokens.push('14 days');
  return tokens.length ? `${q} ${tokens.join(' ')}` : q;
}

/**
 * Phase 10 — PharmaLead AI Record-Grounded Copilot Engine (All 10 Workflows)
 * Strictly grounded in current CRM records (Leads, Opportunities, Representatives, Tasks).
 * Never hallucinates interactions, procurement dates, clinical claims, or commitments.
 * Explicitly returns "Information not available in the current records." when facts are absent.
 */
export function runGroundedCopilotQuery(
  query: string,
  selectedLead: Lead | undefined,
  allLeads: Lead[],
  opportunities: Opportunity[],
  representatives: Representative[],
  tasks: FollowUpTask[] = []
): CopilotResponsePayload {
  const q = normalizeMultilingualQuery(query);
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const targetLead =
    q.includes('abc')
      ? allLeads.find((l) => l.id === 'LEAD-1001') || selectedLead || allLeads[0]
      : q.includes('vidhana')
      ? allLeads.find((l) => l.id === 'LEAD-1002') || selectedLead || allLeads[0]
      : q.includes('sahyadri')
      ? allLeads.find((l) => l.id === 'LEAD-1007') || selectedLead || allLeads[0]
      : selectedLead || allLeads[0];

  const linkedOpp = targetLead
    ? opportunities.find((o) => o.leadId === targetLead.id)
    : undefined;

  // Guard against unrecorded clinical/pricing/outcome questions (Workflow 10 anti-hallucination)
  if (
    q.includes('clinical trial phase') ||
    q.includes('patient survival') ||
    q.includes('signed contract discount') ||
    q.includes('competitor quote')
  ) {
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'Record Q&A — Grounding Check',
      prompt: query,
      narrative: `${MISSING_RECORD_FACT} PharmaLead AI Copilot only reports verified B2B commercial fields stored in CRM records (${targetLead?.id || 'global'}).`,
      referencedIds: targetLead ? [targetLead.id] : [],
      timestamp: now,
      cards: [
        {
          type: 'lead-summary',
          title: 'Record Grounding Verification',
          badge: 'Not in records',
          items: [
            { label: 'Requested Fact', value: MISSING_RECORD_FACT },
            {
              label: 'Available Context',
              value: targetLead
                ? `${targetLead.organizationName} (${targetLead.id}) — ${targetLead.productInterest}`
                : MISSING_RECORD_FACT,
            },
          ],
          citations: targetLead ? [targetLead.id] : [],
        },
      ],
    };
  }

  // Workflow 4 & 9: Identify inactive/stalled opportunities & Explain opportunity risks
  if (q.includes('14 days') || q.includes('stalled') || q.includes('inactive') || q.includes('risk')) {
    const assessments = computeOpportunityRiskIntelligence(opportunities, allLeads, tasks);
    const flagged = q.includes('risk')
      ? assessments
      : assessments.filter((a) => a.riskLevel === 'High' || a.riskLevel === 'Medium');
    const displayList = flagged.length > 0 ? flagged : assessments;

    return {
      id: `COP-${Date.now()}`,
      workflowLabel: q.includes('risk')
        ? 'Opportunity Risk Explanation'
        : 'Inactive & Stalled Opportunities',
      prompt: query,
      narrative:
        displayList.length > 0
          ? `Evaluated ${displayList.length} open opportunity record(s) using rule-based slippage & concentration checks.`
          : MISSING_RECORD_FACT,
      referencedIds: displayList.map((d) => d.opportunityId),
      timestamp: now,
      cards: displayList.slice(0, 3).map((d) => ({
        type: 'risk-identification',
        title: `${d.organizationName} (${d.opportunityId})`,
        badge: `${d.riskLevel} Risk · ${d.stage}`,
        items: [
          { label: 'Illustrative Value', value: `${formatINR(d.valueLakhs)} (${d.concentrationPct}% of pipeline)` },
          { label: 'Supporting Signals', value: d.supportingSignals.join(' • ') },
          { label: 'Data Freshness', value: d.dataFreshness || MISSING_RECORD_FACT },
          { label: 'Recommended Action', value: d.recommendedAction },
        ],
        citations: [d.opportunityId, d.leadId],
      })),
    };
  }

  // Workflow 6: Compare sales representatives
  if (q.includes('compare') || q.includes('capacity') || q.includes('representative')) {
    const sorted = [...representatives].sort(
      (a, b) => b.maxCapacity - b.activeLeads - (a.maxCapacity - a.activeLeads)
    );
    const top = sorted.slice(0, 3);
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'Representative Comparison',
      prompt: query,
      narrative:
        top.length > 0
          ? `Compared ${top.length} active field representatives across spare capacity, primary specialty, territory coverage, and historical conversion rate.`
          : MISSING_RECORD_FACT,
      referencedIds: top.map((r) => r.id),
      timestamp: now,
      cards: [
        {
          type: 'recommended-action',
          title: 'Sales Representative Capacity & Specialty Comparison',
          badge: 'CRM roster',
          items: top.map((r) => ({
            label: `${r.name} (${r.id} · ${r.city} · ${r.primarySpecialty})`,
            value: `${r.activeLeads}/${r.maxCapacity} active (${r.maxCapacity - r.activeLeads} free) · ${r.conversionRatePct}% conv. · ${r.availability}`,
          })),
          citations: top.map((r) => r.id),
        },
      ],
    };
  }

  // Workflow 7: Identify follow-up priorities
  if (
    (q.includes('follow-up') || q.includes('priorit') || q.includes('overdue') || q.includes('task')) &&
    !q.includes('draft') &&
    !q.includes('email') &&
    // "high-priority oncology leads in Bengaluru" is a record search, not a follow-up query
    !(q.includes('oncology') && (q.includes('bengaluru') || q.includes('bangalore')))
  ) {
    const openTasks = tasks
      .filter((t) => t.status !== 'Completed')
      .sort((a, b) => (a.status === 'Overdue' ? -1 : b.status === 'Overdue' ? 1 : 0))
      .slice(0, 3);
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'Follow-Up Priorities',
      prompt: query,
      narrative:
        openTasks.length > 0
          ? `Identified ${openTasks.length} prioritized follow-up task(s) from the active CRM schedule.`
          : MISSING_RECORD_FACT,
      referencedIds: openTasks.map((t) => t.id),
      timestamp: now,
      cards: [
        {
          type: 'follow-up-timeline',
          title: 'Prioritized Commercial Follow-Ups',
          badge: `${openTasks.length} Open`,
          items:
            openTasks.length > 0
              ? openTasks.map((t) => ({
                  label: `${t.organizationName} — ${t.title}`,
                  value: `${t.status} · Due ${t.dueDate} · Owner: ${t.assignedRepName}`,
                }))
              : [{ label: 'Follow-Up Queue', value: MISSING_RECORD_FACT }],
          citations: openTasks.map((t) => t.id),
        },
      ],
    };
  }

  if (!targetLead) {
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'Record Q&A',
      prompt: query,
      narrative: MISSING_RECORD_FACT,
      referencedIds: [],
      timestamp: now,
      cards: [],
    };
  }

  // Workflow 5: Explain a lead qualification score
  if (q.includes('score') || q.includes('qualif') || q.includes('factor')) {
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'Qualification Score Explanation',
      prompt: query,
      narrative: `${targetLead.organizationName} (${targetLead.id}) holds a rule-based qualification score of ${targetLead.qualificationScore}/100 (${priorityLabel(targetLead.priority)} priority) with ${targetLead.scoreDetails.dataCompleteness}% data confidence. Note: This measures commercial fit & readiness, not ML conversion probability.`,
      referencedIds: [targetLead.id],
      timestamp: now,
      cards: [
        {
          type: 'lead-summary',
          title: `Factor Breakdown — ${targetLead.organizationName}`,
          badge: `${targetLead.qualificationScore}/100 · Conf ${targetLead.scoreDetails.dataCompleteness}%`,
          items: [
            ...targetLead.scoreDetails.factors.map((f) => ({
              label: `${f.category} (${f.weightPct}% wt)`,
              value: `${f.score}/${f.maxScore} pts — ${f.rawInputValue}`,
            })),
            {
              label: 'Missing Information',
              value: targetLead.scoreDetails.missingInformation[0] || MISSING_RECORD_FACT,
            },
          ],
          citations: [targetLead.id],
        },
      ],
    };
  }

  // Workflow 2 & 8: Prepare a meeting brief & Draft professional follow-up communication
  if (q.includes('brief') || q.includes('meeting') || q.includes('draft') || q.includes('email')) {
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: q.includes('draft') || q.includes('email') ? 'Compliant Follow-Up Draft' : 'Pre-Call Meeting Brief',
      prompt: query,
      narrative: `Prepared a grounded pre-call meeting brief and editable consent-checked communication draft for ${targetLead.organizationName} (${targetLead.id}).`,
      referencedIds: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
      timestamp: now,
      cards: [
        {
          type: 'meeting-brief',
          title: `Meeting Brief — ${targetLead.organizationName}`,
          badge: `${targetLead.city} • ${targetLead.therapeuticArea}`,
          items: [
            { label: 'Stakeholder', value: `${targetLead.contactName}, ${targetLead.contactTitle}` },
            {
              label: 'Department & Scale',
              value: `${targetLead.department} (${targetLead.bedCapacityOrScale || MISSING_RECORD_FACT})`,
            },
            { label: 'Evaluated Solution', value: targetLead.productInterest || MISSING_RECORD_FACT },
            { label: 'Procurement Window', value: targetLead.procurementCycle || MISSING_RECORD_FACT },
            {
              label: 'Linked Opportunity',
              value: linkedOpp ? `${linkedOpp.stage} (${linkedOpp.id})` : MISSING_RECORD_FACT,
            },
            {
              label: 'Information Gap to Clarify',
              value: targetLead.scoreDetails.missingInformation[0] || MISSING_RECORD_FACT,
            },
          ],
          citations: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
        },
      ],
      emailDraft: generateGroundedEmailDraft(targetLead),
    };
  }

  // Workflow 10: Regional / therapeutic search Q&A (e.g., Oncology leads in Bengaluru)
  if (q.includes('oncology') && (q.includes('bengaluru') || q.includes('bangalore'))) {
    const matches = allLeads.filter(
      (l) =>
        l.therapeuticArea === 'Oncology' &&
        l.city.toLowerCase() === 'bengaluru' &&
        l.status !== 'Duplicate Review'
    );
    return {
      id: `COP-${Date.now()}`,
      workflowLabel: 'CRM Record Search',
      prompt: query,
      narrative:
        matches.length > 0
          ? `Found ${matches.length} active Oncology lead(s) in Bengaluru from current CRM records.`
          : MISSING_RECORD_FACT,
      referencedIds: matches.map((m) => m.id),
      timestamp: now,
      cards: matches.slice(0, 3).map((m) => ({
        type: 'lead-summary',
        title: `${m.organizationName} (${m.id})`,
        badge: `Score ${m.qualificationScore}/100 • ${priorityLabel(m.priority)}`,
        items: [
          { label: 'Primary Contact', value: `${m.contactName} (${m.contactTitle})` },
          { label: 'Product Interest', value: m.productInterest || MISSING_RECORD_FACT },
          { label: 'Illustrative Potential', value: formatINR(m.estimatedPotentialINR) },
          {
            label: 'Assignment Status',
            value: m.assignedRepName ? `Assigned to ${m.assignedRepName}` : 'Unassigned — Ready in Assignment Center',
          },
        ],
        citations: [m.id, m.organizationId],
      })),
    };
  }

  // Workflow 1 & 3: Summarize hospital/organization & Recommend Next-Best Action
  return {
    id: `COP-${Date.now()}`,
    workflowLabel: q.includes('next') || q.includes('action') ? 'Next-Best Action' : 'Hospital & Account Summary',
    prompt: query,
    narrative: `Grounded record summary and Next-Best-Action recommendation for ${targetLead.organizationName} (${targetLead.id}).`,
    referencedIds: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
    timestamp: now,
    cards: [
      {
        type: 'lead-summary',
        title: `${targetLead.organizationName} — Record Intelligence`,
        badge: `Score ${targetLead.qualificationScore}/100 (${priorityLabel(targetLead.priority)})`,
        items: [
          { label: 'Contact & Role', value: `${targetLead.contactName} — ${targetLead.contactTitle}` },
          {
            label: 'Entity & Scale',
            value: `${targetLead.entityType} • ${targetLead.bedCapacityOrScale || MISSING_RECORD_FACT}`,
          },
          { label: 'Product Interest', value: targetLead.productInterest || MISSING_RECORD_FACT },
          { label: 'Procurement Cycle', value: targetLead.procurementCycle || MISSING_RECORD_FACT },
          { label: 'Recorded Notes', value: targetLead.notes || MISSING_RECORD_FACT },
        ],
        citations: [targetLead.id],
      },
      {
        type: 'recommended-action',
        title: 'Recommended Next-Best Action',
        badge: targetLead.assignedRepName ? `Owner: ${targetLead.assignedRepName}` : 'Action: Assign Rep',
        items: [
          {
            label: 'Primary Action',
            value: linkedOpp
              ? linkedOpp.nextActionSummary
              : targetLead.assignedRepId
              ? `Schedule technical qualification call with ${targetLead.contactName}.`
              : 'Approve eligible specialist in Assignment Center.',
          },
          {
            label: 'Missing Field to Capture',
            value: targetLead.scoreDetails.missingInformation[0] || MISSING_RECORD_FACT,
          },
          {
            label: 'Consent Gate',
            value: `${targetLead.consentStatus} (${targetLead.contactEmail})`,
          },
        ],
        citations: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
      },
    ],
    emailDraft: generateGroundedEmailDraft(targetLead),
  };
}

export function generateGroundedEmailDraft(lead: Lead): CopilotEmailDraft {
  const consentAllowed = lead.consentStatus === 'Granted';
  return {
    recipientName: lead.contactName,
    recipientEmail: lead.contactEmail,
    subject: `Technical Follow-Up: ${lead.productInterest} — ${lead.organizationName}`,
    body: `Dear ${lead.contactName},\n\nThank you for your inquiry regarding ${lead.productInterest} for the ${lead.department} team at ${lead.organizationName} (${lead.city}).\n\nBased on your ${lead.leadSource.toLowerCase()}, we have prepared the regulatory product specifications and standard institutional implementation documentation relevant to a ${lead.entityType.toLowerCase()} setting.\n\nPlease let us know a convenient slot this week to review technical compatibility and your ${lead.procurementCycle || 'upcoming evaluation'} timeline.\n\nWarm regards,\n${lead.assignedRepName || 'PharmaLead Commercial Specialist'}\nPharmaLead Life Sciences (Editable Draft — Human Approval Required)`,
    consentCheck: consentAllowed ? 'Verified' : 'Restricted - Action Gated',
    complianceClean: consentAllowed,
    complianceNote: consentAllowed
      ? 'On-label institutional wording verified. Consent status is Granted. Draft remains editable before approval.'
      : `Consent status is "${lead.consentStatus}". Outbound promotional approval is gated until consent verification is completed in Compliance Center.`,
    supportingFacts: [
      `Lead ID: ${lead.id} (${lead.city})`,
      `Product: ${lead.productInterest}`,
      `Consent Status: ${lead.consentStatus}`,
    ],
  };
}

export function scanDraftForComplianceIssues(
  body: string,
  consentStatus: string
): {
  passed: boolean;
  flaggedPhrase?: string;
  reason?: string;
} {
  const lower = body.toLowerCase();
  const forbiddenTerms = [
    '100% guarantee',
    'guarantees 100%',
    'eliminates all false',
    'cure',
    'superiority over all',
    'off-invoice rebate',
  ];
  for (const term of forbiddenTerms) {
    if (lower.includes(term)) {
      return {
        passed: false,
        flaggedPhrase: term,
        reason: `Contains unapproved promotional/inducement phrase "${term}". Must be remediated in Compliance Center.`,
      };
    }
  }
  if (consentStatus !== 'Granted') {
    return {
      passed: false,
      flaggedPhrase: `Consent: ${consentStatus}`,
      reason: `Outbound promotional outreach is restricted until contact consent is Granted.`,
    };
  }
  return { passed: true };
}

/* ---------- Live FastAPI Copilot, Inquiry NLP & Sales Dossier APIs ---------- */

import type { ApiEnvelope, InquiryAnalysisResult, SalesDossierResult } from '@/types/api';
import { apiClient } from './apiClient';

export async function queryGroundedCopilotApi(params: {
  query: string;
  lead_id?: string;
  opportunity_id?: string;
}): Promise<{
  workflow: string;
  narrative: string;
  cards: CopilotStructuredCard[];
  email_draft?: {
    recipient_name: string;
    recipient_email: string;
    subject: string;
    body: string;
    consent_verified: boolean;
    compliance_note: string;
  } | null;
  referenced_ids: string[];
  timestamp: string;
  grounding_notice: string;
}> {
  const res = await apiClient.post<ApiEnvelope<any>>('/copilot/query', params);
  return res.data.data;
}

export async function analyzeCustomerInquiryApi(
  rawText: string,
  inquiryId?: string
): Promise<InquiryAnalysisResult> {
  const res = await apiClient.post<ApiEnvelope<InquiryAnalysisResult>>('/copilot/analyze-inquiry', {
    raw_text: rawText,
    inquiry_id: inquiryId,
  });
  return res.data.data;
}

export async function generateSalesDossierApi(
  leadId: string,
  draftType = 'meeting_confirmation',
  question?: string
): Promise<SalesDossierResult> {
  const res = await apiClient.post<ApiEnvelope<SalesDossierResult>>(
    `/copilot/sales-dossier/${leadId}`,
    { draft_type: draftType, question }
  );
  return res.data.data;
}
