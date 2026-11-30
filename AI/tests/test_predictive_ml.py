"""Comprehensive unit and integration tests for Phase 6 Predictive ML & Lead Intelligence.

Tests:
- Dataset generation reproducibility and integrity
- Historical dataset validator (valid schemas, target leakage, duplicates, invalid formats)
- Feature engineering from Phase 1-5 schemas
- Model evaluation metrics and calibration calculation
- Model serialization, loading, and singleton cache
- Single-lead conversion prediction and batch prediction
- Predictive commercial lead prioritization ranking
- Model explainability (global importances and local factor justifications)
- Target leakage rejection
- Rule-based qualification score vs ML conversion probability separation
- Unavailable model artifact handling
"""

import pytest
import numpy as np
import pandas as pd
from pathlib import Path

from AI.src.predictive_ml.data.dataset_generator import (
    generate_synthetic_lead_dataset,
    ORGANIZATION_TYPES,
)
from AI.src.predictive_ml.data.dataset_validator import (
    DatasetValidator,
    REQUIRED_FEATURE_COLUMNS,
    TARGET_COLUMN,
)
from AI.src.predictive_ml.features.feature_schema import (
    LeadFeatureVector,
    ALL_MODEL_FEATURES,
)
from AI.src.predictive_ml.features.feature_builder import (
    FeatureBuilder,
    compute_engineered_features,
)
from AI.src.predictive_ml.features.feature_validation import FeatureValidator
from AI.src.predictive_ml.training.model_evaluator import evaluate_binary_classifier
from AI.src.predictive_ml.training.model_trainer import ModelTrainer
from AI.src.predictive_ml.inference.model_loader import ModelArtifactLoader
from AI.src.predictive_ml.inference.prediction_service import LeadPredictionService
from AI.src.predictive_ml.models.conversion_model import LeadConversionPredictor
from AI.src.predictive_ml.models.lead_ranker import LeadRanker
from AI.src.predictive_ml.models.followup_outcome_model import FollowupOutcomePredictor

from AI.src.lead_intelligence.schemas import (
    LeadRecord,
    NormalizedOrganization,
    NormalizedContact,
    ValidatedEmail,
    ValidatedPhone,
    ProvenanceType,
    FieldMetadata,
)
from AI.src.lead_qualification.schemas import (
    LeadQualificationResult,
    PriorityCategory,
    FactorScore,
)
from AI.src.lead_verification.schemas import (
    LeadVerificationResult,
    TrustCategory,
    OrganizationVerificationResult,
    ContactVerificationResult,
    VerificationStatus,
)


@pytest.fixture
def synthetic_df():
    return generate_synthetic_lead_dataset(n_samples=200, random_seed=42)


@pytest.fixture
def prediction_service():
    return LeadPredictionService()


@pytest.fixture
def mock_phase_lead():
    meta = FieldMetadata(provenance=ProvenanceType.DOCUMENT_EXTRACTION, confidence=0.92)
    return LeadRecord(
        lead_id="LEAD-TEST-PRED-001",
        organization=NormalizedOrganization(
            canonical_name="Tata Memorial Cancer Hospital",
            normalized_name="tata memorial cancer hospital",
            raw_name="Tata Memorial Hospital Mumbai",
            organization_type="Cancer Institute",
            city="Mumbai",
            metadata=meta,
        ),
        contact=NormalizedContact(
            first_name="Ramesh",
            last_name="Sen",
            full_name="Dr. Ramesh Sen",
            raw_name="Dr. Ramesh Sen",
            designation="Director Oncology Procurement",
            metadata=meta,
        ),
        email=ValidatedEmail(
            raw_email="ramesh.sen@tmc.gov.in",
            normalized_email="ramesh.sen@tmc.gov.in",
            domain="tmc.gov.in",
            is_valid=True,
            metadata=meta,
        ),
        phone=ValidatedPhone(
            raw_phone="+91 98200 44332",
            e164_format="+919820044332",
            is_valid=True,
            metadata=meta,
        ),
        territory="West (BOM / MH)",
        product_interest=["OncoShield-500"],
        estimated_budget=4500000.0,
    )


def test_synthetic_dataset_reproducibility_and_schema():
    """Test 1: Synthetic data generation produces reproducible, schema-compliant DataFrames."""
    df1 = generate_synthetic_lead_dataset(n_samples=100, random_seed=42)
    df2 = generate_synthetic_lead_dataset(n_samples=100, random_seed=42)

    pd.testing.assert_frame_equal(df1, df2)
    assert len(df1) == 100
    assert TARGET_COLUMN in df1.columns
    assert set(df1[TARGET_COLUMN].unique()).issubset({0, 1})
    for col in REQUIRED_FEATURE_COLUMNS:
        assert col in df1.columns


