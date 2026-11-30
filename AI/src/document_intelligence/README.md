# PharmaLead AI — Phase 4: Document Intelligence Integration

## 1. Overview & Architecture
The Document Intelligence subsystem (`AI/src/document_intelligence/`) connects visual document processing and OCR extraction directly to the commercial intelligence downstream engines of PharmaLead AI:
- **Phase 1: Lead Intelligence** (Canonical normalization, email/phone verification, duplicate & branch detection).
- **Phase 2: Explainable Lead Qualification** (Multi-factor commercial scoring, priority bands, explainability).
- **Phase 3: Lead Verification Intelligence** (Information reliability, trust scoring, cross-field conflict auditing).

By reusing the fine-tuned LayoutLM token-box architecture alongside robust spatial heuristics, regex extractors, and tabular parsers, this subsystem processes raw pharmaceutical forms, tender announcements, business cards, and spreadsheets into clean, verified commercial lead records.

---

## 2. Document Categories Supported (10 Categories)
The rule-based and keyword classifier (`document_classifier.py`) categorizes incoming documents into 10 domain types:
1. `BUSINESS_CARD`: Doctor and medical representative visiting cards.
2. `HOSPITAL_INQUIRY`: Formulary and inquiry sheets from hospital departments.
3. `DIAGNOSTIC_INQUIRY`: Pathology and diagnostic laboratory reagent requests.
4. `DISTRIBUTOR_REGISTRATION`: Stockist, C&F agent, and distributor onboarding forms.
5. `PURCHASE_INQUIRY`: General commercial institutional purchase requests.
6. `RFQ_TENDER`: Hospital tenders, notices, and quotation requests with reference IDs.
7. `HOSPITAL_PROCUREMENT`: Central hospital procurement committee requisitions.
8. `CONFERENCE_LEAD_FORM`: Medical exhibition, conference, and booth visitor inquiry slips.
9. `SPREADSHEET_IMPORT`: Tabular lead imports via CSV or Excel (.xlsx).
10. `GENERAL_DOCUMENT`: General pharmaceutical correspondences and unclassified notes.

---

## 3. Supported Input File Formats & Ingestion Guards
The ingestion processor (`document_processor.py`) handles:
- **PDF Documents (`.pdf`)**: Native multi-page extraction via `pypdf` with graceful raw content stream scanning fallback for simple or synthetic PDF streams.
- **Scanned Images (`.png`, `.jpg`, `.jpeg`)**: Image pre-processing via PIL, feeding OCR engine and LayoutLM tokens with 2D coordinates normalized to $[0, 1000]$.
- **Tabular Spreadsheets (`.csv`, `.xlsx`, `.xls`)**: Direct schema mapping of column headers (`Organization`, `Contact Name`, `Email`, `Phone`, `City`, `Budget`) into structured lead entities.
- **Security & Integrity Guards**:
  - Enforces a strict 10 MB maximum file size limit (`MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024`).
  - Guards against empty (0-byte) and corrupted file payloads with descriptive exceptions.

---

## 4. Pipeline Components
```text
AI/src/document_intelligence/
├── __init__.py                # Package exports
├── schemas.py                 # Pydantic schemas: DocumentCategory, ExtractedField, DocumentMetadata, DocumentProcessingResult
├── document_classifier.py     # Regex and keyword category classification
├── ocr_engine.py              # 2D bounding-box generation, image OCR fallback, text tokenization
├── layout_extractor.py        # LayoutLM inference adapter and spatial key-value pair heuristics
├── field_extractor.py         # Entity extraction (organization, contact, designation, email, phone, city, budget, tender ref)
├── confidence_analyzer.py     # Field-level confidence auditing and human review triggers (< 0.70 threshold)
├── field_mapper.py            # Adapter mapping extractions to Phase 1, Phase 2, and Phase 3 contracts
├── document_processor.py      # Multi-format ingestion router (PDF, PNG, JPG, CSV, XLSX)
└── pipeline.py                # End-to-end orchestration pipeline (DocumentIntelligencePipeline)
```

---

## 5. Confidence Auditing & Human Review Triggers
Each extracted field receives an `ExtractionConfidenceLevel` (`high_confidence`, `medium_confidence`, `low_confidence`, `needs_review`, `not_found`) and numeric score $[0.0, 1.0]$.
A document processing result is flagged with `requires_human_review = True` if:
1. Any critical field (`organization_name`, `contact_name`, `email`, `phone`) has confidence $< 0.70$.
2. Any critical field is completely missing (`not_found`).
3. Downstream Phase 1 evidence-gap report flags missing mandatory commercial fields.
4. Downstream Phase 3 verification detects cross-field data conflicts (e.g. territory mismatch or domain incongruence).

---

## 6. End-to-End Subsystem Mapping
- **Phase 1 Output**: Generates canonical `LeadRecord` with `ProvenanceType.DOCUMENT_EXTRACTION`, normalized hospital/clinic names, standardized medical contacts, and E.164 phone numbers.
- **Phase 2 Output**: Constructs `QualificationContext` with tender reference, estimated budget, urgency, and purchase timeline to compute commercial qualification score $[0, 100]$.
- **Phase 3 Output**: Emits structured `EvidenceRecord` chain (`SourceCategory.DOCUMENT_EXTRACTION`, `VerificationMethod.DOCUMENT_OCR_EXTRACTION`) verifying domain authenticity and calculating trust score $[0, 100]$.

---

## 7. Verification & Test Suite
Unit and integration tests are implemented in `AI/tests/test_document_intelligence.py`:
- `test_business_card_classification_and_extraction`: Business card layout and entity extraction.
- `test_hospital_inquiry_extraction`: Hospital inquiry extraction with tender ref and budget.
- `test_pipeline_end_to_end_integration_phases_1_2_3`: Verifies that processing a document generates valid Phase 1 `LeadRecord`, Phase 2 `QualificationResult`, and Phase 3 `LeadVerificationResult`.
- `test_missing_fields_and_confidence_review`: Confirms that missing contacts flag `requires_human_review`.
- `test_low_confidence_critical_field_flagging`: Confirms that low-confidence critical fields require manual review.
- `test_csv_spreadsheet_processing`: Direct tabular ingestion from CSV files.
- `test_xlsx_spreadsheet_processing`: Ingestion from Excel spreadsheets.
- `test_scanned_image_processing`: Multi-channel image ingestion with OCR tokens and boxes.
- `test_corrupted_empty_document_handling`: Rejection of 0-byte files.
- `test_unsupported_file_format`: Rejection of unsupported extensions (e.g., `.docx`).
- `test_file_size_limit_guard`: Enforcement of 10 MB maximum upload limit.

### Test Execution Command:
```powershell
python -m pytest AI/tests/test_document_intelligence.py -v
```
**Result**: 11 passed in ~13 seconds.
