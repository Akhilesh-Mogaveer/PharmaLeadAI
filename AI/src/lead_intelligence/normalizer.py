"""Domain-specific normalization and validation algorithms for pharmaceutical B2B leads.

Implements rule-based and regex cleaners for Indian healthcare organizations,
medical contact titles, institutional designations, email deliverability, and E.164 phone formats.
"""

from __future__ import annotations
import re
from typing import Optional, Tuple, Dict, Any, List
from .schemas import (
    NormalizedOrganization,
    NormalizedContact,
    ValidatedEmail,
    ValidatedPhone,
    FieldMetadata,
    ProvenanceType,
)

# Common legal and corporate noise suffixes
LEGAL_SUFFIXES = [
    r"\bpvt\.?\s*ltd\.?\b",
    r"\bprivate\s+limited\b",
    r"\bltd\.?\b",
    r"\blimited\b",
    r"\bllp\b",
    r"\binc\.?\b",
    r"\bcorp\.?\b",
    r"\bcorporation\b",
    r"\bllc\b",
    r"\btrust\b",
    r"\bfoundation\b",
    r"\bsociety\b",
]

# Standardized Healthcare Term Abbreviations
HEALTHCARE_ABBREVIATIONS = {
    r"\bhosp\.?\b": "Hospital",
    r"\bhsptl\.?\b": "Hospital",
    r"\bmed\.?\b": "Medical",
    r"\bmedic\.?\b": "Medical",
    r"\bctr\.?\b": "Center",
    r"\bcentr\.?\b": "Center",
    r"\binst\.?\b": "Institute",
    r"\binstt\.?\b": "Institute",
    r"\bres\.?\b": "Research",
    r"\brsch\.?\b": "Research",
    r"\bdiag\.?\b": "Diagnostic",
    r"\bdiagnost\.?\b": "Diagnostic",
    r"\bmultispeciality\b": "Multispecialty",
    r"\bmulti-specialty\b": "Multispecialty",
    r"\bsuperspeciality\b": "Superspecialty",
    r"\bsuper-specialty\b": "Superspecialty",
}

# Known Indian Cities & Prominent Hospital Campus/Branch Identifiers
KNOWN_BRANCH_LOCATIONS = [
    "old airport road", "old airport rd", "whitefield", "jayanagar", "koramangala", "indiranagar", 
    "bannerghatta road", "bannerghatta rd", "electronic city", "hebbal", "yeshwanthpur",
    "andheri", "bandra", "worli", "borivali", "navi mumbai", "thane", "chembur",
    "saket", "dwarka", "rohini", "patparganj", "gurugram", "noida", "faridabad",
    "gachibowli", "jubilee hills", "banjara hills", "secunderabad",
    "salt lake", "alipore", "new town", "howrah",
    "annal nagar", "greams road", "velachery", "tambaram",
    "shivajinagar", "kothrud", "hadapsar", "viman nagar",
]

# Common Free/Disposable Email Domains
FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com",
    "rediffmail.com", "icloud.com", "protonmail.com", "zoho.com"
}

EMAIL_TYPO_CORRECTIONS = {
    "gmial.com": "gmail.com",
    "gmai.com": "gmail.com",
    "yaho.com": "yahoo.com",
    "yaho.co.in": "yahoo.co.in",
    "outlok.com": "outlook.com",
    "hotmial.com": "hotmail.com",
}


