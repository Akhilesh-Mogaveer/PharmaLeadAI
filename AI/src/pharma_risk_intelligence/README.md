# Phase 8: Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Intelligence

## 1. Overview & Architecture

The **Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Intelligence** subsystem establishes a production-grade, explainable compliance, anomaly detection, and risk assessment engine for PharmaLead AI.

Operating as an independent risk evaluation layer alongside commercial qualification and data verification, Phase 8 detects potentially fraudulent organizations, volume/frequency procurement anomalies, clinical intent mismatches, and multi-document contradictions while actively mitigating false alarms on legitimate institutional procurement.

```
AI/src/pharma_risk_intelligence/
├── organization/       # Module 1: Suspicious organization intelligence & identity consistency
├── procurement/        # Module 2: Procurement anomaly detection (Isolation Forest & context mitigation)
├── misuse/             # Module 3: Pharmaceutical misuse-risk signal analysis & clinical intent
├── cross_validation/   # Module 4: Cross-document & cross-lead inconsistency detection
├── assessment/         # Module 5: Multi-dimensional explainable risk assessment service facade
└── review/             # Module 6: Human review, queue prioritization & investigation support
```

---

## 2. Core Architectural Invariants

### 2.1 The Four Decoupled Scores
PharmaLead AI strictly maintains four independent metrics to ensure that compliance concerns, data verification, and commercial opportunity remain distinct:

| Dimension | Phase | Range / Type | Business Meaning |
| :--- | :--- | :--- | :--- |
| **Commercial Qualification** | Phase 2 | `0.0 – 100.0` | Commercial attractiveness, budget, product fit, and purchase intent. |
| **Verification Trust** | Phase 3 | `0.0 – 100.0` | Information reliability, normalization, and contact validity. |
| **Conversion Likelihood** | Phase 6 | `0.0 – 1.0` | Calibrated statistical probability of deal closure within 90 days. |
| **Compliance Risk Level** | Phase 8 | `LOW / MODERATE / HIGH / INSUFFICIENT_EVIDENCE` | Regulatory risk, misuse potential, and procurement anomaly tier. |

### 2.2 Missing Information $\neq$ Fraud
- Omitted data points (e.g. absent registration ID, unprovided direct phone) are classified as `MISSING_EVIDENCE` and route the lead to `INSUFFICIENT_INFORMATION`.
- Substantive contradictions (e.g. registration state code prefix contradicting physical address, or corporate name differing across invoices) are classified as `CONTRADICTORY`.
- Incomplete records are never conflated with fraud or speculative criminal intent.

### 2.3 Strict Human Decision Authority
- **Automated rejection is prohibited**: The system outputs risk signals, dimensional scores, mitigating factors, and investigation checklists.
- All high-risk leads are routed to human compliance queues (`URGENT_INVESTIGATION` or `STANDARD_VERIFICATION`).
- Human reviewers must cite independently established business policies (e.g., standard operating procedures) when rejecting accounts; algorithmic risk scores alone cannot justify account termination.

### 2.4 Responsible AI & Demographic Non-Discrimination
- Inferences on protected demographic attributes (names, gender, ethnicity, religion, or geography alone) are strictly forbidden.
- Geographic data is strictly used for physical verification (matching state code prefixes against physical delivery locations), never as a demographic penalty.
- System phrasing adheres to neutral, objective audit language (*"Additional verification recommended"*, *"Procurement pattern requires review"*).

---

## 3. Subsystem Breakdown

### 3.1 Module 1: Suspicious Organization Intelligence (`organization/`)
- **`organization_risk_schema.py`**: Pydantic contracts for `OrganizationRiskSignal`, `OrganizationRiskProfile`, `OrganizationRiskSignalType`, `EvidenceStatus`, and `RiskLevel`.
- **`organization_signal_extractor.py`**: Extracts registration state code contradictions (GSTIN prefix vs address), generic webmail communication risks, and therapeutic facility licensing mismatches.
- **`organization_consistency.py`**: Compares names/addresses across supporting records and detects single contact endpoints shared across distinct hospital entities.
- **`organization_risk_analyzer.py`**: Consolidated analyzer synthesizing organizational profiles with neutral summaries.

### 3.2 Module 2: Procurement Anomaly Detection (`procurement/`)
- **`procurement_schema.py`**: Pydantic contracts for `ProcurementRecord`, `ProcurementAnomalySignal`, `ProcurementAnomalyType`, and `ProcurementRiskReport`.
- **`procurement_feature_builder.py`**: Feature engineering transformer extracting `quantity_log`, `budget_log`, `quantity_to_history_ratio`, `unit_value_inr`, and `facility_scale_index`.
- **`quantity_analyzer.py`**: Evaluates order volumes against facility typical caps and historical baselines, applying explicit mitigation rules for public tenders, RFPs, and hospital expansions.
- **`frequency_analyzer.py`**: Detects rapid reorder bursts using inquiry timestamp deltas.
- **`product_pattern_analyzer.py`**: Identifies facility-product incompatibility (e.g. clinics ordering controlled substances).
- **`procurement_anomaly_detector.py`**: Trains an unsupervised **Isolation Forest** on baseline procurement patterns and post-processes flags through contextual mitigation.

