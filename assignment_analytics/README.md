# PharmaLeadAI — Assignment, Optimization, Risk & Analytics (`assignment_analytics`)

## 1. Module Overview

`assignment_analytics` implements the commercial assignment, optimization, pipeline analytics, opportunity risk scoring, scenario simulation, and FastAPI backend integration layer for **PharmaLeadAI**. It supports SQLite persistence (`DatabaseStore`), explainable representative matching, manager approval/override workflows, Google OR-Tools CP-SAT optimization (with an exact pure-Python fallback), and frontend-compatible REST APIs aligned with `frontend/src/services/apiContracts.ts`.

---

## 2. Architecture & Folder Structure

```text
  [React Frontend (frontend/src)] / [Teammate Capture & Scoring Modules]
                                  │
                                  ▼
         [services/api_app.py] & [services/api_router.py] (FastAPI + CORS)
                                  │
                                  ▼
                [services/dashboard_service.py]  ◄──► [persistence/database.py (SQLite)]
                    ├── integration/adapters.py  (camelCase <-> snake_case)
                    ├── leads/                   (Lead, LeadManager)
                    ├── representatives/         (Representative, RepresentativeManager)
                    ├── assignment/              (AssignmentEngine, AssignmentWeights)
                    ├── conflict_detection/      (ConflictDetector, fairness metrics)
                    ├── optimization/            (AssignmentOptimizer: CP-SAT + Min-Cost Max-Flow)
                    ├── analytics/               (OpportunityAnalytics, OpportunityRiskAnalyzer)
                    └── simulation/              (ScenarioSimulator, SimulationScenario)
```

```text
assignment_analytics/
├── __init__.py                         # Public package exports
├── README.md                           # Architecture, algorithms, API, persistence & testing guide
├── requirements.txt                    # Optional runtime/verification dependencies
├── representative_manager.py           # Preserved original root-level manager file
├── persistence/
│   ├── __init__.py
│   └── database.py                     # SQLite DatabaseStore (reps, leads, opps, tasks, events, logs)
├── representatives/
│   ├── __init__.py
│   ├── representative.py               # Representative model, validation & capacity helpers
│   ├── representative_manager.py       # Rep CRUD, duplicate prevention & availability filter
│   ├── test_representative.py          # Existing standalone representative script
│   └── test_manager.py                 # Existing standalone manager script
├── leads/
│   ├── __init__.py
│   ├── lead.py                         # Validated Lead model, source, status & outcome tracking
│   └── lead_manager.py                 # Lead CRUD, duplicate ID & assignment guards
├── assignment/
│   ├── __init__.py
│   └── assignment_engine.py            # Weighted scoring, ranking, explanation & batch assign
├── conflict_detection/
│   ├── __init__.py
│   └── conflict_detector.py            # Fairness metrics & conflict detection reports
├── optimization/
│   ├── __init__.py
│   └── ortools_optimizer.py            # Google OR-Tools CP-SAT + Min-Cost Max-Flow fallback
├── analytics/
│   ├── __init__.py
│   ├── opportunity_analytics.py        # Pipeline, funnel, rep perf, ageing & risk aggregation
│   └── risk_analyzer.py                # Opportunity risk engine (overdue tasks, inactivity, engagement)
├── simulation/
│   ├── __init__.py
│   └── scenario_simulator.py           # Deep-copy non-mutating current-vs-proposed simulator
├── integration/
│   ├── __init__.py
│   └── adapters.py                     # Frontend Lead/Rep/Opportunity/Task/Activity adapters
├── services/
│   ├── __init__.py
│   ├── dashboard_service.py            # DB-aware facade, manager approvals & overview payloads
│   ├── api_router.py                   # Mountable FastAPI APIRouter (/api/...)
│   └── api_app.py                      # FastAPI ASGI app factory (CORS + /health + router)
├── demo/
│   ├── __init__.py
│   └── run_demo.py                     # Repeatable SQLite-backed synthetic demonstration script
└── tests/
    ├── __init__.py
    ├── test_representative_management.py
    ├── test_lead_management.py
    ├── test_assignment_engine.py
    ├── test_conflict_detector.py
    ├── test_optimizer.py
    ├── test_analytics_simulation.py
    ├── test_database_and_risk.py
    ├── test_integration_adapters.py
    ├── test_dashboard_service.py
    ├── test_ortools_real.py            # Real Google OR-Tools CP-SAT verification suite
    ├── test_fastapi_real.py            # Real FastAPI + TestClient HTTP verification suite
    └── test_end_to_end.py
```

---

## 3. Algorithms & Methodologies

### Assignment Scoring & Manager Approval
1. **Hard Eligibility Filters**: `rep.availability is True`, `rep.has_capacity()`, territory match (when `strict_territory=True`), and optional product specialization match.
2. **Weighted Scoring (`0–100`)** via `AssignmentWeights` (defaults: `territory=25`, `product_specialization=25`, `customer_expertise=15`, `capacity=15`, `previous_relationship=10`, `performance=10`). Valid performance metrics (`conversion_rate`, `sales`, `score`, `rating`) are averaged only when supplied—never fabricated.
3. **Manager Approval & Audit Trail**: `DashboardService.approve_assignment` rejects duplicate, unavailable, over-capacity, or ineligible assignments unless `allow_override=True` with an explicit `override_reason`, and records every `Approved Recommendation`, `Human Override`, `Escalated to Manager Queue`, and `Rejected` action in `assignment_logs`.

