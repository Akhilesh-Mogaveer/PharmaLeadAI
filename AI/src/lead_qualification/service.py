"""High-level service interface for Lead Qualification.

Provides clean, enterprise-ready service entry points suitable for seamless invocation
by the FastAPI backend, background workers, or standalone batch scripts.
"""

from __future__ import annotations
from typing import Optional, List, Dict

from ..lead_intelligence.schemas import LeadRecord
from ..lead_intelligence.evidence_gap import analyze_evidence_gaps
from .schemas import (
    FactorScore,
    LeadQualificationResult,
    PriorityCategory,
    PriorityThresholdsConfig,
    QualificationContext,
    ScoringWeightsConfig,
)
from .scoring_engine import evaluate_lead_qualification
from .actions_generator import generate_recommended_actions


class LeadQualificationService:
    """Service orchestrating explainable lead scoring, evidence auditing, and next-action synthesis."""

    def __init__(
        self,
        default_weights: Optional[ScoringWeightsConfig] = None,
        default_thresholds: Optional[PriorityThresholdsConfig] = None,
    ) -> None:
        self.weights = default_weights or ScoringWeightsConfig()
        self.thresholds = default_thresholds or PriorityThresholdsConfig()

    def qualify_lead(
        self,
        lead: LeadRecord,
        context: Optional[QualificationContext] = None,
        weights: Optional[ScoringWeightsConfig] = None,
        thresholds: Optional[PriorityThresholdsConfig] = None,
    ) -> LeadQualificationResult:
        """Evaluate a single lead record with complete explainable factor breakdowns."""
        active_weights = weights or self.weights
        active_thresholds = thresholds or self.thresholds

        # 1. Compute multi-factor commercial qualification scores
        overall_score, priority, factors = evaluate_lead_qualification(
            lead=lead,
            context=context,
            weights_config=active_weights,
            thresholds_config=active_thresholds,
        )

        # 2. Perform independent evidence-gap and data confidence audit (Phase 1 engine)
        gap_report = analyze_evidence_gaps(lead)

        # 3. Aggregate all positive justifications and negative/missing observations
        all_positives: List[str] = []
        all_negatives_or_missing: List[str] = []

        for f in factors.values():
            all_positives.extend(f.positive_reasons)
            all_negatives_or_missing.extend(f.negative_or_missing_evidence)

        # Deduplicate while preserving order
        all_positives = list(dict.fromkeys(all_positives))
        all_negatives_or_missing = list(dict.fromkeys(all_negatives_or_missing))

        # 4. Generate context-aware prescriptive actions
        recommended_actions = generate_recommended_actions(
            lead=lead,
            factors=factors,
            overall_score=overall_score,
            priority=priority,
            gap_report=gap_report,
            context=context,
        )

        return LeadQualificationResult(
            lead_id=lead.lead_id,
            overall_score=overall_score,
            priority_category=priority,
            factors=factors,
            all_positive_reasons=all_positives,
            all_negative_or_missing_evidence=all_negatives_or_missing,
            missing_critical_fields=gap_report.missing_critical_fields,
            data_confidence_score=gap_report.data_completeness_score,
            requires_human_verification=gap_report.requires_human_verification,
            recommended_actions=recommended_actions,
        )

    def batch_qualify(
        self,
        leads: List[LeadRecord],
        contexts: Optional[Dict[str, QualificationContext]] = None,
        weights: Optional[ScoringWeightsConfig] = None,
        thresholds: Optional[PriorityThresholdsConfig] = None,
    ) -> List[LeadQualificationResult]:
        """Evaluate a collection of leads, returning ordered qualification outputs."""
        results: List[LeadQualificationResult] = []
        ctx_map = contexts or {}

        for lead in leads:
            ctx = ctx_map.get(lead.lead_id)
            res = self.qualify_lead(
                lead=lead,
                context=ctx,
                weights=weights,
                thresholds=thresholds,
            )
            results.append(res)

        return results
