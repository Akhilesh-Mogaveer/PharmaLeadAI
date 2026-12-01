# PharmaLead AI — Complete System Integration Architecture Audit

**Status:** Verified Comprehensive Technical Audit (Phase 0)  
**Author:** Principal Software Architect, Senior Python Backend Engineer, AI/ML Systems Engineer, Database Architect & React Technical Lead  
**Date:** 2026-12-01  
**Target Platform:** PharmaLead AI — B2B Pharmaceutical Sales & Compliance Intelligence Platform  

---

## 1. Executive Summary & Audit Scope

A comprehensive technical audit of the PharmaLead AI repository was conducted across all existing subsystems:
- `frontend/` — React 18, TypeScript, Tailwind CSS, Vite workspace shell.
- `backend/` — FastAPI enterprise application, SQLAlchemy 2.0 ORM, Alembic migrations, PostgreSQL data layer.
- `AI/` — Nine completed AI/ML intelligence phases spanning document processing, entity extraction, commercial qualification, verification trust, sales NLP, predictive ML, continuous monitoring, pharmaceutical fraud/risk screening, and end-to-end validation.
- `assignment_analytics/` & `member4_assignment_analytics/` — Intelligent lead assignment, Google OR-Tools CP-SAT optimization, and pipeline analytics.
- `docs/` & `changes/` — Platform API contracts, authorization matrices, database specifications, and VS Code launch configurations.

### Core Audit Verdict
The repository possesses sophisticated, high-quality implementations across all individual layers. However, **the subsystems currently operate in partial silos**:
1. The **frontend** contains fully styled, functional UI pages, but state is primarily backed by React Context (`PharmaLeadContext.tsx`) and initialized from static mock datasets (`@/data/mock*.ts`) with localStorage caching.
2. The **FastAPI backend** defines 27 relational database tables and 22 endpoint routers, but several endpoints rely on internal heuristic fallbacks rather than delegating to the specialized `AI/` and `assignment_analytics/` modules.
3. The **AI subsystem (Phases 1–9)** is robust, validated, and passing 108 unit tests, but exists as standalone Python libraries without permanent database persistence or live API exposure.
4. The **assignment analytics engine** exists in duplicate naming (`assignment_analytics/` vs `member4_assignment_analytics/`), where `assignment_analytics` is the canonical implementation and `member4_assignment_analytics` is an import alias.
5. Critical domain metrics—**Commercial Score (0–100)**, **Verification Trust (0–100)**, **Conversion Probability (0.0–1.0)**, and **Pharmaceutical Risk Level (LOW/MOD/HIGH/INSUFFICIENT)**—are rigorously decoupled in `AI/src/system_validation/` but risk being conflated or duplicated across backend and frontend layers if not strictly governed by a unified integration contract.

---

## 2. Repository Structure & Folder Analysis

```
PharmaLeadAI/
├── frontend/                     # React 18 + TypeScript + Vite SPA
├── backend/                      # FastAPI 0.115 + SQLAlchemy 2.0 + PostgreSQL
├── AI/                           # 9 Intelligence Phases (LayoutLM, scikit-learn, NLP, IsolationForest)
├── assignment_analytics/         # Canonical assignment, OR-Tools CP-SAT optimizer & analytics
├── member4_assignment_analytics/ # Compatibility alias shim (delegates to assignment_analytics)
├── changes/                      # Local workspace configuration (launch.json)
└── docs/                         # Existing documentation (API_CONTRACTS, DATABASE_SCHEMA, etc.)
```

### Analysis of Directories:
- `member4_assignment_analytics/`: Contains only a 16-line `__init__.py` file dynamically proxying module attributes to `assignment_analytics`. It was introduced as an import compatibility alias during initial module merges.
- `changes/launch.json`: A single VS Code launch file for debugging Python tasks.
- `docs/`: Contains preliminary specifications from earlier sprint stages (`API_CONTRACTS.md`, `AUTHORIZATION_MATRIX.md`, `DATABASE_SCHEMA.md`, `INTEGRATION_GUIDE.md`).

