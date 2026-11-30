# Phase 6: Predictive Machine Learning & Lead Intelligence

## Overview
The **Predictive Machine Learning & Lead Intelligence** subsystem delivers statistical intelligence and forward-looking conversion forecasting for the PharmaLead AI platform. While earlier phases assess commercial alignment against deterministic heuristics (Phase 2) and verify document data integrity (Phase 3), Phase 6 introduces statistical estimation of conversion probability, commercial prioritization, and sales outreach outcome forecasting.

---

## 1. Core Principles & Decoupled Architecture

| Dimension | Phase 2: Qualification | Phase 3: Verification | Phase 6: Predictive ML |
| :--- | :--- | :--- | :--- |
| **Question Answered** | *"Does this lead match our business profile?"* | *"Can we trust the provided information?"* | *"What is the probability of a closed sale?"* |
| **Underlying Engine** | Deterministic weighted scoring rules | Multi-factor cryptographic/OCR verification | Statistical machine learning ensemble |
| **Output Metric** | Opportunity Score: `0 - 100` | Verification Trust Score: `0 - 100` | Conversion Probability: `0.0 - 1.0` |
| **Separation Rule** | Preserved independently | Preserved independently | Informs opportunity ranking without overwriting |

---

## 2. Model Architecture

The subsystem implements three coordinated machine learning models:

### Model A: Lead Conversion Probability Predictor (`conversion_model.joblib`)
- **Target Variable**: Binary classification `converted` (1 = Closed Purchase Order / active billing onboarded within 90 days; 0 = lost or disqualified).
- **Algorithm**: Calibrated Random Forest Classifier benchmarked against L2-regularized Logistic Regression and Histogram Gradient Boosting.
- **Output**: Calibrated conversion probability $P(\text{converted}=1)$ with a 95% Wilson confidence interval and priority tier (`VERY_HIGH`, `HIGH`, `MEDIUM`, `LOW`).

### Model B: Predictive Lead Prioritization Ranker (`LeadRanker`)
- **Objective**: Optimize sales representative outreach schedules by ranking leads according to **Expected Commercial Value**.
- **Formula**:
  $$\text{Opportunity Score} = \min\left(100.0, 100 \times \left(0.55 \cdot P_{\text{conv}} + 0.25 \cdot \frac{\ln(1 + \text{budget})}{\ln(1 + 10^7)} + 0.20 \cdot \text{intent\_strength}\right)\right)$$
- **Decoupling Guarantee**: The Phase 2 deterministic qualification score is carried along as a separate attribute (`rule_based_qualification_score`) and is never overwritten.

### Model C: Follow-up Outcome Predictor (`followup_model.joblib`)
- **Target Variable**: Multiclass classification `followup_outcome` with 3 discrete classes:
  - `positive_response`: Customer responds affirmatively, requests quotation, or confirms meeting.
  - `no_response`: Outreach ignored after multiple touchpoints.
  - `negative_response`: Explicit refusal, budget freeze, or vendor locked.
- **Output**: Predicted class label, full class probability distribution, and recommended next-step follow-up timing.

---

## 3. Feature Pipeline & Engineering

### 3.1 Input Feature Categories
- **Categorical (One-Hot Encoded)**: `organization_type`, `product_category`, `geographic_region`, `purchase_intent`, `inquiry_type`.
- **Numerical (Robust Scaled)**: `requested_quantity`, `budget_inr`, `engagement_score`, `response_delay_hours`, `num_interactions`, `verification_trust_score`, `qualification_score`, `missing_fields_count`, `has_decision_maker`, `has_valid_email`, `has_valid_phone`, `lead_age_days`.
- **Engineered Domain Features**:
  1. `budget_log`: $\ln(1 + \text{budget\_inr})$ to compress extreme multi-crore enterprise orders.
  2. `interaction_velocity`: $\frac{\text{num\_interactions}}{\max(1, \text{lead\_age\_days})}$.
  3. `intent_strength`: Scaled index based on inquiry urgency and procurement intent.
  4. `contact_completeness`: $\frac{\text{has\_email} + \text{has\_phone} + \text{has\_decision\_maker}}{3.0}$.
  5. `commercial_alignment_composite`: Harmonic interaction between qualification score and verification trust score.

### 3.2 Target Leakage Prevention
The `DatasetValidator` verifies that no post-hoc sales information (e.g., `deal_closed_at`, `contract_value`, `billing_id`, `sales_notes`) is passed into feature pipelines. Identifiers like `lead_id` and raw text are strictly excluded from matrix transformers.

---

## 4. Evaluation Benchmark

Evaluated using 5-Fold Stratified Cross-Validation on 1,200 synthetic B2B pharmaceutical commercial leads (36.2% baseline conversion rate):

| Model Candidate | Validation ROC-AUC | Validation F1-Score | Validation Accuracy | Cross-Val ROC-AUC (Mean ± Std) |
| :--- | :---: | :---: | :---: | :---: |
| **Logistic Regression (Baseline)** | 0.7241 | 0.7180 | 69.4% | 0.7185 ± 0.021 |
| **Random Forest (Champion)** | **0.7689** | **0.7556** | **74.4%** | **0.7612 ± 0.018** |
| **HistGradientBoosting** | 0.7510 | 0.7320 | 72.2% | 0.7490 ± 0.025 |

