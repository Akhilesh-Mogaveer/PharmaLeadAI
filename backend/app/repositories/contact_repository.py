from typing import List, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.models.crm import Contact
from app.repositories.base_repository import BaseRepository


class ContactRepository(BaseRepository[Contact]):
    def __init__(self, db: Session) -> None:
        super().__init__(Contact, db)

    def get_by_id(self, id: str, load_org: bool = False) -> Optional[Contact]:
        q = self.db.query(Contact)
        if load_org:
            q = q.options(joinedload(Contact.organization))
        return q.filter(Contact.id == id).first()

    def get_by_org_and_email(self, organization_id: str, email: str) -> Optional[Contact]:
        return (
            self.db.query(Contact)
            .filter(
                Contact.organization_id == organization_id,
                Contact.email == email.lower(),
            )
            .first()
        )

    def list_contacts(
        self,
        organization_id: Optional[str] = None,
        search: Optional[str] = None,
        consent_status: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Contact], int]:
        q = self.db.query(Contact)
        if organization_id:
            q = q.filter(Contact.organization_id == organization_id)
        if consent_status:
            q = q.filter(Contact.consent_status == consent_status)
        if search:
            pattern = f"%{search}%"
            q = q.filter(
                or_(
                    Contact.full_name.ilike(pattern),
                    Contact.email.ilike(pattern),
                    Contact.job_title.ilike(pattern),
                    Contact.department.ilike(pattern),
                )
            )

        total_count = q.count()
        items = (
            q.order_by(Contact.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count
