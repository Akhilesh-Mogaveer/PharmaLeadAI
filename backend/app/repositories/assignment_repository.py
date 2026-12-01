from typing import List, Optional, Tuple
from sqlalchemy.orm import Session, joinedload

from app.models.workflow import Assignment
from app.repositories.base_repository import BaseRepository


class AssignmentRepository(BaseRepository[Assignment]):
    def __init__(self, db: Session) -> None:
        super().__init__(Assignment, db)

    def get_by_id(self, id: str) -> Optional[Assignment]:
        return (
            self.db.query(Assignment)
            .options(
                joinedload(Assignment.lead),
                joinedload(Assignment.representative),
            )
            .filter(Assignment.id == id)
            .first()
        )

    def get_pending_by_lead(self, lead_id: str) -> Optional[Assignment]:
        return (
            self.db.query(Assignment)
            .filter(
                Assignment.lead_id == lead_id,
                Assignment.assignment_status == "Pending Approval",
            )
            .first()
        )

    def list_assignments(
        self,
        lead_id: Optional[str] = None,
        representative_id: Optional[str] = None,
        assignment_status: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Assignment], int]:
        q = (
            self.db.query(Assignment)
            .options(
                joinedload(Assignment.lead),
                joinedload(Assignment.representative),
            )
        )
        if lead_id:
            q = q.filter(Assignment.lead_id == lead_id)
        if representative_id:
            q = q.filter(Assignment.representative_id == representative_id)
        if assignment_status:
            q = q.filter(Assignment.assignment_status == assignment_status)

        total_count = q.count()
        items = (
            q.order_by(Assignment.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count
