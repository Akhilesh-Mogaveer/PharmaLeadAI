from decimal import Decimal
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import LeadFieldProvenance, RawLeadSubmission, UploadedDocument
from app.models.iam import User
from app.services.audit_service import record_audit_event
from app.services.extraction_service import extract_lead_fields_with_provenance
from app.services.upload_service import validate_and_store_upload
from app.utils.responses import api_response

router = APIRouter()


class ExtractionRequest(BaseModel):
    raw_text: str = Field(..., min_length=5, max_length=20000)
    source_channel: str = "Business Card / Document Upload"
    source_reference: Optional[str] = None
    persist_submission: bool = True


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = await validate_and_store_upload(db, file, current_user)
    record_audit_event(
        db,
        action="DOCUMENT_UPLOADED",
        entity_type="UploadedDocument",
        entity_id=doc.id,
        actor=current_user,
        metadata={"filename": doc.original_filename, "size_bytes": doc.size_bytes, "extension": doc.extension},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(doc)
    return api_response(doc, message="Document validated and stored securely.")


@router.post("/extract", status_code=status.HTTP_201_CREATED)
def extract_lead_from_text_or_card(
    payload: ExtractionRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = extract_lead_fields_with_provenance(
        raw_text=payload.raw_text,
        source_channel=payload.source_channel,
        source_reference=payload.source_reference,
    )
    submission_id = None
    if payload.persist_submission:
        sub = RawLeadSubmission(
            source_channel=payload.source_channel,
            raw_payload={"raw_text": payload.raw_text},
            extracted_fields=result["extracted_fields"],
            extraction_status="Pending Review",
            submitted_by_id=current_user.id,
        )
        db.add(sub)
        db.flush()
        submission_id = sub.id
        for p in result["provenance_entries"]:
            db.add(
                LeadFieldProvenance(
                    submission_id=sub.id,
                    field_name=p["field_name"],
                    extracted_value=p["extracted_value"],
                    source_service=p["extraction_method"],
                    confidence=Decimal(str(p["confidence"])),
                    source_reference=p["original_source"],
                    verified_by_human=False,
                )
            )
        record_audit_event(
            db,
            action="DOCUMENT_FIELDS_EXTRACTED",
            entity_type="RawLeadSubmission",
            entity_id=sub.id,
            actor=current_user,
            metadata={"uncertain_fields": result["uncertain_fields"]},
            correlation_id=getattr(request.state, "request_id", None),
        )
        db.commit()

    result["submission_id"] = submission_id
    return api_response(result, message="Candidate fields extracted with provenance for human verification.")


@router.get("/documents")
def list_uploaded_documents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(UploadedDocument)
    total = q.count()
    docs = q.order_by(UploadedDocument.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return api_response(docs, meta={"total": total, "page": page, "page_size": page_size})


@router.post("/documents/{document_id}/process", status_code=status.HTTP_201_CREATED)
def process_uploaded_document(
    document_id: str,
    request: Request,
    persist_submission: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Phase 4: Run DocumentIntelligencePipeline on a stored PDF/Image/CSV/XLSX upload."""
    doc = db.query(UploadedDocument).filter(UploadedDocument.id == document_id).first()
    if not doc:
        raise AppException("Uploaded document not found.", status_code=404, code="DOCUMENT_NOT_FOUND")

    settings = get_settings()
    file_path = (Path(settings.UPLOAD_STORAGE_DIR).resolve() / doc.stored_filename).resolve()
    if not file_path.exists():
        raise AppException("Stored document binary missing from storage.", status_code=404, code="DOCUMENT_FILE_MISSING")

    from app.ai_adapters.document_adapter import process_document_file_with_ai

    try:
        result = process_document_file_with_ai(file_input=file_path, filename=doc.original_filename)
    except Exception as exc:
        raise AppException(f"Document intelligence processing failed: {exc}", status_code=422, code="DOCUMENT_PROCESSING_FAILED")

    submission_id = None
    if persist_submission:
        extracted_summary = {
            k: v.get("raw_value") for k, v in result.get("extracted_fields", {}).items() if v.get("raw_value") is not None
        }
        sub = RawLeadSubmission(
            source_channel=f"Document Upload ({doc.extension})",
            raw_payload={"document_id": doc.id, "filename": doc.original_filename, "sha256": doc.sha256_hash},
            extracted_fields=extracted_summary,
            extraction_status="Pending Review",
            submitted_by_id=current_user.id,
        )
        db.add(sub)
        db.flush()
        submission_id = sub.id

        for f_name, f_obj in result.get("extracted_fields", {}).items():
            if f_obj.get("raw_value") is None:
                continue
            db.add(
                LeadFieldProvenance(
                    submission_id=sub.id,
                    field_name=f_name,
                    extracted_value=str(f_obj.get("raw_value")),
                    source_service=result.get("source_service", "AI.src.document_intelligence.pipeline"),
                    confidence=Decimal(str(round(float(f_obj.get("confidence_score", 0.0)), 2))),
                    source_reference=doc.original_filename,
                    verified_by_human=False,
                )
            )

        record_audit_event(
            db,
            action="DOCUMENT_PIPELINE_PROCESSED",
            entity_type="RawLeadSubmission",
            entity_id=sub.id,
            actor=current_user,
            metadata={
                "document_id": doc.id,
                "model_version": result.get("model_version"),
                "requires_human_review": result.get("requires_human_review"),
                "document_category": result.get("document_metadata", {}).get("document_category"),
            },
            correlation_id=getattr(request.state, "request_id", None),
        )
        db.commit()

    result["submission_id"] = submission_id
    return api_response(result, message="Uploaded document processed via AI Document Intelligence.")
