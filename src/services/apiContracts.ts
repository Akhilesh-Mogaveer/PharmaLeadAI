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
    duplicates: (id: string) => `GET /api/leads/${id}/duplicates`,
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
  },
  copilot: {
    query: 'POST /api/copilot/query',
    draft: 'POST /api/copilot/draft',
  },
  analytics: {
    overview: 'GET /api/analytics/overview',
  },
  compliance: {
    auditLogs: 'GET /api/compliance/audit-logs',
  },
} as const;
