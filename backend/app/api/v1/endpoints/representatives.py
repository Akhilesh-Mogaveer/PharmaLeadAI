from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import (
    RepresentativeSpecialization,
    RepresentativeTerritory,
    SalesRepresentative,
)
from app.models.iam import User
from app.schemas.crm import RepresentativeCreate
from app.utils.responses import api_response

router = APIRouter()


def serialize_rep(rep: SalesRepresentative) -> dict:
    return {
        "id": rep.id,
        "user_id": rep.user_id,
        "employee_code": rep.employee_code,
        "full_name": rep.full_name,
        "email": rep.email,
        "phone": rep.phone,
        "city": rep.city,
        "max_capacity": rep.max_capacity,
        "active_lead_count": rep.active_lead_count,
        "conversion_rate_pct": float(rep.conversion_rate_pct),
        "availability_status": rep.availability_status,
        "territory_ids": [rt.territory_id for rt in rep.territories],
        "specializations": [
            {
                "therapeutic_area": sp.therapeutic_area,
                "segment_focus": sp.segment_focus,
                "is_primary": sp.is_primary,
            }
            for sp in rep.specializations
        ],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_representative(
    payload: RepresentativeCreate,
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    if db.query(SalesRepresentative).filter(SalesRepresentative.employee_code == payload.employee_code).first():
        raise AppException("Employee code already exists.", status_code=409, code="DUPLICATE_REP")

    rep = SalesRepresentative(
        user_id=payload.user_id,
        employee_code=payload.employee_code,
        full_name=payload.full_name,
        email=payload.email.lower(),
        phone=payload.phone,
        city=payload.city,
        max_capacity=payload.max_capacity,
        conversion_rate_pct=payload.conversion_rate_pct,
        availability_status=payload.availability_status,
    )
    db.add(rep)
    db.flush()

    for idx, tid in enumerate(payload.territory_ids):
        db.add(RepresentativeTerritory(representative_id=rep.id, territory_id=tid, is_primary=(idx == 0)))

    if payload.primary_therapeutic_area:
        db.add(
            RepresentativeSpecialization(
                representative_id=rep.id,
                therapeutic_area=payload.primary_therapeutic_area,
                segment_focus=payload.segment_focus,
                is_primary=True,
            )
        )

    db.commit()
    rep = (
        db.query(SalesRepresentative)
        .options(joinedload(SalesRepresentative.territories), joinedload(SalesRepresentative.specializations))
        .filter(SalesRepresentative.id == rep.id)
        .first()
    )
    return api_response(serialize_rep(rep), message="Sales representative created successfully.")


@router.get("")
def list_representatives(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reps = (
        db.query(SalesRepresentative)
        .options(joinedload(SalesRepresentative.territories), joinedload(SalesRepresentative.specializations))
        .filter(SalesRepresentative.is_active.is_(True))
        .all()
    )
    return api_response([serialize_rep(r) for r in reps], meta={"total": len(reps)})


@router.get("/{rep_id}")
def get_representative(
    rep_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = (
        db.query(SalesRepresentative)
        .options(joinedload(SalesRepresentative.territories), joinedload(SalesRepresentative.specializations))
        .filter(SalesRepresentative.id == rep_id)
        .first()
    )
    if not rep:
        raise AppException("Representative not found.", status_code=404, code="REP_NOT_FOUND")
    return api_response(serialize_rep(rep))
