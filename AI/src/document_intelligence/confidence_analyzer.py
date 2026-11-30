"""Confidence audit and human review threshold analyzer for document extraction.

Identifies low-confidence critical fields, extraction format risks,
and determines whether manual human verification is required before automated lead creation.
"""

from __future__ import annotations
from typing import Dict, List, Tuple

from .schemas import ExtractedField, ExtractionConfidenceLevel

CRITICAL_FIELDS = ["organization_name", "contact_name", "email", "phone"]
CONFIDENCE_THRESHOLD_CRITICAL = 0.70


def analyze_extraction_confidence(
    fields: Dict[str, ExtractedField],
) -> Tuple[bool, List[str]]:
    """Audit field confidence scores and determine if human review is mandatory."""
    reasons: List[str] = []
    requires_human_review = False

    for field_name in CRITICAL_FIELDS:
        field = fields.get(field_name)
        if not field or not field.raw_value:
            # Missing critical field
            reasons.append(f"Critical field '{field_name}' absent from document.")
            requires_human_review = True
        elif field.confidence_score < CONFIDENCE_THRESHOLD_CRITICAL:
            # Low confidence extraction
            field.requires_human_review = True
            field.confidence_level = ExtractionConfidenceLevel.LOW_CONFIDENCE
            msg = f"Low extraction confidence ({field.confidence_score:.2f}) on critical field '{field_name}' ({field.raw_value})."
            field.review_reason = msg
            reasons.append(msg)
            requires_human_review = True
        elif field.confidence_score < 0.85:
            field.confidence_level = ExtractionConfidenceLevel.MEDIUM_CONFIDENCE
        else:
            field.confidence_level = ExtractionConfidenceLevel.HIGH_CONFIDENCE

    return requires_human_review, reasons
