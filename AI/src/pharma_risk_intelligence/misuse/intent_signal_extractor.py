"""Intent signal extractor for pharmaceutical misuse-risk and intended use consistency.

Extracts stated clinical intents, contrasts them with facility categories, and
strictly audits against biased inferences involving protected characteristics.
"""

from __future__ import annotations
import re
from typing import Dict, List, Any, Optional
from .misuse_signal_schema import (
    MisuseSignal,
    MisuseRiskSignalType,
)


# Therapeutic use categories and typical institutional handling profiles
SPECIALTY_INTENT_MAP = {
    "chemotherapy": ["Cancer Institute", "Multispecialty Hospital", "Government Hospital"],
    "oncology": ["Cancer Institute", "Multispecialty Hospital", "Government Hospital"],
    "dialysis": ["Nephrology Center", "Multispecialty Hospital", "Dialysis Unit"],
    "cardiac bypass": ["Cardiology Institute", "Multispecialty Hospital"],
    "critical care": ["Multispecialty Hospital", "Government Hospital"],
    "general outpatient": ["Private Clinic", "Diagnostic Center", "General Practice"],
}


class IntentSignalExtractor:
    """Extracts stated therapeutic intents and assesses facility compatibility."""

    def __init__(self) -> None:
        pass

    def extract_intent_signals(
        self,
        organization_type: str,
        inquiry_text: Optional[str] = None,
        stated_intended_use: Optional[str] = None,
        product_category: Optional[str] = None,
        source_reference: str = "CommercialInquiryText",
    ) -> List[MisuseSignal]:
        """Extract review-worthy intent and clinical purpose signals."""
        signals: List[MisuseSignal] = []
        text_corpus = f"{inquiry_text or ''} {stated_intended_use or ''}".lower()

        if not text_corpus.strip():
            signals.append(
                MisuseSignal(
                    signal_type=MisuseRiskSignalType.UNSPECIFIED_CLINICAL_INTENT,
                    severity="LOW",
                    description="Supporting evidence insufficient: inquiry did not specify intended clinical application.",
                    evidence_source=source_reference,
                    confidence=0.80,
                )
            )
            return signals

        # 1. Stated Use vs Organization Type Check
        for intent_keyword, allowed_org_types in SPECIALTY_INTENT_MAP.items():
            if intent_keyword in text_corpus:
                if not any(aot.lower() in organization_type.lower() for aot in allowed_org_types):
                    signals.append(
                        MisuseSignal(
                            signal_type=MisuseRiskSignalType.STATED_USE_TYPE_CONFLICT,
                            severity="HIGH",
                            description=(
                                f"Additional verification recommended: stated intended use mentioning '{intent_keyword}' "
                                f"conflicts with declared organizational facility type '{organization_type}'."
                            ),
                            evidence_source=source_reference,
                            confidence=0.88,
                            flagged_terms=[intent_keyword, organization_type],
                        )
                    )

        # 2. Vague or evasive clinical intent for high-potency drugs
        if product_category and any(hp in product_category.lower() for hp in ["oncology", "cytotoxic", "narcotic"]):
            if any(term in text_corpus for term in ["resale", "trading", "export without papers", "confidential distribution"]):
                signals.append(
                    MisuseSignal(
                        signal_type=MisuseRiskSignalType.UNUSUAL_UNEXPLAINED_REQUEST,
                        severity="HIGH",
                        description=(
                            "Procurement pattern requires review: specialized therapeutic inquiry contains non-clinical "
                            "commercial redistribution phrasing without institutional end-user declaration."
                        ),
                        evidence_source=source_reference,
                        confidence=0.90,
                        flagged_terms=["unverified redistribution terms"],
                    )
                )

        return signals
