from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import Territory
from app.models.iam import User
from app.schemas.crm import TerritoryCreate
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_territory(
    payload: TerritoryCreate,
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    if db.query(Territory).filter(Territory.code == payload.code).first():
        raise AppException("Territory code already exists.", status_code=409, code="DUPLICATE_TERRITORY")
    terr = Territory(**payload.model_dump())
    db.add(terr)
    db.commit()
    db.refresh(terr)
    return api_response(terr, message="Territory created successfully.")


@router.get("")
def list_territories(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.query(Territory).order_by(Territory.region, Territory.name).all()
    return api_response(items, meta={"total": len(items)})
