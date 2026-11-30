from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import Product
from app.models.iam import User
from app.schemas.crm import ProductCreate
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    if db.query(Product).filter(Product.sku_code == payload.sku_code).first():
        raise AppException("Product SKU already exists.", status_code=409, code="DUPLICATE_PRODUCT")
    prod = Product(**payload.model_dump())
    db.add(prod)
    db.commit()
    db.refresh(prod)
    return api_response(prod, message="Product added to catalogue.")


@router.get("")
def list_products(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.query(Product).filter(Product.is_active.is_(True)).all()
    return api_response(items, meta={"total": len(items)})
