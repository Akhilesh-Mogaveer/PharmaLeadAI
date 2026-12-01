# PharmaLead AI — API Contract & Endpoint Integration Plan

**Status:** Implemented & Verified (Phase 1)  
**Author:** Principal Software Architect, Senior Python Backend Engineer & API Integration Specialist  
**Date:** 2026-12-01  
**Target Platform:** PharmaLead AI — B2B Pharmaceutical Sales & Compliance Intelligence Platform  

---

## 1. API Architecture & Standards

### 1.1 Route Prefix Unification
The FastAPI application mounts the consolidated router across two prefixes in `backend/app/main.py`:
- Primary REST Prefix: `/api/v1` (FastAPI standard)
- Frontend Compatibility Prefix: `/api` (matching `frontend/src/services/apiContracts.ts`)

Every endpoint is accessible under both paths without code duplication or conflicting route handlers.

### 1.2 Standard Response Envelope
All API endpoints return JSON payloads conforming to the enterprise envelope specification:

```typescript
// Successful Response Envelope
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": { ... },
  "meta": {
    "total_count": 120,
    "page": 1,
    "page_size": 20,
    "correlation_id": "req-98f2b3-a12"
  }
}

// Error Response Envelope (HTTP 4xx / 5xx)
{
  "success": false,
  "message": "Human-readable error explanation.",
  "error": {
    "code": "VALIDATION_ERROR" | "NOT_FOUND" | "UNAUTHORIZED" | "FORBIDDEN" | "BUSINESS_RULE_VIOLATION",
    "details": [
      { "field": "email", "issue": "Invalid institutional email domain." }
    ]
  },
  "meta": {
    "correlation_id": "req-98f2b3-a12",
    "timestamp": "2026-12-01T02:00:00Z"
  }
}
```

### 1.3 Authentication & Role-Based Access Control (RBAC)
- **Token Format:** Bearer JWT in `Authorization` header (`Authorization: Bearer <jwt_token>`).
- **Demo Session Provider:** `POST /api/v1/demo/session` creates an authenticated session token for the specified user role.
- **Roles:**
  - `Administrator`: Full access to all endpoints, configuration, and audit logs.
  - `Sales Manager`: Approval of assignments, territory quotas, lead distribution, and team analytics.
  - `Sales Representative`: Access restricted to assigned leads, opportunities, tasks, and logging.
  - `Business Development Manager`: Institutional partner onboarding, tender reviews, and pipeline forecasts.

---

## 2. Comprehensive Endpoint Inventory

### 2.1 Lead Management & Capture (`/api/v1/leads`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/leads` | `leads.list_leads` | All authenticated | List active leads with filtering (`territory`, `status`, `priority`, `assigned_rep_id`). Supports pagination. |
| `POST` | `/leads` | `leads.create_lead` | Admin, Manager, BD | Create a new finalized lead dossier with normalized org and contact linkage. |
| `GET` | `/leads/{id}` | `leads.get_lead` | Enforce access | Retrieve full 360° lead dossier including organization, contact, scores, and provenance entries. |
| `PATCH` | `/leads/{id}` | `leads.update_lead` | Enforce access | Update lead details (e.g. status, estimated potential, notes). |
| `DELETE` | `/leads/{id}` | `leads.delete_lead` | Admin, Manager | Soft-delete / archive lead (`is_archived = True`). |
| `POST` | `/leads/submissions` | `leads.create_raw_submission` | All authenticated | Stage raw unstructured document/card text in `raw_lead_submissions`. |
| `GET` | `/leads/submissions` | `leads.list_submissions` | All authenticated | List staged submissions awaiting human extraction review. |
| `POST` | `/leads/submissions/{id}/approve` | `leads.approve_submission` | Admin, Manager, BD | Finalize staged submission into live `Lead`, `Organization`, and `Contact`. |
| `POST` | `/leads/duplicate-check` | `leads.check_duplicates` | All authenticated | Execute fuzzy and exact duplicate screening using Phase 1 algorithms. |
| `GET` | `/leads/{id}/evidence-graph` | `leads.get_evidence_graph` *(Proposed)* | All authenticated | Returns interactive visual node graph: Organization -> Contact -> Documents -> Provenance nodes. |

### 2.2 Lead Qualification (`/api/v1/leads/{id}/qualification`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/leads/{id}/qualification` | `qualification.create_qualification` | Enforce access | Compute or record rule-based qualification score (0–100) delegating to AI Phase 2. |
| `GET` | `/leads/{id}/qualification` | `qualification.get_qualification` | Enforce access | Retrieve append-only historical qualification record with dimensional breakdown. |
| `POST` | `/leads/{id}/qualification/override` | `qualification.override_score` | Admin, Manager | Manager override of qualification score with mandatory audit justification. |

### 2.3 Document Upload & Extraction (`/api/v1/imports`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/imports/upload` | `imports.upload_document` | All authenticated | Upload document file (PDF, PNG, JPG). Computes SHA-256 and persists in `uploaded_documents`. |
| `POST` | `/imports/extract` | `imports.extract_lead_fields` | All authenticated | Extract structured fields from document or raw text via AI Phase 4 (LayoutLM + OCR). Flags uncertain fields (<85%). |

