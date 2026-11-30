"""End-to-end Document Intelligence Pipeline integrating Phases 1, 2, and 3.

Processes multi-format business documents, executes layout extraction,
populates canonical Phase 1 LeadRecords, qualifies commercial opportunities (Phase 2),
and evaluates information verification trust (Phase 3).
"""

from __future__ import annotations
import os
import uuid
from pathlib import Path
from typing import Optional, List, Dict, Any, Union

from ..lead_intelligence.schemas import LeadRecord, EvidenceGapReport
from ..lead_intelligence.evidence_gap import analyze_evidence_gaps
from ..lead_qualification.schemas import LeadQualificationResult
from ..lead_qualification.service import LeadQualificationService
from ..lead_verification.schemas import LeadVerificationResult
from ..lead_verification.verification_service import LeadVerificationService

from .schemas import (
    DocumentCategory,
    DocumentMetadata,
    DocumentProcessingResult,
    ExtractedField,
    ExtractionConfidenceLevel,
    RawDocumentPage,
)
from .document_classifier import classify_document
from .document_processor import DocumentProcessor
from .layout_extractor import extract_layout_elements
from .field_extractor import extract_lead_fields
from .confidence_analyzer import analyze_extraction_confidence
from .field_mapper import map_extractions_to_subsystems


class DocumentIntelligencePipeline:
    """Integrated Document Intelligence pipeline bridging multi-modal documents into PharmaLead AI."""

    def __init__(
        self,
        qualification_service: Optional[LeadQualificationService] = None,
        verification_service: Optional[LeadVerificationService] = None,
        layoutlm_model: Optional[Any] = None,
        tokenizer: Optional[Any] = None,
        device: Optional[Any] = None,
    ) -> None:
        self.processor = DocumentProcessor()
        self.qualification_service = qualification_service or LeadQualificationService()
        self.verification_service = verification_service or LeadVerificationService()
        self.model = layoutlm_model
        self.tokenizer = tokenizer
        self.device = device

    def process_document(
        self,
        file_input: Union[str, Path, bytes],
        filename: Optional[str] = None,
        provided_lead_id: Optional[str] = None,
    ) -> DocumentProcessingResult:
        """Execute end-to-end extraction, normalization, commercial scoring, and verification."""
        # 1. Parse File into Raw Document Pages or Tabular Rows
        pages, tabular_rows = self.processor.process_file(file_input, filename=filename)
        actual_name = filename or (Path(file_input).name if isinstance(file_input, (str, Path)) else "document.pdf")
        ext = actual_name.split(".")[-1].lower() if "." in actual_name else "pdf"

        # Combine text across all pages
        full_text = "\n\n".join(p.text for p in pages)

        # 2. Document Classification
        category, class_conf = classify_document(
            text=full_text,
            filename=actual_name,
            file_extension=ext,
            page_count=len(pages),
        )

        doc_meta = DocumentMetadata(
            document_id=f"DOC-{uuid.uuid4().hex[:8].upper()}",
            source_filename=actual_name,
            file_extension=ext,
            mime_type=f"application/{ext}" if ext != "pdf" else "application/pdf",
            page_count=len(pages),
            document_category=category,
            classification_confidence=class_conf,
        )

        extracted_fields: Dict[str, ExtractedField] = {}

        # 3. Extraction Branch: Tabular vs Visual/Document
        if tabular_rows:
            # Process first row of spreadsheet as lead candidate
            row = tabular_rows[0]
            extracted_fields = self._extract_from_tabular_row(row, page_number=1)
        else:
            # Process pages
            for page in pages:
                layout = extract_layout_elements(
                    page=page,
                    model=self.model,
                    tokenizer=self.tokenizer,
                    device=self.device,
                )
                page_fields = extract_lead_fields(
                    layout_data=layout,
                    category=category,
                    page_number=page.page_number,
                )
                # Merge fields across pages without silent overwrites
                for f_name, f_val in page_fields.items():
                    if f_val.raw_value and f_name not in extracted_fields:
                        extracted_fields[f_name] = f_val

        # 4. Confidence Analysis & Review Requirements
        requires_review, review_reasons = analyze_extraction_confidence(extracted_fields)

        # 5. Connect to Phase 1: Normalization & Provenance Mapping
        lead_record, qual_context, evidence_chain = map_extractions_to_subsystems(
            fields=extracted_fields,
            doc_metadata=doc_meta,
            lead_id=provided_lead_id,
        )
        gap_report = analyze_evidence_gaps(lead_record)

        # 6. Connect to Phase 2: Commercial Lead Qualification
        qualification_res = self.qualification_service.qualify_lead(
            lead=lead_record,
            context=qual_context,
        )

        # 7. Connect to Phase 3: Information Trust & Verification Intelligence
        verification_res = self.verification_service.verify_lead(
            lead=lead_record,
            external_evidence=evidence_chain,
        )

        # Combine review triggers from extraction, gap report, and verification
        if gap_report.requires_human_verification or verification_res.requires_human_review:
            requires_review = True
            for r in gap_report.low_confidence_fields:
                review_reasons.append(f"Low confidence field: {r}")

        return DocumentProcessingResult(
            document_metadata=doc_meta,
            extracted_fields=extracted_fields,
            lead_record=lead_record,
            gap_report=gap_report,
            qualification_result=qualification_res,
            verification_result=verification_res,
            requires_human_review=requires_review,
            review_reasons=list(dict.fromkeys(review_reasons)),
        )

    def _extract_from_tabular_row(self, row: Dict[str, Any], page_number: int = 1) -> Dict[str, ExtractedField]:
        """Map spreadsheet column headers to standard pharmaceutical lead fields."""
        extracted: Dict[str, ExtractedField] = {}

        # Header aliases mapping
        mapping = {
            "organization_name": ["organization", "hospital", "institution", "company", "facility", "org_name", "hospital_name"],
            "contact_name": ["contact", "contact_person", "doctor", "name", "hcp_name", "physician", "lead_name"],
            "designation": ["designation", "title", "role", "position"],
            "email": ["email", "e-mail", "email_address", "contact_email"],
            "phone": ["phone", "mobile", "tel", "contact_no", "telephone", "phone_number"],
            "city": ["city", "location", "territory", "place"],
            "product_interest": ["product", "products", "product_interest", "molecules", "item"],
            "estimated_budget": ["budget", "estimated_budget", "deal_size", "amount", "value"],
        }

        row_lower = {k.lower().strip(): v for k, v in row.items()}

        for target_field, aliases in mapping.items():
            found_val = None
            for alias in aliases:
                if alias in row_lower and row_lower[alias]:
                    found_val = str(row_lower[alias]).strip()
                    break

            if found_val:
                extracted[target_field] = ExtractedField(
                    field_name=target_field,
                    raw_value=found_val,
                    normalized_value=found_val,
                    confidence_score=0.98,
                    confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE,
                    extraction_method="tabular_cell_mapping",
                    page_number=page_number,
                )

        return extracted
