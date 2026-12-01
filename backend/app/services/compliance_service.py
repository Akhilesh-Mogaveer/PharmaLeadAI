from datetime import datetime, timezone
from typing import List, Optional, Tuple
from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.crm import Contact
from app.models.iam import User
from app.models.operations import ApprovedContent, ConsentRecord
from app.repositories.compliance_repository import ComplianceRepository
from app.schemas.operations import (
    ApprovedContentCreateRequest,
    ApprovedContentReviewRequest,
    ConsentCreateRequest,
)
from app.services.audit_service import record_audit_event

DISALLOWED_CLAIMS = [
    ("100% guarantee", "Unqualified superlative clinical guarantee detected"),
    ("absolute cure", "Prohibited absolute curative claim detected"),
    ("zero side effects", "Unsubstantiated zero adverse-effect assertion"),
    ("off-label", "Off-label usage or unapproved indication reference"),
]


class ComplianceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ComplianceRepository(db)

    def record_consent(
        self,
        payload: ConsentCreateRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> ConsentRecord:
        contact = self.db.query(Contact).filter(Contact.id == payload.contact_id).first()
        if not contact:
            raise AppException("Contact not found.", status_code=status.HTTP_404_NOT_FOUND, code="CONTACT_NOT_FOUND")

        rec = ConsentRecord(recorded_by_id=actor.id, **payload.model_dump())
        self.repo.add_consent(rec)

        contact.consent_status = payload.consent_status
        contact.preferred_channel = payload.channel
        self.db.flush()

        record_audit_event(
            self.db,
            action="CONSENT_RECORDED",
            entity_type="ConsentRecord",
            entity_id=rec.id,
            actor=actor,
            metadata={"contact_id": contact.id, "consent_status": rec.consent_status},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def list_consents(
        self,
        contact_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[ConsentRecord], int]:
        return self.repo.list_consents(contact_id=contact_id, page=page, page_size=page_size)

    def submit_approved_content(
        self,
        payload: ApprovedContentCreateRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> ApprovedContent:
        flags = dict(payload.compliance_flags)
        body_lower = payload.body.lower()

        # Automated pre-clearance claim scan
        for trigger_phrase, flag_reason in DISALLOWED_CLAIMS:
            if trigger_phrase in body_lower:
                flags[trigger_phrase] = flag_reason

        initial_status = "Blocked - Pending Review" if flags else "Pending Review"

        content = ApprovedContent(
            lead_id=payload.lead_id,
            content_type=payload.content_type,
            subject=payload.subject,
            body=payload.body,
            status=initial_status,
            compliance_flags=flags,
            created_by_id=actor.id,
        )
        self.repo.add_approved_content(content)

        record_audit_event(
            self.db,
            action="CONTENT_SUBMITTED_FOR_COMPLIANCE",
            entity_type="ApprovedContent",
            entity_id=content.id,
            actor=actor,
            metadata={"status": initial_status, "flagged": bool(flags)},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(content)
        return content

    def list_approved_content(
        self,
        status_filter: Optional[str] = None,
        lead_id: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[ApprovedContent], int]:
        return self.repo.list_approved_content(
            status_filter=status_filter,
            lead_id=lead_id,
            page=page,
            page_size=page_size,
        )

    def review_approved_content(
        self,
        content_id: str,
        payload: ApprovedContentReviewRequest,
        actor: User,
        correlation_id: Optional[str] = None,
    ) -> ApprovedContent:
        content = self.repo.get_approved_content(content_id)
        if not content:
            raise AppException("Content item not found.", status_code=status.HTTP_404_NOT_FOUND, code="CONTENT_NOT_FOUND")

        if payload.body is not None:
            content.body = payload.body
        content.status = payload.status
        content.review_notes = payload.review_notes
        content.reviewed_by_id = actor.id
        content.reviewed_at = datetime.now(timezone.utc)

        record_audit_event(
            self.db,
            action=f"CONTENT_REVIEW_{payload.status.upper()}",
            entity_type="ApprovedContent",
            entity_id=content.id,
            actor=actor,
            metadata={"status": payload.status},
            correlation_id=correlation_id,
        )
        self.db.commit()
        self.db.refresh(content)
        return content
