"""Integrated misuse-risk analyzer and Responsible AI compliance auditor.

Coordinates intent extraction, explanation stability, and explicitly enforces
strict safeguards preventing inferences based on names, protected demographics, or geography.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .misuse_signal_schema import (
    MisuseSignal,
    MisuseRiskProfile,
    RiskLevel,
)
from .intent_signal_extractor import IntentSignalExtractor
from .requirement_consistency import RequirementConsistencyAnalyzer


class MisuseRiskAnalyzer:
    """Analyzes potential clinical misuse signals and enforces ethical AI guardrails."""

    def __init__(
        self,
        intent_extractor: Optional[IntentSignalExtractor] = None,
        requirement_analyzer: Optional[RequirementConsistencyAnalyzer] = None,
    ) -> None:
        self.intent_extractor = intent_extractor or IntentSignalExtractor()
        self.requirement_analyzer = requirement_analyzer or RequirementConsistencyAnalyzer()

    def audit_protected_attribute_exclusion(self, lead_attributes: Dict[str, Any]) -> bool:
        """Responsible AI Invariant: Verifies that protected attributes are not used in risk logic."""
        forbidden_attributes = [
            "religion", "ethnicity", "caste", "gender", "race", "nationality",
            "personal_first_name", "personal_last_name", "political_affiliation"
        ]
        # Ensure no risk logic keys or decisions reference forbidden demographics
        for forbidden in forbidden_attributes:
            if forbidden in lead_attributes:
                return False
        return True

    def analyze_misuse_risk(
        self,
        lead_id: str,
        organization_type: str,
        inquiry_text: Optional[str] = None,
        stated_intended_use: Optional[str] = None,
        product_category: Optional[str] = None,
        explanation_history: Optional[List[str]] = None,
        lead_metadata: Optional[Dict[str, Any]] = None,
    ) -> MisuseRiskProfile:
        """Evaluate clinical intended use and requirements consistency."""
        signals: List[MisuseSignal] = []

        # 1. Audit Protected Attributes
        audit_passed = self.audit_protected_attribute_exclusion(lead_metadata or {})

        # 2. Extract Intent Signals
        intent_signals = self.intent_extractor.extract_intent_signals(
            organization_type=organization_type,
            inquiry_text=inquiry_text,
            stated_intended_use=stated_intended_use,
            product_category=product_category,
        )
        signals.extend(intent_signals)

        # 3. Check Explanation Stability
        if explanation_history:
            stab_sig = self.requirement_analyzer.check_explanation_stability(explanation_history)
            if stab_sig:
                signals.append(stab_sig)

        # 4. Assess Risk Level
        high_signals = sum(1 for s in signals if s.severity == "HIGH")
        has_unspecified = any(s.signal_type.value == "unspecified_clinical_intent" for s in signals)

        if not stated_intended_use and not inquiry_text:
            risk_level = RiskLevel.INSUFFICIENT_EVIDENCE
            neutral_summary = "Supporting evidence insufficient: inquiry lacks clinical context and intended use documentation."
        elif high_signals >= 2:
            risk_level = RiskLevel.HIGH
            neutral_summary = (
                "Additional verification recommended: multiple clinical intent discrepancies detected between declared "
                "facility profile and therapeutic application."
            )
        elif high_signals == 1:
            risk_level = RiskLevel.MODERATE
            neutral_summary = "Procurement pattern requires review: specific clinical application requires institutional confirmation."
        else:
            risk_level = RiskLevel.LOW
            neutral_summary = "Clinical intended use aligns with declared facility capabilities."

        # 5. Formulate Neutral Verification Recommendations
        recs: List[str] = []
        if any(s.signal_type.value == "stated_use_type_conflict" for s in signals):
            recs.append("Request written confirmation of institutional clinical department and treating physician oversight.")
        if any(s.signal_type.value == "repeated_changing_explanations" for s in signals):
            recs.append("Clarify contradictory stated justifications for requested therapeutic volume.")
        if any(s.signal_type.value == "unusual_unexplained_request" for s in signals):
            recs.append("Obtain formal End-User Certificate (EUC) confirming non-redistribution and hospital-based administration.")
        if not recs:
            recs.append("Proceed with standard medical product specialist onboarding.")

        return MisuseRiskProfile(
            lead_id=lead_id,
            risk_level=risk_level,
            risk_signals=signals,
            protected_attribute_audit_passed=audit_passed,
            neutral_clinical_summary=neutral_summary,
            verification_recommendations=recs,
        )
