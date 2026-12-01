from typing import List, Optional, Tuple
from sqlalchemy.orm import Session, joinedload

from app.models.workflow import Opportunity, OpportunityStageHistory, Stakeholder
from app.repositories.base_repository import BaseRepository


class OpportunityRepository(BaseRepository[Opportunity]):
    def __init__(self, db: Session) -> None:
        super().__init__(Opportunity, db)

    def count(self) -> int:
        return self.db.query(Opportunity).count()

    def get_by_id(self, id: str, load_relations: bool = True) -> Optional[Opportunity]:
        q = self.db.query(Opportunity)
        if load_relations:
            q = q.options(
                joinedload(Opportunity.lead),
                joinedload(Opportunity.stage_history),
                joinedload(Opportunity.stakeholders),
            )
        return q.filter(Opportunity.id == id, Opportunity.is_archived.is_(False)).first()

    def list_opportunities(
        self,
        lead_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        stage: Optional[str] = None,
        assigned_rep_id: Optional[str] = None,
        therapeutic_area: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Opportunity], int]:
        q = (
            self.db.query(Opportunity)
            .options(
                joinedload(Opportunity.lead),
            )
            .filter(Opportunity.is_archived.is_(False))
        )
        if lead_id:
            q = q.filter(Opportunity.lead_id == lead_id)
        if organization_id:
            q = q.filter(Opportunity.organization_id == organization_id)
        if stage:
            q = q.filter(Opportunity.stage == stage)
        if assigned_rep_id:
            q = q.filter(Opportunity.assigned_rep_id == assigned_rep_id)
        if therapeutic_area:
            q = q.filter(Opportunity.therapeutic_area == therapeutic_area)

        total_count = q.count()
        items = (
            q.order_by(Opportunity.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return items, total_count

    def add_stage_history(self, history: OpportunityStageHistory) -> OpportunityStageHistory:
        self.db.add(history)
        self.db.flush()
        return history

    def get_stakeholders(self, opportunity_id: str) -> List[Stakeholder]:
        return (
            self.db.query(Stakeholder)
            .options(joinedload(Stakeholder.contact))
            .filter(Stakeholder.opportunity_id == opportunity_id)
            .all()
        )