### 2.4 Intelligent Assignment & Optimization (`/api/v1/assignments`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/assignments/recommend` | `assignments.recommend_assignments` | All authenticated | Evaluate candidates for a single lead using `AssignmentEngine`, enforcing 5 eligibility gates. |
| `POST` | `/assignments` | `assignments.create_assignment` | Admin, Manager, BD | Assign lead to representative. Supports `auto_approve` or `allow_override` with mandatory reason. |
| `GET` | `/assignments` | `assignments.list_assignments` | All authenticated | Query historical assignment records with filter by lead, representative, or status. |
| `POST` | `/assignments/{id}/approve` | `assignments.approve_assignment` | Admin, Manager | Manager approval of a pending assignment recommendation. |
| `POST` | `/assignments/{id}/reassign` | `assignments.reassign` | Admin, Manager | Reallocate an existing lead to a new representative with workload balancing check. |
| `POST` | `/assignments/optimize` | *(Proposed)* | Admin, Manager | Run global batch multi-lead assignment using **Google OR-Tools CP-SAT** optimizer. |

### 2.5 Opportunity & Pipeline Management (`/api/v1/opportunities`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/opportunities` | `opportunities.list_opportunities` | All authenticated | List active opportunities with stage, estimated contract value, and assigned representative. |
| `POST` | `/opportunities` | `opportunities.create_opportunity` | Admin, Manager, BD | Convert qualified lead into a live commercial deal. |
| `GET` | `/opportunities/{id}` | `opportunities.get_opportunity` | Enforce access | Retrieve opportunity details, deal history, and buying-committee contacts. |
| `PATCH` | `/opportunities/{id}/stage` | `opportunities.update_stage` | Enforce access | Transition deal stage (`Prospecting` -> `Closed Won`/`Lost`) with audit logging. |
| `GET` | `/opportunities/{id}/stakeholders` | `opportunities.list_stakeholders` | Enforce access | Retrieve buying-committee stakeholders with influence roles and clinical priorities. |
| `POST` | `/opportunities/{id}/stakeholders` | `opportunities.add_stakeholder` | Enforce access | Add institutional contact to the opportunity buying committee. |

### 2.6 Predictive ML & Risk Screening (`/api/v1/predictions`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/predictions/intelligence` | `predictions.get_intelligence` | All authenticated | Aggregate opportunity risk indicators, deal slippage warnings, and stalled accounts. |
| `POST` | `/predictions/lead-conversion` | *(Proposed)* | All authenticated | Forecast 90-day PO conversion probability (0.0–1.0) using Phase 6 Gradient Boosting model. |
| `POST` | `/predictions/risk-screening` | *(Proposed)* | Admin, Manager, BD | Screen lead for pharmaceutical misuse, diversion, and shell company fraud via Phase 8 Isolation Forest. |

### 2.7 Intent Radar & Market Signals (`/api/v1/intent-radar`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/intent-radar/signals` | *(Proposed)* | All authenticated | Ingested market signals (tender notices, research grant awards, clinical facility expansions). |
| `POST` | `/intent-radar/signals/{id}/link-lead` | *(Proposed)* | Admin, Manager, BD | Corroborate external tender or news signal with an existing customer lead. |
| `POST` | `/intent-radar/signals/{id}/convert-opportunity` | *(Proposed)* | Admin, Manager, BD | Create new opportunity directly from an authenticated tender notice signal. |

### 2.8 Grounded AI Sales Copilot (`/api/v1/copilot`)

