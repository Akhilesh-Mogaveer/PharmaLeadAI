from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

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
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(UploadedDocument).order_by(UploadedDocument.created_at.desc()).all()
    return api_response(docs, meta={"total": len(docs)})
