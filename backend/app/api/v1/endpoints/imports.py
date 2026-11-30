from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import UploadedDocument
from app.models.iam import User
from app.services.audit_service import record_audit_event
from app.services.upload_service import validate_and_store_upload
from app.utils.responses import api_response

router = APIRouter()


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


@router.get("/documents")
def list_uploaded_documents(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(UploadedDocument).order_by(UploadedDocument.created_at.desc()).all()
    return api_response(docs, meta={"total": len(docs)})
