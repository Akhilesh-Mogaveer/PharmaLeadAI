from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class OrganizationCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=220)
    entity_type: str = Field(..., min_length=2, max_length=80)
    registration_number: Optional[str] = None
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(default="Karnataka", max_length=100)
    territory_id: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    scale_indicator: Optional[str] = None
    existing_relationship: bool = False


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    entity_type: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    territory_id: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    scale_indicator: Optional[str] = None
    existing_relationship: Optional[bool] = None


class ContactCreate(BaseModel):
    organization_id: str
    full_name: str = Field(..., min_length=2, max_length=160)
    job_title: Optional[str] = None
    department: Optional[str] = None
    email: EmailStr
    phone: Optional[str] = None
    consent_status: str = "Granted"
    preferred_channel: str = "Email"


class ContactUpdate(BaseModel):
    full_name: Optional[str] = None
    job_title: Optional[str] = None
    department: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    consent_status: Optional[str] = None
    preferred_channel: Optional[str] = None


class LeadCreate(BaseModel):
    organization_id: str
    primary_contact_id: Optional[str] = None
    territory_id: Optional[str] = None
    product_id: Optional[str] = None
    entity_type: str
    therapeutic_area: str
    product_interest: Optional[str] = None
    lead_source: str = "Product Demo Request"
    city: str
    purchase_intent: str = "High - Immediate Evaluation"
    estimated_potential_lakhs: Decimal = Field(default=Decimal("40.00"), ge=0)
    consent_status: str = "Granted"
    notes: Optional[str] = None


class LeadUpdate(BaseModel):
    primary_contact_id: Optional[str] = None
    territory_id: Optional[str] = None
    entity_type: Optional[str] = None
    therapeutic_area: Optional[str] = None
    product_interest: Optional[str] = None
    lead_source: Optional[str] = None
    city: Optional[str] = None
    purchase_intent: Optional[str] = None
    estimated_potential_lakhs: Optional[Decimal] = Field(default=None, ge=0)
    status: Optional[str] = None
    consent_status: Optional[str] = None
    notes: Optional[str] = None


class ProvenanceEntryInput(BaseModel):
    field_name: str
    extracted_value: Optional[str] = None
    source_service: str = "member3_extractor"
    confidence: Optional[Decimal] = Field(default=None, ge=0, le=1)
    source_reference: Optional[str] = None
    verified_by_human: bool = False


class RawLeadSubmissionCreate(BaseModel):
    source_channel: str
    document_id: Optional[str] = None
    raw_payload: Dict[str, Any] = Field(default_factory=dict)
    extracted_fields: Dict[str, Any] = Field(default_factory=dict)
    provenance_entries: List[ProvenanceEntryInput] = Field(default_factory=list)


class RawLeadSubmissionReview(BaseModel):
    extracted_fields: Optional[Dict[str, Any]] = None
    review_notes: Optional[str] = None


class SubmissionApproveRequest(BaseModel):
    organization_id: str
    primary_contact_id: Optional[str] = None
    territory_id: Optional[str] = None
    entity_type: str = "Multispecialty Hospital"
    therapeutic_area: str = "Oncology"
    city: str = "Bengaluru"
    lead_source: str = "Document Submission"
    product_interest: Optional[str] = None
    estimated_potential_lakhs: Decimal = Decimal("45.00")
    review_notes: Optional[str] = None


class TerritoryCreate(BaseModel):
    code: str
    name: str
    region: str
    cities: List[str] = Field(default_factory=list)


class ProductCreate(BaseModel):
    sku_code: str
    name: str
    therapeutic_area: str
    category: str
    regulatory_class: Optional[str] = None


class RepresentativeCreate(BaseModel):
    user_id: Optional[str] = None
    employee_code: str
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    city: str
    max_capacity: int = Field(default=12, ge=1)
    conversion_rate_pct: Decimal = Field(default=Decimal("34.00"), ge=0, le=100)
    availability_status: str = "Available"
    territory_ids: List[str] = Field(default_factory=list)
    primary_therapeutic_area: Optional[str] = None
    segment_focus: Optional[str] = None
