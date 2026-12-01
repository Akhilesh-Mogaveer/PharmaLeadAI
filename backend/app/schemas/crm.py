from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class OrganizationCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str = Field(..., min_length=2, max_length=220)
    entity_type: str = Field(..., min_length=2, max_length=80, alias="entityType")
    registration_number: Optional[str] = Field(default=None, alias="registrationNumber")
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(default="Karnataka", max_length=100)
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    address: Optional[str] = None
    website: Optional[str] = None
    scale_indicator: Optional[str] = Field(default=None, alias="scaleIndicator")
    existing_relationship: bool = Field(default=False, alias="existingRelationship")
    branch_name: Optional[str] = Field(default=None, alias="branchName")
    parent_organization_id: Optional[str] = Field(default=None, alias="parentOrganizationId")


class OrganizationUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: Optional[str] = None
    entity_type: Optional[str] = Field(default=None, alias="entityType")
    registration_number: Optional[str] = Field(default=None, alias="registrationNumber")
    city: Optional[str] = None
    state: Optional[str] = None
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    address: Optional[str] = None
    website: Optional[str] = None
    scale_indicator: Optional[str] = Field(default=None, alias="scaleIndicator")
    existing_relationship: Optional[bool] = Field(default=None, alias="existingRelationship")
    branch_name: Optional[str] = Field(default=None, alias="branchName")
    parent_organization_id: Optional[str] = Field(default=None, alias="parentOrganizationId")


class ContactCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    organization_id: str = Field(..., alias="organizationId")
    full_name: str = Field(..., min_length=2, max_length=160, alias="fullName")
    job_title: Optional[str] = Field(default=None, alias="jobTitle")
    department: Optional[str] = None
    email: EmailStr
    phone: Optional[str] = None
    consent_status: str = Field(default="Granted", alias="consentStatus")
    preferred_channel: str = Field(default="Email", alias="preferredChannel")


class ContactUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    full_name: Optional[str] = Field(default=None, alias="fullName")
    job_title: Optional[str] = Field(default=None, alias="jobTitle")
    department: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    consent_status: Optional[str] = Field(default=None, alias="consentStatus")
    preferred_channel: Optional[str] = Field(default=None, alias="preferredChannel")


class LeadCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    organization_id: str = Field(..., alias="organizationId")
    primary_contact_id: Optional[str] = Field(default=None, alias="primaryContactId")
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    product_id: Optional[str] = Field(default=None, alias="productId")
    entity_type: str = Field(..., alias="entityType")
    therapeutic_area: str = Field(..., alias="therapeuticArea")
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    lead_source: str = Field(default="Product Demo Request", alias="leadSource")
    city: str
    purchase_intent: str = Field(default="High - Immediate Evaluation", alias="purchaseIntent")
    estimated_potential_lakhs: Decimal = Field(default=Decimal("40.00"), ge=0, alias="estimatedPotentialLakhs")
    consent_status: str = Field(default="Granted", alias="consentStatus")
    verification_trust_score: Optional[int] = Field(default=None, ge=0, le=100, alias="verificationTrustScore")
    verification_tier: Optional[str] = Field(default=None, alias="verificationTier")
    conversion_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0, alias="conversionProbability")
    compliance_risk_level: Optional[str] = Field(default=None, alias="complianceRiskLevel")
    review_priority_queue: Optional[str] = Field(default=None, alias="reviewPriorityQueue")
    notes: Optional[str] = None


class LeadUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    primary_contact_id: Optional[str] = Field(default=None, alias="primaryContactId")
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    product_id: Optional[str] = Field(default=None, alias="productId")
    entity_type: Optional[str] = Field(default=None, alias="entityType")
    therapeutic_area: Optional[str] = Field(default=None, alias="therapeuticArea")
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    lead_source: Optional[str] = Field(default=None, alias="leadSource")
    city: Optional[str] = None
    purchase_intent: Optional[str] = Field(default=None, alias="purchaseIntent")
    estimated_potential_lakhs: Optional[Decimal] = Field(default=None, ge=0, alias="estimatedPotentialLakhs")
    qualification_score: Optional[int] = Field(default=None, ge=0, le=100, alias="qualificationScore")
    priority: Optional[str] = None
    status: Optional[str] = None
    consent_status: Optional[str] = Field(default=None, alias="consentStatus")
    verification_trust_score: Optional[int] = Field(default=None, ge=0, le=100, alias="verificationTrustScore")
    verification_tier: Optional[str] = Field(default=None, alias="verificationTier")
    conversion_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0, alias="conversionProbability")
    compliance_risk_level: Optional[str] = Field(default=None, alias="complianceRiskLevel")
    review_priority_queue: Optional[str] = Field(default=None, alias="reviewPriorityQueue")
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


class ContactResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    organization_id: str = Field(..., alias="organizationId")
    full_name: str = Field(..., alias="fullName")
    job_title: Optional[str] = Field(default=None, alias="jobTitle")
    department: Optional[str] = None
    email: str
    phone: Optional[str] = None
    consent_status: str = Field(default="Granted", alias="consentStatus")
    preferred_channel: str = Field(default="Email", alias="preferredChannel")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    name: str
    entity_type: str = Field(..., alias="entityType")
    registration_number: Optional[str] = Field(default=None, alias="registrationNumber")
    city: str
    state: str
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    address: Optional[str] = None
    website: Optional[str] = None
    scale_indicator: Optional[str] = Field(default=None, alias="scaleIndicator")
    existing_relationship: bool = Field(default=False, alias="existingRelationship")
    branch_name: Optional[str] = Field(default=None, alias="branchName")
    parent_organization_id: Optional[str] = Field(default=None, alias="parentOrganizationId")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")
    contacts: List[ContactResponse] = Field(default_factory=list)


class LeadFieldProvenanceResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    submission_id: Optional[str] = Field(default=None, alias="submissionId")
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    field_name: str = Field(..., alias="fieldName")
    extracted_value: Optional[str] = Field(default=None, alias="extractedValue")
    source_service: str = Field(..., alias="sourceService")
    confidence: Optional[Decimal] = None
    source_reference: Optional[str] = Field(default=None, alias="sourceReference")
    verified_by_human: bool = Field(default=False, alias="verifiedByHuman")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class UploadedDocumentResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    original_filename: str = Field(..., alias="originalFilename")
    stored_filename: str = Field(..., alias="storedFilename")
    mime_type: str = Field(..., alias="mimeType")
    extension: str
    size_bytes: int = Field(..., alias="sizeBytes")
    sha256_hash: str = Field(..., alias="sha256Hash")
    storage_backend: str = Field(default="local", alias="storageBackend")
    uploaded_by_id: Optional[str] = Field(default=None, alias="uploadedById")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class EvidenceNodeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    label: str
    subtitle: str
    category: str
    entity_type: str = Field(..., alias="entityType")
    confidence: str
    verification_status: str = Field(..., alias="verificationStatus")
    source: str
    citation_ref: Optional[str] = Field(default=None, alias="citationRef")
    timestamp: Optional[str] = None
    details: str
    weight: float = 0.0
    x: float = 0.0
    y: float = 0.0
    verified_by: Optional[str] = Field(default=None, alias="verifiedBy")
    verified_at: Optional[str] = Field(default=None, alias="verifiedAt")
    verification_notes: Optional[str] = Field(default=None, alias="verificationNotes")


class EvidenceEdgeSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    source: str
    target: str
    relation: str
    strength: float = 1.0
    evidence_type: str = Field(default="primary", alias="evidenceType")


class EvidenceGraphResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    lead_id: str = Field(..., alias="leadId")
    nodes: List[EvidenceNodeSchema] = Field(default_factory=list)
    edges: List[EvidenceEdgeSchema] = Field(default_factory=list)


class LeadResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_code: str = Field(..., alias="leadCode")
    organization_id: str = Field(..., alias="organizationId")
    primary_contact_id: Optional[str] = Field(default=None, alias="primaryContactId")
    territory_id: Optional[str] = Field(default=None, alias="territoryId")
    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    product_id: Optional[str] = Field(default=None, alias="productId")
    entity_type: str = Field(..., alias="entityType")
    therapeutic_area: str = Field(..., alias="therapeuticArea")
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    lead_source: str = Field(..., alias="leadSource")
    city: str
    purchase_intent: str = Field(..., alias="purchaseIntent")
    estimated_potential_lakhs: Decimal = Field(..., alias="estimatedPotentialLakhs")
    qualification_score: int = Field(default=0, alias="qualificationScore")
    priority: str = "Warm"
    status: str = "New"
    consent_status: str = Field(default="Granted", alias="consentStatus")
    verification_trust_score: Optional[int] = Field(default=None, alias="verificationTrustScore")
    verification_tier: Optional[str] = Field(default=None, alias="verificationTier")
    conversion_probability: Optional[float] = Field(default=None, alias="conversionProbability")
    compliance_risk_level: Optional[str] = Field(default=None, alias="complianceRiskLevel")
    review_priority_queue: Optional[str] = Field(default=None, alias="reviewPriorityQueue")
    notes: Optional[str] = None
    is_archived: bool = Field(default=False, alias="isArchived")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")
    organization: Optional[OrganizationResponse] = None
    primary_contact: Optional[ContactResponse] = Field(default=None, alias="primaryContact")
    provenance_records: List[LeadFieldProvenanceResponse] = Field(default_factory=list, alias="provenanceRecords")


class TerritoryResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    code: str
    name: str
    region: str
    cities: List[str] = Field(default_factory=list)
    is_active: bool = Field(default=True, alias="isActive")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class ProductResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    sku_code: str = Field(..., alias="skuCode")
    name: str
    therapeutic_area: str = Field(..., alias="therapeuticArea")
    category: str
    regulatory_class: Optional[str] = Field(default=None, alias="regulatoryClass")
    is_active: bool = Field(default=True, alias="isActive")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class RepresentativeResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    user_id: Optional[str] = Field(default=None, alias="userId")
    employee_code: str = Field(..., alias="employeeCode")
    full_name: str = Field(..., alias="fullName")
    email: str
    phone: Optional[str] = None
    city: str
    max_capacity: int = Field(..., alias="maxCapacity")
    active_lead_count: int = Field(default=0, alias="activeLeadCount")
    conversion_rate_pct: Decimal = Field(..., alias="conversionRatePct")
    availability_status: str = Field(..., alias="availabilityStatus")
    is_active: bool = Field(default=True, alias="isActive")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")
