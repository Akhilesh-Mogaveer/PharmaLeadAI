"""Pydantic data contracts and schemas for Document Intelligence.

Provides structured models for multi-category document classification,
token-level bounding box layouts, field extraction confidences, and multi-phase AI integration.
"""

from __future__ import annotations
from datetime import datetime, timezone
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

from ..lead_intelligence.schemas import LeadRecord, EvidenceGapReport
from ..lead_qualification.schemas import LeadQualificationResult
from ..lead_verification.schemas import LeadVerificationResult


class DocumentCategory(str, Enum):
    """Supported pharmaceutical and healthcare business document types."""
    BUSINESS_CARD = "business_card"
    HOSPITAL_INQUIRY = "hospital_inquiry"
    DIAGNOSTIC_INQUIRY = "diagnostic_inquiry"
    DISTRIBUTOR_REGISTRATION = "distributor_registration"
    PURCHASE_INQUIRY = "purchase_inquiry"
    RFQ_TENDER = "rfq_tender"
    HOSPITAL_PROCUREMENT = "hospital_procurement"
    CONFERENCE_LEAD_FORM = "conference_lead_form"
    SPREADSHEET_IMPORT = "spreadsheet_import"
    GENERAL_DOCUMENT = "general_document"


class ExtractionConfidenceLevel(str, Enum):
    """Categorical classification of extraction certainty."""
    HIGH_CONFIDENCE = "high_confidence"     # Confidence >= 0.85
    MEDIUM_CONFIDENCE = "medium_confidence" # 0.65 <= Confidence < 0.85
    LOW_CONFIDENCE = "low_confidence"       # Confidence < 0.65
    NEEDS_REVIEW = "needs_review"           # Critical field with extraction risk
    NOT_FOUND = "not_found"                 # Field absent from document


class ExtractedField(BaseModel):
    """Representation of an individual field extracted from document layout/text."""
    field_name: str
    raw_value: Optional[str] = None
    normalized_value: Optional[str] = None
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    confidence_level: ExtractionConfidenceLevel = ExtractionConfidenceLevel.NOT_FOUND
    extraction_method: str = "layoutlm_qa_pairing"
    page_number: int = 1
    bounding_box: Optional[List[int]] = None  # [x0, y0, x1, y1] in pixel space
    requires_human_review: bool = False
    review_reason: Optional[str] = None


class DocumentMetadata(BaseModel):
    """Metadata describing the uploaded file and processing lifecycle."""
    document_id: str
    source_filename: str
    file_extension: str
    mime_type: str = "application/pdf"
    page_count: int = 1
    file_size_bytes: int = 0
    processed_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    document_category: DocumentCategory = DocumentCategory.GENERAL_DOCUMENT
    classification_confidence: float = 1.0


class RawDocumentPage(BaseModel):
    """Extracted text, word tokens, and 2D spatial bounding boxes for a single page."""
    page_number: int = 1
    text: str = ""
    words: List[str] = Field(default_factory=list)
    boxes: List[List[int]] = Field(default_factory=list)
    width: int = 1000
    height: int = 1000


class DocumentProcessingResult(BaseModel):
    """Complete, end-to-end outcome of document processing and subsystem integration."""
    document_metadata: DocumentMetadata
    extracted_fields: Dict[str, ExtractedField] = Field(default_factory=dict)
    lead_record: LeadRecord
    gap_report: EvidenceGapReport
    qualification_result: Optional[LeadQualificationResult] = None
    verification_result: Optional[LeadVerificationResult] = None
    requires_human_review: bool = False
    review_reasons: List[str] = Field(default_factory=list)
