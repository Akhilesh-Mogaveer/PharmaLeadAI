from typing import Optional
import uuid
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import (
    ROLE_ADMIN,
    ROLE_BD_MANAGER,
    ROLE_SALES_MANAGER,
    ROLE_SALES_REP,
    enforce_lead_access,
    get_current_user,
    require_roles,
)
from app.db.session import get_db
from app.models.crm import Contact, Lead, LeadFieldProvenance, Organization, RawLeadSubmission
from app.models.iam import User
from app.schemas.crm import (
    LeadCreate,
    LeadUpdate,
    RawLeadSubmissionCreate,
    RawLeadSubmissionReview,
    SubmissionApproveRequest,
)
from app.services.audit_service import record_audit_event
from app.services.duplicate_service import evaluate_duplicate_candidates
from app.services.qualification_service import record_or_compute_qualification
from app.utils.responses import api_response
from pydantic import BaseModel


class DuplicateCheckRequest(BaseModel):
    organization_name: str
    registration_number: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    exclude_lead_id: Optional[str] = None

router = APIRouter()


def _next_lead_code(db: Session) -> str:
    count = db.query(Lead).count()
    return f"LEAD-{1001 + count}-{uuid.uuid4().hex[:4].upper()}"


# --- Raw Lead Submissions & Human Extraction Review (Part D §14) ---

