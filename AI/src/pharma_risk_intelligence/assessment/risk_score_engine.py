"""Multi-dimensional risk scoring engine for pharmaceutical procurement intelligence.

Computes transparent, decoupled risk ratings across 6 analytical dimensions:
1. Organization consistency
2. Contact and identity consistency
3. Procurement anomaly level
4. Requirement consistency
5. Document consistency
6. Evidence completeness
"""

from __future__ import annotations
import numpy as np
from typing import Dict, List, Any, Optional
from .risk_assessment_schema import DimensionRiskScore
from ..organization.organization_risk_schema import OrganizationRiskProfile, RiskLevel, EvidenceStatus
from ..procurement.procurement_schema import ProcurementRiskReport
from ..misuse.misuse_signal_schema import MisuseRiskProfile
from ..cross_validation.cross_validation_schema import CrossValidationReport


class RiskScoreEngine:
    """Computes dimensional risk scores and categorizes risk tiers."""

    def __init__(self) -> None:
        pass

    def evaluate_all_dimensions(
        self,
        org_profile: OrganizationRiskProfile,
        proc_report: ProcurementRiskReport,
        misuse_profile: MisuseRiskProfile,
        cross_val_report: CrossValidationReport,
    ) -> Dict[str, DimensionRiskScore]:
        """Compute structured risk scores across all 6 distinct dimensions."""
        dimensions: Dict[str, DimensionRiskScore] = {}

        # 1. Organization Consistency
        org_contra = [s.description for s in org_profile.risk_signals if s.evidence_status == EvidenceStatus.CONTRADICTORY]
        org_miss = [s.description for s in org_profile.risk_signals if s.evidence_status == EvidenceStatus.MISSING_EVIDENCE]
        org_score = 15.0 + (len(org_contra) * 35.0) + (len(org_miss) * 10.0)
        org_score = float(np.clip(org_score, 5.0, 95.0))
        dimensions["organization_consistency"] = DimensionRiskScore(
            dimension_name="Organization Consistency",
            risk_score=round(org_score, 1),
            risk_tier=org_profile.risk_level.value,
            identified_signals_count=len(org_profile.risk_signals),
            contradictory_points=org_contra,
            missing_points=org_miss,
            dimension_summary=org_profile.neutral_summary,
        )

        # 2. Contact and Identity Consistency
        shared_contact_signals = [
            s.description for s in org_profile.risk_signals if s.signal_type.value == "shared_contact_cross_org"
        ]
        contact_score = 15.0 + (len(shared_contact_signals) * 40.0)
        contact_score = float(np.clip(contact_score, 5.0, 95.0))
        dimensions["contact_identity_consistency"] = DimensionRiskScore(
            dimension_name="Contact and Identity Consistency",
            risk_score=round(contact_score, 1),
            risk_tier="HIGH" if len(shared_contact_signals) >= 1 else "LOW",
            identified_signals_count=len(shared_contact_signals),
            contradictory_points=shared_contact_signals,
            missing_points=[],
            dimension_summary=(
                "Exclusive verified contact credentials." if not shared_contact_signals
                else "Single contact endpoint shared across distinct commercial hospital entities."
            ),
        )

        # 3. Procurement Anomaly Level
        proc_score = float(proc_report.overall_procurement_anomaly_score)
        dimensions["procurement_anomaly_level"] = DimensionRiskScore(
            dimension_name="Procurement Anomaly Level",
            risk_score=round(proc_score, 1),
            risk_tier=proc_report.anomaly_tier,
            identified_signals_count=len(proc_report.anomalies_detected),
            contradictory_points=[
                a.description for a in proc_report.anomalies_detected if not a.is_mitigated_by_legitimate_context
            ],
            missing_points=[],
            dimension_summary=proc_report.summary,
        )

        # 4. Requirement Consistency
        misuse_contra = [s.description for s in misuse_profile.risk_signals if s.severity == "HIGH"]
        req_score = 15.0 + (len(misuse_contra) * 35.0)
        req_score = float(np.clip(req_score, 5.0, 95.0))
        dimensions["requirement_consistency"] = DimensionRiskScore(
            dimension_name="Requirement and Clinical Intent Consistency",
            risk_score=round(req_score, 1),
            risk_tier=misuse_profile.risk_level.value,
            identified_signals_count=len(misuse_profile.risk_signals),
            contradictory_points=misuse_contra,
            missing_points=[],
            dimension_summary=misuse_profile.neutral_clinical_summary,
        )

        # 5. Document Consistency
        doc_contra = [inc.neutral_description for inc in cross_val_report.inconsistencies if inc.severity == "HIGH"]
        doc_med = [inc.neutral_description for inc in cross_val_report.inconsistencies if inc.severity == "MEDIUM"]
        doc_score = 15.0 + (len(doc_contra) * 40.0) + (len(doc_med) * 15.0)
        doc_score = float(np.clip(doc_score, 5.0, 95.0))
        dimensions["document_consistency"] = DimensionRiskScore(
            dimension_name="Cross-Document Consistency",
            risk_score=round(doc_score, 1),
            risk_tier=cross_val_report.inconsistency_risk_level.value,
            identified_signals_count=len(cross_val_report.inconsistencies),
            contradictory_points=doc_contra + doc_med,
            missing_points=[],
            dimension_summary=cross_val_report.neutral_audit_summary,
        )

        # 6. Evidence Completeness
        all_missing = org_miss + [
            s.description for s in misuse_profile.risk_signals if s.signal_type.value == "unspecified_clinical_intent"
        ]
        completeness_penalty = len(all_missing) * 20.0
        comp_score = float(np.clip(completeness_penalty, 0.0, 90.0))
        tier = (
            "INSUFFICIENT_EVIDENCE"
            if (comp_score >= 60.0 or org_profile.risk_level == RiskLevel.INSUFFICIENT_EVIDENCE)
            else ("MODERATE" if comp_score >= 30.0 else "LOW")
        )
        dimensions["evidence_completeness"] = DimensionRiskScore(
            dimension_name="Evidence Completeness",
            risk_score=round(comp_score, 1),
            risk_tier=tier,
            identified_signals_count=len(all_missing),
            contradictory_points=[],
            missing_points=all_missing,
            dimension_summary=(
                "Adequate core documentation provided." if not all_missing
                else f"{len(all_missing)} secondary documentation item(s) absent from initial submission."
            ),
        )

        return dimensions
