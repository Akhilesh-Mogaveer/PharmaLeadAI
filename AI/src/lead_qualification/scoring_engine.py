"""Modular, explainable lead scoring engine for pharmaceutical commercial intelligence.

Evaluates 6 weighted dimensions:
1. Organization relevance (20%)
2. Product relevance (20%)
3. Purchase intent (20%)
4. Engagement (15%)
5. Business potential (15%)
6. Geographic fit (10%)

Adheres strictly to the principle that missing data must receive a neutral baseline
without being penalized as hostile evidence, while maintaining full explainability.
"""

from __future__ import annotations
from typing import Optional, List, Dict, Tuple, Any

from ..lead_intelligence.schemas import LeadRecord
from .schemas import (
    FactorScore,
    LeadQualificationResult,
    PriorityCategory,
    PriorityThresholdsConfig,
    QualificationContext,
    ScoringWeightsConfig,
)

# Core Tier-1 Major Indian Metros / Strategic Pharma Territories
TIER_1_METROS = {
    "bengaluru", "bangalore", "mumbai", "delhi", "new delhi", "ncr", "gurugram",
    "gurgaon", "noida", "hyderabad", "chennai", "kolkata", "ahmedabad", "pune"
}

# Regional Tier-2 Healthcare Hubs
TIER_2_HUBS = {
    "kochi", "cochin", "chandigarh", "jaipur", "lucknow", "coimbatore",
    "mangalore", "mangaluru", "bhubaneswar", "indore", "surat", "nagpur",
    "visakhapatnam", "vizag", "patna", "bhopal", "ludhiana", "vadodara"
}

# Major Recognized Hospital Networks / Super-Specialty Healthcare Institutions
MAJOR_NETWORKS = [
    "manipal", "apollo", "fortis", "max", "tata memorial", "aiims", "narayana",
    "medanta", "artemis", "columbia asia", "care hospital", "aster", "kokilaben",
    "hinduja", "sir ganga ram", "amrita", "kidwai", "hgc", "cancer institute"
]

# Core Targeted High-Value Pharma / Biologics Portfolios
HIGH_VALUE_PORTFOLIOS = [
    "oncoshield", "immunotex", "monoclonal", "mab", "oncology", "biologics",
    "targeted therapy", "immuno-oncology", "biosimilar", "critical care",
    "hematology", "trastuzumab", "bevacizumab", "rituximab", "pembrolizumab"
]

SECONDARY_THERAPEUTIC_AREAS = [
    "cardiology", "neurology", "nephrology", "gastroenterology", "endocrinology",
    "pulmonology", "rheumatology", "organ transplant", "critical care"
]


def score_organization_relevance(
    lead: LeadRecord,
    weight: float,
) -> FactorScore:
    """Evaluate organization type, institution tier, and clinical suitability."""
    org = lead.organization
    raw_name_lower = (org.normalized_name or org.raw_name or "").lower()
    org_type_lower = (org.organization_type or "").lower()
    confidence = org.metadata.confidence

    positives: List[str] = []
    missing_negatives: List[str] = []

    # Check for missing organization
    if not org.raw_name or org.canonical_name == "Unknown Organization":
        return FactorScore(
            factor_name="organization_relevance",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["Organization name or legal entity missing; neutral baseline applied."],
            confidence=0.30,
        )

    score = 60.0
    status = "Moderate Fit"

    # Evaluate institution type
    if any(term in org_type_lower for term in ["multispecialty", "cancer", "super-specialty", "tertiary"]):
        score = 92.0
        positives.append(f"High-priority institutional tier: {org.organization_type}.")
    elif "hospital" in org_type_lower or "hospital" in raw_name_lower:
        score = 85.0
        positives.append("Inpatient hospital infrastructure with clinical formulary capacity.")
    elif any(term in org_type_lower for term in ["research", "institute", "medical college"]):
        score = 88.0
        positives.append(f"Academic/research medical institution: {org.organization_type}.")
    elif any(term in org_type_lower for term in ["diagnostic", "laboratory", "pathology"]):
        score = 75.0
        positives.append("Specialized diagnostic or pathology center.")
    elif "clinic" in org_type_lower:
        score = 65.0
        positives.append("Specialty outpatient clinic.")
    elif any(term in org_type_lower for term in ["pharmacy", "chemist", "retail"]):
        score = 45.0
        missing_negatives.append("Retail pharmacy entity; secondary fit for institutional specialty drugs.")
    else:
        score = 50.0
        missing_negatives.append(f"Unclassified organization type '{org.organization_type}'; neutral baseline applied.")
        status = "Unknown / Insufficient Evidence"

    # Network / Chain recognition bonus
    if any(net in raw_name_lower for net in MAJOR_NETWORKS):
        score = min(100.0, score + 8.0)
        positives.append(f"Recognized major national healthcare network ({org.canonical_name}).")

    if score >= 80.0:
        status = "High Fit"
    elif score >= 60.0:
        status = "Moderate Fit"
    elif status != "Unknown / Insufficient Evidence":
        status = "Low Fit"

    return FactorScore(
        factor_name="organization_relevance",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=confidence,
    )