def normalize_organization_name(
    raw_name: str,
    city: Optional[str] = None,
    state: Optional[str] = None,
    provenance: ProvenanceType = ProvenanceType.DOCUMENT_EXTRACTION,
    confidence: float = 0.95,
) -> NormalizedOrganization:
    """Normalize organization name, detect organization type, and isolate branch/campus."""
    if not raw_name or not raw_name.strip():
        return NormalizedOrganization(
            raw_name="",
            normalized_name="Unknown Organization",
            canonical_name="Unknown Organization",
            organization_type="Hospital",
            city=city,
            state=state,
            metadata=FieldMetadata(confidence=0.0, provenance=provenance),
        )

    clean = raw_name.strip()
    clean = re.sub(r"\s+", " ", clean)

    # 1. Detect branch or location tags (e.g., "Apollo Hospitals, Bannerghatta Road")
    detected_branch = None
    branch_full_pattern = None
    for loc in KNOWN_BRANCH_LOCATIONS:
        pattern = rf"(?:,\s*|\s*-\s*|\s*\(|\s+at\s+)\b({re.escape(loc)})\b(?:\s+(?:campus|branch))?(?:\)|$)"
        match = re.search(pattern, clean, re.IGNORECASE)
        if match:
            detected_branch = match.group(1).title()
            branch_full_pattern = match.group(0)
            break

    # 2. Expand healthcare abbreviations
    normalized = clean
    for abbr_pat, replacement in HEALTHCARE_ABBREVIATIONS.items():
        normalized = re.sub(abbr_pat, replacement, normalized, flags=re.IGNORECASE)

    # 3. Strip legal noise suffixes
    canonical = normalized
    for legal_pat in LEGAL_SUFFIXES:
        canonical = re.sub(legal_pat, "", canonical, flags=re.IGNORECASE)

    # If branch was detected, strip the entire branch tag from canonical name to isolate parent brand
    if branch_full_pattern:
        canonical = re.sub(re.escape(branch_full_pattern.strip("() ")), "", canonical, flags=re.IGNORECASE)
    elif detected_branch:
        canonical = re.sub(re.escape(detected_branch), "", canonical, flags=re.IGNORECASE)

    # Strip residual trailing hyphens, commas, parentheses, and campus/branch words
    canonical = re.sub(r"\b(?:campus|branch)\b", "", canonical, flags=re.IGNORECASE)
    canonical = re.sub(r"[\s,\-\(\)]+$", "", canonical).strip()
    normalized = re.sub(r"[\s,\-\(\)]+$", "", normalized).strip()

    # Title-case canonical name while preserving standard words
    canonical_title = " ".join([word.capitalize() if word.lower() not in ("of", "and", "&") else word.lower() for word in canonical.split()])
    normalized_title = " ".join([word.capitalize() if word.lower() not in ("of", "and", "&") else word.lower() for word in normalized.split()])

    # 4. Classify Organization Type
    lowered = canonical_title.lower()
    if "hospital" in lowered:
        org_type = "Hospital"
    elif "clinic" in lowered or "nursing home" in lowered:
        org_type = "Clinic"
    elif "diagnostic" in lowered or "pathology" in lowered or "lab" in lowered:
        org_type = "Diagnostic Center"
    elif "medical college" in lowered:
        org_type = "Medical College"
    elif "research" in lowered or "institute" in lowered or "foundation" in lowered:
        org_type = "Research Institute"
    elif "pharmacy" in lowered or "chemist" in lowered or "druggist" in lowered:
        org_type = "Pharmacy"
    else:
        org_type = "Hospital"

    return NormalizedOrganization(
        raw_name=raw_name,
        normalized_name=normalized_title,
        canonical_name=canonical_title,
        organization_type=org_type,
        branch_name=detected_branch,
        city=city.title() if city else None,
        state=state.title() if state else None,
        metadata=FieldMetadata(confidence=confidence, provenance=provenance),
    )


