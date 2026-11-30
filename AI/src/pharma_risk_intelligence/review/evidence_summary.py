"""Executive evidence dossier generator for human investigation cases.

Compiles structured assessment findings into an audit-ready ReviewCase for human compliance sign-off.
"""

from __future__ import annotations
import uuid
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from .review_case_schema import ReviewCase, ReviewOutcome
from ..assessment.risk_assessment_schema import ComprehensiveRiskAssessment
from .investigation_checklist import InvestigationChecklistBuilder


class EvidenceSummaryCompiler:
    """Compiles multi-source evidence into structured investigation cases."""

    def __init__(
        self,
        checklist_builder: Optional[InvestigationChecklistBuilder] = None,
        output_dir: Optional[Path] = None,
    ) -> None:
        self.checklist_builder = checklist_builder or InvestigationChecklistBuilder()
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "risk_reports")
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def compile_case(
        self,
        assessment: ComprehensiveRiskAssessment,
        assigned_reviewer: Optional[str] = None,
    ) -> ReviewCase:
        """Construct full ReviewCase dossier from ComprehensiveRiskAssessment."""
        case_id = f"CASE-{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"

        checklist, questions = self.checklist_builder.build_checklist_and_questions(assessment)

        case = ReviewCase(
            case_id=case_id,
            lead_id=assessment.lead_id,
            organization_name=assessment.organization_name,
            priority=assessment.review_priority,
            outcome=ReviewOutcome.PENDING_REVIEW,
            automated_rejection_prohibited=True,
            assigned_reviewer=assigned_reviewer or "Unassigned_Compliance_Queue",
            trigger_reasons=assessment.primary_risk_drivers,
            evidence_to_examine=[f"Assessment ID: {assessment.assessment_id}"],
            conflicting_information=assessment.contradictory_evidence,
            missing_documentation=assessment.missing_critical_evidence,
            clarification_questions=questions,
            recommended_verification_steps=checklist,
        )

        return case
