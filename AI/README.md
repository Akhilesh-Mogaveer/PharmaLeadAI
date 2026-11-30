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
- Command: `python -m unittest discover -s AI/tests -p "test_lead_intelligence.py"`
- Result: **14/14 tests passing** (normalization, validation, exact match, fuzzy match, branch relation, and evidence-gap auditing).