def score_product_relevance(
    lead: LeadRecord,
    context: Optional[QualificationContext],
    weight: float,
) -> FactorScore:
    """Evaluate product interest alignment with specialty pharmaceutical portfolio."""
    positives: List[str] = []
    missing_negatives: List[str] = []

    products = list(lead.product_interest)
    if context and context.target_products:
        products.extend(context.target_products)
    
    # Deduplicate while preserving order
    products = list(dict.fromkeys(products))

    if not products:
        return FactorScore(
            factor_name="product_relevance",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["Specific product interest not stated; neutral baseline applied without penalty."],
            confidence=0.50,
        )

    products_str = " ".join(products).lower()
    score = 60.0
    status = "Moderate Fit"

    # Check for High-Value specialty portfolios
    matched_high = [p for p in HIGH_VALUE_PORTFOLIOS if p in products_str]
    matched_secondary = [p for p in SECONDARY_THERAPEUTIC_AREAS if p in products_str]

    if matched_high:
        score = 95.0
        status = "High Fit"
        positives.append(f"Direct match with core high-value portfolio: {', '.join(products)}.")
    elif matched_secondary:
        score = 80.0
        status = "High Fit"
        positives.append(f"Alignment with key therapeutic area: {', '.join(products)}.")
    else:
        score = 65.0
        status = "Moderate Fit"
        positives.append(f"Inquired product line: {', '.join(products)}.")

    return FactorScore(
        factor_name="product_relevance",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=0.95,
    )


def score_purchase_intent(
    lead: LeadRecord,
    context: Optional[QualificationContext],
    weight: float,
) -> FactorScore:
    """Evaluate procurement stage, buying timeline, and explicit purchase intent."""
    positives: List[str] = []
    missing_negatives: List[str] = []

    intent_str = ""
    if context and context.purchase_intent:
        intent_str += " " + context.purchase_intent
    if context and context.tender_notice_reference:
        intent_str += f" Tender Ref: {context.tender_notice_reference}"
    if lead.notes:
        intent_str += " " + lead.notes
    for tag in lead.tags:
        intent_str += " " + tag

    intent_lower = intent_str.lower()

    if not intent_str.strip():
        return FactorScore(
            factor_name="purchase_intent",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["Purchase intent timeline not yet recorded; neutral baseline applied without penalty."],
            confidence=0.50,
        )

    score = 50.0
    status = "Moderate Fit"

    # Evaluate High Intent
    if any(k in intent_lower for k in ["immediate", "tender", "rfp", "rfq", "trial evaluation", "urgent supply", "formulary approval"]):
        score = 95.0
        status = "High Fit"
        positives.append("Explicit high purchase intent: active tender, evaluation request, or immediate procurement cycle.")
    elif any(k in intent_lower for k in ["quarterly", "budget", "pricing", "quote", "rate contract", "commercial proposal"]):
        score = 75.0
        status = "Moderate Fit"
        positives.append("Active commercial interest: formal pricing or budgetary evaluation requested.")
    elif any(k in intent_lower for k in ["general inquiry", "informational", "curiosity", "student", "academic brochure"]):
        score = 35.0
        status = "Low Fit"
        missing_negatives.append("Informational inquiry with low near-term commercial intent.")
    else:
        score = 55.0
        status = "Moderate Fit"
        positives.append("Unconfirmed exploratory lead.")

    # Tender bonus
    if context and context.tender_notice_reference:
        score = min(100.0, score + 5.0)
        positives.append(f"Institutional tender reference logged: {context.tender_notice_reference}.")

    return FactorScore(
        factor_name="purchase_intent",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=0.85,
    )