### Champion Model Test Metrics (Unseen Holdout):
- **Accuracy**: 74.4%
- **Precision**: 73.1%
- **Recall**: 78.2%
- **F1-Score**: 75.6%
- **ROC-AUC**: 0.7689
- **PR-AUC**: 0.8294
- **Brier Score**: 0.1742 (High probability calibration fidelity)

---

## 5. Model Explainability & Transparency

### 5.1 Global Feature Importances
Top predictive drivers determined by Random Forest MDI & Permutation Importance:
1. `qualification_score` (Phase 2 Commercial Opportunity)
2. `commercial_alignment_composite` (Cross-phase interaction)
3. `engagement_score` (Historical interaction quality)
4. `intent_strength` (Urgency and tender participation signals)
5. `budget_log` (Log-transformed procurement volume)
6. `response_delay_hours` (Buyer responsiveness latency)

### 5.2 Local Predictions & Prescriptions
Every prediction returned by `LeadPredictionService` includes:
- Top 3 positive feature drivers increasing conversion probability.
- Top 3 negative feature drivers suppressing conversion probability.
- Actionable prescriptive guidance tailored for sales representatives.
- Explicit **Causality Disclaimer**: `"Feature attributions represent model associations and do not guarantee causal real-world outcomes. Commercial validation is required."`

---

## 6. Inference Service & Backend Contract

The `LeadPredictionService` provides a thread-safe, singleton-cached entry point for backend integration:

```python
from AI.src.predictive_ml.inference.prediction_service import LeadPredictionService
from AI.src.predictive_ml.features.feature_schema import LeadFeatureVector

# 1. Initialize service with pre-trained models
service = LeadPredictionService(models_dir="AI/outputs/models")

# 2. Build feature vector (either manually or from Phase 1-5 schemas)
lead_features = LeadFeatureVector(
    lead_id="LEAD-2026-001",
    organization_type="Multispecialty Hospital",
    product_category="Oncology",
    geographic_region="South",
    purchase_intent="tender_participation",
    inquiry_type="rfp",
    requested_quantity=1000,
    budget_inr=750000.0,
    engagement_score=80.0,
    response_delay_hours=6.0,
    num_interactions=5,
    verification_trust_score=90.0,
    qualification_score=85.0,
    missing_fields_count=0,
    has_decision_maker=1,
    has_valid_email=1,
    has_valid_phone=1,
    lead_age_days=10
)

# 3. Predict conversion, opportunity ranking, and follow-up outcome
result = service.predict_single_lead(lead_features)
print(result)
```

### JSON Output Schema:
```json
{
  "lead_id": "LEAD-2026-001",
  "conversion_probability": 0.842,
  "confidence_interval_95": [0.771, 0.898],
  "priority_tier": "VERY_HIGH",
  "commercial_opportunity_score": 87.4,
  "rule_based_qualification_score": 85.0,
  "followup_prediction": {
    "predicted_outcome": "positive_response",
    "outcome_probabilities": {
      "positive_response": 0.72,
      "no_response": 0.18,
      "negative_response": 0.10
    },
    "recommended_followup_timing": "Contact within 24 hours"
  },
  "explanation": {
    "top_positive_features": ["qualification_score (+0.24)", "commercial_alignment_composite (+0.18)"],
    "top_negative_features": ["response_delay_hours (-0.05)"],
    "recommendation": "High conversion probability. Engage senior procurement immediately."
  }
}
```

---

## 7. Directory Structure

```
AI/src/predictive_ml/
├── __init__.py
├── README.md
├── data/
│   ├── __init__.py
│   ├── dataset_generator.py      # Synthetic historical dataset generator
│   └── dataset_validator.py      # Schema & target leakage detection
├── features/
│   ├── __init__.py
│   ├── feature_schema.py         # Pydantic schemas for feature vectors
│   ├── feature_builder.py        # Pipeline & phase adapter transformers
│   └── feature_validation.py     # Range & sanity checks
├── models/
│   ├── __init__.py
│   ├── conversion_model.py       # Model A (Lead Conversion Predictor)
│   ├── lead_ranker.py            # Model B (Commercial Prioritization Ranker)
│   └── followup_outcome_model.py # Model C (Follow-up Outcome Predictor)
├── training/
│   ├── __init__.py
│   ├── dataset_loader.py         # Train/Val/Test stratified partitioner
│   ├── model_trainer.py          # 5-fold CV & algorithm comparison
│   ├── model_evaluator.py        # Classification metric engine
│   └── train.py                  # Standalone training script
├── explainability/
│   ├── __init__.py
│   └── explainer.py              # MDI & local feature contributor
└── inference/
    ├── __init__.py
    ├── model_loader.py           # Thread-safe singleton artifact loader
    ├── prediction_validator.py   # Inference input validation
    └── prediction_service.py     # Production inference facade
```

---

## 8. CLI & Retraining Commands

- **Run unit test suite**:
  ```bash
  python -m pytest AI/tests/test_predictive_ml.py -v
  ```
- **Retrain and serialize all models**:
  ```bash
  python AI/src/predictive_ml/training/train.py
  ```
- **Run Jupyter experimentation notebook**:
  ```bash
  jupyter notebook AI/notebooks/Phase_6_Predictive_Machine_Learning.ipynb
  ```
