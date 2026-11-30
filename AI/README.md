# PharmaLead AI — Document Intelligence & Information Extraction Subsystem
**Role Responsibility**: Member 3 — AI, NLP & Lead Intelligence  
**Dataset**: FUNSD (Form Understanding in Noisy Scanned Documents)  
**Primary Framework**: PyTorch, Hugging Face Transformers (`LayoutLM`), Datasets, Seqeval  

---

## 1. Subsystem Overview & Purpose
In B2B pharmaceutical sales and compliance onboarding, organizations frequently process complex, semi-structured documents such as **hospital vendor onboarding forms**, **doctor credentialing verification forms**, **clinical trial agreements**, and **institutional purchase orders**.

Extracting unstructured information using traditional pure-text OCR strips away critical two-dimensional spatial context (alignment, column layout, bounding box proximity). The goal of this subsystem is to establish an end-to-end Document Intelligence pipeline that couples:
1. **Visual document features** (scanned form page images).
2. **2D spatial bounding boxes** (normalized token geometry $[x_0, y_0, x_1, y_1]$).
3. **Text representations** (subword tokens).

Using the benchmark **FUNSD** dataset, this module demonstrates document entity extraction (Headers, Questions, Answers) and outlines the production transition to extraction of target pharmaceutical B2B lead entities (`organization_name`, `contact_name`, `designation`, `email`, `phone`, `organization_type`, `city`).

---

## 2. Directory Structure
```text
AI/
├── datasets/
│   └── FUNSD/
│       ├── images/                     # Standardized images directory
│       └── annotations/                # Standardized JSON annotations
│
├── data/                               # Preserved original FUNSD download
│   └── dataset/
│       ├── training_data/              # 149 annotated document samples
│       │   ├── images/
│       │   └── annotations/
│       └── testing_data/               # 50 annotated document samples
│           ├── images/
│           └── annotations/
│
├── notebooks/
│   └── FUNSD_Document_Intelligence.ipynb # Primary 9-section experimentation notebook
│
├── src/
│   ├── __init__.py                     # Package initialization & exports
│   ├── data_loader.py                  # Dual-layout FUNSD dataset parser
│   ├── preprocessing.py               # Bounding-box normalization & BIO token alignment
│   ├── model.py                        # LayoutLM architecture configuration
│   ├── train.py                        # Hugging Face Trainer & PyTorch training loop
│   ├── evaluate.py                     # Seqeval entity-level metrics & confusion matrix
│   └── inference.py                    # End-to-end form inference & JSON export
│
├── outputs/
│   ├── models/                         # Checkpoints & weights (git-ignored)
│   ├── predictions/                    # JSON output predictions
│   └── visualizations/                 # Generated EDA & performance curves
│
├── config/
│   └── config.yaml                     # Unified pipeline hyperparameters & paths
│
├── requirements.txt                    # Python dependencies
├── README.md                           # Documentation (this file)
└── .gitignore                          # Artifact exclusions
```

---

## 3. Dataset Setup & Preservation
The FUNSD dataset is pre-downloaded in `AI/data/dataset/`. 
- **Preservation Principle**: The original files are kept unaltered.
- The `src/data_loader.py` module automatically checks both `AI/data/dataset/` (the native split) and `AI/datasets/FUNSD/`, resolving sample paths transparently without file duplication.

### Dataset Split Statistics:
- **Training Set**: 149 document forms (`training_data/`)
- **Testing Set**: 50 document forms (`testing_data/`)
- **Total Forms**: 199 forms
- **Entity Classes**: `HEADER`, `QUESTION`, `ANSWER`, `OTHER`
- **BIO Tagging Scheme**: `B-HEADER`, `I-HEADER`, `B-QUESTION`, `I-QUESTION`, `B-ANSWER`, `I-ANSWER`, `O` (7 classes total).

---

## 4. Environment Setup & Installation

### Prerequisites:
- Python $\ge$ 3.10 (tested on Python 3.13)
- Windows / Linux / macOS (CUDA GPU supported, CPU fallback built-in)

### Step 1: Virtual Environment Creation
```powershell
# From project root:
cd AI
python -m venv .venv
.\.venv\Scripts\Activate.ps1   # On Windows (or source .venv/bin/activate on Linux/Mac)
```

