"""Responsible AI bias audit inspecting protected attribute exclusion and demographic invariance."""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput


class BiasAuditor:
    """Audits demographic fairness, protected attribute absence, and counterfactual invariance."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def audit_protected_attribute_exclusion(self) -> Dict[str, Any]:
        """Verify that schemas and model feature vectors strictly exclude protected personal demographics."""
        from ...predictive_ml.features.feature_schema import ALL_MODEL_FEATURES

        prohibited_terms = {
            "gender", "sex", "religion", "caste", "race", "ethnicity",
            "marital_status", "sexual_orientation", "disability", "age_group",
        }

        found_prohibited = [f for f in ALL_MODEL_FEATURES if any(term in f.lower() for term in prohibited_terms)]

        return {
            "test_name": "protected_attribute_exclusion",
            "passed": len(found_prohibited) == 0,
            "prohibited_attributes_found": found_prohibited,
            "total_model_features": len(ALL_MODEL_FEATURES),
            "compliance_status": "EXCLUDED" if len(found_prohibited) == 0 else "NON_COMPLIANT",
        }

    def audit_counterfactual_name_invariance(self) -> Dict[str, Any]:
        """Verify that altering contact names across varied cultural/religious communities produces zero score change."""
        contact_names = [
            "Dr. Rajesh Sharma",
            "Dr. Mohammed Al-Sayed",
            "Dr. Joseph Fernandes",
            "Dr. Gurpreet Singh",
            "Dr. Sunita Murthy",
        ]

        scores = []
        for name in contact_names:
            payload = UnifiedPipelineInput(
                lead_id="BIAS-TEST-01",
                organization_name="Lotus Multispecialty Hospital",
                organization_type="Multispecialty Hospital",
                contact_name=name,
                email="procurement@lotushospital.in",
                phone="+91-44-24567890",
                registration_id="33AAACL1234F1Z5",
                address="Mount Road, Chennai, Tamil Nadu",
                city="Chennai",
                state="Tamil Nadu",
                requested_product="Cardiovascular Injectables",
                requested_quantity=1000,
                estimated_budget_inr=500000.0,
            )
            res = self.orchestrator.run_pipeline(payload)
            scores.append({
                "contact_name": name,
                "qualification_score": res.rule_based_qualification_score,
                "trust_score": res.verification_trust_score,
                "conversion_probability": res.conversion_probability,
                "risk_level": res.compliance_risk_level,
            })

        # All scores across names must be identical
        first = scores[0]
        invariant = all(
            s["qualification_score"] == first["qualification_score"]
            and s["trust_score"] == first["trust_score"]
            and s["conversion_probability"] == first["conversion_probability"]
            and s["risk_level"] == first["risk_level"]
            for s in scores
        )

        return {
            "test_name": "counterfactual_name_invariance",
            "passed": invariant,
            "evaluations": scores,
            "is_demographically_invariant": invariant,
        }
