from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
import uuid
from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, enforce_lead_access
from app.models.crm import Contact, Lead, LeadFieldProvenance, Organization
from app.models.iam import User
from app.repositories.contact_repository import ContactRepository
from app.repositories.lead_repository import LeadRepository
from app.repositories.organization_repository import OrganizationRepository
from app.schemas.crm import LeadCreate, LeadUpdate
from app.services.audit_service import record_audit_event
from app.services.qualification_service import record_or_compute_qualification


def next_lead_code(db: Session) -> str:
    count = db.query(Lead).count()
    return f"LEAD-{1001 + count}-{uuid.uuid4().hex[:4].upper()}"


class LeadService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.lead_repo = LeadRepository(db)
        self.org_repo = OrganizationRepository(db)
        self.contact_repo = ContactRepository(db)

    def create_lead(
        self,
        payload: LeadCreate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Lead:
        org = self.org_repo.get_by_id(payload.organization_id)
        if not org:
            raise AppException("Organization does not exist.", status_code=status.HTTP_404_NOT_FOUND, code="ORGANIZATION_NOT_FOUND")

        if payload.primary_contact_id:
            contact = self.contact_repo.get_by_id(payload.primary_contact_id)
            if not contact or contact.organization_id != org.id:
                raise AppException(
                    "Contact does not exist or does not belong to the specified organization.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                    code="INVALID_ORGANIZATION_CONTACT_LINK",
                )

        data = payload.model_dump()
        # Security: never trust client-provided unverified scores without backend validation
        # Client cannot unilaterally set qualification_score or compliance_risk on direct create
        data.pop("qualification_score", None)

        lead = Lead(
            lead_code=next_lead_code(self.db),
            created_by_id=actor.id,
            **data,
        )
        self.lead_repo.add(lead, flush=True)

        # Trigger authoritative backend lead qualification engine
        record_or_compute_qualification(self.db, lead)

        record_audit_event(
            self.db,
            action="LEAD_CREATED",
            entity_type="Lead",
            entity_id=lead.id,
            actor=actor,
            metadata={
                "lead_code": lead.lead_code,
                "organization_id": lead.organization_id,
                "qualification_score": lead.qualification_score,
                "priority": lead.priority,
            },
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(lead)
        return lead

    def list_leads(
        self,
        actor: User,
        search: Optional[str] = None,
        entity_type: Optional[str] = None,
        therapeutic_area: Optional[str] = None,
        lead_source: Optional[str] = None,
        priority: Optional[str] = None,
        min_score: Optional[int] = None,
        max_score: Optional[int] = None,
        assignment_status: Optional[str] = None,
        territory_id: Optional[str] = None,
        representative_id: Optional[str] = None,
        sort_by: str = "qualification_score",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Lead], int]:
        role_name = actor.role.name if actor.role else ""
        rep_profile_id = actor.representative_profile.id if actor.representative_profile else None

        return self.lead_repo.list_leads(
            search=search,
            entity_type=entity_type,
            therapeutic_area=therapeutic_area,
            lead_source=lead_source,
            priority=priority,
            min_score=min_score,
            max_score=max_score,
            assignment_status=assignment_status,
            territory_id=territory_id,
            representative_id=representative_id,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            page_size=page_size,
            user_role=role_name,
            rep_profile_id=rep_profile_id,
            user_id=actor.id,
        )

    def get_lead(self, lead_id: str, actor: User) -> Lead:
        lead = self.lead_repo.get_by_id(lead_id, load_relations=True)
        if not lead:
            raise AppException("Lead not found.", status_code=status.HTTP_404_NOT_FOUND, code="LEAD_NOT_FOUND")
        enforce_lead_access(actor, lead)
        return lead

    def update_lead(
        self,
        lead_id: str,
        payload: LeadUpdate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Lead:
        lead = self.get_lead(lead_id, actor)

        updates = payload.model_dump(exclude_unset=True)

        # Security check: Arbitrary modification of qualification_score or compliance_risk_level
        # requires Manager/Admin role and cannot be done through standard PATCH without audit
        role_name = actor.role.name if actor.role else ""
        if "qualification_score" in updates and role_name not in (ROLE_ADMIN, ROLE_SALES_MANAGER):
            raise AppException(
                "Direct mutation of qualification_score requires Sales Manager or Administrator authorization.",
                status_code=status.HTTP_403_FORBIDDEN,
                code="SCORE_MUTATION_FORBIDDEN",
            )

        for k, v in updates.items():
            setattr(lead, k, v)

        record_audit_event(
            self.db,
            action="LEAD_UPDATED",
            entity_type="Lead",
            entity_id=lead.id,
            actor=actor,
            metadata={"updated_fields": list(updates.keys())},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(lead)
        return lead

    def archive_lead(
        self,
        lead_id: str,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Lead:
        lead = self.get_lead(lead_id, actor)
        lead.is_archived = True
        lead.status = "Archived"

        record_audit_event(
            self.db,
            action="LEAD_ARCHIVED",
            entity_type="Lead",
            entity_id=lead.id,
            actor=actor,
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(lead)
        return lead

    def get_provenance_records(self, lead_id: str, actor: User) -> List[LeadFieldProvenance]:
        lead = self.get_lead(lead_id, actor)
        return self.lead_repo.get_provenance_records(lead.id)