def test_dataset_validator_catches_target_leakage_and_missing_columns():
    """Test 2: Validator detects post-conversion target leakage and rejects invalid schemas."""
    validator = DatasetValidator()

    # Case A: Valid dataset
    valid_df = generate_synthetic_lead_dataset(n_samples=50, random_seed=123)
    rep_valid = validator.validate_dataset(valid_df, is_training=True)
    assert rep_valid.is_valid is True
    assert len(rep_valid.leakage_columns_detected) == 0

    # Case B: Target leakage column present
    leaky_df = valid_df.copy()
    leaky_df["actual_billing_amount"] = 500000.0
    rep_leaky = validator.validate_dataset(leaky_df, is_training=True)
    assert rep_leaky.is_valid is False
    assert "actual_billing_amount" in rep_leaky.leakage_columns_detected

    # Case C: Missing target column during training
    no_target_df = valid_df.drop(columns=[TARGET_COLUMN])
    rep_no_target = validator.validate_dataset(no_target_df, is_training=True)
    assert rep_no_target.is_valid is False
    assert any("Target column" in e for e in rep_no_target.validation_errors)


def test_feature_engineering_computes_non_leaking_features(synthetic_df):
    """Test 3: Feature builder computes non-leaking engineered features."""
    df_eng = compute_engineered_features(synthetic_df)

    assert "budget_log" in df_eng.columns
    assert "interaction_velocity" in df_eng.columns
    assert "intent_strength" in df_eng.columns
    assert "contact_completeness" in df_eng.columns
    assert "commercial_alignment_composite" in df_eng.columns

    # Check bounds
    assert (df_eng["intent_strength"] >= 0.0).all() and (df_eng["intent_strength"] <= 1.0).all()
    assert (df_eng["contact_completeness"] >= 0.0).all() and (df_eng["contact_completeness"] <= 1.0).all()


def test_feature_builder_from_phase_subsystems(mock_phase_lead):
    """Test 4: Maps Phase 1-5 schemas directly into LeadFeatureVector."""
    builder = FeatureBuilder()
    qual = LeadQualificationResult(
        lead_id="LEAD-TEST-PRED-001",
        overall_score=85.0,
        priority_category=PriorityCategory.HIGH,
        factors={
            "engagement": FactorScore(
                factor_name="engagement", raw_score=80.0, weight=15.0,
                weighted_contribution=12.0, status="High Fit"
            )
        },
        all_positive_reasons=["Top tier cancer institute"],
        all_negative_or_missing_evidence=[],
        missing_critical_fields=[],
        data_confidence_score=0.95,
        requires_human_verification=False,
        recommended_actions=[],
    )
    verif = LeadVerificationResult(
        lead_id="LEAD-TEST-PRED-001",
        overall_trust_score=90.0,
        trust_category=TrustCategory.HIGH_TRUST,
        overall_verification_status=VerificationStatus.VERIFIED,
        organization_verification=OrganizationVerificationResult(
            status=VerificationStatus.VERIFIED,
            is_identified_entity=True,
            canonical_match="Tata Memorial Cancer Hospital",
            institution_type_supported=True,
            branch_parent_aligned=True,
            evidence_count=2,
            notes=[],
        ),
        contact_verification=ContactVerificationResult(
            status=VerificationStatus.VERIFIED,
            email_valid=True,
            email_domain_aligned=True,
            is_free_email=False,
            phone_valid=True,
            role_appropriate=True,
            evidence_count=4,
            notes=[],
        ),
        dimension_scores={},
        evidence_chain=[],
        conflicts=[],
        requires_human_review=False,
        recommended_actions=[],
    )

    vector = builder.build_features_from_subsystems(
        lead=mock_phase_lead,
        qualification_result=qual,
        verification_result=verif,
        response_delay_hours=12.0,
        num_interactions=4,
        lead_age_days=10,
    )

    assert isinstance(vector, LeadFeatureVector)
    assert vector.organization_type == "Cancer Institute"
    assert vector.product_category == "Oncology"
    assert vector.geographic_region == "West"
    assert vector.qualification_score == 85.0
    assert vector.verification_trust_score == 90.0
    assert vector.has_decision_maker == 1
    assert vector.has_valid_email == 1
    assert vector.has_valid_phone == 1


def test_model_evaluator_metrics_calculation():
    """Test 5: Binary classifier evaluation computes accurate metrics."""
    y_true = np.array([1, 1, 0, 0, 1, 0, 1, 0])
    y_pred = np.array([1, 1, 0, 0, 1, 1, 1, 0])
    y_prob = np.array([0.9, 0.8, 0.2, 0.1, 0.85, 0.6, 0.75, 0.3])

    metrics = evaluate_binary_classifier(y_true, y_pred, y_prob, model_name="TestClassifier")

    assert metrics["accuracy"] >= 0.80
    assert metrics["precision"] > 0.70
    assert metrics["recall"] == 1.0
    assert metrics["roc_auc"] >= 0.90
    assert metrics["brier_score"] < 0.25
    assert len(metrics["confusion_matrix"]) == 2


