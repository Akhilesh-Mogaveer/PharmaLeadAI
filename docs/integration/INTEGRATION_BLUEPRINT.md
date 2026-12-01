# PharmaLead AI — Master System Integration Blueprint

**Status:** Verified Architectural Plan (Phase 0)  
**Author:** Principal Software Architect, Senior Python Backend Engineer, AI/ML Systems Engineer & React Technical Lead  
**Date:** 2026-12-01  
**Target Platform:** PharmaLead AI — B2B Pharmaceutical Sales & Compliance Intelligence Platform  

---

## 1. Integration Objective & Target Architecture

The objective of this blueprint is to transform PharmaLead AI from a collection of independently functioning modules into an end-to-end, reactive, enterprise-grade system.

### 1.1 Current Architecture vs. Target Integrated Architecture

```mermaid
flowchart TD
    subgraph Current_State["Current State (Decoupled Silos)"]
        F1["React Frontend<br/>(Monolithic Context + Mock Data)"]
        B1["FastAPI Backend<br/>(27 Tables, Local Heuristics)"]
        A1["AI Subsystems (Phases 1-9)<br/>(Standalone Python Packages)"]
        O1["Assignment Analytics<br/>(Standalone OR-Tools Engine)"]
    end

    subgraph Target_State["Target Integrated Architecture"]
        F2["React Frontend (SPA)<br/>(React Query / Live API Client)"]
        B2["FastAPI Enterprise Core<br/>(Auth, RBAC, Validation, Unit-of-Work)"]
        DB2[("PostgreSQL Database<br/>(27 Reused Tables + Extensions)")]
        A2["AI Intelligence Facade<br/>(Phases 1-9 Ingested via Services)"]
        O2["Assignment & Optimization Engine<br/>(OR-Tools CP-SAT + Min-Cost Max-Flow)"]

        F2 <-->|"REST APIs (JSON / Bearer JWT)"| B2
        B2 <-->|"SQLAlchemy 2.0 ORM"| DB2
        B2 <-->|"Synchronous / Service Calls"| A2
        B2 <-->|"Direct Engine Delegation"| O2
    end
```

---

## 2. End-to-End System Data Flows

### 2.1 Lead Capture, Document Extraction & Provenance Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Sales Rep / Admin
    participant FE as React Frontend (/capture)
    participant API as FastAPI Backend (/api/v1/imports)
    participant DocAI as AI Phase 4 (Document Intelligence)
    participant LeadAI as AI Phase 1 (Lead Intelligence)
    participant DB as PostgreSQL Database

    User->>FE: Uploads business card / quotation PDF or enters text
    FE->>API: POST /imports/upload (multipart/form-data)
    API->>API: Computes SHA-256 hash, validates MIME & size
    API->>DB: Persist UploadedDocument record
    API-->>FE: Returns document_id & URL

    FE->>API: POST /imports/extract (raw_text / document_id)
    API->>DocAI: DocumentIntelligenceService.extract(doc)
    DocAI->>LeadAI: Normalize entities (Org, HCP, Phone, Email)
    DocAI-->>API: Extracted fields, provenance entries, confidence scores
    API->>DB: Persist RawLeadSubmission & LeadFieldProvenance
    API-->>FE: Return ExtractedSubmissionDraft (uncertain fields flagged)
    
    User->>FE: Reviews & corrects uncertain fields (<85% confidence)
    FE->>API: POST /leads/submissions/{id}/approve
    API->>DB: Insert finalized Lead, Organization & Contact records
    API-->>FE: Return created Lead dossier
```

### 2.2 Multi-Dimensional Intelligence & Scoring Pipeline

```mermaid
sequenceDiagram
    autonumber
    participant LeadSvc as Backend Lead Service
    participant P1 as Phase 1 (Norm & Deduplication)
    participant P2 as Phase 2 (Qualification Engine)
    participant P3 as Phase 3 (Verification Trust)
    participant P5 as Phase 5 (Inquiry Intent NLP)
    participant P6 as Phase 6 (Predictive ML)
    participant P8 as Phase 8 (Risk Intelligence)
    participant DB as PostgreSQL Database

    LeadSvc->>P1: Run exact & fuzzy duplicate detection
    P1-->>LeadSvc: Duplicate check results (No Match / Branch / Conflict)
    
    LeadSvc->>P3: Verify data authenticity & consistency
    P3-->>LeadSvc: Verification Trust Score (0-100) & trust tier
    
    LeadSvc->>P2: Compute commercial qualification score
    P2-->>LeadSvc: Commercial Opportunity Score (0-100) & breakdown
    
    opt Qualitative inquiry text present
        LeadSvc->>P5: Analyze sales inquiry intent & urgency
        P5-->>LeadSvc: Primary intent, extracted deliverables, urgency level
    end

    LeadSvc->>P6: Predict 90-day conversion likelihood
    P6-->>LeadSvc: Conversion Probability (0.0-1.0) & local explanation
    
    LeadSvc->>P8: Screen pharmaceutical compliance & misuse risk
    P8-->>LeadSvc: Risk Level (LOW/MOD/HIGH), review priority queue, drivers
    
    LeadSvc->>DB: Store QualificationScore, PredictionResult & update Lead
