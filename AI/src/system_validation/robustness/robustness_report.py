"""Reporting and serialization for model and data robustness evaluations."""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field

from .feature_robustness import FeatureRobustnessTester
from .model_stability import ModelStabilityTester
from .confidence_validation import ConfidenceValidator


class RobustnessEvaluationReport(BaseModel):
    """Consolidated report across perturbation, stability, and calibration audits."""
    report_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    feature_perturbation_audit: Dict[str, Any]
    missing_value_imputation_audit: Dict[str, Any]
    novel_categorical_stability_audit: Dict[str, Any]
    heuristic_fallback_audit: Dict[str, Any]
    confidence_bounds_audit: Dict[str, Any]
    uncertainty_under_missingness_audit: Dict[str, Any]
    all_robustness_checks_passed: bool
    summary_verdict: str


class RobustnessReportGenerator:
    """Executes all robustness evaluations and persists report to disk."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "validation" / "robustness")
        self.output_dir.mkdir(parents=True, exist_ok=True)

        self.feat_tester = FeatureRobustnessTester()
        self.stab_tester = ModelStabilityTester()
        self.conf_validator = ConfidenceValidator()

    def generate_and_save_report(self) -> RobustnessEvaluationReport:
        """Run all robustness checks and export report."""
        pert_res = self.feat_tester.test_numerical_perturbations()
        miss_res = self.feat_tester.test_missing_feature_imputation()
        cat_res = self.stab_tester.test_unseen_categorical_stability()
        fall_res = self.stab_tester.test_heuristic_fallback_when_artifacts_missing()
        bound_res = self.conf_validator.validate_confidence_bounds()
        unc_res = self.conf_validator.validate_uncertainty_under_high_missingness()

        all_passed = (
            pert_res["passed"]
            and miss_res["passed"]
            and cat_res["passed"]
            and fall_res["passed"]
            and bound_res["passed"]
            and unc_res["passed"]
        )

        verdict = (
            "STRONG_STATISTICAL_ROBUSTNESS"
            if all_passed else "ROBUSTNESS_DEFICITS_IDENTIFIED"
        )

        report = RobustnessEvaluationReport(
            feature_perturbation_audit=pert_res,
            missing_value_imputation_audit=miss_res,
            novel_categorical_stability_audit=cat_res,
            heuristic_fallback_audit=fall_res,
            confidence_bounds_audit=bound_res,
            uncertainty_under_missingness_audit=unc_res,
            all_robustness_checks_passed=all_passed,
            summary_verdict=verdict,
        )

        out_file = self.output_dir / "robustness_report.json"
        with open(out_file, "w", encoding="utf-8") as f:
            f.write(report.model_dump_json(indent=2))

        return report
