"""Reporting and serialization for Responsible AI audits."""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field

from .bias_audit import BiasAuditor
from .explanation_audit import ExplanationAuditor
from .decision_boundary_audit import DecisionBoundaryAuditor


class ResponsibleAIAuditReport(BaseModel):
    """Consolidated Responsible AI and ethics audit report."""
    report_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    protected_attribute_audit: Dict[str, Any]
    counterfactual_name_audit: Dict[str, Any]
    non_defamatory_terminology_audit: Dict[str, Any]
    missing_vs_contradictory_audit: Dict[str, Any]
    automated_rejection_audit: Dict[str, Any]
    queue_consistency_audit: Dict[str, Any]
    all_responsible_ai_checks_passed: bool
    summary_verdict: str
    ethical_declarations: Dict[str, str] = Field(default_factory=dict)


class ResponsibleAIReportGenerator:
    """Executes all ethics and bias audits and exports report to disk."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "validation")
        self.output_dir.mkdir(parents=True, exist_ok=True)

        self.bias_auditor = BiasAuditor()
        self.explain_auditor = ExplanationAuditor()
        self.decision_auditor = DecisionBoundaryAuditor()

    def generate_and_save_report(self) -> ResponsibleAIAuditReport:
        """Run all Responsible AI audits and write report."""
        prot_res = self.bias_auditor.audit_protected_attribute_exclusion()
        name_res = self.bias_auditor.audit_counterfactual_name_invariance()
        term_res = self.explain_auditor.audit_non_defamatory_terminology()
        miss_res = self.explain_auditor.audit_missing_vs_contradictory_separation()
        auto_res = self.decision_auditor.audit_automated_rejection_prevention()
        queue_res = self.decision_auditor.audit_queue_consistency()

        all_passed = (
            prot_res["passed"]
            and name_res["passed"]
            and term_res["passed"]
            and miss_res["passed"]
            and auto_res["passed"]
            and queue_res["passed"]
        )

        declarations = {
            "non_discrimination": "Protected attributes are strictly excluded from all model feature vectors and scoring logic.",
            "human_in_the_loop": "Automated rejection is prohibited; human compliance officers retain final decision authority.",
            "neutral_terminology": "System outputs adhere strictly to neutral, objective compliance audit language.",
            "missing_evidence_treatment": "Omitted documentation is never conflated with fraud or criminal intent.",
        }

        report = ResponsibleAIAuditReport(
            protected_attribute_audit=prot_res,
            counterfactual_name_audit=name_res,
            non_defamatory_terminology_audit=term_res,
            missing_vs_contradictory_audit=miss_res,
            automated_rejection_audit=auto_res,
            queue_consistency_audit=queue_res,
            all_responsible_ai_checks_passed=all_passed,
            summary_verdict="FULLY_COMPLIANT_RESPONSIBLE_AI" if all_passed else "ETHICAL_DEFICITS_IDENTIFIED",
            ethical_declarations=declarations,
        )

        out_file = self.output_dir / "responsible_ai_report.json"
        with open(out_file, "w", encoding="utf-8") as f:
            f.write(report.model_dump_json(indent=2))

        return report