```

### 2.3 Intelligent Representative Assignment Flow

```mermaid
sequenceDiagram
    autonumber
    actor Manager as Sales Manager
    participant FE as React Frontend (/assignment)
    participant API as FastAPI Backend (/api/v1/assignments)
    participant Opt as assignment_analytics (OR-Tools)
    participant DB as PostgreSQL Database

    Manager->>FE: Opens Assignment Center
    FE->>API: GET /assignments/recommend?lead_id=...
    API->>DB: Fetch lead details, territory, product & active reps
    API->>Opt: AssignmentEngine.evaluate_candidates(lead, reps, weights)
    Opt->>Opt: Evaluate 5 hard gates (Territory, Availability, Capacity, Spec, Quarantine)
    Opt->>Opt: Compute 6-factor weighted scores & explanations
    Opt-->>API: Ranked eligible & ineligible candidate list
    API-->>FE: Return recommended representative & breakdown
    
    alt Standard Approval
        Manager->>FE: Clicks "Approve Assignment"
        FE->>API: POST /assignments (lead_id, rep_id, auto_approve=True)
    else Manager Override
        Manager->>FE: Selects alternate rep & enters mandatory justification
        FE->>API: POST /assignments (allow_override=True, override_reason="...")
    end
    
    API->>DB: Persist Assignment record & update Lead.assigned_rep_id
    API->>DB: Increment SalesRepresentative.active_lead_count
    API->>DB: Write immutable AuditLog & notify representative
    API-->>FE: Return confirmed assignment & updated quotas
```

---

## 3. Step-by-Step Phased Integration Sequence

To ensure zero downtime, continuous test passage, and complete transparency, the integration is executed in seven structured stages:

```mermaid
graph LR
    S1["Stage 1:<br/>Package & Import Resolution"] --> S2["Stage 2:<br/>Database Schema Extensions"]
    S2 --> S3["Stage 3:<br/>Backend AI Service Adapter"]
    S3 --> S4["Stage 4:<br/>Assignment Analytics Engine Integration"]
    S4 --> S5["Stage 5:<br/>FastAPI Router & Contract Unification"]
    S5 --> S6["Stage 6:<br/>Frontend Live Query Migration"]
    S6 --> S7["Stage 7:<br/>End-to-End Verification & Benchmarking"]