---

## 3. Section A: Frontend Architecture Audit

### 3.1 Application Structure & Routing
- **Framework & Bundler:** React 18.3, TypeScript 5.5, Vite 5.4, Tailwind CSS 3.4.
- **Routing:** Handled via `react-router-dom` v6 inside `frontend/src/app/App.tsx`.
- **Code Splitting:** All 15 top-level pages use `React.lazy` with named export resolvers and `Suspense` fallbacks (`PageSkeleton`).
- **Shell Structure:** `AppShell` (`components/layout/AppShell.tsx`) encapsulates the primary navigation sidebar, header, role switcher, toast container, and theme toggle.

| Route | Page Component | Functional Purpose | State Source & Integration Status |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | Marketing & public landing page | Static presentation |
| `/overview` | `ExecutiveOverviewPage` | Executive sales KPI dashboard & funnel metrics | Context state (`leads`, `opportunities`, `activities`) |
| `/leads` | `LeadIntelligencePage` | Lead inventory, filtering, scoring pill, search | Context state (`leads` initialized from `mockLeads.ts`) |
| `/leads/:id` | `LeadDetailPage` | Comprehensive 360° lead dossier & provenance | Context state (`leads`); local provenance review |
| `/leads/:id/evidence` | `LeadEvidenceGraphPage` | Visual entity graph, provenance nodes & confidence | Context state (`leads`); mock node relationships |
| `/intent-radar` | `BuyingIntentRadarPage` | External buying signals, tender RFQs, news | `intentRadarService.ts` (`MOCK_SIGNALS`) |
| `/capture` | `LeadCaptureImportPage` | Business card text & CSV batch import | Ingests text, calls `extractLeadFieldsWithProvenance` |
| `/duplicates` | `DuplicateResolutionPage` | Merge/quarantine resolution for duplicate accounts | Context state (`duplicates` from `mockGovernance.ts`) |
| `/assignment` | `AssignmentCenterPage` | Representative matching, override & quota review | Context state (`leads`, `representatives`); local scoring |
| `/territories` | `TerritoryManagementPage` | Regional sales cluster mapping & quotas | Context state (`territories` from `mockRepresentatives.ts`) |
| `/opportunities` | `OpportunityPipelinePage` | Deal Kanban board, stages, stakeholder mapping | Context state (`opportunities` from `mockOpportunities.ts`) |
| `/copilot` | `SalesCopilotPage` | Grounded AI sales assistant & drafting | Calls `/api/v1/copilot/query`; falls back to mock copilot |
| `/tasks` | `TasksFollowUpsPage` | Scheduled follow-up activities & reminders | Context state (`tasks` from `mockGovernance.ts`) |
| `/analytics` | `AnalyticsPredictionsPage` | Conversion forecast, win probability, drift | Context state (`opportunities`); mock chart series |
| `/compliance` | `ComplianceCenterPage` | Communication consent ledger & flagged drafts | Context state (`consents`, `flaggedDrafts`, `auditLogs`) |
| `/administration` | `AdministrationPage` | Weight configuration, roles & product catalogue | Context state (`scoringWeights`, `assignmentWeights`) |

### 3.2 State Management & Persistence Audit
- **Context Store:** `frontend/src/context/PharmaLeadContext.tsx` manages all entity collections in a single monolithic React context.
- **Persistence Mechanism:** Stores full application state in browser `localStorage` under `pharmalead_ai_demo_state_v4`.
- **Initialization Flaw:** When localStorage is cleared or running for the first time, state defaults to hardcoded mock arrays:
  - `initialLeads` (`frontend/src/data/mockLeads.ts`)
  - `initialOrganizations` (`frontend/src/data/mockOrganizations.ts`)
  - `initialRepresentatives` & `initialTerritories` (`frontend/src/data/mockRepresentatives.ts`)
  - `initialOpportunities` (`frontend/src/data/mockOpportunities.ts`)
  - `initialGovernance` (`frontend/src/data/mockGovernance.ts`)