def score_engagement(
    lead: LeadRecord,
    context: Optional[QualificationContext],
    weight: float,
) -> FactorScore:
    """Evaluate HCP engagement depth and interaction channels."""
    positives: List[str] = []
    missing_negatives: List[str] = []

    eng_str = ""
    if context and context.engagement_type:
        eng_str += " " + context.engagement_type
    if lead.notes:
        eng_str += " " + lead.notes
    for tag in lead.tags:
        eng_str += " " + tag

    eng_lower = eng_str.lower()

    if not eng_str.strip():
        return FactorScore(
            factor_name="engagement",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["No prior engagement history recorded; neutral baseline applied."],
            confidence=0.50,
        )

    score = 50.0
    status = "Moderate Fit"

    # Evaluate High Engagement
    if any(k in eng_lower for k in ["congress", "apicon", "asco", "conference", "in-person meeting", "booth meeting", "demo request", "advisory board"]):
        score = 95.0
        status = "High Fit"
        positives.append("High-touch interactive engagement (Medical Congress meeting or on-site demonstration request).")
    elif any(k in eng_lower for k in ["webinar", "cme", "symposium", "whitepaper", "clinical study download"]):
        score = 75.0
        status = "Moderate Fit"
        positives.append("Digital scientific engagement (CME / medical webinar or technical whitepaper download).")
    elif any(k in eng_lower for k in ["inbound web form", "contact us", "portal inquiry"]):
        score = 55.0
        status = "Moderate Fit"
        positives.append("Direct inbound web inquiry.")
    elif any(k in eng_lower for k in ["cold", "bulk import", "directory"]):
        score = 35.0
        status = "Low Fit"
        missing_negatives.append("Cold database ingestion without prior interactive touchpoints.")
    else:
        score = 50.0
        status = "Moderate Fit"
        positives.append("Standard interaction record.")

    # Identified Decision Maker bonus
    if context and context.decision_maker_identified:
        score = min(100.0, score + 5.0)
        positives.append("Attending physician or verified formulary decision maker identified.")

    return FactorScore(
        factor_name="engagement",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=0.90,
    )


def score_business_potential(
    lead: LeadRecord,
    context: Optional[QualificationContext],
    weight: float,
) -> FactorScore:
    """Evaluate commercial deal size and annual institutional procurement volume in INR."""
    positives: List[str] = []
    missing_negatives: List[str] = []

    budget = None
    if context and context.estimated_budget_inr is not None:
        budget = context.estimated_budget_inr
    elif lead.estimated_budget is not None:
        budget = lead.estimated_budget

    if budget is None:
        return FactorScore(
            factor_name="business_potential",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["Commercial deal potential/budget not specified; neutral baseline applied without penalty."],
            confidence=0.50,
        )

    score = 50.0
    status = "Moderate Fit"

    # Tier-based valuation (INR)
    if budget >= 5_000_000.0:  # >= 50 Lakhs
        score = 95.0
        status = "High Fit"
        positives.append(f"Substantial enterprise potential (₹{budget:,.0f} INR, ≥ ₹50 Lakhs).")
    elif budget >= 2_000_000.0:  # 20 - 50 Lakhs
        score = 82.0
        status = "High Fit"
        positives.append(f"Significant institutional contract potential (₹{budget:,.0f} INR).")
    elif budget >= 500_000.0:   # 5 - 20 Lakhs
        score = 68.0
        status = "Moderate Fit"
        positives.append(f"Moderate commercial contract value (₹{budget:,.0f} INR).")
    else:                       # < 5 Lakhs
        score = 42.0
        status = "Low Fit"
        missing_negatives.append(f"Small-scale transaction value (₹{budget:,.0f} INR, < ₹5 Lakhs).")

    return FactorScore(
        factor_name="business_potential",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=0.95,
    )


