from datetime import datetime, timezone
from decimal import Decimal
import math
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.models.crm import Contact, Lead, LeadFieldProvenance, Organization, RawLeadSubmission, UploadedDocument
from app.models.operations import OpportunityRiskFlag, PredictionResult
from app.schemas.crm import EvidenceEdgeSchema, EvidenceGraphResponse, EvidenceNodeSchema
from app.schemas.operations import (
    FraudRiskScreeningResponse,
    LeadConversionForecastResponse,
)


class IntelligenceOrchestrator:
    """
    Central orchestration service bridging FastAPI backend with AI Subsystems:
    - Phase 3: Lead Verification & Trust Scoring
    - Phase 4: Document Evidence & Field Provenance Linkage
    - Phase 6: Calibrated ML Conversion Probability Forecasting
    - Phase 8: Pharmaceutical Fraud, Procurement Anomaly & Misuse Risk Screening
    """

    def __init__(self, db: Session) -> None:
        self.db = db

    def generate_evidence_graph(self, lead_id: str) -> EvidenceGraphResponse:
        lead = (
            self.db.query(Lead)
            .options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.provenance_records),
            )
            .filter(Lead.id == lead_id, Lead.is_archived.is_(False))
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

        nodes: List[EvidenceNodeSchema] = []
        edges: List[EvidenceEdgeSchema] = []
        now_str = datetime.now(timezone.utc).isoformat()

        # 1. Organization Node
        org_id = f"node-org-{lead.organization_id}"
        nodes.append(
            EvidenceNodeSchema(
                id=org_id,
                label=lead.organization.name if lead.organization else "Organization",
                subtitle=f"{lead.entity_type} • {lead.city}",
                category="institution",
                entityType="Organization",
                confidence="High" if (lead.organization and lead.organization.registration_number) else "Medium",
                verificationStatus="Verified" if (lead.organization and lead.organization.registration_number) else "Corroborated",
                source="CRM Registry",
                citationRef=lead.organization.registration_number if lead.organization else None,
                timestamp=lead.organization.created_at.isoformat() if (lead.organization and lead.organization.created_at) else now_str,
                details=f"Entity Type: {lead.entity_type}, City: {lead.city}, State: {lead.organization.state if lead.organization else 'Karnataka'}",
                weight=25.0,
                x=500.0,
                y=100.0,
            )
        )

        # 2. Contact Node
        if lead.primary_contact:
            contact = lead.primary_contact
            contact_node_id = f"node-contact-{contact.id}"
            nodes.append(
                EvidenceNodeSchema(
                    id=contact_node_id,
                    label=contact.full_name,
                    subtitle=f"{contact.job_title or 'Representative'} • {contact.email}",
                    category="stakeholder",
                    entityType="Contact",
                    confidence="High" if contact.consent_status == "Granted" else "Medium",
                    verificationStatus="Verified" if contact.consent_status == "Granted" else "Self-Reported",
                    source=f"Direct Contact ({contact.preferred_channel})",
                    timestamp=contact.created_at.isoformat() if contact.created_at else now_str,
                    details=f"Email: {contact.email}, Phone: {contact.phone or 'N/A'}, Consent: {contact.consent_status}",
                    weight=20.0,
                    x=250.0,
                    y=250.0,
                )
            )
            edges.append(
                EvidenceEdgeSchema(
                    id=f"edge-org-contact-{contact.id}",
                    source=org_id,
                    target=contact_node_id,
                    relation="employs",
                    strength=8.0,
                    evidenceType="primary",
                )
            )

        # 3. Provenance Entries
        for idx, prov in enumerate(lead.provenance_records[:10]):
            prov_node_id = f"node-prov-{prov.id}"
            conf_str = "High" if (prov.confidence and float(prov.confidence) >= 0.85) else ("Medium" if (prov.confidence and float(prov.confidence) >= 0.60) else "Low")
            v_status = "Verified" if prov.verified_by_human else ("Corroborated" if conf_str == "High" else "Inferred")
            
            nodes.append(
                EvidenceNodeSchema(
                    id=prov_node_id,
                    label=prov.field_name.replace("_", " ").title(),
                    subtitle=f"Extracted: {prov.extracted_value or 'N/A'}",
                    category="regulatory_license" if "reg" in prov.field_name or "lic" in prov.field_name else "product",
                    entityType="Evidence Source",
                    confidence=conf_str,
                    verificationStatus=v_status,
                    source=prov.source_service,
                    citationRef=prov.source_reference,
                    timestamp=prov.created_at.isoformat() if prov.created_at else now_str,
                    details=f"Confidence: {float(prov.confidence or 0.75):.2f}. Human Verified: {prov.verified_by_human}",
                    weight=10.0,
                    x=150.0 + (idx * 70.0) % 700.0,
                    y=400.0 + (idx % 2) * 80.0,
                )
            )
            edges.append(
                EvidenceEdgeSchema(
                    id=f"edge-prov-{prov.id}",
                    source=org_id,
                    target=prov_node_id,
                    relation="verifies_field",
                    strength=7.0 if prov.verified_by_human else 5.0,
                    evidenceType="primary" if prov.verified_by_human else "secondary",
                )
            )

        return EvidenceGraphResponse(lead_id=lead.id, nodes=nodes, edges=edges)

    def evaluate_lead_verification(self, lead_id: str) -> Dict[str, Any]:
        """
        Phase 3: Lead Verification Intelligence.
        Delegates verification to AI Phase 3 `LeadVerificationService` while preserving
        strict independence from commercial opportunity (Phase 2).
        """
        lead = (
            self.db.query(Lead)
            .options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.provenance_records),
            )
            .filter(Lead.id == lead_id)
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

        from app.ai_adapters.verification_adapter import verify_lead_with_ai

        ai_result = verify_lead_with_ai(self.db, lead)
        if not ai_result.get("is_fallback") and ai_result.get("verification_trust_score") is not None:
            lead.verification_trust_score = ai_result["verification_trust_score"]
            lead.verification_tier = ai_result["verification_tier"]
            self.db.flush()
            self.db.commit()
            return ai_result

        # Explicit fallback only when AI Phase 3 times out or fails
        score = 50
        factors: List[str] = []
        if lead.organization:
            if lead.organization.registration_number:
                score += 25
                factors.append("Institutional registration number validated.")
            if lead.organization.existing_relationship:
                score += 15
                factors.append("Existing institutional contract verified.")
        if lead.primary_contact:
            if lead.primary_contact.email and "@" in lead.primary_contact.email:
                domain = lead.primary_contact.email.split("@")[-1].lower()
                if domain not in ("gmail.com", "yahoo.com", "hotmail.com", "outlook.com"):
                    score += 15
                    factors.append("Official institutional email domain confirmed.")
                else:
                    factors.append("Public email provider used for institutional contact.")
            if lead.primary_contact.consent_status == "Granted":
                score += 10
                factors.append("Explicit data consent verified on record.")

        trust_score = min(100, max(0, score))
        tier = "VERIFIED" if trust_score >= 80 else ("UNVERIFIED" if trust_score >= 50 else "SUSPICIOUS")
        lead.verification_trust_score = trust_score
        lead.verification_tier = tier
        self.db.flush()
        self.db.commit()

        return {
            "lead_id": lead.id,
            "verification_trust_score": trust_score,
            "verification_tier": tier,
            "verification_factors": factors,
            "is_fallback": True,
            "fallback_reason": ai_result.get("fallback_reason"),
            "source_service": "backend_fallback_verification",
            "model_version": "fallback-v1",
            "evaluated_at": datetime.now(timezone.utc).isoformat(),
        }

    def forecast_conversion_probability(
        self,
        lead_id: str,
        custom_features: Optional[Dict[str, Any]] = None,
    ) -> LeadConversionForecastResponse:
        """
        Phase 6: Calibrated ML Lead Conversion Probability Forecast.
        Delegates inference to AI Phase 6 `LeadPredictionService` using trained Random Forest
        artifacts, persists `PredictionResult` with model version & input reference, and
        explicitly identifies fallbacks if artifacts are missing or execution times out.
        """
        lead = (
            self.db.query(Lead)
            .options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.provenance_records),
            )
            .filter(Lead.id == lead_id, Lead.is_archived.is_(False))
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

        from app.ai_adapters.predictive_ml_adapter import predict_lead_conversion_with_ai

        ai_res = predict_lead_conversion_with_ai(lead, custom_features=custom_features)

        if not ai_res.get("is_fallback") and "conversion_probability" in ai_res:
            calibrated_prob = float(ai_res["conversion_probability"])
            tier = ai_res["prediction_tier"]
            drivers = ai_res["top_drivers"]
            confidence_val = float(ai_res.get("confidence", 0.88))
            model_name = ai_res.get("model_name", "PharmaConversionPredictor-RF")
            model_version = ai_res.get("model_version", "v1.0.0")
            source_service = ai_res.get("source_service", "AI.src.predictive_ml.inference.prediction_service")
            input_ref = ai_res.get("input_reference", f"lead:{lead.id}")
            is_fallback = False
            fallback_reason = None
            pred_status = "calibrated_production_inference"
            exp_payload = ai_res.get("explanation") or {}
            ci_95 = ai_res.get("confidence_interval_95")
            warnings = ai_res.get("data_quality_warnings", [])
            pred_label = ai_res.get("predicted_label")
        else:
            # Explicit heuristic fallback when AI artifact validation or execution fails
            pot_lakhs = float(lead.estimated_potential_lakhs or 25.0)
            qual_score = float(lead.qualification_score or 50.0)
            trust_score = float(lead.verification_trust_score or 60.0)
            has_contact = 1.0 if lead.primary_contact_id else 0.0
            intent_weight = 1.2 if "immediate" in (lead.purchase_intent or "").lower() else 1.0
            logit = (-1.2 + (qual_score / 100.0) * 1.5 + (trust_score / 100.0) * 0.8 + (has_contact * 0.4) + (0.3 if pot_lakhs > 50 else 0.0)) * intent_weight
            calibrated_prob = round(min(0.98, max(0.05, 1.0 / (1.0 + math.exp(-logit)))), 4)
            tier = "High" if calibrated_prob >= 0.70 else ("Moderate" if calibrated_prob >= 0.40 else "Low")
            drivers = [
                {"factor": "Commercial Qualification Score", "weight": round(qual_score * 0.004, 3)},
                {"factor": "Information Verification Trust", "weight": round(trust_score * 0.003, 3)},
            ]
            confidence_val = 0.55
            model_name = "PharmaConversionFallbackHeuristic"
            model_version = "fallback-heuristic-v1"
            source_service = ai_res.get("source_service", "backend_fallback_conversion")
            input_ref = f"lead:{lead.id}"
            is_fallback = True
            fallback_reason = ai_res.get("fallback_reason", "AI prediction unavailable")
            pred_status = "fallback_heuristic"
            exp_payload = {"sales_rep_plain_language_summary": f"Fallback heuristic estimate: {calibrated_prob:.1%}"}
            ci_95 = [max(0.0, round(calibrated_prob - 0.15, 3)), min(1.0, round(calibrated_prob + 0.15, 3))]
            warnings = ["Fallback heuristic used; ML prediction failed or timed out."]
            pred_label = "Likely to Convert" if calibrated_prob >= 0.50 else "Unlikely to Convert"

        lead.conversion_probability = calibrated_prob
        self.db.flush()

        pred_record = PredictionResult(
            lead_id=lead.id,
            model_name=model_name,
            model_version=model_version,
            prediction_type="conversion_probability",
            prediction_value=Decimal(str(calibrated_prob)),
            confidence=Decimal(str(confidence_val)),
            input_reference=input_ref,
            influencing_factors={
                "top_drivers": drivers,
                "tier": tier,
                "explanation": exp_payload,
                "source_service": source_service,
                "is_fallback": is_fallback,
                "fallback_reason": fallback_reason,
            },
            prediction_status=pred_status,
            is_demonstration=False,
        )
        self.db.add(pred_record)
        self.db.commit()
        self.db.refresh(pred_record)

        return LeadConversionForecastResponse(
            leadId=lead.id,
            conversionProbability=calibrated_prob,
            predictedLabel=pred_label,
            confidence=confidence_val,
            confidenceInterval95=ci_95,
            predictionTier=tier,
            topDrivers=drivers,
            explanation=exp_payload,
            dataQualityWarnings=warnings,
            calibrated=not is_fallback,
            modelName=model_name,
            modelVersion=model_version,
            sourceService=source_service,
            inputReference=input_ref,
            isFallback=is_fallback,
            fallbackReason=fallback_reason,
            predictionId=pred_record.id,
            generatedAt=pred_record.generated_at or datetime.now(timezone.utc),
        )

    def screen_fraud_and_procurement_risk(
        self,
        lead_id: str,
        custom_features: Optional[Dict[str, Any]] = None,
    ) -> FraudRiskScreeningResponse:
        """
        Phase 8: Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Screening.
        Delegates to AI Phase 8 `PharmaRiskAssessmentService`. Never automatically approves or
        rejects leads — routes suspicious cases to human compliance review queues and stores
        full assessment provenance in `PredictionResult`.
        """
        lead = (
            self.db.query(Lead)
            .options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.opportunities),
            )
            .filter(Lead.id == lead_id, Lead.is_archived.is_(False))
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

        from app.ai_adapters.risk_intelligence_adapter import screen_lead_risk_with_ai

        ai_res = screen_lead_risk_with_ai(self.db, lead, custom_features=custom_features)

        if not ai_res.get("is_fallback") and "compliance_risk_level" in ai_res:
            risk_level = ai_res["compliance_risk_level"]
            priority_queue = ai_res["review_priority_queue"]
            anomaly_score = float(ai_res["anomaly_score"])
            signals = ai_res["flagged_signals"]
            is_quarantined = bool(ai_res["is_quarantined"])
            assessment_id = ai_res.get("assessment_id")
            model_version = ai_res.get("model_version", "phase8-risk-v1.0")
            source_service = ai_res.get("source_service", "AI.src.pharma_risk_intelligence.assessment")
            input_ref = ai_res.get("input_reference", f"lead:{lead.id}")
            is_fallback = False
            fallback_reason = None
            dim_scores = ai_res.get("dimension_scores", {})
            mitigating = ai_res.get("mitigating_factors", [])
            missing_ev = ai_res.get("missing_critical_evidence", [])
            contradictory_ev = ai_res.get("contradictory_evidence", [])
            actions = ai_res.get("recommended_actions", [])
            disclaimer = ai_res.get("compliance_disclaimer")
            ai_risk_lvl = ai_res.get("ai_overall_risk_level")
            ai_priority = ai_res.get("ai_review_priority")
            human_req = bool(ai_res.get("human_investigation_required", True))
        else:
            # Explicit heuristic fallback only when AI Phase 8 times out or fails
            signals = []
            anomaly_score = 0.05
            pot_lakhs = float(lead.estimated_potential_lakhs or 0)
            if lead.entity_type in ("Specialty Clinic", "Pharmacy") and pot_lakhs > 100.0:
                anomaly_score += 0.45
                signals.append(f"Abnormal procurement volume requested for entity type ({lead.entity_type} requesting ₹{pot_lakhs:.1f} Lakhs)")
            if lead.organization:
                reg = lead.organization.registration_number or ""
                if not reg:
                    anomaly_score += 0.20
                    signals.append("Missing institutional registration")
                elif len(reg) < 8 or reg.lower() in ("test", "123456", "na", "none"):
                    anomaly_score += 0.50
                    signals.append(f"Suspicious or dummy registration number detected: '{reg}'")
            anomaly_score = round(min(1.0, anomaly_score), 4)
            risk_level = "HIGH" if anomaly_score >= 0.65 else ("MODERATE" if anomaly_score >= 0.35 else "LOW")
            priority_queue = "URGENT_INVESTIGATION" if risk_level == "HIGH" else ("REVIEW" if risk_level == "MODERATE" else "ROUTINE")
            is_quarantined = risk_level == "HIGH"
            assessment_id = None
            model_version = "fallback-risk-v1"
            source_service = ai_res.get("source_service", "backend_fallback_risk")
            input_ref = f"lead:{lead.id}"
            is_fallback = True
            fallback_reason = ai_res.get("fallback_reason", "AI risk screening unavailable")
            dim_scores = {}
            mitigating = []
            missing_ev = []
            contradictory_ev = []
            actions = ["Perform manual compliance review before onboarding."]
            disclaimer = "Fallback risk indicator for human review only."
            ai_risk_lvl = risk_level
            ai_priority = priority_queue
            human_req = risk_level != "LOW"

        # Update triage columns WITHOUT auto-rejecting or auto-approving the lead
        lead.compliance_risk_level = risk_level
        lead.review_priority_queue = priority_queue
        self.db.flush()

        # Persist risk assessment provenance in PredictionResult
        risk_pred = PredictionResult(
            lead_id=lead.id,
            model_name="PharmaRiskIntelligence-Phase8" if not is_fallback else "PharmaRiskFallbackHeuristic",
            model_version=model_version,
            prediction_type="pharma_risk_assessment",
            prediction_value=Decimal(str(anomaly_score)),
            confidence=Decimal("0.90" if not is_fallback else "0.50"),
            input_reference=input_ref,
            influencing_factors={
                "assessment_id": assessment_id,
                "compliance_risk_level": risk_level,
                "ai_overall_risk_level": ai_risk_lvl,
                "review_priority_queue": priority_queue,
                "flagged_signals": signals,
                "dimension_scores": dim_scores,
                "mitigating_factors": mitigating,
                "missing_critical_evidence": missing_ev,
                "contradictory_evidence": contradictory_ev,
                "recommended_actions": actions,
                "source_service": source_service,
                "is_fallback": is_fallback,
                "fallback_reason": fallback_reason,
            },
            prediction_status="human_review_decision_support" if not is_fallback else "fallback_heuristic",
            is_demonstration=False,
        )
        self.db.add(risk_pred)

        # If linked opportunities exist and risk requires investigation, record OpportunityRiskFlag
        if is_quarantined and lead.opportunities:
            for opp in lead.opportunities:
                self.db.add(
                    OpportunityRiskFlag(
                        opportunity_id=opp.id,
                        risk_type="SUSPICIOUS_PROCUREMENT_ALERT",
                        severity="High",
                        description="; ".join(signals[:5]) if signals else "High procurement risk flagged for investigation.",
                        source_service=source_service,
                    )
                )

        self.db.commit()

        return FraudRiskScreeningResponse(
            assessmentId=assessment_id,
            leadId=lead.id,
            complianceRiskLevel=risk_level,
            aiOverallRiskLevel=ai_risk_lvl,
            anomalyScore=anomaly_score,
            reviewPriorityQueue=priority_queue,
            aiReviewPriority=ai_priority,
            flaggedSignals=signals or ["Standard procurement profile; no anomalies detected"],
            isQuarantined=is_quarantined,
            humanInvestigationRequired=human_req,
            dimensionScores=dim_scores,
            mitigatingFactors=mitigating,
            missingCriticalEvidence=missing_ev,
            contradictoryEvidence=contradictory_ev,
            recommendedActions=actions,
            complianceDisclaimer=disclaimer,
            modelVersion=model_version,
            sourceService=source_service,
            inputReference=input_ref,
            isFallback=is_fallback,
            fallbackReason=fallback_reason,
            generatedAt=datetime.now(timezone.utc),
        )

    def analyze_evidence_gaps(self, lead_id: str) -> Dict[str, Any]:
        """Phase 1: Evaluate lead evidence completeness and missing critical fields."""
        lead = (
            self.db.query(Lead)
            .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
            .filter(Lead.id == lead_id, Lead.is_archived.is_(False))
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
        from app.ai_adapters.lead_intelligence_adapter import analyze_lead_evidence_gaps_with_ai

        return analyze_lead_evidence_gaps_with_ai(lead)

    def rank_active_leads(self, limit: int = 50) -> Dict[str, Any]:
        """Phase 6: Rank active CRM leads by expected commercial return & conversion probability."""
        leads = (
            self.db.query(Lead)
            .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
            .filter(Lead.is_archived.is_(False))
            .order_by(Lead.qualification_score.desc())
            .limit(limit)
            .all()
        )
        from app.ai_adapters.predictive_ml_adapter import rank_leads_with_ai

        return rank_leads_with_ai(leads)

    def generate_sales_intelligence(
        self,
        lead_id: str,
        draft_type: str = "meeting_confirmation",
        question: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Phase 5: Generate AI sales summary, meeting brief, recommendations, and email draft."""
        lead = (
            self.db.query(Lead)
            .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
            .filter(Lead.id == lead_id, Lead.is_archived.is_(False))
            .first()
        )
        if not lead:
            raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
        from app.ai_adapters.sales_nlp_adapter import generate_sales_intelligence_for_lead

        return generate_sales_intelligence_for_lead(
            lead=lead,
            draft_type=draft_type,
            question=question,
        )
