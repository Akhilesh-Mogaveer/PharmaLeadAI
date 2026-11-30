# PharmaLeadAI — Member 4: Assignment, Optimization & Analytics

## 1. Module Overview

`member4_assignment_analytics` implements **Member 4 (Assignment, Optimization & Analytics Lead)** for the PharmaLeadAI B2B pharmaceutical & healthcare CRM platform. It provides representative & lead lifecycle management, explainable multi-factor assignment scoring, fairness & conflict detection, multi-lead optimization (Google OR-Tools CP-SAT with exact pure-Python fallback), opportunity & representative performance analytics, non-mutating scenario simulation, and FastAPI-ready dashboard data services.

---

## 2. Architecture & Folder Structure

```text
  [React Frontend (frontend/src)] / [Teammate Capture & Scoring Modules]
                                  │
                                  ▼
                 [integration/adapters.py]  (camelCase <-> snake_case)
                                  │
                                  ▼
        [services/dashboard_service.py] & [services/api_router.py]
            ├── leads/               (Lead, LeadManager)
            ├── representatives/     (Representative, RepresentativeManager)
            ├── assignment/          (AssignmentEngine, AssignmentWeights)
            ├── conflict_detection/  (ConflictDetector, fairness metrics)
            ├── optimization/        (AssignmentOptimizer: CP-SAT + Min-Cost Max-Flow)
            ├── analytics/           (OpportunityAnalytics)
            └── simulation/          (ScenarioSimulator, SimulationScenario)
```

```text
member4_assignment_analytics/
├── __init__.py                         # Public package exports
├── README.md                           # Full architecture, setup, API & integration guide
├── requirements.txt                    # Optional runtime/verification dependencies
├── representative_manager.py           # Preserved original root-level manager file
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
│   └── opportunity_analytics.py        # Territory/product/priority, rep perf, pipeline & risks
├── simulation/
│   ├── __init__.py
│   └── scenario_simulator.py           # Deep-copy non-mutating what-if scenario simulator
├── integration/
│   ├── __init__.py
│   └── adapters.py                     # Frontend Lead/Representative/Opportunity adapters
├── services/
│   ├── __init__.py
│   ├── dashboard_service.py            # JSON-ready service facade & frontend overview keys
│   └── api_router.py                   # Mountable FastAPI APIRouter (no duplicate server)
├── demo/
│   ├── __init__.py
│   └── run_demo.py                     # Repeatable 9-step demonstration script
└── tests/
    ├── __init__.py
    ├── test_representative_management.py
    ├── test_lead_management.py
    ├── test_assignment_engine.py
    ├── test_conflict_detector.py
    ├── test_optimizer.py
    ├── test_analytics_simulation.py
    ├── test_integration_adapters.py
    ├── test_dashboard_service.py
    ├── test_ortools_real.py            # Real Google OR-Tools CP-SAT verification suite
    ├── test_fastapi_real.py            # Real FastAPI + TestClient HTTP verification suite
    └── test_end_to_end.py
```

---

## 3. Major Features Explained

1. **Representative Management (`representatives/`)**: Validates ID, name, territory, boolean availability, non-negative workload, positive capacity, and `workload <= capacity`; supports creation, lookup, updates, and availability filtering.
2. **Lead Management (`leads/`)**: Validates lead attributes (`lead_id`, `customer_name`, `territory`, `product`, `customer_type`, `priority`, `lead_source`, `assignment_status`, `outcome`, `estimated_value`, `qualification_score`), prevents duplicate `lead_id`s, and enforces duplicate-assignment protection.
3. **Intelligent Lead Assignment (`assignment/`)**: Evaluates and ranks eligible representatives with human-readable explanations, supports configurable weights and single/batch assignment, and handles unassigned leads safely.
4. **Fairness & Conflict Detection (`conflict_detection/`)**: Computes utilization spread, standard deviation, and Jain's Fairness Index, and detects workload imbalance, duplicate leads/assignments, unknown/unavailable reps, capacity violations, and territory/specialization mismatches.
5. **Multi-Lead Optimization (`optimization/`)**: Maximizes total matching score globally across unassigned leads while respecting capacity, availability, and single-assignment constraints using Google OR-Tools CP-SAT or an exact pure-Python Min-Cost Max-Flow fallback.
6. **Opportunity Analytics & Risk (`analytics/`)**: Produces lead breakdowns, rep workload & per-rep performance analytics (only from real `performance_history` and recorded outcomes), matching score stats, opportunity pipeline counts/values/stages, ageing buckets (`0–3 Days`, `4–7 Days`, `8–13 Days`, `14+ Days (Stalled)`), stalled deal detection, and risk flags. Never fabricates conversion rates or ML predictions.
7. **Scenario Simulation (`simulation/`)**: Evaluates `"greedy"`, `"optimized"`, and `"balanced_capacity"` strategies under `availability_overrides`, `capacity_overrides`/`capacity_delta`, and `workload_overrides`/`workload_delta` on deep copies without modifying live state.
8. **Dashboard Data Services & Integration (`services/`, `integration/`)**: Provides snake_case and frontend-compatible camelCase structures aligned with `frontend/src/services/apiContracts.ts`, `analyticsService.ts`, and `AnalyticsPredictionsPage.tsx`, plus a mountable FastAPI `APIRouter`.

