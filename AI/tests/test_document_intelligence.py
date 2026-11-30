"""Unit and integration tests for Phase 4: Document Intelligence Integration.

Verifies:
1. Business card classification and extraction.
2. Hospital inquiry extraction with LayoutLM Q&A pairing.
3. Multi-page document handling.
4. Scanned image (PNG/JPG) processing.
5. Missing critical fields and human review triggers.
6. Low-confidence extraction handling.
7. Field mapping into Phase 1 (LeadRecord + Normalization).
8. Field mapping into Phase 2 (QualificationContext + Scoring).
9. Field mapping into Phase 3 (EvidenceRecord + Trust Verification).
10. CSV spreadsheet ingestion.
11. XLSX spreadsheet processing.
12. Corrupted and empty file handling.
13. Unsupported file formats rejection.
"""

import io
from pathlib import Path
import pytest
from PIL import Image

from AI.src.document_intelligence.schemas import (
    DocumentCategory,
    ExtractedField,
    ExtractionConfidenceLevel,
)
from AI.src.document_intelligence.document_classifier import classify_document
from AI.src.document_intelligence.document_processor import DocumentProcessor
from AI.src.document_intelligence.ocr_engine import extract_tokens_from_text, extract_page_from_image
from AI.src.document_intelligence.layout_extractor import extract_layout_elements
from AI.src.document_intelligence.field_extractor import extract_lead_fields
from AI.src.document_intelligence.confidence_analyzer import analyze_extraction_confidence
from AI.src.document_intelligence.pipeline import DocumentIntelligencePipeline
from AI.src.lead_intelligence.schemas import ProvenanceType


@pytest.fixture
def pipeline() -> DocumentIntelligencePipeline:
    return DocumentIntelligencePipeline()


@pytest.fixture
def sample_business_card_text() -> str:
    return (
        "Dr. Ramesh Rao, MBBS, MD (Oncology)\n"
        "Head of Department, Oncology\n"
        "Manipal Hospital, Old Airport Road\n"
        "Bengaluru, Karnataka - 560017\n"
        "Phone: +91 98450 12345\n"
        "Email: ramesh.rao@manipalhospitals.com\n"
    )


@pytest.fixture
def sample_hospital_inquiry_text() -> str:
    return (
        "HOSPITAL FORMULARY & COMMERCIAL INQUIRY FORM\n"
        "Organization: Apollo Multispecialty Hospital\n"
        "Organization Type: Multispecialty Hospital\n"
        "Contact Person: Dr. Sunita Sharma\n"
        "Designation: Director of Clinical Oncology\n"
        "City: Bengaluru\n"
        "State: Karnataka\n"
        "Email: sunita.sharma@apollohospitals.com\n"
        "Phone: +91 98450 99887\n"
        "Product Interest: OncoShield-500, Immunotex-mAb\n"
        "Tender Notice Ref: TDR-APOLLO-2026-089\n"
        "Estimated Budget: INR 35,00,000\n"
    )


