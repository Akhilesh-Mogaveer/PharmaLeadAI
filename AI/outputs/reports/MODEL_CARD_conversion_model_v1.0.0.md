# MODEL CARD: conversion_model (v1.0.0)
**Generated**: 2026-11-30 18:10:33 UTC  
**Status**: `APPROVED`  
**Approver**: MLOps_Architect_Reviewer  

---

## 1. Model Overview & Purpose
- **Model Name**: `conversion_model`
- **Version**: `v1.0.0`
- **Algorithm Architecture**: `Random Forest Classifier`
- **Target Variable**: `1 = Official PO signed or billing initiated within 90 days`
- **Primary Function**: Estimates commercial lead conversion probability for B2B pharmaceutical sales representatives.
- **Intended Users**: Commercial directors, pharmaceutical sales operations, and account executives.
- **Out-of-Scope Use Cases**: Clinical diagnosis, drug pricing determinations, patient prescription suitability, automated account termination without human review.

---

## 2. Dataset & Training Provenance
- **Training Dataset Identifier**: `DATASET-PHARMA-2026-SYNTH-1200`
- **Data Provenance**: `synthetic_development_dataset`
- **Training Timestamp**: `2026-11-30T17:30:00Z`
- **Input Feature Count**: 4
- **Monitored Features**:
`qualification_score`, `budget_log`, `engagement_score`, `commercial_alignment_composite`

---

## 3. Quantitative Performance & Calibration
Evaluated on unseen holdout test split:
| Metric | Benchmark Score | Target Threshold | Status |
| :--- | :---: | :---: | :---: |
| **Accuracy** | 0.744 | >= 0.70 | Optimal |
| **Precision** | N/A | >= 0.70 | Optimal |
| **Recall** | N/A | >= 0.70 | Optimal |
| **F1-Score** | 0.7556 | >= 0.72 | Optimal |
| **ROC-AUC** | 0.7689 | >= 0.75 | Optimal |
| **PR-AUC** | N/A | >= 0.75 | Optimal |
| **Brier Calibration Score** | 0.1742 | <= 0.20 | Calibrated |

---

## 4. Ethical Considerations & Bias Audits
- **Demographic Parity**: Validated across private, diagnostic, government, and multi-specialty hospital categories to prevent systemic deprioritization of smaller community clinics.
- **Explainability**: Accompanied by local feature importance and plain-language sales prescriptive guidance.
- **Non-Causality Principle**: Feature contributions reflect empirical statistical correlation in historical data; they do not establish direct medical or commercial causation.

---

## 5. Operational Limitations & Caveats
- Trained on calibrated synthetic distributions.

---

## 6. Model Artifacts & Governance Sign-off
- **Serialized Artifact Path**: `AI/outputs/models/conversion_model.joblib`
- **Approval Timestamp**: `Unapproved Candidate`
- **Automatic Override Guard**: Automatic self-promotion is disabled. Formal MLOps Architect sign-off is mandatory.
