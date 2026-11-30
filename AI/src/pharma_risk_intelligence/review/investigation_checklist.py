"""Actionable investigation checklist and customer clarification generator.

Formulates specific, professional questions to clarify discrepancies with customers
and produces systematic step-by-step checklists for compliance reviewers.
"""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from ..assessment.risk_assessment_schema import ComprehensiveRiskAssessment


class InvestigationChecklistBuilder:
    """Constructs investigation checklists and targeted customer clarification queries."""

    def __init__(self) -> None:
        pass

    def build_checklist_and_questions(
        self,
        assessment: ComprehensiveRiskAssessment,
    ) -> Tuple[List[str], List[str]]:
        """Generate tailored clarification questions and investigator verification steps."""
        questions: List[str] = []
        checklist: List[str] = []

        # 1. Organization & Address Inconsistencies
        org_dim = assessment.dimension_scores.get("organization_consistency")
        if (
            (org_dim and (org_dim.risk_score >= 30.0 or org_dim.identified_signals_count > 0))
            or any("Organization" in d for d in assessment.primary_risk_drivers)
        ):
            questions.append(
                "Could you please confirm the legal registered name of your facility and provide the primary operating address?"
            )
            checklist.append("Verify operating address against state corporate registry or hospital directory.")

        if assessment.contradictory_evidence:
            for contra in assessment.contradictory_evidence[:2]:
                questions.append(
                    f"Our records note an administrative discrepancy: '{contra}'. Could you clarify this difference?"
                )
            checklist.append("Review uploaded incorporation documents and match signatory authorization.")

        # 2. Procurement Volume & Scale
        proc_dim = assessment.dimension_scores.get("procurement_anomaly_level")
        if (
            (proc_dim and (proc_dim.risk_score >= 30.0 or proc_dim.identified_signals_count > 0))
            or any("Procurement" in d for d in assessment.primary_risk_drivers)
        ):
            questions.append(
                "Could you specify the clinical department, anticipated patient treatment schedule, or tender timeline for this requested volume?"
            )
            checklist.append("Verify institutional bed count and pharmacy cold-storage capacity for requested volume.")

        # 3. Clinical Intent & Restricted Formulation
        req_dim = assessment.dimension_scores.get("requirement_consistency")
        if (
            (req_dim and (req_dim.risk_score >= 30.0 or req_dim.identified_signals_count > 0))
            or any("Clinical Intent" in d or "Requirement" in d for d in assessment.primary_risk_drivers)
        ):
            questions.append(
                "For specialized therapeutic categories, please provide the name and registration number of the supervising Medical Director."
            )
            checklist.append("Confirm supervising physician license number on the National Medical Commission (NMC) portal.")

        # 4. Missing Documentation
        if assessment.missing_critical_evidence:
            questions.append(
                "To finalize commercial onboarding, please submit copies of your State Drug License and tax registration certificate."
            )
            checklist.append("Request and log official State Drug License (Form 20B / Form 21B).")

        # Baseline checks if no flags
        if not checklist:
            checklist.append("Conduct standard corporate creditworthiness check.")
            checklist.append("Confirm institutional delivery dock access.")

        return checklist, questions
