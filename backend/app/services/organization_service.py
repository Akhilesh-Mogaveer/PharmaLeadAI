from typing import Any, Dict, List, Optional, Tuple
from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.crm import Organization
from app.models.iam import User
from app.repositories.organization_repository import OrganizationRepository
from app.schemas.crm import OrganizationCreate, OrganizationUpdate
from app.services.audit_service import record_audit_event


class OrganizationService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = OrganizationRepository(db)

    def create_organization(
        self,
        payload: OrganizationCreate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Organization:
        if payload.registration_number:
            existing = self.repo.get_by_registration_number(payload.registration_number)
            if existing:
                raise AppException(
                    f"Organization registration_number '{payload.registration_number}' already exists.",
                    status_code=status.HTTP_409_CONFLICT,
                    code="DUPLICATE_REGISTRATION_NUMBER",
                )

        if payload.parent_organization_id:
            parent = self.repo.get_by_id(payload.parent_organization_id)
            if not parent:
                raise AppException(
                    f"Referenced parent organization '{payload.parent_organization_id}' does not exist.",
                    status_code=status.HTTP_404_NOT_FOUND,
                    code="PARENT_ORGANIZATION_NOT_FOUND",
                )

        org = Organization(**payload.model_dump())
        self.repo.add(org, flush=True)

        record_audit_event(
            self.db,
            action="ORGANIZATION_CREATED",
            entity_type="Organization",
            entity_id=org.id,
            actor=actor,
            metadata={"name": org.name, "city": org.city, "branch_name": org.branch_name},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(org)
        return org

    def list_organizations(
        self,
        city: Optional[str] = None,
        entity_type: Optional[str] = None,
        search: Optional[str] = None,
        parent_organization_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Organization], int]:
        return self.repo.list_organizations(
            city=city,
            entity_type=entity_type,
            search=search,
            parent_organization_id=parent_organization_id,
            page=page,
            page_size=page_size,
        )

    def get_organization(self, organization_id: str) -> Organization:
        org = self.repo.get_by_id(organization_id, load_relations=True)
        if not org:
            raise AppException("Organization not found.", status_code=status.HTTP_404_NOT_FOUND, code="ORGANIZATION_NOT_FOUND")
        return org

    def update_organization(
        self,
        organization_id: str,
        payload: OrganizationUpdate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Organization:
        org = self.get_organization(organization_id)

        if payload.registration_number and payload.registration_number != org.registration_number:
            existing = self.repo.get_by_registration_number(payload.registration_number)
            if existing and existing.id != org.id:
                raise AppException(
                    f"Organization registration_number '{payload.registration_number}' already in use.",
                    status_code=status.HTTP_409_CONFLICT,
                    code="DUPLICATE_REGISTRATION_NUMBER",
                )

        if payload.parent_organization_id and payload.parent_organization_id != org.parent_organization_id:
            if payload.parent_organization_id == org.id:
                raise AppException(
                    "Organization cannot be its own parent organization.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                    code="CIRCULAR_PARENT_ORGANIZATION",
                )
            parent = self.repo.get_by_id(payload.parent_organization_id)
            if not parent:
                raise AppException(
                    f"Referenced parent organization '{payload.parent_organization_id}' not found.",
                    status_code=status.HTTP_404_NOT_FOUND,
                    code="PARENT_ORGANIZATION_NOT_FOUND",
                )

        updates = payload.model_dump(exclude_unset=True)
        for k, v in updates.items():
            setattr(org, k, v)

        record_audit_event(
            self.db,
            action="ORGANIZATION_UPDATED",
            entity_type="Organization",
            entity_id=org.id,
            actor=actor,
            metadata={"updated_fields": list(updates.keys())},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(org)
        return org