@router.post("/submissions", status_code=status.HTTP_201_CREATED)
def create_raw_submission(
    payload: RawLeadSubmissionCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = RawLeadSubmission(
        source_channel=payload.source_channel,
        document_id=payload.document_id,
        raw_payload=payload.raw_payload,
        extracted_fields=payload.extracted_fields,
        extraction_status="Pending Review",
        submitted_by_id=current_user.id,
    )
    db.add(sub)
    db.flush()

    for p in payload.provenance_entries:
        db.add(
            LeadFieldProvenance(
                submission_id=sub.id,
                field_name=p.field_name,
                extracted_value=p.extracted_value,
                source_service=p.source_service,
                confidence=p.confidence,
                source_reference=p.source_reference,
                verified_by_human=p.verified_by_human,
            )
        )

    record_audit_event(
        db,
        action="RAW_SUBMISSION_CREATED",
        entity_type="RawLeadSubmission",
        entity_id=sub.id,
        actor=current_user,
        metadata={"source_channel": sub.source_channel},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(sub)
    return api_response(sub, message="Raw lead submission stored for human verification.")


@router.get("/submissions")
def list_raw_submissions(
    extraction_status: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(RawLeadSubmission)
    if extraction_status:
        q = q.filter(RawLeadSubmission.extraction_status == extraction_status)
    items = q.order_by(RawLeadSubmission.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.get("/submissions/{submission_id}")
def get_raw_submission(
    submission_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = (
        db.query(RawLeadSubmission)
        .options(joinedload(RawLeadSubmission.provenance_entries))
        .filter(RawLeadSubmission.id == submission_id)
        .first()
    )
    if not sub:
        raise AppException("Submission not found.", status_code=404, code="SUBMISSION_NOT_FOUND")
    return api_response(
        {
            "submission": sub,
            "provenance_entries": sub.provenance_entries,
        }
    )


@router.patch("/submissions/{submission_id}/review")
def review_raw_submission(
    submission_id: str,
    payload: RawLeadSubmissionReview,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(RawLeadSubmission).filter(RawLeadSubmission.id == submission_id).first()
    if not sub:
        raise AppException("Submission not found.", status_code=404, code="SUBMISSION_NOT_FOUND")
    if payload.extracted_fields is not None:
        sub.extracted_fields = payload.extracted_fields
    if payload.review_notes is not None:
        sub.review_notes = payload.review_notes
    sub.extraction_status = "Reviewed"
    sub.reviewed_by_id = current_user.id
    record_audit_event(
        db,
        action="SUBMISSION_REVIEWED",
        entity_type="RawLeadSubmission",
        entity_id=sub.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(sub)
    return api_response(sub, message="Submission updated after human review.")


@router.post("/submissions/{submission_id}/approve")
def approve_raw_submission(
    submission_id: str,
    payload: SubmissionApproveRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_BD_MANAGER])),
    db: Session = Depends(get_db),
):
    sub = db.query(RawLeadSubmission).filter(RawLeadSubmission.id == submission_id).first()
    if not sub:
        raise AppException("Submission not found.", status_code=404, code="SUBMISSION_NOT_FOUND")
    org = db.query(Organization).filter(Organization.id == payload.organization_id).first()
    if not org:
        raise AppException("Organization not found.", status_code=404, code="ORGANIZATION_NOT_FOUND")

    lead = Lead(
        lead_code=_next_lead_code(db),
        organization_id=payload.organization_id,
        primary_contact_id=payload.primary_contact_id,
        territory_id=payload.territory_id,
        entity_type=payload.entity_type,
        therapeutic_area=payload.therapeutic_area,
        city=payload.city,
        lead_source=payload.lead_source,
        product_interest=payload.product_interest,
        estimated_potential_lakhs=payload.estimated_potential_lakhs,
        created_by_id=current_user.id,
    )
    db.add(lead)
    db.flush()

    record_or_compute_qualification(db, lead)
    sub.extraction_status = "Approved"
    sub.reviewed_by_id = current_user.id
    sub.finalized_lead_id = lead.id
    if payload.review_notes:
        sub.review_notes = payload.review_notes

    for prov in sub.provenance_entries:
        prov.lead_id = lead.id
        prov.verified_by_human = True

    record_audit_event(
        db,
        action="SUBMISSION_APPROVED_TO_LEAD",
        entity_type="Lead",
        entity_id=lead.id,
        actor=current_user,
        metadata={"submission_id": sub.id},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(lead)
    return api_response(lead, message="Submission approved and finalized lead created.")


@router.post("/submissions/{submission_id}/reject")
def reject_raw_submission(
    submission_id: str,
    payload: RawLeadSubmissionReview,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_BD_MANAGER])),
    db: Session = Depends(get_db),
):
    sub = db.query(RawLeadSubmission).filter(RawLeadSubmission.id == submission_id).first()
    if not sub:
        raise AppException("Submission not found.", status_code=404, code="SUBMISSION_NOT_FOUND")
    sub.extraction_status = "Rejected"
    sub.reviewed_by_id = current_user.id
    sub.review_notes = payload.review_notes
    record_audit_event(
        db,
        action="SUBMISSION_REJECTED",
        entity_type="RawLeadSubmission",
        entity_id=sub.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(sub)
    return api_response(sub, message="Submission rejected.")


# --- Core Lead CRUD (Part D §12) ---

@router.post("", status_code=status.HTTP_201_CREATED)
def create_lead(
    payload: LeadCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == payload.organization_id).first()
    if not org:
        raise AppException("Organization does not exist.", status_code=404, code="ORGANIZATION_NOT_FOUND")
    if payload.primary_contact_id:
        contact = db.query(Contact).filter(Contact.id == payload.primary_contact_id).first()
        if not contact or contact.organization_id != org.id:
            raise AppException(
                "Contact does not exist or does not belong to the specified organization.",
                status_code=400,
                code="INVALID_ORGANIZATION_CONTACT_LINK",
            )

    lead = Lead(
        lead_code=_next_lead_code(db),
        created_by_id=current_user.id,
        **payload.model_dump(),
    )
    db.add(lead)
    db.flush()

    record_or_compute_qualification(db, lead)

    record_audit_event(
        db,
        action="LEAD_CREATED",
        entity_type="Lead",
        entity_id=lead.id,
        actor=current_user,
        metadata={
            "lead_code": lead.lead_code,
            "organization_id": lead.organization_id,
            "qualification_score": lead.qualification_score,
        },
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(lead)
    return api_response(lead, message="Lead created successfully.")


@router.get("")
def list_leads(
    search: Optional[str] = None,
    entity_type: Optional[str] = None,
    therapeutic_area: Optional[str] = None,
    lead_source: Optional[str] = None,
    priority: Optional[str] = None,
    min_score: Optional[int] = Query(default=None, ge=0, le=100),
    max_score: Optional[int] = Query(default=None, ge=0, le=100),
    assignment_status: Optional[str] = Query(default=None, description="assigned | unassigned"),
    territory_id: Optional[str] = None,
    representative_id: Optional[str] = None,
    sort_by: str = Query(default="qualification_score", description="qualification_score | created_at | city"),
    sort_dir: str = Query(default="desc", description="asc | desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Lead).join(Organization, Lead.organization_id == Organization.id).filter(Lead.is_archived.is_(False))

    role_name = current_user.role.name if current_user.role else ""
    if role_name == ROLE_SALES_REP:
        rep_id = current_user.representative_profile.id if current_user.representative_profile else None
        if rep_id is not None:
            q = q.filter(or_(Lead.assigned_rep_id == rep_id, Lead.created_by_id == current_user.id))
        else:
            q = q.filter(Lead.created_by_id == current_user.id)
    elif role_name == ROLE_BD_MANAGER:
        q = q.filter(
            or_(
                Lead.entity_type.in_(["Distributor", "Multispecialty Hospital", "Research Institution"]),
                Lead.created_by_id == current_user.id,
            )
        )

    if search:
        pattern = f"%{search}%"
        q = q.filter(
            or_(
                Lead.lead_code.ilike(pattern),
                Organization.name.ilike(pattern),
                Lead.city.ilike(pattern),
                Lead.product_interest.ilike(pattern),
            )
        )
    if entity_type:
        q = q.filter(Lead.entity_type == entity_type)
    if therapeutic_area:
        q = q.filter(Lead.therapeutic_area == therapeutic_area)
    if lead_source:
        q = q.filter(Lead.lead_source == lead_source)
    if priority:
        q = q.filter(Lead.priority == priority)
    if min_score is not None:
        q = q.filter(Lead.qualification_score >= min_score)
    if max_score is not None:
        q = q.filter(Lead.qualification_score <= max_score)
    if assignment_status == "assigned":
        q = q.filter(Lead.assigned_rep_id.is_not(None))
    elif assignment_status == "unassigned":
        q = q.filter(Lead.assigned_rep_id.is_(None))
    if territory_id:
        q = q.filter(Lead.territory_id == territory_id)
    if representative_id:
        q = q.filter(Lead.assigned_rep_id == representative_id)

    total = q.count()
    sort_col = {
        "qualification_score": Lead.qualification_score,
        "created_at": Lead.created_at,
        "city": Lead.city,
    }.get(sort_by, Lead.qualification_score)
    q = q.order_by(sort_col.asc() if sort_dir.lower() == "asc" else sort_col.desc())

    items = q.offset((page - 1) * page_size).limit(page_size).all()
    return api_response(
        items,
        meta={"total": total, "page": page, "page_size": page_size},
    )


@router.get("/{lead_id}")
def get_lead(
    lead_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.is_archived.is_(False)).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)
    return api_response(lead)


@router.put("/{lead_id}")
@router.patch("/{lead_id}")
def update_lead(
    lead_id: str,
    payload: LeadUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.is_archived.is_(False)).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)

    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(lead, k, v)

    record_audit_event(
        db,
        action="LEAD_UPDATED",
        entity_type="Lead",
        entity_id=lead.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(lead)
    return api_response(lead, message="Lead updated successfully.")


@router.delete("/{lead_id}")
def archive_lead(
    lead_id: str,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.is_archived.is_(False)).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    lead.is_archived = True
    lead.status = "Archived"
    record_audit_event(
        db,
        action="LEAD_ARCHIVED",
        entity_type="Lead",
        entity_id=lead.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response({"id": lead.id, "is_archived": True}, message="Lead archived (soft deleted).")


@router.post("/duplicates/check")
def check_lead_duplicates(
    payload: DuplicateCheckRequest,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    matches = evaluate_duplicate_candidates(
        db=db,
        organization_name=payload.organization_name,
        registration_number=payload.registration_number,
        contact_name=payload.contact_name,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        city=payload.city,
        address=payload.address,
        exclude_lead_id=payload.exclude_lead_id,
    )
    return api_response(
        {"matches": matches, "auto_merged": False},
        meta={"total_matches": len(matches)},
    )


@router.get("/{lead_id}/provenance")
def list_lead_field_provenance(
    lead_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)
    entries = (
        db.query(LeadFieldProvenance)
        .filter(LeadFieldProvenance.lead_id == lead_id)
        .order_by(LeadFieldProvenance.created_at.desc())
        .all()
    )
    return api_response(entries, meta={"total": len(entries)})

