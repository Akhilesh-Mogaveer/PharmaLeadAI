from decimal import Decimal
from typing import Any, Dict, List, Optional
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampUUIDMixin


class Territory(Base, TimestampUUIDMixin):
    __tablename__ = "territories"

    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    region: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    cities: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    representative_links: Mapped[List["RepresentativeTerritory"]] = relationship(
        "RepresentativeTerritory", back_populates="territory", cascade="all, delete-orphan"
    )


class Product(Base, TimestampUUIDMixin):
    __tablename__ = "products"

    sku_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    therapeutic_area: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    regulatory_class: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Organization(Base, TimestampUUIDMixin):
    __tablename__ = "organizations"
    __table_args__ = (Index("ix_organizations_city_type", "city", "entity_type"),)

    name: Mapped[str] = mapped_column(String(220), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    registration_number: Mapped[Optional[str]] = mapped_column(String(100), unique=True, nullable=True)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    territory_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("territories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    scale_indicator: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    existing_relationship: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    branch_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    parent_organization_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )

    parent_organization: Mapped[Optional["Organization"]] = relationship(
        "Organization", remote_side=lambda: [Organization.id], back_populates="branches"
    )
    branches: Mapped[List["Organization"]] = relationship(
        "Organization", back_populates="parent_organization"
    )
    contacts: Mapped[List["Contact"]] = relationship(
        "Contact", back_populates="organization", cascade="all, delete-orphan"
    )
    leads: Mapped[List["Lead"]] = relationship("Lead", back_populates="organization")


class Contact(Base, TimestampUUIDMixin):
    __tablename__ = "contacts"
    __table_args__ = (
        UniqueConstraint("organization_id", "email", name="uq_contact_org_email"),
    )

    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    job_title: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    department: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    consent_status: Mapped[str] = mapped_column(String(50), default="Granted", nullable=False)
    preferred_channel: Mapped[str] = mapped_column(String(60), default="Email", nullable=False)

    organization: Mapped["Organization"] = relationship("Organization", back_populates="contacts")


class SalesRepresentative(Base, TimestampUUIDMixin):
    __tablename__ = "sales_representatives"
    __table_args__ = (
        CheckConstraint("max_capacity >= 1", name="ck_rep_max_capacity_pos"),
        CheckConstraint("active_lead_count >= 0", name="ck_rep_active_leads_nonneg"),
    )

    user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), unique=True, nullable=True
    )
    employee_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    max_capacity: Mapped[int] = mapped_column(Integer, default=12, nullable=False)
    active_lead_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    conversion_rate_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("32.00"), nullable=False)
    availability_status: Mapped[str] = mapped_column(String(40), default="Available", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped[Optional["User"]] = relationship("User", back_populates="representative_profile")
    territories: Mapped[List["RepresentativeTerritory"]] = relationship(
        "RepresentativeTerritory", back_populates="representative", cascade="all, delete-orphan"
    )
    specializations: Mapped[List["RepresentativeSpecialization"]] = relationship(
        "RepresentativeSpecialization", back_populates="representative", cascade="all, delete-orphan"
    )
    assignments: Mapped[List["Assignment"]] = relationship(
        "Assignment",
        back_populates="representative",
        foreign_keys="Assignment.representative_id",
    )


class RepresentativeTerritory(Base, TimestampUUIDMixin):
    __tablename__ = "representative_territories"
    __table_args__ = (
        UniqueConstraint("representative_id", "territory_id", name="uq_rep_territory"),
    )

    representative_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="CASCADE"), nullable=False, index=True
    )
    territory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("territories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    representative: Mapped["SalesRepresentative"] = relationship("SalesRepresentative", back_populates="territories")
    territory: Mapped["Territory"] = relationship("Territory", back_populates="representative_links")


class RepresentativeSpecialization(Base, TimestampUUIDMixin):
    __tablename__ = "representative_specializations"
    __table_args__ = (
        UniqueConstraint("representative_id", "therapeutic_area", name="uq_rep_specialization"),
    )

    representative_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="CASCADE"), nullable=False, index=True
    )
    therapeutic_area: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    segment_focus: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    proficiency_weight: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    representative: Mapped["SalesRepresentative"] = relationship(
        "SalesRepresentative", back_populates="specializations"
    )