- **Backend Session Sync:** On role change, `syncBackendRoleSession(currentRole)` calls `POST /demo/session` to acquire an ephemeral JWT token, setting `backendConnected = true`. However, **the context does not fetch live records (`GET /api/leads`, etc.) from the backend**.

### 3.3 API Client & Service Layer Audit
- **Axios Instance (`frontend/src/services/apiClient.ts`):**
  - Base URL defaults to `/api/v1` via `import.meta.env.VITE_API_BASE_URL || '/api/v1'`.
  - Request interceptor attaches Bearer token from `activeAccessToken`.
  - Response interceptor logs debug errors in development mode.
- **Contract Registry (`frontend/src/services/apiContracts.ts`):**
  - Defines 25 typed endpoint signatures.
  - **Path Discrepancy:** All routes in `apiContracts.ts` are defined with prefix `/api/...` (e.g., `GET /api/leads`), whereas `apiClient.ts` defaults to `/api/v1`. While the backend mounts both prefixes, frontend service calls must be consistently unified.
- **Duplicate Business Logic in Frontend:**
  - `frontend/src/services/leadService.ts`: Contains `calculateExplainableLeadScore` (a 5-bucket client-side calculation).
  - `frontend/src/services/assignmentService.ts`: Contains `evaluateRepCandidatesForLead` (a client-side 5-constraint evaluation).
  - Both duplicate logic that belongs on the backend and in AI/Assignment engines.

---

## 4. Section B: Backend Architecture Audit

### 4.1 FastAPI Application Core
- **Entry Point:** `backend/app/main.py`.
- **FastAPI Version:** 0.115.6 running on Uvicorn.
- **CORS Middleware:** Permissive for configured frontend hosts with headers `["Authorization", "Content-Type", "X-Request-ID"]`.
- **Correlation ID Middleware:** `RequestCorrelationMiddleware` extracts or generates `X-Request-ID` and stores it in request state.
- **Dual Router Registration:**
  ```python
  app.include_router(api_router, prefix=settings.API_V1_STR) # /api/v1
  app.include_router(api_router, prefix="/api")              # /api
  ```
  Both `/api` and `/api/v1` resolve to the identical router.

### 4.2 Endpoint Inventory & Router Health
The backend exposes 22 endpoint routers in `backend/app/api/v1/endpoints/`:
1. `auth.py`: Login, token refresh, password reset, current user profile.
2. `users.py`: User CRUD, role assignments.
3. `organizations.py`: Healthcare organization CRUD and hierarchy lookup.
4. `contacts.py`: Contact person CRUD and consent status.
5. `leads.py`: Lead CRUD, raw submission queue, duplicate checks.
6. `qualification.py`: Rule-based lead qualification and score overrides.
7. `imports.py`: File upload validation (SHA-256) and text extraction.
8. `assignments.py`: Candidate evaluation, recommendation, approval, reassignment.
9. `representatives.py`: Sales rep capacity, active lead counts, specializations.
10. `territories.py`: Territory boundaries and postal code mappings.
11. `products.py`: Pharmaceutical catalogue items.
12. `opportunities.py`: Deal pipeline, stage history, buying committee stakeholders.
13. `activities.py`: Interaction logging (calls, meetings, demos).
14. `tasks.py`: Follow-up task scheduling and completion.
15. `notifications.py`: User in-app notifications.
16. `analytics.py`: Aggregate pipeline metrics and regional distributions.
17. `compliance.py`: Consent tracking and promotional content pre-clearance.
18. `audit.py`: Immutable audit log inspection.
19. `predictions.py`: Deal slippage and opportunity risk indicators.
20. `copilot.py`: Grounded sales assistant queries over CRM database.
21. `demo.py`: Demo session provisioning and database state reset.
22. `integrations.py`: Scenario generation and external CRM simulation.