### 3.3 Module 3: Pharmaceutical Misuse-Risk Signal Analysis (`misuse/`)
- **`misuse_signal_schema.py`**: Pydantic contracts for `MisuseSignal`, `MisuseRiskProfile`, and `MisuseRiskSignalType`.
- **`intent_signal_extractor.py`**: Assesses stated clinical intent against requested therapeutic hazards and facility capabilities.
- **`requirement_consistency.py`**: Identifies requirement instability and shifting explanations across inquiry touchpoints.
- **`misuse_risk_analyzer.py`**: Consolidated analyzer enforcing demographic non-discrimination audits and producing neutral clinical summaries.

### 3.4 Module 4: Cross-Document & Cross-Lead Inconsistency Detection (`cross_validation/`)
- **`cross_validation_schema.py`**: Contracts for `CrossRecordInconsistency`, `CrossValidationReport`, and `InconsistencyCategory`.
- **`document_consistency.py`**: Detects cross-document discrepancies across uploaded invoices, registration documents, and purchase orders.
- **`lead_relationship_analyzer.py`**: Detects shared contact coordinates or addresses across distinct commercial entities in the database.
- **`entity_relationship_detector.py`**: Classifies organizational linkages (branch networks, distributors, identity conflicts) without automated merging.
- **`inconsistency_report.py`**: Assembles cross-record audit reports preserving individual entity identities.

### 3.5 Module 5: Explainable Risk Assessment Service (`assessment/`)
- **`risk_assessment_schema.py`**: Contracts for `ComprehensiveRiskAssessment`, `DimensionRiskScore`, and `ReviewPriority`.
- **`risk_score_engine.py`**: Evaluates 6 distinct analytical dimensions:
  1. Organization Consistency
  2. Contact and Identity Consistency
  3. Procurement Anomaly Level
  4. Requirement & Clinical Intent Consistency
  5. Cross-Document Consistency
  6. Evidence Completeness
- **`risk_explanation.py`**: Synthesizes primary risk drivers, mitigating factors, missing evidence, and contradictions.
- **`review_recommendation.py`**: Maps dimensional scores to compliance queues: `URGENT_INVESTIGATION`, `STANDARD_VERIFICATION`, `ROUTINE_ONBOARDING`, or `INSUFFICIENT_INFORMATION`.
- **`risk_assessment_service.py`**: Central production facade integrating Modules 1–4, generating assessments, and persisting JSON records to `AI/outputs/risk_assessments/`.

### 3.6 Module 6: Human Review & Investigation Support (`review/`)
- **`review_case_schema.py`**: Data contract for `ReviewCase` dossiers and `ReviewOutcome` statuses. Enforces `automated_rejection_prohibited = True`.
- **`investigation_checklist.py`**: Generates tailored customer clarification questions and systematic compliance officer investigation steps.
- **`evidence_summary.py`**: Compiles audit-ready investigation cases and exports dossiers to `AI/outputs/risk_reports/`.
- **`review_outcome_analyzer.py`**: Tracks adjudication outcomes, enforces policy citations for rejections, and monitors queue resolution distributions.

---

## 4. Test Suite Execution & Output Verification

### Running Phase 8 Unit Tests
```bash
python -m pytest AI/tests/test_pharma_risk_intelligence.py -v
```
Results: **12 passed in 13.15s** across 12 comprehensive unit test scenarios.

### Running Complete Workspace Test Suite
```bash
python -m pytest AI/tests backend/tests assignment_analytics/tests -q
```
Results: **143 passed, 4 skipped in 13.44s** with zero regressions.

### Jupyter Demonstration Notebook
- **`AI/notebooks/Phase_8_Pharmaceutical_Risk_Intelligence.ipynb`**:
  - 16 comprehensive sections, top-to-bottom executed with embedded outputs and matplotlib charts.
  - Demonstrates synthetic scenario evaluation, Isolation Forest training, false-positive tender mitigation, dimensional radar/bar breakdown, and compliance dossier compilation.

---

## 5. Input and Output Contracts for Backend Integration

### Primary Assessment Contract
```python
from AI.src.pharma_risk_intelligence.assessment import (
    PharmaRiskAssessmentService,
    ComprehensiveRiskAssessment,
)

service = PharmaRiskAssessmentService()

assessment: ComprehensiveRiskAssessment = service.assess_lead_risk(
    lead_id="LEAD-2026-001",
    organization_name="Care Super Specialty Hospital",
    organization_type="Multispecialty Hospital",
    requested_product="Cardiovascular Injectables",
    requested_quantity=1500,
    estimated_budget_inr=750000.0,
    purchase_intent="immediate_purchase",
    registration_id="27AAACG1234F1Z9",
    address="Andheri West, Mumbai, Maharashtra - 400058",
    email="procurement@carehospitals.com",
    phone="+91-22-26300000",
    # Pass existing decoupled metrics:
    rule_based_qualification_score=82.0,  # Phase 2
    verification_trust_score=88.0,        # Phase 3
    conversion_probability=0.74,          # Phase 6
)

print(assessment.overall_risk_level.value)       # e.g., "LOW"
print(assessment.review_priority.value)          # e.g., "ROUTINE_ONBOARDING"
print(assessment.human_investigation_required)   # e.g., False
```
