from typing import List, Optional, Tuple
import uuid
from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.crm import Contact, Lead, Organization
from app.models.iam import User
from app.models.workflow import Opportunity, OpportunityStageHistory, Stakeholder
from app.repositories.opportunity_repository import OpportunityRepository
from app.schemas.workflow import (
    OpportunityCreateRequest,
    OpportunityStageChangeRequest,
    OpportunityUpdateRequest,
    StakeholderCreateRequest,
    StakeholderUpdateRequest,
)
from app.services.audit_service import record_audit_event

VALID_STAGES = {
    "New",
    "Qualified",
    "Assigned",
    "Contacted",
    "Meeting Scheduled",
    "Negotiation",
    "Won",
    "Lost",
}


class OpportunityService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = OpportunityRepository(db)

    def create_opportunity(
        self,
        payload: OpportunityCreateRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Opportunity:
        if payload.stage not in VALID_STAGES:
            raise AppException(f"Invalid stage '{payload.stage}'.", status_code=status.HTTP_400_BAD_REQUEST, code="INVALID_STAGE")

        lead = self.db.query(Lead).filter(Lead.id == payload.lead_id).first()
        if not lead:
            raise AppException("Lead not found.", status_code=status.HTTP_404_NOT_FOUND, code="LEAD_NOT_FOUND")
        org = self.db.query(Organization).filter(Organization.id == payload.organization_id).first()
        if not org:
            raise AppException("Organization not found.", status_code=status.HTTP_404_NOT_FOUND, code="ORGANIZATION_NOT_FOUND")

        count = self.repo.count()
        code = f"OPP-{301 + count}-{uuid.uuid4().hex[:4].upper()}"

        opp = Opportunity(
            opportunity_code=code,
            **payload.model_dump(),
        )
        self.repo.add(opp, flush=True)

        history = OpportunityStageHistory(
            opportunity_id=opp.id,
            previous_stage=None,
            new_stage=opp.stage,
            changed_by_id=actor.id,
            note="Initial deal creation from qualified lead.",
        )
        self.repo.add_stage_history(history)

        record_audit_event(
            self.db,
            action="OPPORTUNITY_CREATED",
            entity_type="Opportunity",
            entity_id=opp.id,
            actor=actor,
            metadata={"opportunity_code": opp.opportunity_code, "stage": opp.stage},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(opp)
        return opp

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
        return self.repo.list_opportunities(
            lead_id=lead_id,
            organization_id=organization_id,
            stage=stage,
            assigned_rep_id=assigned_rep_id,
            therapeutic_area=therapeutic_area,
            page=page,
            page_size=page_size,
        )

    def get_opportunity(self, opportunity_id: str) -> Opportunity:
        opp = self.repo.get_by_id(opportunity_id, load_relations=True)
        if not opp:
            raise AppException("Opportunity not found.", status_code=status.HTTP_404_NOT_FOUND, code="OPPORTUNITY_NOT_FOUND")
        return opp

    def update_opportunity(
        self,
        opportunity_id: str,
        payload: OpportunityUpdateRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Opportunity:
        opp = self.get_opportunity(opportunity_id)
        updates = payload.model_dump(exclude_unset=True)
        for k, v in updates.items():
            setattr(opp, k, v)

        record_audit_event(
            self.db,
            action="OPPORTUNITY_UPDATED",
            entity_type="Opportunity",
            entity_id=opp.id,
            actor=actor,
            metadata={"updated_fields": list(updates.keys())},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(opp)
        return opp

    def update_stage(
        self,
        opportunity_id: str,
        payload: OpportunityStageChangeRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Opportunity:
        opp = self.get_opportunity(opportunity_id)
        if payload.new_stage not in VALID_STAGES:
            raise AppException(f"Invalid stage '{payload.new_stage}'.", status_code=status.HTTP_400_BAD_REQUEST, code="INVALID_STAGE")

        from_stage = opp.stage
        opp.stage = payload.new_stage

        history = OpportunityStageHistory(
            opportunity_id=opp.id,
            previous_stage=from_stage,
            new_stage=payload.new_stage,
            changed_by_id=actor.id,
            note=payload.note,
        )
        self.repo.add_stage_history(history)

        record_audit_event(
            self.db,
            action="OPPORTUNITY_STAGE_CHANGED",
            entity_type="Opportunity",
            entity_id=opp.id,
            actor=actor,
            metadata={"from_stage": from_stage, "to_stage": payload.new_stage, "note": payload.note},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(opp)
        return opp

    def list_stakeholders(self, opportunity_id: str) -> List[Stakeholder]:
        self.get_opportunity(opportunity_id)
        return self.repo.get_stakeholders(opportunity_id)

    def add_stakeholder(
        self,
        payload: StakeholderCreateRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Stakeholder:
        self.get_opportunity(payload.opportunity_id)
        contact = self.db.query(Contact).filter(Contact.id == payload.contact_id).first()
        if not contact:
            raise AppException("Contact not found.", status_code=status.HTTP_404_NOT_FOUND, code="CONTACT_NOT_FOUND")

        data = payload.model_dump()
        data.pop("clinical_priorities", None)
        stakeholder = Stakeholder(**data)
        self.db.add(stakeholder)
        self.db.flush()

        record_audit_event(
            self.db,
            action="STAKEHOLDER_ADDED",
            entity_type="Stakeholder",
            entity_id=stakeholder.id,
            actor=actor,
            metadata={"opportunity_id": payload.opportunity_id, "contact_id": payload.contact_id},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(stakeholder)
        return stakeholder
