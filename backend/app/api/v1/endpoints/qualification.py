from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import enforce_lead_access, get_current_user
from app.db.session import get_db
from app.models.crm import Lead
from app.models.iam import User
from app.models.workflow import QualificationScore
from app.schemas.workflow import QualificationCreateRequest
from app.services.audit_service import record_audit_event
from app.services.qualification_service import record_or_compute_qualification
from app.utils.responses import api_response

router = APIRouter()


@router.post("/{lead_id}/qualification", status_code=status.HTTP_201_CREATED)
def create_lead_qualification(
    lead_id: str,
    payload: QualificationCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.is_archived.is_(False)).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)

    score_row = record_or_compute_qualification(
        db=db,
        lead=lead,
        total_score=payload.total_score,
        components=payload.components,
        scoring_version=payload.scoring_version,
        explanation=payload.explanation,
        data_completeness=payload.data_completeness,
        source_service=payload.source_service,
    )
    record_audit_event(
        db,
        action="QUALIFICATION_RECORDED",
        entity_type="QualificationScore",
        entity_id=score_row.id,
        actor=current_user,
        metadata={
            "lead_id": lead.id,
            "total_score": score_row.total_score,
            "source_service": score_row.source_service,
            "is_rule_based": score_row.is_rule_based,
        },
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(score_row)
    return api_response(score_row, message="Qualification score recorded in historical ledger.")


@router.get("/{lead_id}/scores")
def list_lead_scores(
    lead_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)
    scores = (
        db.query(QualificationScore)
        .filter(QualificationScore.lead_id == lead_id)
        .order_by(QualificationScore.scored_at.desc())
        .all()
    )
    return api_response(scores, meta={"total": len(scores)})


@router.get("/{lead_id}/score")
@router.get("/{lead_id}/qualification/latest")
def get_latest_qualification(
    lead_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    enforce_lead_access(current_user, lead)
    latest = (
        db.query(QualificationScore)
        .filter(QualificationScore.lead_id == lead_id)
        .order_by(QualificationScore.scored_at.desc())
        .first()
    )
    if not latest:
        raise AppException("No qualification scores found for lead.", status_code=404, code="SCORE_NOT_FOUND")
    return api_response(latest)
