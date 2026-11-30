"""Consolidated service facade for pharmaceutical risk assessment and investigation intelligence.

Integrates Modules 1 to 4 into an explainable ComprehensiveRiskAssessment,
preserving decoupled Phase 2, Phase 3, and Phase 6 metrics.
"""

from __future__ import annotations
import json
import datetime
import uuid
from pathlib import Path
from typing import Dict, List, Any, Optional
from .risk_assessment_schema import (
    ComprehensiveRiskAssessment,
    DimensionRiskScore,
    ReviewPriority,
)
from .risk_score_engine import RiskScoreEngine
from .risk_explanation import RiskExplanationGenerator
from .review_recommendation import ReviewRecommendationEngine
from ..organization.organization_risk_analyzer import OrganizationRiskAnalyzer
from ..procurement.procurement_anomaly_detector import ProcurementAnomalyDetector
from ..procurement.procurement_schema import ProcurementRecord
from ..misuse.misuse_risk_analyzer import MisuseRiskAnalyzer
from ..cross_validation.inconsistency_report import InconsistencyReportBuilder


class PharmaRiskAssessmentService:
    """Production facade for pharmaceutical risk intelligence and human investigation support."""

    def __init__(
        self,
        output_dir: Optional[Path] = None,
        org_analyzer: Optional[OrganizationRiskAnalyzer] = None,
        proc_detector: Optional[ProcurementAnomalyDetector] = None,
        misuse_analyzer: Optional[MisuseRiskAnalyzer] = None,
        cross_val_builder: Optional[InconsistencyReportBuilder] = None,
    ) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "risk_assessments")
        self.output_dir.mkdir(parents=True, exist_ok=True)

        self.org_analyzer = org_analyzer or OrganizationRiskAnalyzer()
        self.proc_detector = proc_detector or ProcurementAnomalyDetector()
        self.misuse_analyzer = misuse_analyzer or MisuseRiskAnalyzer()
        self.cross_val_builder = cross_val_builder or InconsistencyReportBuilder()

        self.score_engine = RiskScoreEngine()
        self.explainer = RiskExplanationGenerator()
        self.recommender = ReviewRecommendationEngine()

    def assess_lead_risk(
        self,
        lead_id: str,
        organization_name: str,
        organization_type: str,
        requested_product: str,
        requested_quantity: int,
        estimated_budget_inr: float,
        purchase_intent: str = "product_inquiry",
        email: Optional[str] = None,
        phone: Optional[str] = None,
        registration_id: Optional[str] = None,
        address: Optional[str] = None,
        inquiry_text: Optional[str] = None,
        stated_intended_use: Optional[str] = None,
        historical_avg_monthly_quantity: Optional[float] = None,
        recent_order_timestamps: Optional[List[str]] = None,
        explanation_history: Optional[List[str]] = None,
        supporting_documents: Optional[List[Dict[str, Any]]] = None,
        other_leads_in_db: Optional[List[Dict[str, Any]]] = None,
        is_tender_or_annual_rfp: bool = False,
        is_facility_expansion: bool = False,
        # Decoupled Phase metrics
        rule_based_qualification_score: Optional[float] = None,
        verification_trust_score: Optional[float] = None,
        conversion_probability: Optional[float] = None,
    ) -> ComprehensiveRiskAssessment:
        """Run complete multi-dimensional risk assessment pipeline."""
        assessment_id = f"RISK-ASSESS-{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"

        # 1. Module 1: Organization Risk
        org_profile = self.org_analyzer.analyze_organization(
            lead_id=lead_id,
            organization_name=organization_name,
            organization_type=organization_type,
            email=email,
            phone=phone,
            registration_id=registration_id,
            address=address,
            requested_product=requested_product,
            requested_quantity=requested_quantity,
            supporting_documents=supporting_documents,
            historical_leads=other_leads_in_db,
        )

        # 2. Module 2: Procurement Anomaly Detection
        proc_record = ProcurementRecord(
            lead_id=lead_id,
            organization_name=organization_name,
            organization_type=organization_type,
            product_category=requested_product,
            requested_quantity=requested_quantity,
            estimated_budget_inr=estimated_budget_inr,
            purchase_intent=purchase_intent,
            historical_avg_monthly_quantity=historical_avg_monthly_quantity,
            declared_intended_use=stated_intended_use,
            is_tender_or_annual_rfp=is_tender_or_annual_rfp,
            is_facility_expansion=is_facility_expansion,
        )
        proc_report = self.proc_detector.analyze_procurement(
            record=proc_record,
            recent_order_timestamps=recent_order_timestamps,
        )

        # 3. Module 3: Misuse Risk Analysis
        misuse_profile = self.misuse_analyzer.analyze_misuse_risk(
            lead_id=lead_id,
            organization_type=organization_type,
            inquiry_text=inquiry_text,
            stated_intended_use=stated_intended_use,
            product_category=requested_product,
            explanation_history=explanation_history,
        )

        # 4. Module 4: Cross-Document Validation
        primary_rec = {
            "lead_id": lead_id,
            "organization_name": organization_name,
            "organization_type": organization_type,
            "registration_id": registration_id or "",
            "phone": phone or "",
            "email": email or "",
            "address": address or "",
            "city": address.split(",")[-1].strip() if address and "," in address else "",
            "requested_quantity": requested_quantity,
        }
        cross_val_report = self.cross_val_builder.build_report(
            lead_id=lead_id,
            current_lead_record=primary_rec,
            supporting_document_extractions=supporting_documents,
            other_leads_in_db=other_leads_in_db,
        )

        # 5. Module 5 Synthesis: 6 Distinct Dimensions
        dimensions = self.score_engine.evaluate_all_dimensions(
            org_profile=org_profile,
            proc_report=proc_report,
            misuse_profile=misuse_profile,
            cross_val_report=cross_val_report,
        )

        primary_drivers, mitigating_factors, missing_evidence, contradictory_evidence = (
            self.explainer.synthesize_explanation(
                dimensions=dimensions,
                has_legitimate_bulk_context=proc_report.has_legitimate_bulk_context,
            )
        )

        overall_level, priority, actions = self.recommender.determine_priority_and_actions(dimensions)

        assessment = ComprehensiveRiskAssessment(
            assessment_id=assessment_id,
            lead_id=lead_id,
            organization_name=organization_name,
            overall_risk_level=overall_level,
            review_priority=priority,
            dimension_scores=dimensions,
            rule_based_qualification_score=rule_based_qualification_score,
            verification_trust_score=verification_trust_score,
            conversion_probability=conversion_probability,
            primary_risk_drivers=primary_drivers,
            mitigating_factors=mitigating_factors,
            missing_critical_evidence=missing_evidence,
            contradictory_evidence=contradictory_evidence,
            recommended_actions=actions,
            human_investigation_required=priority in (ReviewPriority.URGENT_INVESTIGATION, ReviewPriority.STANDARD_VERIFICATION),
        )

        # Serialize assessment JSON to disk
        out_file = self.output_dir / f"{assessment_id}.json"
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(assessment.model_dump(), f, indent=2)

        return assessment