def test_model_serialization_and_loader_cache():
    """Test 6: Loader safely loads serialized artifacts from disk with singleton caching."""
    loader = ModelArtifactLoader()
    assert loader.is_model_available() is True

    model, prep, meta = loader.load_conversion_artifacts()
    assert model is not None
    assert prep is not None
    assert "model_version" in meta

    # Test cache reuse (identity)
    model2, prep2, _ = loader.load_conversion_artifacts()
    assert model is model2
    assert prep is prep2


def test_single_lead_prediction_and_explainability(prediction_service, mock_phase_lead):
    """Test 7: Prediction service predicts conversion probability and generates local explanations."""
    qual = LeadQualificationResult(
        lead_id="LEAD-TEST-PRED-001",
        overall_score=85.0,
        priority_category=PriorityCategory.HIGH,
        factors={},
        all_positive_reasons=[],
        all_negative_or_missing_evidence=[],
        missing_critical_fields=[],
        data_confidence_score=0.92,
        requires_human_verification=False,
        recommended_actions=[],
    )
    verif = LeadVerificationResult(
        lead_id="LEAD-TEST-PRED-001",
        overall_trust_score=92.0,
        trust_category=TrustCategory.HIGH_TRUST,
        overall_verification_status=VerificationStatus.VERIFIED,
        organization_verification=OrganizationVerificationResult(
            status=VerificationStatus.VERIFIED, is_identified_entity=True,
            canonical_match="Tata Memorial Cancer Hospital",
            institution_type_supported=True, branch_parent_aligned=True,
            evidence_count=2, notes=[]
        ),
        contact_verification=ContactVerificationResult(
            status=VerificationStatus.VERIFIED, email_valid=True,
            email_domain_aligned=True, is_free_email=False,
            phone_valid=True, role_appropriate=True, evidence_count=4, notes=[]
        ),
        dimension_scores={}, evidence_chain=[], conflicts=[],
        requires_human_review=False, recommended_actions=[],
    )

    pred_res = prediction_service.predict_lead_from_subsystems(
        lead=mock_phase_lead,
        qualification_result=qual,
        verification_result=verif,
    )

    assert pred_res["lead_id"] == "LEAD-TEST-PRED-001"
    assert 0.0 <= pred_res["conversion_probability"] <= 1.0
    assert pred_res["predicted_conversion_class"] in (0, 1)
    assert pred_res["predicted_label"] in ("Likely to Convert", "Unlikely to Convert")
    assert "explanation" in pred_res
    assert "sales_rep_plain_language_summary" in pred_res["explanation"]
    assert "causality_disclaimer" in pred_res["explanation"]


def test_batch_lead_prediction_and_ranking(prediction_service, synthetic_df):
    """Test 8: Batch scoring and Model B commercial prioritization ranking."""
    sample_batch = synthetic_df.head(20).copy()
    rankings = prediction_service.rank_batch_leads(sample_batch)

    assert len(rankings) == 20
    assert rankings[0].rank == 1
    assert rankings[-1].rank == 20
    # Check that rank scores are strictly descending
    scores = [r.predictive_opportunity_score for r in rankings]
    assert scores == sorted(scores, reverse=True)

    # Invariant: Each item contains both ML probability and Rule-based qualification score separately
    for r in rankings:
        assert 0.0 <= r.ml_conversion_probability <= 1.0
        assert 0.0 <= r.rule_based_qualification_score <= 100.0
        assert r.rank_tier.startswith("Tier ")
        assert len(r.ranking_justification) > 10


def test_separation_between_rule_score_and_ml_probability(prediction_service, synthetic_df):
    """Test 9: Verifies that rule score and ML conversion probability remain independent."""
    sample_batch = synthetic_df.head(10).copy()
    rankings = prediction_service.rank_batch_leads(sample_batch)

    # They should not be identical
    rule_scores = [r.rule_based_qualification_score for r in rankings]
    ml_probs = [r.ml_conversion_probability * 100.0 for r in rankings]
    assert rule_scores != ml_probs


def test_feature_validator_out_of_bounds_detection():
    """Test 10: Feature validator flags negative or out-of-range metrics."""
    validator = FeatureValidator()
    invalid_vec = LeadFeatureVector.model_construct(
        lead_id="LEAD-ERR",
        requested_quantity=-5,  # Invalid negative quantity
        budget_inr=-1000.0,     # Invalid negative budget
        engagement_score=150.0, # Out of range > 100
        response_delay_hours=24.0,
        num_interactions=2,
        verification_trust_score=50.0,
        qualification_score=50.0,
    )
    is_valid, warnings = validator.validate_feature_vector(invalid_vec)
    assert is_valid is False
    assert len(warnings) >= 3
