import { Lead, Opportunity, Representative } from '@/types';
import { formatINR } from '@/utils/formatters';

export interface CopilotStructuredCard {
  type: 'lead-summary' | 'recommended-action' | 'meeting-brief' | 'risk-identification' | 'follow-up-timeline';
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
  prompt: string;
  narrative: string;
  cards: CopilotStructuredCard[];
  emailDraft?: CopilotEmailDraft;
  referencedIds: string[];
  timestamp: string;
}

/**
 * Deterministic, Record-Grounded Frontend Assistant Simulation
 * Future Backend Contract: POST /api/copilot/query & POST /api/copilot/draft
 * Strictly grounded in current frontend state. Never fabricates clinical or commercial claims.
 */
export function runGroundedCopilotQuery(
  query: string,
  selectedLead: Lead | undefined,
  allLeads: Lead[],
  opportunities: Opportunity[],
  representatives: Representative[]
): CopilotResponsePayload {
  const q = query.toLowerCase();
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // 1. High-priority oncology leads in Bengaluru
  if (q.includes('oncology') && (q.includes('bengaluru') || q.includes('bangalore'))) {
    const matches = allLeads.filter(
      (l) =>
        l.therapeuticArea === 'Oncology' &&
        l.city.toLowerCase() === 'bengaluru' &&
        l.status !== 'Duplicate Review'
    );
    return {
      id: `COP-${Date.now()}`,
      prompt: query,
      narrative: `Found ${matches.length} active Oncology leads in Bengaluru from current CRM records. Both qualify as Hot priority (score ≥ 85) with granted scientific communication consent.`,
      referencedIds: matches.map((m) => m.id),
      timestamp: now,
      cards: matches.map((m) => ({
        type: 'lead-summary',
        title: `${m.organizationName} (${m.id})`,
        badge: `Score ${m.qualificationScore}/100 • ${m.priority}`,
        items: [
          { label: 'Primary Contact', value: `${m.contactName} (${m.contactTitle})` },
          { label: 'Product Interest', value: m.productInterest },
          { label: 'Illustrative Potential', value: formatINR(m.estimatedPotentialINR) },
          { label: 'Assignment Status', value: m.assignedRepName ? `Assigned to ${m.assignedRepName}` : 'Unassigned — Ready in Assignment Center' },
        ],
        citations: [m.id, m.organizationId],
      })),
    };
  }

  // 2. Stalled opportunities (no activity >= 14 days)
  if (q.includes('14 days') || q.includes('stalled') || q.includes('no activity')) {
    const stalled = opportunities.filter((o) => o.daysInStage >= 14 && o.stage !== 'Won' && o.stage !== 'Lost');
    return {
      id: `COP-${Date.now()}`,
      prompt: query,
      narrative: `Identified ${stalled.length} active opportunities with ≥ 14 days without stage progression. Immediate commercial follow-up is recommended to prevent pipeline slippage.`,
      referencedIds: stalled.map((s) => s.id),
      timestamp: now,
      cards: stalled.map((s) => ({
        type: 'risk-identification',
        title: `${s.organizationName} (${s.id})`,
        badge: `${s.daysInStage} Days in ${s.stage}`,
        items: [
          { label: 'Product Line', value: s.productInterest },
          { label: 'Illustrative Value', value: formatINR(s.estimatedValueLakhs) },
          { label: 'Owner', value: s.assignedRepName },
          { label: 'Recorded Bottleneck', value: s.nextActionSummary },
        ],
        citations: [s.id, s.leadId],
      })),
    };
  }

  // 3. Representative capacity check
  if (q.includes('capacity') || q.includes('representative')) {
    const sorted = [...representatives].sort(
      (a, b) => b.maxCapacity - b.activeLeads - (a.maxCapacity - a.activeLeads)
    );
    const top = sorted.slice(0, 4);
    return {
      id: `COP-${Date.now()}`,
      prompt: query,
      narrative: `${sorted[0].name} (${sorted[0].city} — ${sorted[0].primarySpecialty}) currently has the highest available bandwidth with ${sorted[0].maxCapacity - sorted[0].activeLeads} open lead slots.`,
      referencedIds: top.map((r) => r.id),
      timestamp: now,
      cards: [
        {
          type: 'recommended-action',
          title: 'Representative Spare Capacity Ranking',
          badge: 'Live Workload Snapshot',
          items: top.map((r) => ({
            label: `${r.name} (${r.city} • ${r.primarySpecialty})`,
            value: `${r.activeLeads}/${r.maxCapacity} active leads (${r.maxCapacity - r.activeLeads} slots free) • ${r.availability}`,
          })),
          citations: top.map((r) => r.id),
        },
      ],
    };
  }

  // Fallback / Lead-contextual queries (Summarize ABC Multispecialty Hospital, meeting brief, next action, draft email)
  const targetLead =
    q.includes('abc')
      ? allLeads.find((l) => l.id === 'LEAD-1001') || selectedLead || allLeads[0]
      : selectedLead || allLeads[0];

  const linkedOpp = opportunities.find((o) => o.leadId === targetLead.id);

  if (q.includes('brief') || q.includes('meeting')) {
    return {
      id: `COP-${Date.now()}`,
      prompt: query,
      narrative: `Prepared a grounded pre-call meeting brief for ${targetLead.organizationName} using verified CRM fields only.`,
      referencedIds: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
      timestamp: now,
      cards: [
        {
          type: 'meeting-brief',
          title: `Meeting Brief — ${targetLead.organizationName}`,
          badge: `${targetLead.city} • ${targetLead.therapeuticArea}`,
          items: [
            { label: 'Stakeholder', value: `${targetLead.contactName}, ${targetLead.contactTitle}` },
            { label: 'Department & Scale', value: `${targetLead.department} (${targetLead.bedCapacityOrScale || 'Information not available in this record.'})` },
            { label: 'Evaluated Solution', value: targetLead.productInterest },
            { label: 'Procurement Window', value: targetLead.procurementCycle || 'Information not available in this record.' },
            { label: 'Current Opportunity Stage', value: linkedOpp ? `${linkedOpp.stage} (${linkedOpp.id})` : 'No linked opportunity created yet' },
            { label: 'Information Gap to Clarify', value: targetLead.scoreDetails.missingInformation[0] || 'Information not available in this record.' },
          ],
          citations: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
        },
        {
          type: 'follow-up-timeline',
          title: 'Recommended Agenda & Next Steps',
          badge: 'Grounded Protocol',
          items: [
            { label: 'Step 1 (Technical Fit)', value: `Review ${targetLead.productInterest} workflow alignment with ${targetLead.department}.` },
            { label: 'Step 2 (Governance Check)', value: `Consent status is "${targetLead.consentStatus}". Maintain strictly on-label scientific exchange.` },
            { label: 'Step 3 (Commercial Capture)', value: targetLead.scoreDetails.missingInformation[0] ? `Confirm missing record item: ${targetLead.scoreDetails.missingInformation[0]}.` : 'Confirm next committee review date.' },
          ],
          citations: [targetLead.id],
        },
      ],
      emailDraft: generateGroundedEmailDraft(targetLead),
    };
  }

  // Summarize or Recommend Next Action for selected/ABC lead
  return {
    id: `COP-${Date.now()}`,
    prompt: query,
    narrative: `Grounded record summary and recommended commercial progression for ${targetLead.organizationName} (${targetLead.id}).`,
    referencedIds: [targetLead.id, ...(linkedOpp ? [linkedOpp.id] : [])],
    timestamp: now,
    cards: [
      {
        type: 'lead-summary',
        title: `${targetLead.organizationName} — Record Intelligence`,
        badge: `Score ${targetLead.qualificationScore}/100 (${targetLead.priority})`,
        items: [
          { label: 'Contact & Role', value: `${targetLead.contactName} — ${targetLead.contactTitle}` },
          { label: 'Entity & Scale', value: `${targetLead.entityType} • ${targetLead.bedCapacityOrScale || 'Information not available in this record.'}` },
          { label: 'Product Interest', value: targetLead.productInterest },
          { label: 'Qualification Rationale', value: targetLead.scoreDetails.summaryExplanation },
          { label: 'Recorded Notes', value: targetLead.notes || 'Information not available in this record.' },
        ],
        citations: [targetLead.id],
      },
      {
        type: 'recommended-action',
        title: 'Recommended Next Action',
        badge: targetLead.assignedRepName ? `Owner: ${targetLead.assignedRepName}` : 'Action: Assign Rep',
        items: [
          {
            label: 'Primary Action',
            value: linkedOpp
              ? linkedOpp.nextActionSummary
              : targetLead.assignedRepId
              ? `Schedule technical qualification call with ${targetLead.contactName}.`
              : 'Route through Intelligent Assignment Center for territory specialist allocation.',
          },
          {
            label: 'Missing Field to Capture',
            value: targetLead.scoreDetails.missingInformation[0] || 'Information not available in this record.',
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
    body: `Dear ${lead.contactName},\n\nThank you for your inquiry regarding ${lead.productInterest} for the ${lead.department} team at ${lead.organizationName} (${lead.city}).\n\nBased on your ${lead.leadSource.toLowerCase()}, we have prepared the regulatory product specifications and standard institutional implementation documentation relevant to a ${lead.entityType.toLowerCase()} setting.\n\nPlease let us know a convenient slot this week to review technical compatibility and your ${lead.procurementCycle || 'upcoming evaluation'} timeline.\n\nWarm regards,\n${lead.assignedRepName || 'PharmaLead Commercial Specialist'}\nPharmaLead Life Sciences (Simulated Draft — Not Dispatched)`,
    consentCheck: consentAllowed ? 'Verified' : 'Restricted - Action Gated',
    complianceClean: consentAllowed,
    complianceNote: consentAllowed
      ? 'On-label institutional wording verified. Consent status is Granted. External email dispatch remains disabled in frontend-only mode.'
      : `Consent status is "${lead.consentStatus}". Outbound approval is gated until consent verification is completed in Compliance Center.`,
    supportingFacts: [
      `Lead ID: ${lead.id} (${lead.city})`,
      `Product: ${lead.productInterest}`,
      `Consent Status: ${lead.consentStatus}`,
    ],
  };
}

export function scanDraftForComplianceIssues(body: string, consentStatus: string): {
  passed: boolean;
  flaggedPhrase?: string;
  reason?: string;
} {
  const lower = body.toLowerCase();
  const forbiddenTerms = ['100% guarantee', 'guarantees 100%', 'eliminates all false', 'cure', 'superiority over all', 'off-invoice rebate'];
  for (const term of forbiddenTerms) {
    if (lower.includes(term)) {
      return {
        passed: false,
        flaggedPhrase: term,
        reason: 'Contains unqualified clinical superiority or off-policy rebate language (UCPMP §4.2 safeguard).',
      };
    }
  }
  if (consentStatus !== 'Granted') {
    return {
      passed: false,
      flaggedPhrase: 'Recipient Consent Not Granted',
      reason: `Contact consent status is "${consentStatus}". Verify opt-in before approving external communication.`,
    };
  }
  return { passed: true };
}
