from typing import List, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.models.crm import Organization
from app.repositories.base_repository import BaseRepository


class OrganizationRepository(BaseRepository[Organization]):
    def __init__(self, db: Session) -> None:
        super().__init__(Organization, db)

    def get_by_id(self, id: str, load_relations: bool = False) -> Optional[Organization]:
        q = self.db.query(Organization)
        if load_relations:
            q = q.options(
                joinedload(Organization.contacts),
                joinedload(Organization.branches),
                joinedload(Organization.parent_organization),
            )
        return q.filter(Organization.id == id).first()

    def get_by_registration_number(self, registration_number: str) -> Optional[Organization]:
        if not registration_number:
            return None
        return (
            self.db.query(Organization)
            .filter(Organization.registration_number == registration_number)
            .first()
        )

    def list_organizations(
        self,
        city: Optional[str] = None,
        entity_type: Optional[str] = None,
        search: Optional[str] = None,
        parent_organization_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Organization], int]:
        q = self.db.query(Organization)
        if city:
            q = q.filter(Organization.city.ilike(f"%{city}%"))
        if entity_type:
            q = q.filter(Organization.entity_type == entity_type)
        if parent_organization_id:
            q = q.filter(Organization.parent_organization_id == parent_organization_id)
        if search:
            pattern = f"%{search}%"
            q = q.filter(
                or_(
                    Organization.name.ilike(pattern),
                    Organization.registration_number.ilike(pattern),
                    Organization.city.ilike(pattern),
                )
            )

        total_count = q.count()
        items = (
            q.order_by(Organization.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count
