from typing import List, Optional, Tuple
from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.crm import Contact
from app.models.iam import User
from app.models.operations import ConsentRecord
from app.repositories.contact_repository import ContactRepository
from app.repositories.organization_repository import OrganizationRepository
from app.schemas.crm import ContactCreate, ContactUpdate
from app.services.audit_service import record_audit_event


class ContactService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.contact_repo = ContactRepository(db)
        self.org_repo = OrganizationRepository(db)

    def create_contact(
        self,
        payload: ContactCreate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Contact:
        org = self.org_repo.get_by_id(payload.organization_id)
        if not org:
            raise AppException(
                "Referenced organization does not exist.",
                status_code=status.HTTP_404_NOT_FOUND,
                code="ORGANIZATION_NOT_FOUND",
            )

        existing = self.contact_repo.get_by_org_and_email(payload.organization_id, payload.email)
        if existing:
            raise AppException(
                "Contact with this email already exists for the specified organization.",
                status_code=status.HTTP_409_CONFLICT,
                code="DUPLICATE_CONTACT",
            )

        data = payload.model_dump()
        data["email"] = payload.email.lower()
        contact = Contact(**data)
        self.contact_repo.add(contact, flush=True)

        consent = ConsentRecord(
            contact_id=contact.id,
            purpose="Scientific & Commercial Updates",
            channel=contact.preferred_channel,
            consent_status=contact.consent_status,
            source_method="Contact Onboarding API",
            recorded_by_id=actor.id,
        )
        self.db.add(consent)

        record_audit_event(
            self.db,
            action="CONTACT_CREATED",
            entity_type="Contact",
            entity_id=contact.id,
            actor=actor,
            metadata={"email": contact.email, "organization_id": contact.organization_id},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(contact)
        return contact

    def list_contacts(
        self,
        organization_id: Optional[str] = None,
        search: Optional[str] = None,
        consent_status: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Contact], int]:
        return self.contact_repo.list_contacts(
            organization_id=organization_id,
            search=search,
            consent_status=consent_status,
            page=page,
            page_size=page_size,
        )

    def get_contact(self, contact_id: str) -> Contact:
        contact = self.contact_repo.get_by_id(contact_id, load_org=True)
        if not contact:
            raise AppException("Contact not found.", status_code=status.HTTP_404_NOT_FOUND, code="CONTACT_NOT_FOUND")
        return contact

    def update_contact(
        self,
        contact_id: str,
        payload: ContactUpdate,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> Contact:
        contact = self.get_contact(contact_id)

        if payload.email and payload.email.lower() != contact.email:
            existing = self.contact_repo.get_by_org_and_email(contact.organization_id, payload.email)
            if existing and existing.id != contact.id:
                raise AppException(
                    "Contact with this email already exists for this organization.",
                    status_code=status.HTTP_409_CONFLICT,
                    code="DUPLICATE_CONTACT",
                )

        updates = payload.model_dump(exclude_unset=True)
        if "email" in updates and updates["email"]:
            updates["email"] = updates["email"].lower()

        for k, v in updates.items():
            setattr(contact, k, v)

        record_audit_event(
            self.db,
            action="CONTACT_UPDATED",
            entity_type="Contact",
            entity_id=contact.id,
            actor=actor,
            metadata={"updated_fields": list(updates.keys())},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(contact)
        return contact