### 4.3 Database Layer & ORM
- **Engine:** SQLAlchemy 2.0 with PostgreSQL driver (`psycopg2-binary`).
- **Session Lifecycle:** FastAPI dependency `get_db()` with context manager closing sessions per request.
- **Connection Configuration:** Configurable pool size (default 10, max overflow 20).
- **Alembic Migrations:**
  - `0001_initial_initial_pharmalead_schema.py`: Provisions 27 core tables.
  - `0002_analytics_idx_add_opportunity_analytics_index.py`: Indexes `(stage, estimated_value_lakhs)` on `opportunities`.

### 4.4 Incomplete / Duplicate Business Logic
1. **Lead Qualification:** `backend/app/services/qualification_service.py` implements an 8-factor rule calculation. It does not call `AI/src/lead_qualification/` (Phase 2), creating diverging qualification logic.
2. **Document Extraction:** `backend/app/services/extraction_service.py` uses basic regular expressions for business card parsing. It does not invoke LayoutLM or `AI/src/document_intelligence/` (Phase 4).
3. **Predictive Intelligence:** `backend/app/api/v1/endpoints/predictions.py` computes opportunity risk via days-since-update heuristics. It does not call `AI/src/predictive_ml/` (Phase 6) or `AI/src/pharma_risk_intelligence/` (Phase 8).
4. **Assignment Optimization:** `backend/app/services/assignment_service.py` evaluates single-lead candidates via basic SQL queries, ignoring the global multi-lead CP-SAT optimizer in `assignment_analytics/optimization/ortools_optimizer.py`.

---

## 5. Section C: Database & Schema Audit