---

## 4. Assignment Algorithm Explanation

1. **Hard Eligibility Filters**:
   - `rep.availability is True`
   - `rep.has_capacity()` (`active_workload < maximum_capacity`)
   - Territory match (`exact` or `partial` containment) when `strict_territory=True`
   - Direct/related product match when `require_product_match=True`
2. **Weighted Scoring (`0–100`)** using normalized `AssignmentWeights` (defaults: `territory=25`, `product_specialization=25`, `customer_expertise=15`, `capacity=15`, `previous_relationship=10`, `performance=10`):
   - Exact/partial match ratios for territory, product specialization, and customer segment expertise.
   - Spare capacity ratio (`remaining_capacity / maximum_capacity`).
   - Prior customer relationship match (`customer_id` or `customer_name` in `previous_customer_relationships`).
   - Valid non-negative historical performance average (`conversion_rate`, `sales`, `score`, `rating`) only when explicitly supplied.
3. **Ranking & Tie-Breaking**: Eligible representatives sort ahead of ineligible ones by `total_score` descending, `remaining_capacity` descending, and `representative_id` ascending.

---

## 5. Fairness & Optimization Explanation

- **Fairness Metrics**: `compute_fairness_metrics` calculates min/max/mean utilization, spread (`max - min`), standard deviation, and Jain's Fairness Index `((sum(u)^2) / (n * sum(u^2)))`.
- **Global Optimization (`AssignmentOptimizer`)**:
  - **OR-Tools CP-SAT (`_solve_with_ortools`)**: Binary variables `x[i, j]` for eligible `(lead i, rep j)` pairs, `sum_j x[i, j] <= 1`, `sum_i x[i, j] <= remaining_capacity[j]`, maximizing `sum(match_score[i, j])` with a minor priority tie-breaker.
  - **Fallback Solver (`_solve_with_fallback`)**: Pure-Python Successive Shortest Augmenting Path (`_MinCostMaxFlow`) solving the identical maximum-weight bipartite matching problem whenever `ortools` is unavailable.
  - Reports `solver_used` (`"ortools_cp_sat"` or `"fallback_max_weight_bipartite"`) and `optimization_status` (`OPTIMAL`, `PARTIAL_OPTIMAL`, `INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT`, `NO_CANDIDATE_LEADS`, `SKIPPED_ALL_ALREADY_ASSIGNED`).

---

## 6. Analytics & Simulation Explanation

- **Analytics Integrity**: `OpportunityAnalytics` computes conversion rates strictly from leads with explicit `outcome` (`Won`, `Converted`, `Lost`, `Disqualified`) or `assignment_status` in `{"Converted", "Lost"}`. When absent, `conversion_metrics["available"]` is `False` (`conversion_rate_pct: None`). Similarly, `predictiveIntelligence["available"]` is `False` until a real ML service is connected.
- **Pipeline Ageing**: Open opportunities (`stage not in {"Won", "Lost"}`) are grouped into `0–3 Days`, `4–7 Days`, `8–13 Days`, and `14+ Days (Stalled)` buckets, flagging stalled deals in `risk_indicators`.
- **Simulation Isolation**: `ScenarioSimulator.run_scenario` uses `copy.deepcopy` on leads and representatives and validates that simulated capacities are `> 0`, workloads are `>= 0`, and `workload <= capacity` before running assignment strategies and computing before/after fairness deltas.

---

## 7. Dependencies & Python Version

- **Isolated Virtual Environment (Verified):** `member4_assignment_analytics\.venv` on **Python 3.12.10** with `ortools==9.12.4544`, `fastapi==0.165.0`, `pydantic==2.14.4`, `httpx==0.29.0`, `uvicorn==0.55.0`, and `pytest==9.2.0` installed and verified.
- **Core Pure-Python Fallback Execution:** Also verified on **Python 3.15.2** using only the Python standard library (automatically using the exact Min-Cost Max-Flow fallback when `ortools` is unavailable).

---

## 8. Virtual Environment Setup & Installation (Windows PowerShell)

```powershell
# 1. Create an isolated virtual environment inside member4_assignment_analytics using Python 3.12
& "C:\Users\amuly\AppData\Local\Python\pythoncore-3.12-64\python.exe" -m venv member4_assignment_analytics\.venv

# 2. Activate the virtual environment
.\member4_assignment_analytics\.venv\Scripts\Activate.ps1

# 3. Install Member 4 dependencies into the isolated .venv (not globally)
python -m pip install -r member4_assignment_analytics\requirements.txt
```

---

## 9. Running Tests

