"""Requirement and explanation consistency analyzer for pharmaceutical inquiries.

Identifies repeated changing explanations for identical procurement inquiries and
conflicts between stated requirements and delivery conditions.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .misuse_signal_schema import (
    MisuseSignal,
    MisuseRiskSignalType,
)


class RequirementConsistencyAnalyzer:
    """Analyzes requirements consistency and flags shifting explanations."""

    def __init__(self) -> None:
        pass

    def check_explanation_stability(
        self,
        explanation_history: List[str],
        source_reference: str = "InquiryAuditHistory",
    ) -> Optional[MisuseSignal]:
        """Detect unexplained, radical shifts in procurement justification."""
        if not explanation_history or len(explanation_history) < 2:
            return None

        # Compare explanation themes
        themes = []
        for exp in explanation_history:
            exp_l = exp.lower()
            if "charity" in exp_l or "donation" in exp_l or "free camp" in exp_l:
                themes.append("philanthropic")
            elif "clinical trial" in exp_l or "research" in exp_l:
                themes.append("clinical_research")
            elif "tender" in exp_l or "institutional supply" in exp_l:
                themes.append("commercial_tender")
            elif "urgent inpatient" in exp_l or "emergency stock" in exp_l:
                themes.append("emergency_inpatient")
            else:
                themes.append("general")

        unique_themes = set(t for t in themes if t != "general")
        if len(unique_themes) >= 2:
            return MisuseSignal(
                signal_type=MisuseRiskSignalType.REPEATED_CHANGING_EXPLANATIONS,
                severity="HIGH",
                description=(
                    f"Procurement pattern requires review: repeated changing explanations "
                    f"({', '.join(unique_themes)}) recorded for identical product procurement request."
                ),
                evidence_source=source_reference,
                confidence=0.86,
                flagged_terms=list(unique_themes),
            )

        return None