```

### Stage 1: Package & Import Resolution
- Retain `member4_assignment_analytics` as a thin backward-compatibility shim.
- Standardize all backend imports to reference canonical `assignment_analytics`.
- Ensure Python path and virtual environment cleanly resolve `AI.src.*`, `assignment_analytics.*`, and `backend.app.*`.
- Verification Gate: Run `python -m pytest AI/tests backend/tests assignment_analytics/tests -q` (all 161 tests must pass).

### Stage 2: Database Schema Alignment & Migrations
- Keep all existing 27 tables.
- Add non-breaking nullable columns to `leads` table via Alembic:
  - `verification_trust_score` (Integer, 0–100)
  - `conversion_probability` (Float, 0.0–1.0)
  - `compliance_risk_level` (String, nullable)
  - `review_priority_queue` (String, nullable)
- Add non-breaking nullable column to `organizations` table:
  - `branch_name` (String, nullable)
- Verification Gate: Execute `alembic upgrade head` and verify zero data corruption.

### Stage 3: Backend AI Service Binding
- Create a unified AI adapter in `backend/app/services/ai_service_adapter.py`.
- Wire `LeadQualificationService` (Phase 2) into `backend/app/services/qualification_service.py`.
- Wire `DocumentIntelligenceService` (Phase 4) into `backend/app/services/extraction_service.py`.
- Wire `LeadPredictionService` (Phase 6) and `PharmaRiskAssessmentService` (Phase 8) into `backend/app/api/v1/endpoints/predictions.py`.
- Ensure graceful heuristic fallbacks operate when ML model artifacts are offline.
- Verification Gate: Backend unit tests verify AI service returns within <50 ms.

### Stage 4: Assignment Analytics Engine Integration
- Wire `assignment_analytics.assignment.assignment_engine.AssignmentEngine` into `backend/app/services/assignment_service.py`.
- Connect the Google OR-Tools CP-SAT optimizer for batch multi-lead assignment endpoints (`POST /api/v1/assignments/optimize`).
- Connect `assignment_analytics.analytics.opportunity_analytics` into `backend/app/api/v1/endpoints/analytics.py`.
- Connect `assignment_analytics.simulation.scenario_simulator` into `backend/app/api/v1/endpoints/integrations.py`.
- Verification Gate: Execute all 33 assignment analytics tests alongside backend tests.

### Stage 5: Router Prefix & API Contract Unification
- Unify route prefixes: Ensure all endpoints respond identically on both `/api/...` and `/api/v1/...`.
- Implement missing endpoint stubs in backend matching `apiContracts.ts`:
  - `GET /api/intent-radar/signals`
  - `GET /api/leads/{id}/evidence-graph`
  - `POST /api/assignments/recommend`
- Add automated Pydantic request/response alias generators for seamless `camelCase` (frontend) to `snake_case` (backend) conversion.
- Verification Gate: Run HTTP integration tests validating 100% of routes in `apiContracts.ts`.

### Stage 6: Frontend Live Query Migration
- Progressively migrate `frontend/src/context/PharmaLeadContext.tsx`:
  - On application mount, execute parallel `Promise.all` fetching live leads, organizations, representatives, opportunities, and tasks.
  - Implement clean loading, error, and empty state handlers.
  - Update context mutation functions (`createLead`, `updateLead`, `assignLeadToRep`) to call backend endpoints before updating local state.
  - Retain localStorage caching strictly as an offline/network-partition fallback.
- Replace client-side recalculations in `leadService.ts` and `assignmentService.ts` with direct backend API responses.
- Verification Gate: Browser manual review of all 15 pages in Vite dev server.

### Stage 7: End-to-End Reliability & Performance Benchmarking
- Execute the Phase 9 validation suite against the fully wired database and backend.
- Benchmark system response times: End-to-end lead ingestion and scoring under 250 ms.
- Verify zero demographic score variance across counterfactual HCP profiles.
- Confirm zero automated rejections for high-risk leads.
- Verification Gate: 100% pass rate across entire regression test suite.

---

## 4. File-Level Change Plan

| Subsystem | Target File | Nature of Change | Description |
| :--- | :--- | :--- | :--- |
| **Backend** | `backend/alembic/versions/0003_add_ai_intelligence_columns.py` | New File | Alembic migration adding AI metric columns to `leads` and `organizations`. |
| **Backend** | `backend/app/models/crm.py` | Modification | Add new nullable columns to `Lead` and `Organization` SQLAlchemy models. |
| **Backend** | `backend/app/services/ai_service_adapter.py` | New File | Singleton service wrapper invoking AI Phases 1–9 with error isolation. |
| **Backend** | `backend/app/services/qualification_service.py` | Modification | Delegate score computation to `AI.src.lead_qualification`. |
| **Backend** | `backend/app/services/extraction_service.py` | Modification | Delegate document token classification to `AI.src.document_intelligence`. |
| **Backend** | `backend/app/services/assignment_service.py` | Modification | Delegate candidate evaluation and optimization to `assignment_analytics`. |
| **Backend** | `backend/app/api/v1/endpoints/predictions.py` | Modification | Expose live Phase 6 conversion likelihood & Phase 8 risk screening. |
| **Backend** | `backend/app/api/v1/endpoints/copilot.py` | Modification | Connect Phase 5 sales intelligence and inquiry intent to copilot queries. |
| **Backend** | `backend/app/api/v1/endpoints/leads.py` | Modification | Add evidence-graph endpoint returning structured node relationships. |
| **Backend** | `backend/app/api/v1/endpoints/analytics.py` | Modification | Expose live intent-radar signals and pipeline analytics. |
| **Frontend** | `frontend/src/context/PharmaLeadContext.tsx` | Modification | Replace static mock initialization with live async API queries. |
| **Frontend** | `frontend/src/services/leadService.ts` | Modification | Route qualification requests to backend API; retain client fallback. |
| **Frontend** | `frontend/src/services/assignmentService.ts` | Modification | Route candidate evaluations to backend API; retain client fallback. |
| **Frontend** | `frontend/src/services/intentRadarService.ts` | Modification | Fetch live external signals from `/api/v1/analytics/intent-radar`. |

---

## 5. Risk Assessment & Contingency Rollback Plan

### 5.1 Technical Risks & Mitigations
1. **Network Latency & Timeout Risk:** Heavy document extraction or ML inference could cause HTTP timeouts (>6000 ms) in the frontend Axios client.  
   *Mitigation:* Keep synchronous HTTP timeouts at 10 seconds. For batch extractions (>5 documents), return a 202 Accepted status with a background task polling endpoint.
2. **Database Migration Failure:** Schema alterations during production upgrades could lock tables or fail.  
   *Mitigation:* All proposed columns are strictly `nullable = True` with default values; no column removals or destructive modifications will be performed.
3. **Frontend Cache Stale State:** Browser localStorage might hold outdated mock leads after backend migration.  
   *Mitigation:* Bump `STORAGE_KEY` version to `pharmalead_ai_state_v5` and invalidate prior cached schemas on first load.

### 5.2 Rollback Procedure
If any stage fails verification gates:
1. Revert application code changes via Git branch isolation.
2. If database migration was executed, run `alembic downgrade -1`.
3. The frontend's built-in offline fallbacks ensure the UI continues operating normally using client-side logic even if backend integration is temporarily paused.