def normalize_contact_name(
    raw_name: str,
    raw_designation: Optional[str] = None,
    provenance: ProvenanceType = ProvenanceType.DOCUMENT_EXTRACTION,
    confidence: float = 0.95,
) -> NormalizedContact:
    """Extract titles, parse first/last names, and standardize healthcare professional designations."""
    if not raw_name or not raw_name.strip():
        return NormalizedContact(
            raw_name="",
            salutation=None,
            first_name="",
            last_name="",
            full_name="",
            designation=None,
            department=None,
            metadata=FieldMetadata(confidence=0.0, provenance=provenance),
        )

    text = raw_name.strip()
    text = re.sub(r"\s+", " ", text)

    # Detect and extract salutations
    salutation = None
    salutation_patterns = [
        (r"^(?:prof\.?\s+dr\.?|prof\.?\s+doctor)\s+", "Prof. Dr."),
        (r"^prof(?:essor)?\.?\s+", "Prof."),
        (r"^dr\.?\s*(?:\(mrs\.?\)|\(ms\.?\))?\s*", "Dr."),
        (r"^doctor\s+", "Dr."),
        (r"^mr\.?\s+", "Mr."),
        (r"^ms\.?\s+", "Ms."),
        (r"^mrs\.?\s+", "Mrs."),
    ]

    for pat, sal in salutation_patterns:
        match = re.search(pat, text, re.IGNORECASE)
        if match:
            salutation = sal
            text = text[match.end():].strip()
            break

    # Split into first and last name
    parts = text.split()
    if len(parts) == 0:
        first_name = "Unknown"
        last_name = ""
    elif len(parts) == 1:
        first_name = parts[0].capitalize()
        last_name = ""
    else:
        first_name = parts[0].capitalize()
        last_name = " ".join([p.capitalize() for p in parts[1:]])

    full_name = f"{salutation + ' ' if salutation else ''}{first_name} {last_name}".strip()

    # Standardize designation and department
    designation = None
    department = None

    if raw_designation and raw_designation.strip():
        desig_clean = raw_designation.strip()
        desig_clean = re.sub(r"\bhod\b", "Head of Department,", desig_clean, flags=re.IGNORECASE)
        desig_clean = re.sub(r"\bcmo\b", "Chief Medical Officer", desig_clean, flags=re.IGNORECASE)
        desig_clean = re.sub(r"\bvp\b", "Vice President", desig_clean, flags=re.IGNORECASE)
        desig_clean = re.sub(r"\bsr\.?\b", "Senior", desig_clean, flags=re.IGNORECASE)
        desig_clean = re.sub(r"\bjr\.?\b", "Junior", desig_clean, flags=re.IGNORECASE)

        # Detect department
        dept_match = re.search(
            r"\b(oncology|cardiology|neurology|radiology|pediatrics|orthopedics|procurement|purchase|pharmacy|administration)\b",
            desig_clean,
            re.IGNORECASE
        )
        if dept_match:
            department = dept_match.group(1).title()

        designation = desig_clean.title()
        designation = re.sub(r"\bHead Of Department\b", "Head of Department", designation)

    return NormalizedContact(
        raw_name=raw_name,
        salutation=salutation,
        first_name=first_name,
        last_name=last_name,
        full_name=full_name,
        designation=designation,
        department=department,
        metadata=FieldMetadata(confidence=confidence, provenance=provenance),
    )


def validate_email(
    raw_email: Optional[str],
    provenance: ProvenanceType = ProvenanceType.DOCUMENT_EXTRACTION,
    confidence: float = 0.95,
) -> ValidatedEmail:
    """Validate RFC compliance, correct typos in domain names, and detect institutional vs free emails."""
    if not raw_email or not raw_email.strip():
        return ValidatedEmail(
            raw_email="",
            is_valid=False,
            error_message="Email address is empty",
            metadata=FieldMetadata(confidence=0.0, provenance=provenance),
        )

    clean_email = raw_email.strip().lower()
    # Remove leading mailto: if present
    if clean_email.startswith("mailto:"):
        clean_email = clean_email[7:].strip()

    # Basic RFC syntax validation
    email_regex = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
    if not re.match(email_regex, clean_email):
        return ValidatedEmail(
            raw_email=raw_email,
            is_valid=False,
            error_message="Invalid email syntax format",
            metadata=FieldMetadata(confidence=0.0, provenance=provenance),
        )

    user_part, domain_part = clean_email.split("@", 1)

    # Domain typo auto-correction
    if domain_part in EMAIL_TYPO_CORRECTIONS:
        domain_part = EMAIL_TYPO_CORRECTIONS[domain_part]
        clean_email = f"{user_part}@{domain_part}"

    is_free = domain_part in FREE_EMAIL_DOMAINS

    return ValidatedEmail(
        raw_email=raw_email,
        normalized_email=clean_email,
        is_valid=True,
        domain=domain_part,
        is_free_provider=is_free,
        error_message=None,
        metadata=FieldMetadata(confidence=confidence, provenance=provenance),
    )


