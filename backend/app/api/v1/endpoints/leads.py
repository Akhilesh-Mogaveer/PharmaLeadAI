from typing import Optional
import uuid
from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_intelligence_orchestrator, get_lead_service
from app.core.exceptions import AppException
from app.core.permissions import (
    ROLE_ADMIN,
    ROLE_BD_MANAGER,
    ROLE_SALES_MANAGER,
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
from app.services.intelligence_orchestrator import IntelligenceOrchestrator
from app.services.lead_service import LeadService, next_lead_code
from app.services.qualification_service import record_or_compute_qualification
from app.utils.responses import api_response


class DuplicateCheckRequest(BaseModel):
    organization_name: str
    registration_number: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    exclude_lead_id: Optional[str] = None


class LeadNormalizeRequest(BaseModel):
    organization_name: str
    contact_name: Optional[str] = None
    contact_title: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    provenance: str = "manual_entry"


router = APIRouter()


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
    return api_response(sub)


@router.patch("/submissions/{submission_id}")
@router.patch("/submissions/{submission_id}/review")
def update_raw_submission(
    submission_id: str,
    payload: RawLeadSubmissionReview,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_BD_MANAGER])),
    db: Session = Depends(get_db),
):
    sub = db.query(RawLeadSubmission).filter(RawLeadSubmission.id == submission_id).first()
    if not sub:
        raise AppException("Submission not found.", status_code=404, code="SUBMISSION_NOT_FOUND")

    if payload.extracted_fields is not None:
        sub.extracted_fields = payload.extracted_fields
    if payload.review_notes is not None:
        sub.review_notes = payload.review_notes
    sub.reviewed_by_id = current_user.id

    record_audit_event(
        db,
        action="SUBMISSION_REVIEW_UPDATED",
        entity_type="RawLeadSubmission",
        entity_id=sub.id,
        actor=current_user,
        metadata={"status": sub.extraction_status},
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
        lead_code=next_lead_code(db),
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


# --- Core Lead CRUD using Dependency Injection & Service Layer ---

@router.post("", status_code=status.HTTP_201_CREATED)
def create_lead(
    payload: LeadCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    lead = service.create_lead(payload=payload, actor=current_user, correlation_id=correlation_id)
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
    service: LeadService = Depends(get_lead_service),
):
    items, total = service.list_leads(
        actor=current_user,
        search=search,
        entity_type=entity_type,
        therapeutic_area=therapeutic_area,
        lead_source=lead_source,
        priority=priority,
        min_score=min_score,
        max_score=max_score,
        assignment_status=assignment_status,
        territory_id=territory_id,
        representative_id=representative_id,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )
    return api_response(
        items,
        meta={"total": total, "page": page, "page_size": page_size},
    )


@router.post("/normalize")
def normalize_lead_fields(
    payload: LeadNormalizeRequest,
    _user: User = Depends(get_current_user),
):
    """Phase 1: Normalize organization, contact, email, and phone via AI Lead Intelligence."""
    from app.ai_adapters.lead_intelligence_adapter import normalize_lead_inputs_with_ai

    result = normalize_lead_inputs_with_ai(
        organization_name=payload.organization_name,
        contact_name=payload.contact_name,
        contact_title=payload.contact_title,
        email=payload.email,
        phone=payload.phone,
        city=payload.city,
        state=payload.state,
        provenance=payload.provenance,
    )
    return api_response(result, message="Lead attributes normalized via AI Phase 1.")


@router.get("/{lead_id}")
def get_lead(
    lead_id: str,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    lead = service.get_lead(lead_id, current_user)
    return api_response(lead)


@router.put("/{lead_id}")
@router.patch("/{lead_id}")
def update_lead(
    lead_id: str,
    payload: LeadUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    lead = service.update_lead(
        lead_id=lead_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )
    return api_response(lead, message="Lead updated successfully.")


@router.delete("/{lead_id}")
def archive_lead(
    lead_id: str,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    service: LeadService = Depends(get_lead_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    lead = service.archive_lead(lead_id=lead_id, actor=current_user, correlation_id=correlation_id)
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
    service: LeadService = Depends(get_lead_service),
):
    entries = service.get_provenance_records(lead_id, current_user)
    return api_response(entries, meta={"total": len(entries)})


# --- Lead Intelligence & Analysis Orchestration (Phases 3, 4) ---

@router.get("/{lead_id}/evidence-graph")
def get_lead_evidence_graph(
    lead_id: str,
    _user: User = Depends(get_current_user),
    orchestrator: IntelligenceOrchestrator = Depends(get_intelligence_orchestrator),
):
    """Returns interactive node graph of organization, contacts, documents, and verified field provenance."""
    graph = orchestrator.generate_evidence_graph(lead_id)
    return api_response(graph, message="Evidence graph generated.")


@router.post("/{lead_id}/verify")
def evaluate_lead_trust_verification(
    lead_id: str,
    _user: User = Depends(get_current_user),
    orchestrator: IntelligenceOrchestrator = Depends(get_intelligence_orchestrator),
):
    """Phase 3: Lead Verification Intelligence - Evaluates information trustworthiness independently from commercial deal score."""
    result = orchestrator.evaluate_lead_verification(lead_id)
    return api_response(result, message="Lead trust verification evaluated.")


@router.get("/{lead_id}/evidence-gaps")
def get_lead_evidence_gaps(
    lead_id: str,
    _user: User = Depends(get_current_user),
    orchestrator: IntelligenceOrchestrator = Depends(get_intelligence_orchestrator),
):
    """Phase 1: Evidence Completeness & Gap Analysis independent from commercial scoring."""
    result = orchestrator.analyze_evidence_gaps(lead_id)
    return api_response(result, message="Evidence gap analysis generated.")