### 5.1 Existing Relational Schema (27 Tables)

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ SALES_REPRESENTATIVES : "profile"
    TERRITORIES ||--o{ ORGANIZATIONS : "located in"
    ORGANIZATIONS ||--o{ CONTACTS : "employs"
    ORGANIZATIONS ||--o{ LEADS : "inquiry from"
    CONTACTS ||--o{ LEADS : "primary contact"
    SALES_REPRESENTATIVES ||--o{ LEADS : "assigned to"
    LEADS ||--o{ QUALIFICATION_SCORES : "evaluated by"
    LEADS ||--o{ ASSIGNMENTS : "allocated by"
    LEADS ||--o{ OPPORTUNITIES : "converted to"
    OPPORTUNITIES ||--o{ STAKEHOLDERS : "buying committee"
    OPPORTUNITIES ||--o{ ACTIVITIES : "logged against"
    OPPORTUNITIES ||--o{ TASKS : "scheduled for"
    USERS ||--o{ AUDIT_LOGS : "performed by"
```

#### Detailed Table Inventory:
1. `roles`: Canonical RBAC roles (`Administrator`, `Sales Manager`, `Sales Representative`, `Business Development Manager`).
2. `users`: User identity, Argon2id password hash, role foreign key, active status.
3. `territories`: Regional codes, names, geographic states/cities JSON.
4. `products`: Catalogue items, SKU codes, therapeutic areas, regulatory classifications.
5. `organizations`: Healthcare institutions, registration numbers, entity types, territory link.
6. `contacts`: HCP stakeholders, department, designation, phone, email (unique per org).
7. `leads`: Primary sales inquiries, qualification score (0–100), status, priority tier.
8. `uploaded_documents`: Raw file metadata, SHA-256 checksum, MIME type, file size.
9. `raw_lead_submissions`: Document extraction staging records, extracted fields JSON.
10. `lead_field_provenance`: Field-level traceability, source service, confidence (0.0–1.0), verification status.
11. `qualification_scores`: Historical append-only qualification scores, components breakdown JSON.
12. `sales_representatives`: Field specialist metadata, employee code, capacity, active leads.
13. `representative_territories`: M:N junction between reps and territories.
14. `representative_specializations`: Therapeutic expertise and customer segment focus.
15. `assignments`: Historical assignment records, match score, breakdown JSON, override rationale.
16. `opportunities`: Commercial deals, stage (`Prospecting` -> `Closed Won`), estimated value.
17. `opportunity_stage_history`: Audit ledger of stage transitions with timestamps.
18. `stakeholders`: Buying-committee members linked to opportunities with influence roles.
19. `activities`: Sales interactions (calls, meetings, demos) linked to leads/opportunities.
20. `tasks`: Action items, due dates, priority, completed timestamps.
21. `notifications`: In-app alerts, read status, recipient foreign key.
22. `audit_logs`: Immutable security and compliance event records with metadata JSON.
23. `consent_records`: Historical communication consent log per contact.
24. `approved_content`: Promotional and AI-generated messages reviewed for compliance.
25. `opportunity_risk_flags`: Stalled deal and commercial slippage alerts.
26. `prediction_results`: Generic prediction store (`model_name`, `prediction_value`, metadata JSON).
27. `scenario_runs`: Commercial simulation parameters and results JSON.

### 5.2 Storage Gaps for Full AI & Analytics Integration
While the 27 tables provide broad coverage, several AI subsystem outputs currently lack explicit columns:
- **Verification Intelligence (Phase 3):** No dedicated table exists for `LeadVerificationResult`. The `leads` table does not have a `verification_trust_score` (0–100) or `verification_tier` column.
- **Predictive ML (Phase 6):** `prediction_results` can store predictions, but `leads` lacks direct `conversion_probability` and `predicted_conversion_class` columns for fast indexing and UI rendering.
- **Pharmaceutical Risk Screening (Phase 8):** `leads` lacks `compliance_risk_level` (`LOW`, `MODERATE`, `HIGH`, `INSUFFICIENT_EVIDENCE`) and `review_priority_queue`.
- **Inquiry Intelligence (Phase 5):** `raw_lead_submissions` stores unstructured payload, but structured intent and extracted requirements are not permanently indexed.

---

## 6. Section D: AI Modules Audit (Phases 1–9)

All nine phases reside in `AI/src/` and are fully operational with 108 passing unit tests.

| Phase | Package Directory | Core Service Class | Input Schema | Output Schema | Technology | Key Dependencies | Model Artifacts |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Phase 1: Lead Intelligence** | `AI/src/lead_intelligence/` | `normalizer.py`, `validator.py`, `duplicate_detector.py` | Raw strings / dicts | `LeadRecord`, `NormalizedOrganization`, `EvidenceGapReport` | Regex, Levenshtein, Taxonomy | Standard library, Pydantic | None (Rule-based) |
| **Phase 2: Commercial Qualification** | `AI/src/lead_qualification/` | `LeadQualificationService` | `LeadQualificationInput` | `LeadQualificationResult`, `DimensionScore` | Weighted Arithmetic Scoring | Pydantic | None (Rule-based) |
| **Phase 3: Lead Verification** | `AI/src/lead_verification/` | `LeadVerificationService` | `VerificationInput` | `LeadVerificationResult`, `ConflictRecord` | Corroboration Engine, Trust Scorer | Pydantic | None (Rule-based) |
| **Phase 4: Document Intelligence** | `AI/src/document_intelligence/` | `DocumentIntelligenceService` | File path / PDF / image | `DocumentExtractionResult`, `CorroborationResult` | LayoutLM Token Classifier, OCR | PyTorch, Transformers, PIL | `layoutlm-base-uncased` (or OCR fallback) |
| **Phase 5: NLP Sales Intelligence** | `AI/src/inquiry_intelligence/`, `sales_intelligence/` | `InquiryIntelligenceService` | Raw inquiry text | `InquiryAnalysisResult`, `CustomerRequirement` | Hybrid Keyword & Intent Matcher | Pydantic, scikit-learn | Pre-trained intent taxonomies |
| **Phase 6: Predictive ML** | `AI/src/predictive_ml/` | `LeadPredictionService` | `LeadRecord` or tabular DataFrame | `ConversionPredictionResult`, `RankedLeadItem` | Gradient Boosting Classifier | scikit-learn, pandas, numpy | `model.pkl`, `preprocessor.pkl`, `metadata.json` |
| **Phase 7: Model Monitoring** | `AI/src/model_monitoring/` | `ModelMonitoringService` | Baseline vs current dataframes | `DriftReport`, `FeedbackSummary` | Kolmogorov-Smirnov, Chi-square, PSI | scipy, numpy, pandas | Drift baselines |
| **Phase 8: Pharma Risk Intelligence** | `AI/src/pharma_risk_intelligence/` | `PharmaRiskAssessmentService` | `UnifiedPipelineInput` | `PharmaRiskAssessment`, `ReviewCase` | Isolation Forest + Contextual Rules | scikit-learn, Pydantic | Isolation Forest serialized model |
| **Phase 9: System Validation** | `AI/src/system_validation/` | `PharmaLeadPipelineOrchestrator` | `UnifiedPipelineInput` | `UnifiedPipelineResult` | End-to-end 11-stage pipeline | psutil, tracemalloc, pytest | Synthetic validation cohorts |

### Crucial Architectural Invariant: Decoupled Metrics
The AI modules strictly enforce that four core metrics represent distinct, independent concepts:
1. **Phase 2 Commercial Score (`0–100`):** Commercial viability and sales potential.
2. **Phase 3 Verification Trust (`0–100`):** Data authenticity and absence of factual contradictions.
3. **Phase 6 Conversion Probability (`0.0–1.0`):** 90-day statistical likelihood of contract execution.
4. **Phase 8 Compliance Risk Level (`LOW` / `MODERATE` / `HIGH` / `INSUFFICIENT_EVIDENCE`): Regulatory, identity, and diversion risk.

*Invariant Rule:* A high commercial opportunity score must never suppress a high compliance risk alert. A sparse lead must receive an `INSUFFICIENT_EVIDENCE` rating rather than a defamatory fraud accusation.

---

## 7. Section E: Assignment Analytics Audit

### 7.1 Canonical Directory Determination
The repository contains two assignment directories:
- `assignment_analytics/` (Canonical implementation: 15 modules, 12 test suites, full optimization algorithms, SQLite persistence).
- `member4_assignment_analytics/` (Compatibility alias: 16-line proxy script redirecting imports).

**Verdict:** `assignment_analytics/` is the sole canonical codebase. `member4_assignment_analytics/` must be retained as a backward-compatibility alias until all external references are updated.

### 7.2 Optimization Algorithms & Capabilities
- **Single-Lead Assignment Engine (`assignment/assignment_engine.py`):**
  - Evaluates 5 hard eligibility gates: Territory coverage, Representative availability, Capacity headroom, Specialization alignment, and Lead restriction/quarantine.
  - Scores eligible candidates across 6 configurable dimensions: Territory (25%), Product specialization (25%), Customer segment (15%), Capacity (15%), Relationship history (10%), Performance (10%).
  - Produces structured explainability breakdowns (`reasons`, `constraint_failures`).
- **Global Multi-Lead Optimizer (`optimization/ortools_optimizer.py`):**
  - Implements **Google OR-Tools CP-SAT** formulation: Maximizes global match scores across all unassigned leads while strictly respecting representative maximum capacity constraints.
  - Implements **Pure-Python Min-Cost Max-Flow fallback** (`_MinCostMaxFlow`): A successive shortest augmenting path solver that executes identically when OR-Tools C++ binaries are not installed.
- **Fairness & Conflict Detection (`conflict_detection/conflict_detector.py`):**
  - Measures workload distribution equity using Gini coefficient and workload variance.
  - Flags overloaded representatives and underutilized regional specialists.
- **Scenario Simulation (`simulation/scenario_simulator.py`):**
  - Executes non-mutating deep-copy simulations evaluating what-if capacity changes, quota adjustments, and territory realignments.

---

## 8. Section F: Cross-System Compatibility & Integration Gaps

| Gap Category | Issue Identified | Subsystems Affected | Integration Resolution |
| :--- | :--- | :--- | :--- |
| **Data Flow Gap** | Frontend pages use static mock data in context instead of calling live backend APIs. | `frontend/src/pages/` <-> `backend/app/` | Wire React Context to execute real HTTP queries via `apiClient.ts` with error/empty state fallbacks. |
| **Field Naming Gap** | Frontend uses `camelCase` (`organizationName`, `estimatedPotentialINR`), Backend/AI use `snake_case` (`organization_name`, `estimated_potential_lakhs`). | `frontend` <-> `backend` | Utilize `assignment_analytics/integration/adapters.py` and FastAPI Pydantic aliases (`by_alias=True`). |
| **ID Format Gap** | Frontend uses human-readable IDs (`LEAD-1001`, `REP-01`), Backend models use UUID primary keys (`VARCHAR(36)`) with secondary code strings. | `frontend` <-> `backend/models` | Backend endpoints must support lookups by either UUID `id` or string code (`lead_code`, `employee_code`). |
| **Logic Duplication** | Lead qualification logic implemented in 3 places (Frontend JS, Backend service, AI Phase 2). | `frontend`, `backend`, `AI/src/lead_qualification` | Consolidate: Backend delegates qualification computation directly to `AI.src.lead_qualification.service`. |
| **Logic Duplication** | Representative assignment implemented in 3 places (Frontend JS, Backend service, `assignment_analytics`). | `frontend`, `backend`, `assignment_analytics` | Consolidate: Backend `assignment_service.py` delegates recommendation and optimization to `assignment_analytics`. |
| **Missing AI Binding** | FastAPI `predictions.py` and `copilot.py` use basic heuristic rules instead of Phase 6/Phase 8 ML models. | `backend/app/api/v1/endpoints` <-> `AI/src/` | Inject `LeadPredictionService` and `PharmaRiskAssessmentService` into backend routers. |
| **Missing Endpoints** | Intent radar signals (`/api/intent-radar/signals`) and evidence graph endpoints are not registered in backend. | `frontend/src/services/apiContracts.ts` | Implement corresponding routers in FastAPI delegating to database and AI Phase 1/Phase 5. |
| **Database Persistence Gap** | Verification results (Phase 3) and compliance risk levels (Phase 8) are not stored in the `leads` table. | `backend/app/models/crm.py` | Add non-breaking nullable columns or populate `prediction_results` records. |

---

## 9. Integration Risk & Blocker Assessment

1. **Risk 1 (Schema Mismatch on Live Data Fetch):** If frontend context begins fetching live backend data without camelCase/snake_case translation, UI components will crash on undefined properties.  
   *Mitigation:* Use Pydantic field aliases and frontend adapter mappers to ensure transparent contract translation.
2. **Risk 2 (Heavy AI Dependencies on FastAPI Startup):** Loading PyTorch (LayoutLM) or large scikit-learn models synchronously during FastAPI boot could delay startup or exhaust container memory.  
   *Mitigation:* Employ lazy loading / singleton instantiation for ML models; activate heuristic fallbacks if model weights are absent.
3. **Risk 3 (Transactional Boundaries during Global Assignment):** Running OR-Tools batch optimization across hundreds of leads must execute within an isolated database transaction to prevent partial assignments.  
   *Mitigation:* Wrap batch assignment approval in a single SQLAlchemy unit-of-work transaction with rollback on failure.

---

## 10. Master Audit Conclusion

The PharmaLead AI codebase is architecturally sound, feature-rich, and rigorously tested in its individual component packages. The technical path to complete integration requires **zero structural rewrites**, but rather systematic **wiring of existing services, schema alignment, and replacement of mock data sources with authenticated REST queries**.
