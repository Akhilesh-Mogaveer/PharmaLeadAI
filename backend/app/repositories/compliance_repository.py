from typing import List, Optional, Tuple
from sqlalchemy.orm import Session

from app.models.operations import ApprovedContent, ConsentRecord
from app.repositories.base_repository import BaseRepository


class ComplianceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add_consent(self, consent: ConsentRecord) -> ConsentRecord:
        self.db.add(consent)
        self.db.flush()
        return consent

    def list_consents(
        self,
        contact_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[ConsentRecord], int]:
        q = self.db.query(ConsentRecord)
        if contact_id:
            q = q.filter(ConsentRecord.contact_id == contact_id)
        total_count = q.count()
        items = (
            q.order_by(ConsentRecord.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count

    def get_approved_content(self, id: str) -> Optional[ApprovedContent]:
        return self.db.query(ApprovedContent).filter(ApprovedContent.id == id).first()

    def add_approved_content(self, content: ApprovedContent) -> ApprovedContent:
        self.db.add(content)
        self.db.flush()
        return content

    def list_approved_content(
        self,
        status_filter: Optional[str] = None,
        lead_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[ApprovedContent], int]:
        q = self.db.query(ApprovedContent)
        if status_filter:
            q = q.filter(ApprovedContent.status == status_filter)
        if lead_id:
            q = q.filter(ApprovedContent.lead_id == lead_id)
        total_count = q.count()
        items = (
            q.order_by(ApprovedContent.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count