class Lead(Base, TimestampUUIDMixin):
    __tablename__ = "leads"
    __table_args__ = (
        CheckConstraint(
            "qualification_score >= 0 AND qualification_score <= 100",
            name="ck_lead_score_range",
        ),
        CheckConstraint(
            "verification_trust_score IS NULL OR (verification_trust_score >= 0 AND verification_trust_score <= 100)",
            name="ck_leads_verification_trust_score",
        ),
        CheckConstraint(
            "conversion_probability IS NULL OR (conversion_probability >= 0.0 AND conversion_probability <= 1.0)",
            name="ck_leads_conversion_probability",
        ),
        Index("ix_leads_filter_Main", "status", "priority", "therapeutic_area", "is_archived"),
        Index("ix_leads_compliance_triage", "compliance_risk_level", "review_priority_queue"),
        Index("ix_leads_conversion_rank", "conversion_probability", "qualification_score"),
    )

    lead_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    primary_contact_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True, index=True
    )
    territory_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("territories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assigned_rep_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="SET NULL"), nullable=True, index=True
    )
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    therapeutic_area: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    product_interest: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    lead_source: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    purchase_intent: Mapped[str] = mapped_column(String(80), default="Medium", nullable=False)
    estimated_potential_lakhs: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("25.00"), nullable=False
    )
    qualification_score: Mapped[int] = mapped_column(Integer, default=0, nullable=False, index=True)
    priority: Mapped[str] = mapped_column(String(20), default="Warm", nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(40), default="New", nullable=False, index=True)
    consent_status: Mapped[str] = mapped_column(String(50), default="Granted", nullable=False)
    verification_trust_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    verification_tier: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    conversion_probability: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    compliance_risk_level: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    review_priority_queue: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    organization: Mapped["Organization"] = relationship("Organization", back_populates="leads")
    primary_contact: Mapped[Optional["Contact"]] = relationship("Contact")
    assigned_rep: Mapped[Optional["SalesRepresentative"]] = relationship("SalesRepresentative")
    qualification_scores: Mapped[List["QualificationScore"]] = relationship(
        "QualificationScore", back_populates="lead", cascade="all, delete-orphan"
    )
    assignments: Mapped[List["Assignment"]] = relationship(
        "Assignment", back_populates="lead", cascade="all, delete-orphan"
    )
    opportunities: Mapped[List["Opportunity"]] = relationship("Opportunity", back_populates="lead")
    provenance_records: Mapped[List["LeadFieldProvenance"]] = relationship(
        "LeadFieldProvenance", back_populates="lead", cascade="all, delete-orphan"
    )


class UploadedDocument(Base, TimestampUUIDMixin):
    __tablename__ = "uploaded_documents"

    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    extension: Mapped[str] = mapped_column(String(20), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    storage_backend: Mapped[str] = mapped_column(String(40), default="local", nullable=False)
    uploaded_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class RawLeadSubmission(Base, TimestampUUIDMixin):
    __tablename__ = "raw_lead_submissions"

    source_channel: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    document_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("uploaded_documents.id", ondelete="SET NULL"), nullable=True
    )
    raw_payload: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    extracted_fields: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    extraction_status: Mapped[str] = mapped_column(
        String(50), default="Pending Review", nullable=False, index=True
    )
    review_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewed_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    finalized_lead_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="SET NULL"), nullable=True
    )
    submitted_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    provenance_entries: Mapped[List["LeadFieldProvenance"]] = relationship(
        "LeadFieldProvenance", back_populates="submission", cascade="all, delete-orphan"
    )


class LeadFieldProvenance(Base, TimestampUUIDMixin):
    __tablename__ = "lead_field_provenance"

    submission_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("raw_lead_submissions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    lead_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=True, index=True
    )
    field_name: Mapped[str] = mapped_column(String(100), nullable=False)
    extracted_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_service: Mapped[str] = mapped_column(String(100), nullable=False)
    confidence: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 4), nullable=True)
    source_reference: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    verified_by_human: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    submission: Mapped[Optional["RawLeadSubmission"]] = relationship(
        "RawLeadSubmission", back_populates="provenance_entries"
    )
    lead: Mapped[Optional["Lead"]] = relationship(
        "Lead", back_populates="provenance_records"
    )
