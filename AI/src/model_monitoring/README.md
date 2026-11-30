# Phase 7: AI Model Monitoring, Feedback Intelligence & Continuous Learning

## 1. Overview & Architecture
The **Model Monitoring, Feedback Intelligence & Continuous Learning** subsystem establishes production-grade observability, telemetry feedback, statistical drift detection, controlled continuous learning, and model governance for PharmaLead AI.

Operating in parallel with the inference subsystems, Phase 7 ensures that deployed predictive models remain accurate, calibrated, and compliant throughout their commercial lifecycle without conflating qualitative sales feedback with confirmed ground truth.

---

## 2. Architectural Pillars & Core Principles

```
AI/src/model_monitoring/
├── feedback/               # Module 1: Prediction feedback validation & analysis
├── performance/            # Module 2: Model performance tracking & degradation alerts
├── drift/                  # Module 3: Feature covariate drift & prediction drift detection
├── retraining/             # Module 4: Controlled candidate model retraining & promotion gating
└── governance/             # Module 5: Centralized model registry, model cards & audit logs
```

### Core Invariants & Boundaries
1. **Separation of Subjective Perception from Ground Truth**:
   - Qualitative sales feedback (e.g. *"Sales rep felt lead was cold"*) is treated as diagnostic telemetry and is strictly excluded from quantitative metric evaluation.
   - Ground truth requires authoritative verification via ERP billing feeds, signed POs, or formal CRM audit records.
2. **Strict Non-Negative Invariance**:
   - Unobserved outcomes (e.g. leads still in progress or lost contact) are never imputed as negative conversion outcomes.
3. **Drift $\neq$ Performance Decay**:
   - Data drift (covariate shift) and prediction drift (output shift) indicate changing market conditions or demographic evolution. They do **not** imply that the model is failing; concept drift and degradation require verified ground-truth performance evaluation.
4. **Prohibition of Automated Promotion**:
   - Automated self-promotion is disabled. Every model promotion recommendation requires explicit human-in-the-loop sign-off by an authorized MLOps Architect.

---

## 3. Subsystem Breakdown

### 3.1 Module 1: Prediction Feedback Intelligence (`feedback/`)
- **`feedback_schema.py`**: Pydantic data contracts for feedback records, source categories (`ERP_BILLING_FEED`, `CRM_WEBHOOK`, `SALES_REP`, `AUDIT_REVIEW`), and analytical summaries.
- **`feedback_validator.py`**: Enforces required fields, deduplicates feedback IDs, and segregates verified ground-truth records from subjective perceptions.
- **`feedback_processor.py`**: Ingests, routes, and partitions incoming telemetry into verified evaluation data vs. qualitative review streams.
- **`feedback_analyzer.py`**: Computes sales representative agreement rates and identifies demographic discrepancy clusters across hospital tiers.

### 3.2 Module 2: AI Model Performance Monitoring (`performance/`)
- **`metrics_calculator.py`**: Computes full classification and calibration metrics (Accuracy, Precision, Recall, F1, ROC-AUC, PR-AUC, Brier score, Confusion Matrix) with **statistical sample sufficiency guards** (suppresses evaluation if $N < 20$ to prevent high-variance false alerts).
- **`performance_tracker.py`**: Maintains historical evaluation snapshots across configurable monitoring windows (daily, weekly, monthly).
- **`performance_analyzer.py`**: Compares active window metrics against deployment baselines and assigns health statuses: `HEALTHY`, `WARNING`, `DEGRADED`, or `INSUFFICIENT_DATA`.
- **`monitoring_report.py`**: Exports executive monitoring reports to `AI/outputs/reports/`.

### 3.3 Module 3: Data Drift & Prediction Drift Detection (`drift/`)
- **`feature_drift.py`**:
  - Continuous features (`budget_inr`, `response_delay_hours`, `qualification_score`, `engagement_score`): Two-sample Kolmogorov–Smirnov (KS) tests and Population Stability Index (PSI).
  - Categorical attributes (`organization_type`, `product_category`, `purchase_intent`, `geographic_region`): Chi-Square ($\chi^2$) tests and categorical PSI.
- **`prediction_drift.py`**: Monitors shifts in continuous conversion probabilities and discrete decision classes.
- **`drift_detector.py`**: Coordinates multi-feature audits against reference baselines and attaches mandatory causality disclaimers.
- **`drift_report.py`**: Exports comprehensive drift audits to `AI/outputs/reports/`.

### 3.4 Module 4: Controlled Model Retraining (`retraining/`)
- **`training_data_builder.py`**: Audits retrain dataset readiness, requiring minimum volume ($N \ge 100$) and class balance ($\ge 15\%$ minority class) before retraining authorization.
- **`candidate_evaluator.py`**: Benchmarks candidate retrained models alongside active champions on shared holdout evaluation data.
- **`model_promotion.py`**: Evaluates promotion gating rules ($\Delta \text{F1} \ge +0.005$, $\Delta \text{ROC-AUC} \ge +0.005$, Brier regression $\ge -0.020$) and generates formal recommendations (`PROMOTION_RECOMMENDED`, `INSUFFICIENT_IMPROVEMENT`, `PROMOTION_REJECTED`).
- **`retraining_manager.py`**: Orchestrates end-to-end retraining with explicit development demonstration disclosures.

### 3.5 Module 5: Model Versioning & Governance (`governance/`)
- **`model_registry.py`**: Catalog of registered models, artifact paths, dataset identifiers, and lifecycle statuses (`APPROVED`, `CANDIDATE`, `DEPRECATED`, `ARCHIVED`).
- **`model_card_generator.py`**: Generates standardized Model Cards (Mitchell et al.) detailing intended use, quantitative performance, calibration, ethical safeguards, and operational limitations.
- **`model_comparison.py`**: Side-by-side tabular comparison of architectures, datasets, and performance deltas across model versions.
- **`audit_logger.py`**: Immutable, append-only JSONL audit log capturing all lifecycle actions without storing sensitive PII.

---

## 4. Test Suite Execution

Run Phase 7 unit tests:
```bash
python -m pytest AI/tests/test_model_monitoring.py -v
```

Run complete AI subsystem test suite (84 tests):
```bash
python -m pytest AI/tests -q
```

Run full workspace regression test suite:
```bash
python -m pytest AI/tests backend/tests assignment_analytics/tests -q
```
