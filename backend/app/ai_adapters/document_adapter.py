"""Phase 4 Adapter: Document Intelligence, Layout Extraction & OCR Pipeline.

Connects backend document uploads and raw card/text extraction endpoints directly
to `AI.src.document_intelligence`:
- `DocumentIntelligencePipeline.process_document` for PDF, PNG, JPG, CSV, XLSX files
- `extract_tokens_from_text` + `classify_document` + `extract_layout_elements` +
  `extract_lead_fields` + `analyze_extraction_confidence` + `map_extractions_to_subsystems`
  for unstructured text / business card payloads
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Union
import uuid

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now

ensure_ai_sys_path()

from AI.src.document_intelligence.confidence_analyzer import analyze_extraction_confidence  # noqa: E402
from AI.src.document_intelligence.document_classifier import classify_document  # noqa: E402
from AI.src.document_intelligence.field_extractor import extract_lead_fields  # noqa: E402
from AI.src.document_intelligence.field_mapper import map_extractions_to_subsystems  # noqa: E402
from AI.src.document_intelligence.layout_extractor import extract_layout_elements  # noqa: E402
from AI.src.document_intelligence.ocr_engine import extract_tokens_from_text  # noqa: E402
from AI.src.document_intelligence.pipeline import DocumentIntelligencePipeline  # noqa: E402
from AI.src.document_intelligence.schemas import (  # noqa: E402
    DocumentMetadata,
    DocumentProcessingResult,
    ExtractedField,
)
from AI.src.lead_intelligence.evidence_gap import analyze_evidence_gaps  # noqa: E402


def _build_provenance_manifest(
    extracted_fields_map: Dict[str, str],
    ai_fields: Dict[str, ExtractedField],
    source_ref: str,
) -> List[Dict[str, Any]]:
    """Build backend LeadFieldProvenance-compatible entries from AI ExtractedField outputs."""
    provenance: List[Dict[str, Any]] = []
    # Reverse map from AI field keys to backend CRM field keys
    key_map = {
        "organization_name": "organization_name",
        "contact_name": "contact_name",
        "designation": "contact_title",
        "email": "contact_email",
        "phone": "contact_phone",
        "city": "city",
        "state": "state",
        "product_interest": "product_interest",
        "estimated_budget": "estimated_potential_lakhs",
        "tender_notice_reference": "registration_number",
    }
    seen_backend_fields = set()

    for ai_key, f_obj in ai_fields.items():
        b_key = key_map.get(ai_key, ai_key)
        seen_backend_fields.add(b_key)
        conf = float(f_obj.confidence_score)
        status = (
            "Missing"
            if not f_obj.raw_value
            else ("Needs Human Review" if (f_obj.requires_human_review or conf < 0.85) else "Pending Verification")
        )
        provenance.append(
            {
                "field_name": b_key,
                "extracted_value": extracted_fields_map.get(b_key) if extracted_fields_map.get(b_key) is not None else f_obj.raw_value,
                "original_source": source_ref,
                "extraction_method": f_obj.extraction_method,
                "source_service": "AI.src.document_intelligence",
                "confidence": round(conf, 2),
                "confidence_level": f_obj.confidence_level.value,
                "bounding_box": f_obj.bounding_box,
                "page_number": f_obj.page_number,
                "verification_status": status,
                "verified_by_human": False,
                "review_timestamp": None,
            }
        )

    # Ensure core commercial CRM fields have provenance entries even when derived
    for b_key, val in extracted_fields_map.items():
        if b_key not in seen_backend_fields:
            conf = 0.88 if val else 0.40
            provenance.append(
                {
                    "field_name": b_key,
                    "extracted_value": str(val) if val is not None else None,
                    "original_source": source_ref,
                    "extraction_method": "ai_document_intelligence_taxonomy",
                    "source_service": "AI.src.document_intelligence",
                    "confidence": conf,
                    "verification_status": "Pending Verification" if (val and conf >= 0.85) else ("Needs Human Review" if val else "Missing"),
                    "verified_by_human": False,
                    "review_timestamp": None,
                }
            )

    return provenance


def extract_text_with_document_ai(
    raw_text: str,
    source_channel: str = "Business Card / Document Upload",
    source_reference: Optional[str] = None,
) -> Dict[str, Any]:
    """Run AI Phase 4 OCR/layout/field extraction on unstructured text or business card strings."""
    runtime = get_ai_runtime()
    src_ref = source_reference or source_channel

    def _run() -> Dict[str, Any]:
        text = (raw_text or "").strip()
        page = extract_tokens_from_text(text=text, page_number=1)
        category, class_conf = classify_document(
            text=text,
            filename=source_channel,
            file_extension="txt",
            page_count=1,
        )
        layout = extract_layout_elements(page=page)
        ai_fields = extract_lead_fields(layout_data=layout, category=category, page_number=1)
        requires_review, review_reasons = analyze_extraction_confidence(ai_fields)

        doc_meta = DocumentMetadata(
            document_id=f"DOC-TXT-{uuid.uuid4().hex[:8].upper()}",
            source_filename=source_channel,
            file_extension="txt",
            mime_type="text/plain",
            page_count=1,
            document_category=category,
            classification_confidence=class_conf,
        )
        lead_record, qual_context, evidence_chain = map_extractions_to_subsystems(
            fields=ai_fields,
            doc_metadata=doc_meta,
        )
        gap_report = analyze_evidence_gaps(lead_record)

        lower = text.lower()
        # Derive therapeutic area & entity type consistently from AI extracted record + text
        therapeutic_area = "Diagnostics"
        if any(k in lower for k in ("onco", "ngs", "ctdna", "tumor", "tumour", "cancer")):
            therapeutic_area = "Oncology"
        elif any(k in lower for k in ("cardio", "troponin", "heart")):
            therapeutic_area = "Cardiology"
        elif any(k in lower for k in ("vaccine", "vaxishield", "immunization")):
            therapeutic_area = "Vaccines"
        elif any(k in lower for k in ("neuro", "stroke", "epilepsy")):
            therapeutic_area = "Neurology"

        entity_type = "Multispecialty Hospital"
        org_type_lower = (lead_record.organization.organization_type or "").lower()
        if "distributor" in lower or "distributor" in org_type_lower:
            entity_type = "Distributor"
        elif "diagnostic" in org_type_lower or "lab" in org_type_lower:
            entity_type = "Diagnostic Laboratory"
        elif "clinic" in org_type_lower:
            entity_type = "Specialty Clinic"
        elif "research" in org_type_lower:
            entity_type = "Research Institution"
        elif "pharmacy" in org_type_lower:
            entity_type = "Pharmacy"

        budget_lakhs: Optional[float] = None
        if lead_record.estimated_budget is not None:
            # Handle whether document extractor captured Lakhs directly or INR
            raw_b = float(lead_record.estimated_budget)
            budget_lakhs = round(raw_b / 100_000.0, 2) if raw_b >= 10_000 else round(raw_b, 2)

        consent_status = (
            "Granted"
            if ("consent: granted" in lower or "consent granted" in lower)
            else "Pending Verification"
        )

        extracted_fields_map: Dict[str, Any] = {
            "organization_name": lead_record.organization.raw_name if lead_record.organization.canonical_name != "Unknown Organization" else None,
            "normalized_organization_name": lead_record.organization.normalized_name,
            "canonical_organization_name": lead_record.organization.canonical_name,
            "branch_name": lead_record.organization.branch_name,
            "registration_number": ai_fields["tender_notice_reference"].raw_value if "tender_notice_reference" in ai_fields else None,
            "contact_name": lead_record.contact.full_name if lead_record.contact.full_name != "Unknown Contact" else None,
            "contact_title": lead_record.contact.designation,
            "contact_email": lead_record.email.normalized_email or (lead_record.email.raw_email or None),
            "contact_phone": lead_record.phone.e164_format or (lead_record.phone.raw_phone or None),
            "entity_type": entity_type,
            "therapeutic_area": therapeutic_area,
            "product_interest": ", ".join(lead_record.product_interest) if lead_record.product_interest else None,
            "city": lead_record.organization.city,
            "state": lead_record.organization.state,
            "estimated_potential_lakhs": budget_lakhs,
            "consent_status": consent_status,
        }

        provenance_entries = _build_provenance_manifest(extracted_fields_map, ai_fields, src_ref)
        uncertain_fields = [
            p["field_name"] for p in provenance_entries if p["verification_status"] in ("Needs Human Review", "Missing")
        ]

        return {
            "extraction_engine": "AI Phase 4 Document Intelligence Pipeline (Layout + OCR + Phase 1 Normalizer)",
            "source_service": "AI.src.document_intelligence",
            "model_version": "phase4-docai-v1.0",
            "document_category": category.value,
            "classification_confidence": class_conf,
            "source_channel": source_channel,
            "source_reference": src_ref,
            "extracted_fields": extracted_fields_map,
            "ai_extracted_fields": {k: v.model_dump() for k, v in ai_fields.items()},
            "lead_record": lead_record.model_dump(),
            "evidence_gap_report": gap_report.model_dump(),
            "provenance_entries": provenance_entries,
            "uncertain_fields": uncertain_fields,
            "requires_human_review": True,  # Candidate extractions always await human verification
            "review_reasons": review_reasons,
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
            "notice": (
                "Candidate fields extracted by AI Phase 4 Document Intelligence. "
                "Human review and verification are mandatory before saving as a finalized CRM lead."
            ),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase4_extract_text", _run, timeout_seconds=10.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_extractor",
        "elapsed_ms": elapsed_ms,
    }


def process_document_file_with_ai(
    file_input: Union[str, Path, bytes],
    filename: Optional[str] = None,
    provided_lead_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Run full AI Phase 4 `DocumentIntelligencePipeline.process_document` on a stored PDF/Image/CSV/XLSX."""
    runtime = get_ai_runtime()

    def _service_factory() -> DocumentIntelligencePipeline:
        return DocumentIntelligencePipeline()

    def _run() -> Dict[str, Any]:
        pipeline: DocumentIntelligencePipeline = runtime.get_or_create_service(
            "phase4_document_pipeline", _service_factory
        )
        res: DocumentProcessingResult = pipeline.process_document(
            file_input=file_input,
            filename=filename,
            provided_lead_id=provided_lead_id,
        )
        return {
            "document_metadata": res.document_metadata.model_dump(),
            "extracted_fields": {k: v.model_dump() for k, v in res.extracted_fields.items()},
            "lead_record": res.lead_record.model_dump(),
            "gap_report": res.gap_report.model_dump(),
            "qualification_result": res.qualification_result.model_dump() if res.qualification_result else None,
            "verification_result": res.verification_result.model_dump() if res.verification_result else None,
            "requires_human_review": res.requires_human_review,
            "review_reasons": res.review_reasons,
            "source_service": "AI.src.document_intelligence.pipeline",
            "model_version": "phase4-docai-pipeline-v1.0",
            "input_reference": res.document_metadata.document_id,
            "is_fallback": False,
            "processed_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase4_process_document", _run, timeout_seconds=15.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    raise RuntimeError(f"AI document pipeline failed: {err}")