Run the full automated suite (including real OR-Tools CP-SAT and real FastAPI `TestClient` tests) from `PharmaLeadAI/`:

```powershell
# Using unittest
& "member4_assignment_analytics\.venv\Scripts\python.exe" -B -m unittest discover -s member4_assignment_analytics/tests -v

# Or using pytest
& "member4_assignment_analytics\.venv\Scripts\python.exe" -B -m pytest member4_assignment_analytics/tests -v
```

Verify fallback mode without optional packages (Python 3.15.2 stdlib):

```powershell
& "C:\Users\amuly\AppData\Local\Python\pythoncore-3.15-64\python.exe" -B -m unittest discover -s member4_assignment_analytics/tests -v
```

Run the original standalone representative scripts:

```powershell
Push-Location member4_assignment_analytics\representatives
& "..\.venv\Scripts\python.exe" -B test_representative.py
& "..\.venv\Scripts\python.exe" -B test_manager.py
Pop-Location
```

---

## 10. Running the Demonstration

```powershell
& "member4_assignment_analytics\.venv\Scripts\python.exe" -B -m member4_assignment_analytics.demo.run_demo
```

---

## 11. API Endpoint Documentation

`create_member4_router(dashboard_service)` returns a FastAPI `APIRouter(prefix="/api")` compatible with `frontend/src/services/apiContracts.ts`:

| Method | Path | Purpose | Error Codes |
| --- | --- | --- | --- |
| `GET` | `/api/leads` | List leads (optional filters: `territory`, `product`, `priority`, `assignment_status`) | — |
| `POST` | `/api/leads` | Create lead (supports snake_case & frontend camelCase) | `400` invalid/duplicate |
| `GET` | `/api/leads/{lead_id}` | Retrieve single lead | `404` not found |
| `PUT` | `/api/leads/{lead_id}` | Update lead fields | `400` invalid, `404` missing |
| `GET` | `/api/representatives` | List representatives (`only_available` query param) | — |
| `POST` | `/api/representatives` | Add representative (supports snake_case & camelCase) | `400` invalid/duplicate |
| `GET` | `/api/representatives/{representative_id}` | Retrieve single representative | `404` not found |
| `PUT` | `/api/representatives/{representative_id}` | Update representative capacity/workload/availability | `400` invalid, `404` missing |
| `GET` | `/api/opportunities` | List tracked pipeline opportunities | — |
| `POST` | `/api/opportunities` | Register opportunity record for pipeline/ageing analytics | `400` invalid/duplicate |
| `POST` | `/api/assignments/recommend` | Rank representatives & explain fit for `lead_id` | `400` missing `lead_id`, `404` lead missing |
| `POST` | `/api/assignments/{lead_id}/approve` | Approve/commit rep assignment (prevents duplicates & over-capacity) | `400` duplicate/ineligible, `404` missing |
| `POST` | `/api/assignments/batch` | Greedy batch assignment (`commit` toggle) | `400` invalid weights |
| `POST` | `/api/assignments/optimize` | Global OR-Tools / fallback multi-lead optimization | `400` invalid weights |
| `POST` | `/api/assignments/conflicts` | Run fairness & conflict audit (live + optional `proposed_assignments`) | — |
| `GET` | `/api/analytics/overview` | Full analytics overview (snake_case + frontend `kpis`, `funnelMetrics`, `repWorkloadData`, `ageingBuckets`, `representativeLeaderboard`) | — |
| `POST` | `/api/simulation/run` | Run single non-mutating what-if scenario | `400` invalid config |
| `POST` | `/api/simulation/compare` | Compare multiple scenarios side by side | `400` invalid config |

---

## 12. Integration Instructions for Other Team Members

### Mounting in the Shared Team FastAPI Backend
```python
from fastapi import FastAPI
from member4_assignment_analytics.services import DashboardService, create_member4_router

app = FastAPI(title="PharmaLeadAI API")
dashboard_service = DashboardService()
app.include_router(create_member4_router(dashboard_service))
```

### Passing Data From Teammate Modules
- **Lead Intake / Qualification Members:** Pass lead dicts matching either `Lead.to_dict()` or `frontend/src/types/lead.ts` into `dashboard_service.create_lead(payload)` (or `lead_manager.add_lead(adapt_lead_payload(payload))`).
- **Opportunity Pipeline Member:** Pass opportunity dicts matching `frontend/src/types/opportunity.ts` into `dashboard_service.add_opportunity(payload)` or `dashboard_service.set_opportunities(opps)`.
- **Outcome / CRM Sync:** Update real outcomes via `dashboard_service.update_lead(lead_id, {"outcome": "Won", "assignment_status": "Converted"})` so analytics compute verified conversion rates.
- **Database Persistence:** `LeadManager`, `RepresentativeManager`, and `DashboardService._opportunities` currently store records in memory; once the team's SQLAlchemy/PostgreSQL repositories are ready, inject repository-backed managers or sync hooks into `DashboardService(...)`.
