# PharmaLead AI — Assignment Analytics & Optimization Engine Integration Plan

**Status:** Verified Specification (Phase 0)  
**Author:** Principal Software Architect, Optimization Systems Engineer & Senior Backend Engineer  
**Date:** 2026-12-01  
**Target Platform:** PharmaLead AI — Intelligent Assignment, OR-Tools Optimization & Fairness Engine  

---

## 1. Directory Reconciliation: `assignment_analytics/` vs. `member4_assignment_analytics/`

### 1.1 Verified File Comparison
A physical directory inspection of the codebase confirms:
- **`assignment_analytics/` (Canonical Implementation):**
  - Contains 15 subdirectories and modules spanning data modeling, representative management, constraint-aware matching, conflict detection, OR-Tools CP-SAT optimization, opportunity analytics, deep-copy simulation, and a full 12-suite test framework.
- **`member4_assignment_analytics/` (Compatibility Alias):**
  - Contains only a single 16-line `__init__.py` file:
    ```python
    import sys, types, assignment_analytics
    __path__ = list(assignment_analytics.__path__)
    __file__ = assignment_analytics.__file__
    __package__ = __name__
    for _k, _v in assignment_analytics.__dict__.items():
        if not _k.startswith("__"):
            globals()[_k] = _v
    if "member4_assignment_analytics" not in sys.modules:
        sys.modules["member4_assignment_analytics"] = sys.modules[__name__]
    ```

### 1.2 Canonical Selection & Migration Plan
1. **Canonical Selection:** `assignment_analytics/` is designated as the sole official assignment and optimization package.
2. **Preservation of Alias:** `member4_assignment_analytics/` will be **retained** in place without modification during integration to avoid breaking historical references, external git branches, or legacy test imports.
3. **Backend Adoption:** All new integration code in `backend/app/services/` will import directly from `assignment_analytics`.

---

## 2. Optimization Algorithms & Constraint Architecture

The assignment subsystem incorporates a two-tier architectural engine:
1. **Single-Lead Evaluation Engine (`AssignmentEngine`)**
2. **Global Multi-Lead Optimizer (`AssignmentOptimizer`)**

```mermaid
flowchart TD
    LeadIn["Incoming Lead Record(s)"] --> GateCheck{"Hard Constraint Check<br/>(5 Eligibility Gates)"}
    
    GateCheck -- Failed --> Ineligible["Ineligible Pool<br/>(Rejection Reasons Logged)"]
    GateCheck -- Passed --> ScoreEngine["6-Factor Weighted Scoring<br/>(0–100 Match Score)"]
    
    ScoreEngine --> ModeSelect{"Assignment Mode"}
    
    ModeSelect -- "Single Lead" --> Ranker["Candidate Ranker<br/>(Top Match + 'Why This Rep?' Explanation)"]
    ModeSelect -- "Batch Multi-Lead" --> Optimizer["Global Optimizer<br/>(OR-Tools CP-SAT / Min-Cost Max-Flow)"]
    
    Ranker --> Decision["Manager Approval / Override"]
    Optimizer --> Decision
    
    Decision --> DBWrite[("PostgreSQL: assignments & leads<br/>Active Lead Count Updated")]
```

### 2.1 The 5 Hard Eligibility Gates
Before any weighted score is computed, candidates must pass five deterministic constraint checks:
1. **Lead Quarantine Gate:** If `lead.status == "Duplicate Review"`, the lead is quarantined; no representative may be assigned.
2. **Territory Coverage Gate:** The representative's assigned territory or base city must cover the lead's geographic territory.
3. **Representative Availability Gate:** `representative.availability_status` must not be `"On Leave"` or `"Inactive"`.
4. **Capacity Headroom Gate:** The representative's active lead count must be strictly less than their maximum capacity (`active_lead_count < max_capacity`) and status must not be `"At Capacity"`.
5. **Specialization Alignment Gate:** The representative must possess at least secondary certification in the lead's required therapeutic area.

### 2.2 The 6-Factor Weighted Scoring Model
For candidates passing all 5 gates, a composite match score `[0, 100]` is evaluated using configurable weights:

$$\text{MatchScore} = \sum_{i=1}^{6} w_i \times \text{Score}_i$$

| Dimension | Default Weight | Evaluation Criterion |
| :--- | :--- | :--- |
| **Territory Alignment** | 25% | Direct city match vs. regional cluster coverage |
| **Product Specialization** | 25% | Primary certified specialist ($1.0$) vs. secondary coverage ($0.72$) |
| **Customer Segment Expertise** | 15% | Multispecialty Hospital, Clinic, Lab, or Tender experience ($1.0$ vs $0.5$) |
| **Spare Capacity Headroom** | 15% | Free workload slots relative to maximum capacity |
| **Previous Relationship** | 10% | Existing account history with the prospective healthcare institution |
| **Recent Sales Performance** | 10% | Verified historical conversion rate and win performance |

