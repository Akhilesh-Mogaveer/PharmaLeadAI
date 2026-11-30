# PharmaLead AI — Cross-Team Integration Guide

## Base URL & Authentication

- **Local Development URL**: `http://localhost:8000`
- **Swagger / OpenAPI**: `http://localhost:8000/docs` and `http://localhost:8000/openapi.json`
- **Auth Header**: `Authorization: Bearer <access_token>`
- **Request Correlation**: Optional `X-Request-ID` header echoed in responses and persisted in `audit_logs`.

---

## Member 1 — Frontend (`frontend/`)

1. Authenticate via `POST /api/v1/auth/login` and attach `Authorization: Bearer <access_token>` to service calls in `frontend/src/services/`.
2. Replace mock calls in `frontend/src/services/apiContracts.ts` with `/api/v1/leads`, `/api/v1/organizations`, `/api/v1/contacts`, `/api/v1/assignments/recommend`, `/api/v1/opportunities`, `/api/v1/tasks`, `/api/v1/notifications`, and `/api/v1/analytics/overview`.
3. Every response unwraps `.data` and pagination metadata in `.meta`.

---

## Member 3 — AI / ML Extraction, Scoring & Recommendations

1. **Document Ingestion & Provenance**:
   - Upload raw PDF/CSV/image via `POST /api/v1/imports/upload` -> returns `document.id`.
   - Submit extracted candidate fields + per-field confidence via `POST /api/v1/leads/submissions` with `provenance_entries`. Human reviewers approve via `POST /api/v1/leads/submissions/{id}/approve`.
2. **Explainable Qualification Scoring**:
   - Push model or rule scores to `POST /api/v1/leads/{lead_id}/qualification` with `total_score`, `components`, `scoring_version`, `explanation`, `data_completeness`, and `source_service="member3_qualifier_v1"`. Historical scores are preserved in `qualification_scores`.
3. **Propensity & Risk Flags**:
   - Store opportunity predictions via `POST /api/v1/predictions/results` (`is_demonstration=false` only when produced by an actual trained model) and risk alerts via `POST /api/v1/predictions/risk-flags`.

---

## Member 4 — Copilot, Compliance & Scenario Modules

1. **Compliance Gate**: Submit generated email drafts to `POST /api/v1/compliance/approved-content`. Managers review/approve via `PATCH /api/v1/compliance/approved-content/{id}/review`.
2. **Meeting Briefs & Touchpoints**: Log summaries via `POST /api/v1/activities`.
3. **Scenario Runs**: Persist territory/capacity simulations via `POST /api/v1/integrations/scenarios`.