| Method | Endpoint Path | Source Handler | Allowed Roles | Description & Data Contract |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/copilot/query` | `copilot.query_copilot` | All authenticated | Execute record-grounded natural language search across CRM database (zero hallucination). |
| `POST` | `/copilot/draft` | `copilot.generate_draft` | All authenticated | Generate institutional email / quotation cover letter tailored to stakeholder role. |
| `POST` | `/compliance/scan-draft` | `compliance.scan_draft` | All authenticated | Pre-clearance scan checking drafted text for off-label claims and regulatory violations. |

---

## 3. Data Contract Mapping: Frontend vs. Backend

To bridge frontend `camelCase` and backend `snake_case` models, Pydantic schemas in `backend/app/schemas/` utilize `model_config = ConfigDict(populate_by_name=True)`.

### 3.1 Lead Model Contract Mapping

| Frontend Property (`Lead`) | Backend Field (`Lead` Model) | Data Type | Validation Rules |
| :--- | :--- | :--- | :--- |
| `id` | `id` / `lead_code` | `string` | Primary UUID or human code `LEAD-1001-XXXX` |
| `organizationName` | `organization.name` | `string` | Normalized organization name |
| `registrationId` | `organization.registration_number` | `string` | Hospital registration / GSTIN / Drug license |
| `entityType` | `entity_type` | `string` | `Multispecialty Hospital`, `Diagnostic Laboratory`, etc. |
| `therapeuticArea` | `therapeutic_area` | `string` | `Oncology`, `Cardiology`, `Vaccines`, `Diagnostics` |
| `productInterest` | `product_interest` | `string` | Target SKU or molecule description |
| `city` | `city` | `string` | Standardized Indian municipality |
| `territory` | `territory.name` | `string` | Regional cluster code (e.g., `TERR-KA-BLR`) |
| `estimatedPotentialINR` | `estimated_potential_lakhs` | `number` | Float representing deal potential in ₹ Lakhs |
| `qualificationScore` | `qualification_score` | `integer` | Bounded `0..100` |
| `priority` | `priority` | `string` | `Hot` ($\ge 80$), `Warm` ($\ge 60$), `Cold` ($< 60$) |
| `status` | `status` | `string` | `New Lead`, `Under Review`, `Assigned`, `Duplicate Review` |
| `assignedRepId` | `assigned_rep_id` | `string` | Foreign key to `sales_representatives.id` |
| `consentStatus` | `consent_status` | `string` | `Granted`, `Pending Verification`, `Denied` |
| `verificationTrustScore` | `verification_trust_score` | `integer` | Bounded `0..100` (Phase 3 Trust Scorer) |
| `verificationTier` | `verification_tier` | `string` | `VERIFIED`, `UNVERIFIED`, `SUSPICIOUS` |
| `conversionProbability` | `conversion_probability` | `number` | Float `0.0..1.0` (Phase 6 ML Predictor) |
| `complianceRiskLevel` | `compliance_risk_level` | `string` | `LOW`, `MODERATE`, `HIGH`, `INSUFFICIENT_EVIDENCE` |
| `reviewPriorityQueue` | `review_priority_queue` | `string` | `ROUTINE`, `REVIEW`, `URGENT_INVESTIGATION` |

### 3.2 Pagination, Sorting, and Filtering Conventions
All collection endpoints standardize on `PaginationParams` (`backend/app/schemas/common.py`):
- `page`: Page number (1-based, default `1`).
- `page_size` / `pageSize`: Items per page (default `20`, maximum `100`).
- `sort_by` / `sortBy`: Target column (default `"created_at"`).
- `sort_order` / `sortOrder`: `"asc"` or `"desc"` (default `"desc"`).

Paginated responses wrap results using `PaginatedResponse[T]` with `PaginationMeta`:
```json
{
  "items": [ ... ],
  "meta": {
    "total_count": 142,
    "page": 1,
    "page_size": 20,
    "total_pages": 8,
    "has_next": true,
    "has_previous": false
  }
}
```

### 3.3 Decoupled Metric Independence
The platform strictly maintains four orthogonal metrics per lead:
1. **Commercial Opportunity:** Measured by `qualification_score` (0..100) and `priority` (`Hot`, `Warm`, `Cold`). Calculated from fit, intent, and deal potential.
2. **Information Trustworthiness:** Measured by `verification_trust_score` (0..100) and `verification_tier` (`VERIFIED`, `UNVERIFIED`, `SUSPICIOUS`). Independent of commercial value.
3. **Conversion Forecast:** Measured by `conversion_probability` (0.0..1.0) calibrated via supervised machine learning (Phase 6).
4. **Regulatory & Compliance Risk:** Measured by `compliance_risk_level` (`LOW`, `MODERATE`, `HIGH`) and `review_priority_queue` (`ROUTINE`, `REVIEW`, `URGENT_INVESTIGATION`) from Phase 8 fraud and misuse detection.

### 3.4 Assignment Architecture: Recommendation vs. Decision
- **Recommendation:** Generated by optimization algorithms (`AssignmentEngine`, OR-Tools CP-SAT) returning candidate rankings, eligibility gate checks, and match score breakdowns (`AssignmentRecommendationResponse`).
- **Decision:** Explicit execution or manager approval recorded as an immutable historical `Assignment` row (`AssignmentResponse` / `AssignmentDecisionResponse`), capturing the approving user, decision timestamp, and override justification when applicable.

---

## 4. API Error Handling & Status Codes

| HTTP Status | Condition | Example Scenario |
| :--- | :--- | :--- |
| **200 OK** | Successful retrieval, update, or calculation | `GET /leads`, `POST /assignments/recommend` |
| **201 Created** | Successful creation of a persisted entity | `POST /leads`, `POST /opportunities`, `POST /imports/upload` |
| **400 Bad Request** | Schema validation failure, negative weight values | Missing required field, negative budget |
| **401 Unauthorized** | Missing or expired Bearer token | Expired session token |
| **403 Forbidden** | Insufficient role permissions or row access denial | Sales Rep attempting to approve manager override |
| **404 Not Found** | Entity does not exist or is soft-deleted | `GET /leads/INVALID-UUID` |
| **409 Conflict** | Duplicate registration number or unallowed state | Attempting to assign lead quarantined in duplicate review |
| **422 Unprocessable** | Semantic business logic conflict | Over-capacity representative assignment without override |
| **500 Server Error** | Unexpected unhandled failure | Database connection loss |