### Fairness & Multi-Lead Optimization
- **Fairness**: Utilization spread, standard deviation, and Jain's Fairness Index `((sum(u)^2) / (n * sum(u^2)))`.
- **OR-Tools CP-SAT + Fallback**: Binary variables `x[i, j]` maximize total match score subject to `sum_j x[i, j] <= 1` and `sum_i x[i, j] <= remaining_capacity[j]`, automatically falling back to pure-Python `_MinCostMaxFlow` when `ortools` is unavailable.

### Pipeline, Funnel & Opportunity Risk Analysis
- **Pipeline & Funnel (`OpportunityAnalytics`)**: Computes real DB-backed funnel stages (`Captured`, `Scored`, `Qualified (≥65)`, `Rep Assigned`, `Active Pipeline`, `Closed Won`) with stage-to-stage conversion percentages, open vs active vs won values, territory revenue, per-rep performance/pipeline/tasks, and ageing buckets (`0–3 Days`, `4–7 Days`, `8–13 Days`, `14+ Days (Stalled)`).
- **Risk Scoring (`OpportunityRiskAnalyzer`, `0–100`)** on open opportunities (`stage not in {"Won", "Lost"}`):
  - **Overdue Follow-ups (`0–35 pts`)**: Open tasks past `due_date` or marked `Overdue`.
  - **Inactivity & Stage Dwell (`0–35 pts`)**: Days since `last_activity_at` / latest `activity_events` timestamp (`>= 14d` -> 35 pts, `>= 7d` -> 22 pts) and `days_in_stage >= 14`.
  - **Declining Engagement (`0–30 pts`)**: Drop percentage between consecutive `engagement_history` / `previous_engagement_score` vs `engagement_score` values (`>= 30%` drop -> 30 pts). Missing signals remain `"Unavailable"` / `None`.

### Sales Scenario Simulator
- `ScenarioSimulator` creates a `copy.deepcopy` of leads and representatives, validates non-negative workloads and positive capacities (`workload <= capacity`), runs `"greedy"`, `"optimized"`, or `"balanced_capacity"`, and emits `allocation_comparison` (`current_allocation`, `proposed_allocation`, `deltas`, and per-lead `lead_allocation_changes`: `unchanged`, `newly_assigned`, `reassigned`, `unassigned`).

---

## 4. Database Persistence & Assumptions

- **Database Persistence (`persistence/database.py`)**: When initialized with `db_path` (e.g. `DashboardService(db_path="assignment_analytics/data/pharmalead.db")`), all CRUD, assignment, task, activity, and audit-log operations persist to SQLite, and `get_analytics_overview()` / `get_opportunity_risk_report()` / `simulate_scenario()` query live database rows directly.
- **No Fabricated History**: Conversion rates are omitted (`available: False`) unless actual lead outcomes exist; `predictiveIntelligence["available"]` remains `False` until a trained ML model is connected.

---

## 5. Dependencies & Virtual Environment Setup (Windows PowerShell)

```powershell
# Create and activate isolated Python 3.12 virtual environment
& "C:\Users\amuly\AppData\Local\Python\pythoncore-3.12-64\python.exe" -m venv assignment_analytics\.venv
.\assignment_analytics\.venv\Scripts\Activate.ps1

# Install optional dependencies (ortools, fastapi, pydantic, httpx, uvicorn, pytest)
python -m pip install -r assignment_analytics\requirements.txt
```

---

## 6. Running Tests, API & Demonstration

```powershell
# Run full test suite with real OR-Tools CP-SAT and FastAPI TestClient
& "assignment_analytics\.venv\Scripts\python.exe" -B -m pytest assignment_analytics/tests -v

# Run via unittest
& "assignment_analytics\.venv\Scripts\python.exe" -B -m unittest discover -s assignment_analytics/tests -v

# Run demonstration workflow
& "assignment_analytics\.venv\Scripts\python.exe" -B -m assignment_analytics.demo.run_demo

# Launch standalone FastAPI server for integration testing (uses create_app)
& "assignment_analytics\.venv\Scripts\uvicorn.exe" assignment_analytics.services.api_app:create_app --factory --reload --port 8000
```

---

## 7. API Endpoints & Team Integration

Mount onto any central FastAPI backend via `app.include_router(create_assignment_analytics_router(dashboard_service))` (or instantiate via `create_app(db_path=...)`):
- **Leads:** `GET /api/leads`, `POST /api/leads`, `GET /api/leads/{lead_id}`, `PUT /api/leads/{lead_id}`
- **Representatives:** `GET /api/representatives`, `POST /api/representatives`, `GET /api/representatives/{representative_id}`, `PUT /api/representatives/{representative_id}`
- **Opportunities, Tasks & Activities:** `GET/POST /api/opportunities`, `GET/POST /api/tasks`, `PUT /api/tasks/{task_id}`, `GET/POST /api/activities`
- **Assignments & Approvals:** `POST /api/assignments/recommend`, `POST /api/assignments/{lead_id}/approve`, `POST /api/assignments/{lead_id}/escalate`, `POST /api/assignments/{lead_id}/reject`, `GET /api/assignments/logs`, `POST /api/assignments/batch`, `POST /api/assignments/optimize`, `POST /api/assignments/conflicts`
- **Analytics & Risk:** `GET /api/analytics/overview`, `GET /api/analytics/risk`
- **Simulation:** `POST /api/simulation/run`, `POST /api/simulation/compare-current`, `POST /api/simulation/compare`