def score_geographic_fit(
    lead: LeadRecord,
    weight: float,
) -> FactorScore:
    """Evaluate territory alignment with operational sales clusters and field representatives."""
    positives: List[str] = []
    missing_negatives: List[str] = []

    city = (lead.organization.city or "").lower().strip()
    territory = (lead.territory or "").lower().strip()

    if not city and not territory:
        return FactorScore(
            factor_name="geographic_fit",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            status="Unknown / Insufficient Evidence",
            positive_reasons=[],
            negative_or_missing_evidence=["City and territory unassigned; neutral baseline applied without penalty."],
            confidence=0.40,
        )

    score = 50.0
    status = "Moderate Fit"

    # Check Tier-1 Metros
    if any(metro in city or metro in territory for metro in TIER_1_METROS):
        score = 95.0
        status = "High Fit"
        positives.append(f"Tier-1 primary operational cluster ({lead.organization.city or lead.territory}).")
    elif any(hub in city or hub in territory for hub in TIER_2_HUBS):
        score = 80.0
        status = "High Fit"
        positives.append(f"Tier-2 regional healthcare hub with active territory coverage ({lead.organization.city or lead.territory}).")
    elif city or territory:
        score = 65.0
        status = "Moderate Fit"
        positives.append(f"Secondary domestic market ({lead.organization.city or lead.territory}).")
    else:
        score = 40.0
        status = "Low Fit"
        missing_negatives.append(f"Remote territory without dedicated field force presence.")

    return FactorScore(
        factor_name="geographic_fit",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        status=status,
        positive_reasons=positives,
        negative_or_missing_evidence=missing_negatives,
        confidence=0.90,
    )


def evaluate_lead_qualification(
    lead: LeadRecord,
    context: Optional[QualificationContext] = None,
    weights_config: Optional[ScoringWeightsConfig] = None,
    thresholds_config: Optional[PriorityThresholdsConfig] = None,
) -> Tuple[float, PriorityCategory, Dict[str, FactorScore]]:
    """Compute overall weighted score, priority category, and individual factor breakdowns."""
    weights = weights_config or ScoringWeightsConfig()
    thresholds = thresholds_config or PriorityThresholdsConfig()

    factors: Dict[str, FactorScore] = {
        "organization_relevance": score_organization_relevance(lead, weights.organization_relevance),
        "product_relevance": score_product_relevance(lead, context, weights.product_relevance),
        "purchase_intent": score_purchase_intent(lead, context, weights.purchase_intent),
        "engagement": score_engagement(lead, context, weights.engagement),
        "business_potential": score_business_potential(lead, context, weights.business_potential),
        "geographic_fit": score_geographic_fit(lead, weights.geographic_fit),
    }

    # Total score calculation: sum of all weighted contributions
    total_score = round(sum(f.weighted_contribution for f in factors.values()), 1)
    # Clamp between 0.0 and 100.0
    total_score = max(0.0, min(100.0, total_score))

    # Priority classification based on configurable thresholds
    if total_score >= thresholds.high_threshold:
        category = PriorityCategory.HIGH
    elif total_score >= thresholds.medium_threshold:
        category = PriorityCategory.MEDIUM
    else:
        category = PriorityCategory.LOW

    return total_score, category, factors
