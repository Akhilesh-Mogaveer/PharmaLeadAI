/**
 * API-Ready Frontend Contract Registry
 * Documents exact REST endpoints so a FastAPI + PostgreSQL backend can be wired
 * directly into these typed methods without refactoring UI components.
 */
export const API_ENDPOINTS = {
  leads: {
    list: 'GET /api/leads',
    create: 'POST /api/leads',
    detail: (id: string) => `GET /api/leads/${id}`,
    update: (id: string) => `PUT /api/leads/${id}`,
    importBulk: 'POST /api/leads/import',
    explainScore: (id: string) => `GET /api/leads/${id}/score`,
    evidenceGraph: (id: string) => `GET /api/leads/${id}/evidence-graph`,
    intentRadar: (id: string) => `GET /api/leads/${id}/intent-radar`,
    duplicates: (id: string) => `GET /api/leads/${id}/duplicates`,
  },
  intentRadar: {
    signals: 'GET /api/intent-radar/signals',
    analytics: 'GET /api/intent-radar/analytics',
    verify: (id: string) => `POST /api/intent-radar/signals/${id}/verify`,
    linkLead: (id: string) => `POST /api/intent-radar/signals/${id}/link-lead`,
    convertOpportunity: (id: string) => `POST /api/intent-radar/signals/${id}/convert-opportunity`,
    dismiss: (id: string) => `POST /api/intent-radar/signals/${id}/dismiss`,
  },
  assignments: {
    recommend: 'POST /api/assignments/recommend',
    approve: (id: string) => `POST /api/assignments/${id}/approve`,
  },
  network: {
    representatives: 'GET /api/representatives',
    territories: 'GET /api/territories',
  },
  opportunities: {
    list: 'GET /api/opportunities',
    create: 'POST /api/opportunities',
    buyingCommittee: (id: string) => `GET /api/opportunities/${id}/buying-committee`,
    addStakeholder: (id: string) => `POST /api/opportunities/${id}/stakeholders`,
    updateStakeholder: (id: string, sId: string) => `PUT /api/opportunities/${id}/stakeholders/${sId}`,
    verifyStakeholder: (id: string, sId: string) => `POST /api/opportunities/${id}/stakeholders/${sId}/verify`,
    recordInteraction: (id: string) => `POST /api/opportunities/${id}/interactions`,
  },
  copilot: {
    query: 'POST /api/copilot/query',
    draft: 'POST /api/copilot/draft',
    complianceScan: 'POST /api/compliance/scan-draft',
  },
  analytics: {
    overview: 'GET /api/analytics/overview',
  },
  compliance: {
    auditLogs: 'GET /api/compliance/audit-logs',
    scanDraft: 'POST /api/compliance/scan-draft',
    drafts: 'GET /api/compliance/drafts',
    saveDraft: 'POST /api/compliance/drafts/save',
    submitDraft: (id: string) => `POST /api/compliance/drafts/${id}/submit`,
    approveDraft: (id: string) => `POST /api/compliance/drafts/${id}/approve`,
  },
} as const;