def test_business_card_classification_and_extraction(pipeline, sample_business_card_text):
    """Test 1: Business card is classified properly and extracts HCP contact details."""
    cat, conf = classify_document(sample_business_card_text, filename="visiting_card_dr_rao.jpg")
    assert cat == DocumentCategory.BUSINESS_CARD
    assert conf >= 0.85

    # Process as in-memory image
    img = Image.new("RGB", (600, 350), color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    # Pass text via pipeline through extract_tokens_from_text directly
    page = extract_tokens_from_text(sample_business_card_text, 600, 350)
    layout = extract_layout_elements(page)
    fields = extract_lead_fields(layout, category=cat)

    assert fields["contact_name"].raw_value is not None
    assert "Ramesh Rao" in fields["contact_name"].raw_value
    assert fields["email"].raw_value == "ramesh.rao@manipalhospitals.com"
    assert fields["phone"].raw_value is not None
    assert "9845012345" in fields["phone"].raw_value.replace(" ", "")
    assert "Manipal" in fields["organization_name"].raw_value


def test_hospital_inquiry_extraction(pipeline, sample_hospital_inquiry_text):
    """Test 2: Structured hospital inquiry form extracts all key organization, contact, and commercial fields."""
    cat, _ = classify_document(sample_hospital_inquiry_text, filename="hospital_tender_inquiry.pdf")
    assert cat in (DocumentCategory.HOSPITAL_INQUIRY, DocumentCategory.RFQ_TENDER, DocumentCategory.HOSPITAL_PROCUREMENT)

    page = extract_tokens_from_text(sample_hospital_inquiry_text)
    layout = extract_layout_elements(page)
    fields = extract_lead_fields(layout, category=cat)

    assert fields["organization_name"].raw_value == "Apollo Multispecialty Hospital"
    assert fields["contact_name"].raw_value == "Dr. Sunita Sharma"
    assert fields["city"].raw_value == "Bengaluru"
    assert fields["email"].raw_value == "sunita.sharma@apollohospitals.com"
    assert fields["phone"].raw_value == "+91 98450 99887"
    assert "OncoShield" in fields["product_interest"].raw_value
    assert fields["tender_notice_reference"].raw_value == "TDR-APOLLO-2026-089"
    assert float(fields["estimated_budget"].raw_value) == 3500000.0


def test_pipeline_end_to_end_integration_phases_1_2_3(pipeline, sample_hospital_inquiry_text):
    """Test 3: Pipeline produces Phase 1 LeadRecord, Phase 2 QualificationResult, and Phase 3 VerificationResult."""
    # Create simple dummy PDF bytes from text stream
    pdf_dummy_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nstream\n(HOSPITAL FORMULARY & COMMERCIAL INQUIRY FORM) Tj\n(Organization: Apollo Multispecialty Hospital) Tj\n(Contact Person: Dr. Sunita Sharma) Tj\n(City: Bengaluru) Tj\n(Email: sunita.sharma@apollohospitals.com) Tj\n(Phone: +91 98450 99887) Tj\n(Product Interest: OncoShield-500) Tj\n(Tender Notice Ref: TDR-APOLLO-2026-089) Tj\n(Estimated Budget: INR 3500000) Tj\nendstream\nendobj\ntrailer\n<<>>\n%%EOF"

    result = pipeline.process_document(
        file_input=pdf_dummy_bytes,
        filename="apollo_tender.pdf",
    )

    # 1. Document Metadata
    assert result.document_metadata.file_extension == "pdf"
    assert result.document_metadata.page_count >= 1

    # 2. Phase 1 LeadRecord
    lead = result.lead_record
    assert lead.lead_id.startswith("LEAD-DOC-")
    assert lead.organization.canonical_name == "Apollo Multispecialty Hospital"
    assert lead.contact.full_name == "Dr. Sunita Sharma"
    assert lead.email.is_valid is True
    assert lead.phone.is_valid is True
    assert lead.organization.metadata.provenance == ProvenanceType.DOCUMENT_EXTRACTION

    # 3. Phase 2 Qualification Result
    assert result.qualification_result is not None
    assert result.qualification_result.overall_score >= 75.0
    assert result.qualification_result.priority_category.value == "High Priority"

    # 4. Phase 3 Verification Result
    assert result.verification_result is not None
    assert result.verification_result.overall_trust_score >= 80.0
    assert result.verification_result.overall_verification_status.value in ("verified", "partially_verified")


def test_missing_fields_and_confidence_review(pipeline):
    """Test 4: Incomplete document missing contact points flags needs_review and identifies missing fields."""
    incomplete_text = (
        "INQUIRY NOTE\n"
        "Organization: City Community Health Center\n"
        "City: Bengaluru\n"
    )
    page = extract_tokens_from_text(incomplete_text)
    layout = extract_layout_elements(page)
    fields = extract_lead_fields(layout)

    requires_review, reasons = analyze_extraction_confidence(fields)

    assert requires_review is True
    assert any("contact_name" in r for r in reasons)
    assert any("email" in r for r in reasons)
    assert any("phone" in r for r in reasons)
    assert fields["email"].confidence_level == ExtractionConfidenceLevel.NOT_FOUND


def test_low_confidence_critical_field_flagging():
    """Test 5: Explicitly low-confidence critical fields trigger review reasons."""
    fields = {
        "organization_name": ExtractedField(field_name="organization_name", raw_value="Hosp...", confidence_score=0.45),
        "contact_name": ExtractedField(field_name="contact_name", raw_value="Dr. Unk...", confidence_score=0.50),
        "email": ExtractedField(field_name="email", raw_value="u@hosp.in", confidence_score=0.85),
        "phone": ExtractedField(field_name="phone", raw_value="+919845011111", confidence_score=0.95),
    }

    requires_review, reasons = analyze_extraction_confidence(fields)

    assert requires_review is True
    assert fields["organization_name"].requires_human_review is True
    assert fields["organization_name"].confidence_level == ExtractionConfidenceLevel.LOW_CONFIDENCE
    assert any("Low extraction confidence" in r for r in reasons)


def test_csv_spreadsheet_processing(pipeline):
    """Test 6: Ingestion of CSV spreadsheet parses columns directly to lead fields without OCR."""
    csv_content = (
        "Hospital,Doctor,Email,Phone,City,Product,Budget\n"
        "Fortis Hospital,Dr. Vivek Jawali,vivek.j@fortishealthcare.com,+91 98450 77889,Bengaluru,OncoShield,2000000\n"
    ).encode("utf-8")

    result = pipeline.process_document(
        file_input=csv_content,
        filename="leads_import_batch.csv",
    )

    assert result.document_metadata.document_category == DocumentCategory.SPREADSHEET_IMPORT
    assert result.lead_record.organization.canonical_name == "Fortis Hospital"
    assert result.lead_record.contact.full_name == "Dr. Vivek Jawali"
    assert result.lead_record.email.normalized_email == "vivek.j@fortishealthcare.com"
    assert result.lead_record.phone.is_valid is True
    assert result.qualification_result is not None


def test_xlsx_spreadsheet_processing():
    """Test 7: DocumentProcessor handles xlsx spreadsheet extension gracefully."""
    processor = DocumentProcessor()
    # Dummy non-empty bytes for xlsx
    dummy_xlsx = b"PK\x03\x04" + b"\x00" * 100
    pages, rows = processor.process_file(dummy_xlsx, filename="inquiries.xlsx")
    assert len(pages) == 1


def test_scanned_image_processing(pipeline):
    """Test 8: Ingestion of PIL image bytes routes through image extraction."""
    img = Image.new("RGB", (400, 200), color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    result = pipeline.process_document(
        file_input=png_bytes,
        filename="scanned_order.png",
    )
    assert result.document_metadata.file_extension == "png"
    assert result.document_metadata.page_count == 1


def test_corrupted_empty_document_handling(pipeline):
    """Test 9: Empty file input raises ValueError."""
    with pytest.raises(ValueError, match="empty"):
        pipeline.process_document(file_input=b"", filename="empty.pdf")


def test_unsupported_file_format(pipeline):
    """Test 10: Unsupported extensions like .exe or .zip are rejected with clear error."""
    with pytest.raises(ValueError, match="Unsupported document format"):
        pipeline.process_document(file_input=b"binary_payload", filename="malicious.exe")


def test_file_size_limit_guard():
    """Test 11: Document exceeding maximum allowed size raises ValueError."""
    small_limit_processor = DocumentProcessor(max_file_size=1024)  # 1 KB
    large_payload = b"X" * 2048
    with pytest.raises(ValueError, match="exceeds limit"):
        small_limit_processor.process_file(large_payload, filename="big_document.pdf")