### 2.3 Global Multi-Lead Optimization: OR-Tools CP-SAT & Pure-Python Fallback
When multiple leads are assigned simultaneously (e.g. following a batch CSV import or municipal tender intake), assigning each lead greedily to its top match can cause regional bottlenecks and exhaust the top specialist's capacity.

The `AssignmentOptimizer` solves the **Global Capacitated Bipartite Matching Problem**:

$$\max \sum_{i \in \text{Leads}} \sum_{j \in \text{Reps}} \text{MatchScore}_{ij} \cdot x_{ij}$$

Subject to:
1. **Single Assignment:** $\sum_{j} x_{ij} \le 1 \quad \forall i \in \text{Leads}$ (each lead assigned to at most one rep)
2. **Capacity Constraint:** $\sum_{i} x_{ij} \le \text{RemainingCapacity}_j \quad \forall j \in \text{Reps}$
3. **Eligibility Enforcement:** $x_{ij} = 0$ if $(i, j)$ violates any of the 5 hard gates
4. **Binary Decision:** $x_{ij} \in \{0, 1\}$

#### Pure-Python Min-Cost Max-Flow Fallback
If the C++ `ortools` binary is not installed in the execution environment, `ortools_optimizer.py` automatically activates `_MinCostMaxFlow`, a successive shortest augmenting path solver that yields identical global maximum match distributions without crashing.

---

## 3. Manager Approval & Human-in-the-Loop Governance

The platform strictly enforces human oversight during lead distribution:
1. **Recommendation State:** Initial assignments are generated in status `"Pending Approval"`.
2. **Standard Approval:** Sales managers can approve the recommended top candidate with one click (`POST /api/v1/assignments/{id}/approve`).
3. **Manager Override:** If a manager assigns an alternate candidate or overrides an eligibility warning, the platform mandates an explicit textual justification (`override_reason`, minimum 10 characters).
4. **Audit Trail:** Every action (`Approved Recommendation`, `Human Override`, `Reassigned`, `Rejected`) appends an immutable record to `audit_logs` referencing the manager's user ID and request correlation ID.

---

## 4. Conflict Detection & Workload Fairness

`assignment_analytics/conflict_detection/conflict_detector.py` audits workload equity across the sales team:
- **Workload Variance:** Measures standard deviation of active leads across representatives in the same territory.
- **Gini Coefficient ($G$):** Evaluates overall workload distribution inequality:
  $$G = \frac{\sum_{i=1}^{n} \sum_{j=1}^{n} |x_i - x_j|}{2n^2 \bar{x}}$$
  A warning is triggered if $G > 0.35$, alerting managers to potential rep burnout.
- **Fairness Alerting:** Unassigned leads with zero eligible candidates are escalated to the `INSUFFICIENT_INFORMATION` triage queue.

---

## 5. Backend Service Binding & Database Integration

### 5.1 Service Layer Delegation
In `backend/app/services/assignment_service.py`, candidate evaluation will delegate directly to `assignment_analytics`:

```python
from assignment_analytics.assignment.assignment_engine import AssignmentEngine, AssignmentWeights
from assignment_analytics.leads.lead import Lead as AnalyticLead
from assignment_analytics.representatives.representative import Representative as AnalyticRep

def evaluate_candidates_for_lead(db: Session, lead: Lead, weights: Optional[Dict[str, float]] = None):
    # 1. Fetch live DB reps and convert to AnalyticRep objects
    db_reps = db.query(SalesRepresentative).filter(SalesRepresentative.is_active == True).all()
    analytic_reps = [map_db_rep_to_analytic_rep(r) for r in db_reps]
    analytic_lead = map_db_lead_to_analytic_lead(lead)

    # 2. Execute assignment engine
    cfg_weights = AssignmentWeights(**weights) if weights else AssignmentWeights()
    engine = AssignmentEngine(weights=cfg_weights)
    evaluations = engine.evaluate_candidates(lead=analytic_lead, representatives=analytic_reps)

    # 3. Return structured API payload
    return [e.to_dict() for e in evaluations]
```

### 5.2 Global Batch Optimization Endpoint
Add endpoint in `backend/app/api/v1/endpoints/assignments.py`:
- `POST /api/v1/assignments/optimize`: Ingests an array of unassigned lead IDs, executes `AssignmentOptimizer.optimize()`, and atomically applies assignments inside a single database transaction.

---

## 6. Testing & Quality Assurance Plan

The assignment subsystem's reliability is gated by 33 unit and integration tests:
- `test_representative_management.py` (Capacity, availability, and duplicate ID prevention)
- `test_assignment_engine.py` (5 eligibility gates and 6-factor scoring calculations)
- `test_conflict_detector.py` (Gini coefficient and workload variance metrics)
- `test_optimizer.py` (Multi-lead CP-SAT and Min-Cost Max-Flow matching equality)
- `test_analytics_simulation.py` (Non-mutating what-if simulation scenarios)
- `test_fastapi_real.py` (FastAPI TestClient HTTP request/response validation)

All 33 tests pass cleanly and are integrated into the master regression test command:
```bash
python -m pytest assignment_analytics/tests -v
```
