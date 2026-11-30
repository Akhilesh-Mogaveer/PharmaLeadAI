"""Feature engineering builder transforming raw leads and Phase 1-5 schemas into ML features.

Computes non-leaking domain features (intent strength, velocity, log budget, contact completeness)
and provides scikit-learn column transformers.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Optional

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline

from ..data.dataset_generator import (
    ORGANIZATION_TYPES,
    PRODUCT_CATEGORIES,
    GEOGRAPHIC_REGIONS,
    PURCHASE_INTENTS,
    INQUIRY_TYPES,
)
from .feature_schema import (
    CATEGORICAL_FEATURES,
    NUMERICAL_FEATURES,
    ENGINEERED_FEATURES,
    ALL_MODEL_FEATURES,
    LeadFeatureVector,
)

from ...lead_intelligence.schemas import LeadRecord
from ...lead_qualification.schemas import LeadQualificationResult
from ...lead_verification.schemas import LeadVerificationResult
from ...inquiry_intelligence.schemas import InquiryAnalysisResult, InquiryIntent


# Intent strength mapping based on commercial proximity to purchase
INTENT_STRENGTH_MAP = {
    "tender_rfq": 1.0,
    "bulk_procurement": 0.95,
    "purchase_intent": 0.85,
    "pricing_request": 0.70,
    "demo_request": 0.60,
    "product_inquiry": 0.40,
    "general_information": 0.20,
    "technical_support": 0.15,
    "followup_response": 0.50,
}

# Regional mapping from Indian cities / states
REGION_MAPPING = {
    "bengaluru": "South", "bangalore": "South", "chennai": "South", "hyderabad": "South",
    "kochi": "South", "mangalore": "South", "mumbai": "West", "pune": "West",
    "ahmedabad": "West", "surat": "West", "delhi": "North", "new delhi": "North",
    "noida": "North", "gurugram": "North", "chandigarh": "North", "lucknow": "North",
    "jaipur": "North", "kolkata": "East", "patna": "East", "bhubaneswar": "East",
}


def compute_engineered_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute non-leaking engineered features on a pandas DataFrame."""
    out = df.copy()

    # 1. Log Budget (Stabilizes right-skewed institutional expenditure)
    if "budget_inr" in out.columns:
        out["budget_log"] = np.log1p(np.maximum(0.0, out["budget_inr"].fillna(0.0)))

    # 2. Interaction Velocity (Interactions per day of lead tenure)
    if "num_interactions" in out.columns and "lead_age_days" in out.columns:
        age_clamped = np.maximum(1, out["lead_age_days"].fillna(1))
        out["interaction_velocity"] = (out["num_interactions"].fillna(1) / age_clamped).round(4)

    # 3. Intent Strength (Domain-grounded ordinal score)
    if "purchase_intent" in out.columns:
        out["intent_strength"] = out["purchase_intent"].map(lambda x: INTENT_STRENGTH_MAP.get(str(x).lower(), 0.40))

    # 4. Contact Completeness Ratio
    c_cols = ["has_valid_email", "has_valid_phone", "has_decision_maker"]
    if all(c in out.columns for c in c_cols):
        out["contact_completeness"] = (out[c_cols].fillna(0).sum(axis=1) / 3.0).round(2)

    # 5. Commercial Alignment Composite (Separately combines Phase 2 & 3 without conflating them)
    if "qualification_score" in out.columns and "verification_trust_score" in out.columns:
        out["commercial_alignment_composite"] = (
            out["qualification_score"].fillna(50.0) * 0.60
            + out["verification_trust_score"].fillna(50.0) * 0.40
        ).round(2)

    return out


def create_preprocessor_pipeline() -> ColumnTransformer:
    """Create a standard scikit-learn ColumnTransformer for all model features."""
    all_num_features = NUMERICAL_FEATURES + ENGINEERED_FEATURES

    num_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])

    cat_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="constant", fill_value="missing")),
        ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", num_pipeline, all_num_features),
            ("cat", cat_pipeline, CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )
    return preprocessor


