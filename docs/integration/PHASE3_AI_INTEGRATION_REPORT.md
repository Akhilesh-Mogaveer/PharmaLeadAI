# PharmaLead AI — Phase 3: Backend-to-AI Service Integration Report

## 1. Architecture Overview

Phase 3 connects all existing **AI Phases 1–9** (`AI/src/`) into the FastAPI backend (`backend/app/`) through documented, explicit service adapters inside `backend/app/ai_adapters/`, without duplicating scoring, NLP, OCR, verification, ML inference, or risk logic.

```
FastAPI Endpoints (/api/v1 & /api)
  ├── /leads/normalize, /leads/duplicates/check, /leads/{id}/evidence-gaps  ──► Phase 1 Adapter
  ├── /leads (create), /leads/{id}/qualification                             ──► Phase 2 Adapter
  ├── /leads/{id}/verify                                                     ──► Phase 3 Adapter
  ├── /imports/extract, /imports/documents/{document_id}/process             ──► Phase 4 Adapter
  ├── /copilot/analyze-inquiry, /copilot/sales-dossier/{lead_id}             ──► Phase 5 Adapter
  ├── /predictions/lead-conversion, /predictions/lead-ranking                ──► Phase 6 Adapter
  ├── /monitoring/health, /monitoring/feedback, /monitoring/performance, /drift ──► Phase 7 & 9 Adapter
  └── /predictions/risk-screening                                            ──► Phase 8 Adapter
```

---

## 2. AI Adapter Modules & Connected Services

| Module | Connected AI Subsystem | Capabilities Integrated | Provenance & Guardrails |
| :--- | :--- | :--- | :--- |
| [runtime.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/runtime.py) | Runtime, Artifacts & Timeouts | Singleton service caching, `validate_ml_artifacts` (SHA256 + `model_metadata.json`), `ThreadPoolExecutor` timeout wrapper, `get_readiness_report`. | Explicit `is_fallback` & `fallback_reason` on timeouts or missing artifacts. |
| [schema_adapters.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/schema_adapters.py) | Schema Translation | Converts CRM `Lead`/`Organization`/`Contact`/`LeadFieldProvenance` into AI `LeadRecord`, `QualificationContext`, and `EvidenceRecord` (INR Lakhs -> INR). | Uses Phase 1 normalizer directly; preserves `FieldMetadata`. |
| [lead_intelligence_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/lead_intelligence_adapter.py) | Phase 1: `AI.src.lead_intelligence` | Normalization (`normalizer`), duplicate & campus/branch detection (`compare_leads`), evidence gap audit (`analyze_evidence_gaps`). | Never auto-merges duplicates. |
| [qualification_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/qualification_adapter.py) | Phase 2: `AI.src.lead_qualification` | `LeadQualificationService.qualify_lead` producing 6 factor breakdowns, confidence %, and recommended actions. | Stored in `qualification_scores` with `scoring_version="ai-phase2-v1.0"`. |
| [verification_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/verification_adapter.py) | Phase 3: `AI.src.lead_verification` | `LeadVerificationService.verify_lead` with CRM registry/consent/provenance evidence chains and cross-record conflict correlation. | Independent from Phase 2 commercial qualification score. |
| [document_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/document_adapter.py) | Phase 4: `AI.src.document_intelligence` | `DocumentIntelligencePipeline.process_document` for PDF/Image/CSV/XLSX uploads + layout/OCR extraction for card/text payloads. | Persists `RawLeadSubmission` + `LeadFieldProvenance` (`verified_by_human=False`) + `AuditLog`. |
| [sales_nlp_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/sales_nlp_adapter.py) | Phase 5: `AI.src.inquiry_intelligence` & `sales_intelligence` | Intent classification, entity/requirement extraction, executive summary, meeting prep brief, follow-up recommendations, and human-supervised email draft. | Enforces `is_automated_send_prohibited=True`. |
| [predictive_ml_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/predictive_ml_adapter.py) | Phase 6: `AI.src.predictive_ml` | `LeadPredictionService.predict_lead_from_subsystems` (trained Random Forest `conversion_model.joblib` + `preprocessor.joblib` + `ModelExplainer`) and `LeadRanker`. | Persists `PredictionResult` with `model_version`, `input_reference`, `confidence`, `generated_at`. |
| [monitoring_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/monitoring_adapter.py) | Phase 7: `AI.src.model_monitoring` | `FeedbackProcessor` (ground truth vs subjective separation), `FeedbackAnalyzer`, `PerformanceTracker`, `DriftDetector`, `ModelRegistry`. | Writes `AI_FEEDBACK_INGESTED` audit events; enforces sample sufficiency guards. |
| [risk_intelligence_adapter.py](file:///d:/user/Documents/PharmaLeadAI/backend/app/ai_adapters/risk_intelligence_adapter.py) | Phase 8: `AI.src.pharma_risk_intelligence` | `PharmaRiskAssessmentService.assess_lead_risk` (6 risk dimensions + peer anomaly checks). | Supports human investigation only; never auto-approves or auto-rejects leads. |

---

## 3. Verified Endpoints & Provenance Persistence

- `GET /api/v1/monitoring/health` — Validates Phase 1–9 imports and `AI/outputs/models` disk artifacts (`conversion_model.joblib`, `preprocessor.joblib`, `model_metadata.json`).
- `POST /api/v1/leads/normalize` — Real Phase 1 normalization.
- `POST /api/v1/leads/duplicates/check` — Real Phase 1 duplicate & campus/branch detection (`backend/app/services/duplicate_service.py`).
- `GET /api/v1/leads/{lead_id}/evidence-gaps` — Real Phase 1 evidence completeness analysis.
- `POST /api/v1/leads` — Runs real Phase 2 `LeadQualificationService` via `backend/app/services/qualification_service.py`.
- `POST /api/v1/leads/{lead_id}/verify` — Runs real Phase 3 `LeadVerificationService`.
- `POST /api/v1/imports/extract` & `POST /api/v1/imports/documents/{document_id}/process` — Runs real Phase 4 `DocumentIntelligencePipeline`.
- `POST /api/v1/copilot/analyze-inquiry` & `POST /api/v1/copilot/sales-dossier/{lead_id}` — Runs real Phase 5 Inquiry & Sales Intelligence.
- `POST /api/v1/predictions/lead-conversion` & `POST /api/v1/predictions/lead-ranking` — Runs real Phase 6 Random Forest conversion inference & ranking.
- `POST /api/v1/monitoring/feedback`, `GET /api/v1/monitoring/performance`, `POST /api/v1/monitoring/drift` — Runs real Phase 7 monitoring & drift evaluation.
- `POST /api/v1/predictions/risk-screening` — Runs real Phase 8 `PharmaRiskAssessmentService`.