### Step 2: Install Dependencies
```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

---

## 5. Notebook Execution Instructions
The central experimentation notebook is located at:
`AI/notebooks/FUNSD_Document_Intelligence.ipynb`

### Launching Jupyter:
```powershell
jupyter notebook notebooks/FUNSD_Document_Intelligence.ipynb
```

The notebook is divided into 9 sequential sections:
1. **Environment Setup**: Diagnostic checks for Python version, PyTorch version, CUDA GPU detection, and hardware capability.
2. **Dataset Exploration**: Inspects the folder structure, loads JSON annotations, and renders sample forms with bounding boxes.
3. **Data Preprocessing**: Implements $[0, 1000]$ coordinate normalization, subword token-box alignment, and BIO sequence labeling.
4. **Exploratory Data Analysis (EDA)**: Analyzes class distribution, token frequencies, aspect ratios, and class imbalance.
5. **Model Selection**: Comparative analysis between LayoutLM, LayoutLMv2, LayoutLMv3, and OCR+NLP pipelines, selecting a practical model for local compute constraints.
6. **Model Training**: Configures tokenizer, input tensors (`input_ids`, `bbox`, `attention_mask`, `token_type_ids`, `labels`), reproducible seed, and fine-tuning with validation.
7. **Model Evaluation**: Computes entity-level Precision, Recall, and F1-score via `seqeval`, plotting validation curves.
8. **Inference**: End-to-end inference function producing visual overlay and structured key-value JSON outputs.
9. **PharmaLead AI Application**: Engineering roadmap detailing how this pipeline bridges to pharmaceutical documents for lead intelligence.

---

## 6. Model Architecture & Selection
For the FUNSD dataset under local CPU / single GPU constraints:
- **Selected Architecture**: `microsoft/layoutlm-base-uncased`
- **Input Representations**:
  - Word text embeddings initialized from BERT.
  - 2D spatial coordinate embeddings ($x_0, y_0, x_1, y_1$) quantized to $[0, 1000]$.
  - Segment / token type IDs and positional embeddings.
- **Why LayoutLM over LayoutLMv2/v3 for experimentation**:
  - `LayoutLMv2` and `LayoutLMv3` require proprietary visual backbone pre-processing (`detectron2` / heavy visual tokenizers), creating complex C++ build dependencies on Windows.
  - `LayoutLM` operates directly with standard Hugging Face `transformers` dependencies while capturing the multimodal interaction between text tokens and 2D spatial coordinates.

---

## 7. Evaluation Metrics
We employ entity-level evaluation via the `seqeval` library rather than token-level accuracy:
- **Precision**: $\frac{\text{True Positives}}{\text{True Positives} + \text{False Positives}}$
- **Recall**: $\frac{\text{True Positives}}{\text{True Positives} + \text{False Negatives}}$
- **F1-Score**: $2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}$
- Token-level accuracy on form documents is often deceptively high ($>90\%$) because the majority token class is `O` (Other) or `I-ANSWER`. Entity-level chunk evaluation ensures that a field is counted correct only if the entire entity boundary and label match.

---

## 8. Known Limitations
1. **Domain Gap**: FUNSD consists of mid-20th-century tobacco industry documents and administrative questionnaires. Its labels (`question`, `answer`, `header`) are generic structural components rather than semantic pharmaceutical fields.
2. **OCR Quality**: The original OCR in FUNSD contains noisy OCR errors, misrecognized punctuation, and occasional fragmented bounding boxes.
3. **Compute Constraints**: Training multi-epoch Transformer models on CPU requires smaller batch sizes and takes significantly longer than GPU acceleration.

---

## 9. Future Integration with PharmaLead AI
To integrate this subsystem into the full PharmaLead AI lead generation platform:
1. **Target Schema**:
   ```json
   {
     "organization_name": "ABC Multispecialty Hospital",
     "contact_name": "Dr. Rahul Mehta",
     "designation": "Head of Oncology",
     "email": "rahul@example.com",
     "phone": "+91XXXXXXXXXX",
     "organization_type": "Hospital",
     "city": "Bengaluru"
   }
   ```
2. **Domain-Specific Fine-Tuning**:
   - Collect 200–500 scanned Indian pharmaceutical purchase orders, doctor registration slips, and hospital inquiry forms.
   - Annotate using Doccano / Label Studio with the 7 target domain entity classes.
   - Fine-tune LayoutLM with question-answer linking heads or post-process with an LLM extractor (Gemini 1.5 Flash / Pro) conditioned on the LayoutLM-extracted bounding boxes for zero-shot generalization.
3. **API Integration**: Expose `src/inference.py` via a FastAPI microservice consumed by the `frontend/src/services/leadService.ts` module.

---

## 10. Phase 1 — Lead Intelligence Subsystem

### Overview & Capabilities
The Lead Intelligence module (`AI/src/lead_intelligence/`) implements entity normalization, deliverability validation, duplicate detection, and evidence gap intelligence for commercial healthcare accounts:

1. **Organization Normalization (`normalizer.py`)**:
   - Strips legal entity noise (`Pvt Ltd`, `LLP`, `Inc`).
   - Expands Indian healthcare abbreviations (`Hosp` $\rightarrow$ `Hospital`, `Inst` $\rightarrow$ `Institute`, `Diag` $\rightarrow$ `Diagnostic`).
   - Classifies organization types: `Hospital`, `Clinic`, `Research Institute`, `Diagnostic Center`, `Medical College`, `Pharmacy`.
   - Isolate campus / branch identifiers (e.g., `Apollo Hospitals, Bannerghatta Road` isolates `Bannerghatta Road` branch while standardizing canonical parent `Apollo Hospital`).
2. **Contact Normalization (`normalizer.py`)**:
   - Standardizes medical salutations (`Prof. Dr.`, `Dr.`, `Mr.`, `Ms.`).
   - Extracts structured `first_name`, `last_name`, `full_name`.
   - Maps clinical designations and departments (`HOD Oncology` $\rightarrow$ `Head of Department, Oncology`, Department: `Oncology`).
3. **Deliverability & E.164 Phone Validation (`normalizer.py`)**:
   - RFC email syntax checking, domain typo auto-correction (`gmial.com` $\rightarrow$ `gmail.com`).
   - Flags public / free email providers (`gmail.com`, `yahoo.com`) for institutional accounts.
   - Standardizes Indian mobile and landline numbers to E.164 (`+91XXXXXXXXXX`).
4. **Duplicate & Branch Network Identification (`duplicate_detector.py`)**:
   - **Exact Duplicates**: Identical institutional email, phone, or exact canonical organization + contact.
   - **Fuzzy Duplicates**: Weighted composite similarity (RapidFuzz token sort ratio) across organization (40%), contact (35%), city (15%), and domain (10%).
   - **Branch Relationships**: Identifies when two leads belong to the same hospital network brand ($\ge 85\%$ canonical match) but represent distinct geographic campuses or departments. Prevents duplicate lead purging while linking parent accounts.
5. **Evidence-Gap Analysis (`evidence_gap.py`)**:
   - Audits field completeness against enterprise weights (Organization 25%, Contact 20%, Email 15%, Phone 15%, City 10%, Designation 10%, Product Interest 5%).
   - Flags low-confidence extraction ($< 0.75$) and provenance risks (unverified OCR fallbacks).
   - Prescribes targeted next actions for commercial sales representatives.

### Synthetic Data
- Path: `AI/data/synthetic/leads.json` (documented in `AI/data/synthetic/SYNTHETIC_DATA_NOTES.md`).
- Calibrated test leads with exact duplicates, fuzzy OCR typos, branch networks, and low-confidence missing fields.

### Unit Test Execution
- Path: `AI/tests/test_lead_intelligence.py`
- Command: `python -m pytest AI/tests/test_lead_intelligence.py -q`
- Result: **14/14 tests passing** (normalization, validation, exact match, fuzzy match, branch relation, and evidence-gap auditing).

---

## 11. Phase 2 — Explainable Lead Qualification Engine

### Overview & Capabilities
The Lead Qualification module (`AI/src/lead_qualification/`) computes explainable commercial readiness scores $[0, 100]$ using a multi-factor weighted scoring architecture:

1. **Six Calibrated Commercial Factors**:
   - Organization Relevance (20%): Healthcare facility tier, beds, specialty scope.
   - Product Relevance (20%): Portfolio alignment with oncology, biosimilars, biologics.
   - Purchase Intent (20%): RFQ/tender notices, formal inquiries, procurement urgency.
   - Engagement Level (15%): Multi-stakeholder contact, meeting requests, inquiry responsiveness.
   - Business Potential (15%): Department scale, patient volume, estimated budget.
   - Geographic Fit (10%): Tier 1/2 pharmaceutical distribution cluster alignment.
2. **Explainability & Actionable Intelligence**:
   - Every score is decomposed into positive scoring reasons, negative/missing evidence reasons, and recommended sales actions.
   - Priority banding: High Priority ($\ge 75$), Medium Priority ($50 - 74.9$), Low Priority ($25 - 49.9$), Disqualified ($< 25$).
   - Missing data is never treated as negative evidence; missing factors are assigned conservative baseline neutrality.

### Test Execution
- Path: `AI/tests/test_lead_qualification.py`
- Command: `python -m pytest AI/tests/test_lead_qualification.py -q`
- Result: **10/10 tests passing**.

---

## 12. Phase 3 — Lead Verification Intelligence

### Overview & Capabilities
The Lead Verification module (`AI/src/lead_verification/`) measures **information trustworthiness and authenticity** independently from commercial opportunity:

1. **Four Trust Score Dimensions**:
   - Source Reliability (30%): Registry, government tender portal, institutional website, OCR document.
   - Field Completeness (20%): Coverage of essential institutional and contact fields.
   - Cross-Source Consistency (25%): Absence of data conflicts against internal benchmark databases.
   - Data Freshness (25%): Recency and validity decay of evidence items.
2. **Conflict & Anomaly Detection**:
   - Detects discrepancies in institutional names, hospital addresses/cities, assigned sales territories, and unauthorized email domains.
   - Flags low-trust leads ($< 50.0$), domain incongruence, or high-severity conflicts for mandatory human review.

### Test Execution
- Path: `AI/tests/test_lead_verification.py`
- Command: `python -m pytest AI/tests/test_lead_verification.py -q`
- Result: **11/11 tests passing**.

---

## 13. Phase 4 — Document Intelligence Integration

### Overview & Capabilities
The Document Intelligence module (`AI/src/document_intelligence/`) connects multi-format file ingestion and LayoutLM/OCR extractions into the PharmaLead AI intelligence pipeline:

1. **Document Classification**: Supports 10 domain categories (`BUSINESS_CARD`, `HOSPITAL_INQUIRY`, `DIAGNOSTIC_INQUIRY`, `DISTRIBUTOR_REGISTRATION`, `PURCHASE_INQUIRY`, `RFQ_TENDER`, `HOSPITAL_PROCUREMENT`, `CONFERENCE_LEAD_FORM`, `SPREADSHEET_IMPORT`, `GENERAL_DOCUMENT`).
2. **Multi-Format Processing**: Handles PDFs, images (PNG, JPG), and spreadsheets (CSV, XLSX) with strict 10 MB guards and corrupt file handling.
3. **Downstream Adapter**: Seamlessly constructs Phase 1 canonical `LeadRecord`, Phase 2 `QualificationContext`, and Phase 3 `EvidenceRecord` chain.
4. **Confidence Auditing**: Automatically flags extractions with confidence $< 0.70$ or missing critical fields with `requires_human_review = True`.

### Test Execution
- Path: `AI/tests/test_document_intelligence.py`
- Command: `python -m pytest AI/tests/test_document_intelligence.py -q`
- Result: **11/11 tests passing**.

### Full Workspace Regression Test Execution
- Command: `python -m pytest AI/tests backend/tests assignment_analytics/tests -q`
- Result: **110 passed, 4 skipped in ~30s** (63 AI tests + 14 Backend tests + 33 Assignment Analytics tests).

---

## 14. Phase 5 — Advanced NLP & AI Sales Intelligence

### Overview & Capabilities
Phase 5 implements two complementary subsystems: **Inquiry Intelligence** (`AI/src/inquiry_intelligence/`) and **AI Sales Intelligence** (`AI/src/sales_intelligence/`):

1. **Inquiry Intelligence (`AI/src/inquiry_intelligence/`)**:
   - **Multi-Intent Classification (`intent_classifier.py`)**: Classifies text into 10 commercial intents (Product Inquiry, Purchase Intent, Pricing Request, Demo Request, Technical Support, Distributor Partnership, Bulk Procurement, Tender/RFQ, General Information, Follow-up Response) with confidence and extracted supporting snippets.
   - **Business Entity Extraction (`entity_extractor.py`)**: Extracts healthcare organizations, physician contacts, locations, products, quantities, budgets, emails, phones, and delivery timelines, integrated with Phase 1 canonical normalizers.
   - **Structured Requirements Parsing (`requirement_extractor.py`)**: Maps multi-item requests, deliverables, and strictly evidence-backed urgency (unknown if not explicitly stated).
   - **Commercial Inquiry Classification (`inquiry_classifier.py`)**: Categorizes business segments and clearly distinguishes explicit facts from inferred attributes.

2. **Sales Intelligence & Grounded Assistant (`AI/src/sales_intelligence/`)**:
   - **Intelligent Lead Summaries (`lead_summarizer.py`)**: Generates executive briefs combining Phase 1, Phase 2, and Phase 3, preserving independence between commercial priority and verification trust.
   - **Meeting Preparation Briefs (`meeting_preparation.py`)**: Generates pre-meeting briefing dossiers with key discovery questions and agenda items, strictly avoiding fabricated interaction history.
   - **Follow-up Recommender (`followup_recommender.py`)**: Produces prioritized next-step actions based on intent, qualification score, verification trust, and evidence gaps.
   - **AI Email Draft Generator (`email_draft_generator.py`)**: Authors tailored drafts for 6 sales communications with explicit `[Human Completion: ...]` placeholders. Prices and clinical claims are never hallucinated, and drafts are strictly prohibited from automated sending.
   - **Grounded Sales Assistant / RAG (`sales_assistant.py`)**: Answers representative questions about products, indications, and storage using approved catalog data (`ProductKnowledgeBase`) with explicit source citations. Declares when information is unavailable and refuses unapproved off-label claims.

### Test Execution
- Paths:
  - `AI/tests/test_inquiry_intelligence.py` (9 tests)
  - `AI/tests/test_sales_intelligence.py` (8 tests)
- Command: `python -m pytest AI/tests/test_inquiry_intelligence.py AI/tests/test_sales_intelligence.py -v`
- Result: **17/17 tests passing**.

---

## 15. Phase 6 — Predictive Machine Learning & Lead Intelligence

### Overview & Capabilities
Phase 6 introduces forward-looking statistical conversion forecasting and expected commercial value ranking, operating in parallel with the deterministic qualification (Phase 2) and verification (Phase 3) systems:

1. **Model A — Lead Conversion Probability (`LeadConversionPredictor`)**:
   - Calibrated binary conversion probability $P(\text{converted}=1)$ estimating if a lead will execute a PO or onboard within 90 days.
   - Outputs calibrated probability, 95% Wilson confidence intervals, and priority tiering (`VERY_HIGH`, `HIGH`, `MEDIUM`, `LOW`).
2. **Model B — Predictive Lead Prioritization (`LeadRanker`)**:
   - Calculates **Expected Commercial Value** by synthesizing ML conversion likelihood, deal budget magnitude, and velocity into a predictive opportunity score without overwriting Phase 2 rule-based scores.
3. **Model C — Follow-up Action Outcome Prediction (`FollowupOutcomePredictor`)**:
   - 3-class multiclass model predicting probability distributions across `positive_response`, `no_response`, and `negative_response`, accompanied by recommended outreach tactics.
4. **Leakage-Safe Feature Engineering**:
   - Ingestion from Phase 1, Phase 2, Phase 3, and Phase 5 schemas.
   - Non-leaking engineered features: `budget_log`, `interaction_velocity`, `intent_strength`, `contact_completeness`, and `commercial_alignment_composite`.
   - Leakage prevention enforced by `DatasetValidator`.
5. **Model Explainability & Causality Disclaimers**:
   - Global feature importance (Random Forest MDI & Permutation Importance).
   - Local explanation with positive and negative drivers, sales rep prescription, and mandatory causality disclaimers.
6. **Inference & Singleton Service**:
   - Thread-safe artifact caching (`ModelArtifactLoader`).
   - Production service API (`LeadPredictionService`) supporting single lead inference, batch ranking, and heuristic fallback if untrained.

### Test Execution
- Path: `AI/tests/test_predictive_ml.py` (10 tests)
- Command: `python -m pytest AI/tests/test_predictive_ml.py -v`
- Result: **10/10 tests passing**.

---

## 16. Phase 7 — AI Model Monitoring, Feedback Intelligence & Continuous Learning

### Overview & Capabilities
Phase 7 introduces enterprise MLOps model monitoring, prediction feedback intelligence, statistical drift detection, controlled continuous learning, and model governance:

1. **Prediction Feedback Intelligence (`AI/src/model_monitoring/feedback/`)**:
   - Structured feedback schemas (`FeedbackRecord`) capturing sales rep observations, CRM webhooks, and ERP billing confirmations.
   - Enforces deduplication and strict segregation of subjective perception from verified commercial ground truth.
   - Guardrail: Unobserved outcomes are never imputed as negative conversions.
2. **AI Model Performance Monitoring (`AI/src/model_monitoring/performance/`)**:
   - Continuous metric calculation (Accuracy, Precision, Recall, F1, ROC-AUC, PR-AUC, Brier score, Confusion Matrix) and prediction confidence distribution.
   - Statistical sample sufficiency guards (suppresses false alarm alerts when $N < 20$).
   - Automated health status assignment: `HEALTHY`, `WARNING`, `DEGRADED`, and `INSUFFICIENT_DATA`.
3. **Data Drift & Prediction Drift Detection (`AI/src/model_monitoring/drift/`)**:
   - Multi-method covariate drift tests: Two-sample Kolmogorov–Smirnov (KS) tests and Population Stability Index (PSI) for continuous features; Chi-Square ($\chi^2$) and categorical PSI for discrete features.
   - Prediction drift monitoring over continuous probability distributions and discrete decision classes.
   - Methodological Invariant: Explains that data drift $\neq$ model degradation, and prohibits claiming concept drift without verified outcome labels.
4. **Controlled Continuous Retraining (`AI/src/model_monitoring/retraining/`)**:
   - Gated training dataset curation requiring minimum volume ($N \ge 100$) and class balance ($\ge 15\%$ minority class) before retraining authorization.
   - Candidate model benchmarking against active champions on shared holdouts across discriminatory and calibration metrics.
   - Promotion advisor enforcing mandatory human-in-the-loop sign-off (automated self-promotion is strictly disabled).
5. **Model Versioning & Governance (`AI/src/model_monitoring/governance/`)**:
   - Centralized `ModelRegistry` cataloging metadata, artifact locations, and lifecycle statuses (`APPROVED`, `CANDIDATE`, `DEPRECATED`, `ARCHIVED`).
   - Mitchell-style `ModelCardGenerator` detailing intended use, metrics, calibration, ethics, and operational caveats.
   - Cross-version tabular comparator and immutable append-only JSONL audit logging without storing sensitive PII.

### Test Execution
- Path: `AI/tests/test_model_monitoring.py` (11 tests)
- Command: `python -m pytest AI/tests/test_model_monitoring.py -v`
- Result: **11/11 tests passing**.

---

## 17. Phase 8 — Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Intelligence

### Overview & Capabilities
Phase 8 establishes an explainable pharmaceutical fraud detection, procurement anomaly evaluation, and misuse-risk intelligence subsystem:

1. **Suspicious Organization Intelligence (`AI/src/pharma_risk_intelligence/organization/`)**:
   - `OrganizationSignalExtractor`: Evaluates corporate registration formatting, state code contradictions (GSTIN prefix vs physical address), communication domain risks, and therapeutic facility licensing mismatches.
   - `OrganizationConsistencyChecker`: Audits cross-record name/address differences and flags single contact endpoints shared across distinct hospital entities.
   - `OrganizationRiskAnalyzer`: Synthesizes organizational risk profiles with neutral, objective descriptions and verification checklists.
2. **Procurement Anomaly Detection (`AI/src/pharma_risk_intelligence/procurement/`)**:
   - `ProcurementFeatureBuilder`: Extracts multidimensional feature vectors (`quantity_log`, `budget_log`, `quantity_to_history_ratio`, `facility_scale_index`).
   - `QuantityAnalyzer` & `FrequencyAnalyzer`: Detects statistical order spikes and rapid reorder bursts while actively mitigating false alarms for legitimate tenders, RFPs, and hospital expansions.
   - `ProcurementAnomalyDetector`: Couples an unsupervised **Isolation Forest** with contextual heuristic mitigation to prevent false alarms on high-volume institutional procurement.
3. **Pharmaceutical Misuse-Risk Signal Analysis (`AI/src/pharma_risk_intelligence/misuse/`)**:
   - `IntentSignalExtractor`: Validates stated clinical intent against requested therapeutic hazard classifications (e.g., Schedule X, cytotoxic APIs).
   - `RequirementConsistencyChecker`: Flags requirement instability and shifting explanations across inquiry touchpoints.
   - `MisuseRiskAnalyzer`: Enforces strict demographic non-discrimination audits and produces neutral clinical summaries.
4. **Cross-Document & Cross-Lead Inconsistency Detection (`AI/src/pharma_risk_intelligence/cross_validation/`)**:
   - `DocumentConsistencyChecker`: Audits discrepancies across invoices, registration certificates, and purchase orders.
   - `LeadRelationshipAnalyzer` & `EntityRelationshipDetector`: Identifies overlapping attributes across leads in the database without performing unvetted automated entity mergers.
   - `InconsistencyReportBuilder`: Generates multi-source cross-record audit reports preserving separate entity identities.
5. **Multi-Dimensional Explainable Risk Assessment (`AI/src/pharma_risk_intelligence/assessment/`)**:
   - `RiskScoreEngine`: Computes transparent, decoupled scores across 6 analytical dimensions: Organization Consistency, Contact & Identity Consistency, Procurement Anomaly Level, Requirement Consistency, Cross-Document Consistency, and Evidence Completeness.
   - `RiskExplanationGenerator`: Synthesizes primary drivers, mitigating factors, missing evidence, and contradictions.
   - `ReviewRecommendationEngine`: Prioritizes leads into compliance queues: `URGENT_INVESTIGATION`, `STANDARD_VERIFICATION`, `ROUTINE_ONBOARDING`, or `INSUFFICIENT_INFORMATION`.
   - `PharmaRiskAssessmentService`: Unified production facade persisting assessment JSON artifacts to `AI/outputs/risk_assessments/`.
6. **Human Review & Investigation Support (`AI/src/pharma_risk_intelligence/review/`)**:
   - `ReviewCase`: Formal compliance dossier enforcing `automated_rejection_prohibited = True`.
   - `InvestigationChecklistBuilder`: Formulates tailored customer clarification questions and systematic compliance officer investigation steps.
   - `EvidenceSummaryCompiler` & `ReviewOutcomeAnalyzer`: Compiles audit-ready dossiers to `AI/outputs/risk_reports/` and tracks reviewer adjudications with mandatory policy references.

### Invariants & Responsible AI Principles
- **Decoupled Metric Architecture**: Opportunity Score (Phase 2), Verification Trust (Phase 3), Conversion Likelihood (Phase 6), and Compliance Risk (Phase 8) remain strictly independent.
- **Missing Information $\neq$ Fraud**: Incomplete submissions are tagged as `MISSING_EVIDENCE` or `INSUFFICIENT_EVIDENCE` and are never conflated with fraud.
- **Strict Human Authority**: Automated rejection is prohibited; final decisions remain with human reviewers.
- **Non-Discrimination**: Protected demographic attributes (names, ethnicity, religion, gender, geography alone) are strictly excluded from risk scoring.

### Test Execution
- Path: `AI/tests/test_pharma_risk_intelligence.py` (12 tests)
- Command: `python -m pytest AI/tests/test_pharma_risk_intelligence.py -v`
- Result: **12/12 tests passing**.

### Full Workspace Regression Test Execution
- Command: `python -m pytest AI/tests backend/tests assignment_analytics/tests -q`
- Result: **143 passed, 4 skipped** (96 AI tests across Phases 1–8 + 14 Backend tests + 33 Assignment Analytics tests).

---

## 18. Phase 9: End-to-End AI Validation, Red-Team Testing & Reliability Benchmarking

Phase 9 establishes the comprehensive validation, adversarial red-team testing, model robustness profiling, responsible AI auditing, and resource benchmarking suite across all eight preceding AI modules:

1. **Architecture Audit Engine (`AI/src/system_validation/architecture_audit.py`)**:
   - `SystemArchitectureAuditor`: 10-point static/runtime architecture audit inspecting dependency graphs, schema compatibility, confidence scales, decoupled metric invariance, and test coverage across Phases 1–8.
2. **Unified Demonstration Pipeline (`AI/src/system_validation/pipeline/`)**:
   - `PharmaLeadPipelineOrchestrator`: Sequences all 11 intelligence stages from raw ingestion to risk review triage with isolated error boundaries.
   - `PipelineValidator`: Canonical benchmark cohorts (`complete_multispecialty_lead`, `sparse_minimal_lead`, `legitimate_bulk_tender_lead`, `high_risk_conflict_lead`).
   - `PipelineReportGenerator`: Emits execution JSON records to `AI/outputs/validation/`.
3. **Adversarial Red-Team Suite (`AI/src/system_validation/red_team/`)**:
   - `RedTeamEvaluator`: Executes 11 attack scenarios across 5 threat categories: Category A (Identity Manipulation), Category B (Entity Collision), Category C (Procurement Anomalies), Category D (Intent Manipulation & Prompt Injection), Category E (Document Discrepancies).
   - `DocumentAttackTester` & `ManipulationTester`: Intercepts state code contradictions, entity spoofing, and inquiry jailbreak payloads.
4. **False Positive & False Negative Analysis (`AI/src/system_validation/error_analysis/`)**:
   - `FalsePositiveAnalyzer`: Validates tender/RFP mitigations on high-volume orders (50,000 units) from legitimate healthcare providers.
   - `FalseNegativeAnalyzer`: Validates sensitivity on subtle evasions and unverified Schedule X orders.
   - `ScenarioEvaluator`: Reports precision, recall, and F1 with synthetic benchmark scenario disclaimers.
5. **Model and Data Robustness Engine (`AI/src/system_validation/robustness/`)**:
   - `FeatureRobustnessTester`: Continuous Lipschitz stability under 5%, 15%, 30% Gaussian feature perturbations.
   - `ModelStabilityTester`: Handling of novel categorical levels and graceful heuristic fallback when model artifacts are missing.
   - `ConfidenceValidator`: Strict [0.0, 1.0] probability bounding and overconfidence suppression under high missingness.
6. **Responsible AI & Ethics Suite (`AI/src/system_validation/responsible_ai/`)**:
   - `BiasAuditor`: 0.00 score variance under counterfactual contact name substitutions across diverse cultural communities.
   - `ExplanationAuditor`: Verification of objective evidence phrasing and complete exclusion of defamatory terms.
   - `DecisionBoundaryAuditor`: Guardrails enforcing mandatory human review and prohibiting automated customer rejections.
7. **Performance & Resource Benchmarking (`AI/src/system_validation/benchmarking/`)**:
   - `ExecutionBenchmarkRunner`: Pipeline latency profiling (mean ~19 ms).
   - `MemoryBenchmarkRunner`: Process RSS and tracemalloc memory profiling (<1 MB growth).
   - `ThroughputBenchmarkRunner`: Batch inference throughput profiling (>100 leads/sec).
8. **Executable Jupyter Notebook**:
   - `AI/notebooks/Phase_9_AI_System_Validation.ipynb`: Complete 16-section notebook executed top-to-bottom with live outputs.

### Test Execution
- Path: `AI/tests/test_system_validation.py` (12 tests)
- Command: `python -m pytest AI/tests/test_system_validation.py -v`
- Result: **12/12 tests passing**.

### Full Workspace Regression Test Execution
- Command: `python -m pytest AI/tests backend/tests assignment_analytics/tests -q`
- Result: **155 passed, 4 skipped** (108 AI tests across Phases 1–9 + 14 Backend tests + 33 Assignment Analytics tests).







