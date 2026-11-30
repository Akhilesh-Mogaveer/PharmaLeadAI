"""PharmaLead AI - Lead Intelligence Subsystem (Phase 1).

Provides normalization, validation, exact/fuzzy duplicate detection,
hospital branch network matching, and evidence gap intelligence.
"""

from .schemas import (
    ProvenanceType,
    VerificationStatus,
    FieldMetadata,
    NormalizedOrganization,
    NormalizedContact,
    ValidatedEmail,
    ValidatedPhone,
    LeadRecord,
    DuplicateMatchType,
    DuplicateMatch,
    EvidenceGapReport,
)
from .normalizer import (
    normalize_organization_name,
    normalize_contact_name,
    validate_email,
    validate_phone,
)
from .duplicate_detector import (
    string_similarity,
    compare_leads,
    find_duplicates,
)
from .evidence_gap import (
    analyze_evidence_gaps,
)

__all__ = [
    "ProvenanceType",
    "VerificationStatus",
    "FieldMetadata",
    "NormalizedOrganization",
    "NormalizedContact",
    "ValidatedEmail",
    "ValidatedPhone",
    "LeadRecord",
    "DuplicateMatchType",
    "DuplicateMatch",
    "EvidenceGapReport",
    "normalize_organization_name",
    "normalize_contact_name",
    "validate_email",
    "validate_phone",
    "string_similarity",
    "compare_leads",
    "find_duplicates",
    "analyze_evidence_gaps",
]