class FeatureBuilder:
    """Extracts ML feature vectors from Phase 1-5 schemas."""

    def __init__(self) -> None:
        pass

    def build_features_from_subsystems(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        response_delay_hours: float = 24.0,
        num_interactions: int = 2,
        lead_age_days: int = 14,
    ) -> LeadFeatureVector:
        """Map Phase 1-5 outputs into a complete LeadFeatureVector."""
        # 1. Organization Type
        org_type = lead.organization.organization_type or "Multispecialty Hospital"
        if org_type not in ORGANIZATION_TYPES:
            # Map nearest known type
            if "hospital" in org_type.lower():
                org_type = "Multispecialty Hospital"
            elif "clinic" in org_type.lower():
                org_type = "Private Clinic"
            elif "diagnostic" in org_type.lower() or "lab" in org_type.lower():
                org_type = "Diagnostic Center"
            else:
                org_type = "Multispecialty Hospital"

        # 2. Product Category
        prod_cat = "Oncology"
        if lead.product_interest:
            p_first = lead.product_interest[0].lower()
            if "immunotex" in p_first or "antibody" in p_first or "biologic" in p_first:
                prod_cat = "Biologics"
            elif "diagnostic" in p_first or "reagent" in p_first or "kit" in p_first:
                prod_cat = "Diagnostics"
            elif "critical" in p_first or "infusion" in p_first:
                prod_cat = "Critical Care"
        elif inquiry_analysis and inquiry_analysis.requirements:
            r_cat = inquiry_analysis.requirements[0].product_category
            if r_cat in PRODUCT_CATEGORIES:
                prod_cat = r_cat

        # 3. Geographic Region
        geo_region = "South"
        c_name = (lead.organization.city or "").lower()
        if c_name in REGION_MAPPING:
            geo_region = REGION_MAPPING[c_name]
        elif lead.territory:
            t_low = lead.territory.lower()
            for r in GEOGRAPHIC_REGIONS:
                if r.lower() in t_low:
                    geo_region = r
                    break

        # 4. Purchase Intent
        intent_str = "product_inquiry"
        if inquiry_analysis:
            intent_str = inquiry_analysis.intent_result.primary_intent.value
        elif qualification_result and qualification_result.overall_score >= 75.0:
            intent_str = "purchase_intent"

        # 5. Quantities and Budget
        qty = 10
        if inquiry_analysis and inquiry_analysis.requirements and inquiry_analysis.requirements[0].quantity:
            qty = inquiry_analysis.requirements[0].quantity

        budget = float(lead.estimated_budget or 350000.0)

        # 6. Engagement and Scores
        qual_score = float(qualification_result.overall_score if qualification_result else 50.0)
        trust_score = float(verification_result.overall_trust_score if verification_result else 50.0)
        eng_score = float(qualification_result.factors.get("engagement", None).raw_score if (qualification_result and "engagement" in qualification_result.factors) else 50.0)

        # 7. Flags
        has_email = 1 if lead.email.is_valid else 0
        has_phone = 1 if lead.phone.is_valid else 0
        has_dm = 1 if (lead.contact.designation and any(w in lead.contact.designation.lower() for w in ["head", "hod", "director", "purchase", "procurement", "chief", "chair"])) else 0

        # Missing fields count
        missing_count = 0
        if not lead.email.is_valid:
            missing_count += 1
        if not lead.phone.is_valid:
            missing_count += 1
        if not lead.organization.city:
            missing_count += 1

        # 8. Engineered Features
        b_log = float(np.log1p(budget))
        velocity = round(float(num_interactions / max(1, lead_age_days)), 4)
        i_strength = float(INTENT_STRENGTH_MAP.get(intent_str, 0.40))
        c_comp = round(float((has_email + has_phone + has_dm) / 3.0), 2)
        align_comp = round(float(qual_score * 0.60 + trust_score * 0.40), 2)

        return LeadFeatureVector(
            lead_id=lead.lead_id,
            organization_type=org_type,
            product_category=prod_cat,
            geographic_region=geo_region,
            purchase_intent=intent_str,
            inquiry_type="document_rfq" if lead.lead_id.startswith("LEAD-DOC-") else "email",
            requested_quantity=qty,
            budget_inr=budget,
            engagement_score=eng_score,
            response_delay_hours=response_delay_hours,
            num_interactions=num_interactions,
            verification_trust_score=trust_score,
            qualification_score=qual_score,
            missing_fields_count=missing_count,
            has_decision_maker=has_dm,
            has_valid_email=has_email,
            has_valid_phone=has_phone,
            lead_age_days=lead_age_days,
            budget_log=b_log,
            interaction_velocity=velocity,
            intent_strength=i_strength,
            contact_completeness=c_comp,
            commercial_alignment_composite=align_comp,
        )

    def to_dataframe(self, vector: LeadFeatureVector) -> pd.DataFrame:
        """Convert a single LeadFeatureVector to a model-ready pandas DataFrame."""
        d = vector.model_dump()
        df = pd.DataFrame([d])
        return compute_engineered_features(df)