def validate_phone(
    raw_phone: Optional[str],
    country_code: str = "IN",
    provenance: ProvenanceType = ProvenanceType.DOCUMENT_EXTRACTION,
    confidence: float = 0.95,
) -> ValidatedPhone:
    """Clean and standardize Indian phone numbers to E.164 (+91XXXXXXXXXX) format."""
    if not raw_phone or not raw_phone.strip():
        return ValidatedPhone(
            raw_phone="",
            is_valid=False,
            error_message="Phone number is empty",
            metadata=FieldMetadata(confidence=0.0, provenance=provenance),
        )

    # Strip all non-digit characters except leading plus
    digits = re.sub(r"[^\d+]", "", raw_phone.strip())
    # Strip any plus not at the very beginning
    if "+" in digits:
        digits = "+" + digits.replace("+", "")

    # Handle Indian Phone standard rules
    if country_code.upper() == "IN":
        # Remove leading +91 or 91
        if digits.startswith("+91"):
            clean_digits = digits[3:]
        elif digits.startswith("91") and len(digits) == 12:
            clean_digits = digits[2:]
        elif digits.startswith("0") and len(digits) == 11:
            clean_digits = digits[1:]
        else:
            clean_digits = digits

        # Indian mobile numbers: 10 digits starting with 6, 7, 8, or 9
        if len(clean_digits) == 10 and clean_digits[0] in "6789":
            e164 = f"+91{clean_digits}"
            return ValidatedPhone(
                raw_phone=raw_phone,
                e164_format=e164,
                is_valid=True,
                country_code="IN",
                phone_type="mobile",
                error_message=None,
                metadata=FieldMetadata(confidence=confidence, provenance=provenance),
            )
        # Indian landlines (e.g., Bangalore 080-XXXXXXXX, Mumbai 022-XXXXXXXX)
        elif len(clean_digits) in (10, 11) and clean_digits[0] in "12345":
            e164 = f"+91{clean_digits}"
            return ValidatedPhone(
                raw_phone=raw_phone,
                e164_format=e164,
                is_valid=True,
                country_code="IN",
                phone_type="landline",
                error_message=None,
                metadata=FieldMetadata(confidence=confidence, provenance=provenance),
            )
        # Toll free
        elif clean_digits.startswith("1800"):
            return ValidatedPhone(
                raw_phone=raw_phone,
                e164_format=clean_digits,
                is_valid=True,
                country_code="IN",
                phone_type="toll_free",
                error_message=None,
                metadata=FieldMetadata(confidence=confidence, provenance=provenance),
            )
        else:
            return ValidatedPhone(
                raw_phone=raw_phone,
                is_valid=False,
                error_message=f"Invalid phone number format: {raw_phone}",
                metadata=FieldMetadata(confidence=0.0, provenance=provenance),
            )

    # General international fallback
    if digits.startswith("+") and len(digits) >= 10:
        return ValidatedPhone(
            raw_phone=raw_phone,
            e164_format=digits,
            is_valid=True,
            country_code=country_code,
            phone_type="mobile",
            error_message=None,
            metadata=FieldMetadata(confidence=confidence, provenance=provenance),
        )

    return ValidatedPhone(
        raw_phone=raw_phone,
        is_valid=False,
        error_message=f"Unable to parse number: {raw_phone}",
        metadata=FieldMetadata(confidence=0.0, provenance=provenance),
    )
