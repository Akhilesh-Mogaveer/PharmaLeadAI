"""End-to-end model training, evaluation, artifact serialization, and visualization pipeline.

Executes reproducible data generation/loading, stratified splitting, model comparison,
held-out testing, artifact serialization to AI/outputs/models/, and visualization plotting.
"""

from __future__ import annotations
import os
import json
import sys
import os
import joblib
from pathlib import Path

# Ensure project root is in sys.path when executed directly
project_root = str(Path(__file__).resolve().parents[4])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")  # Non-interactive headless backend for automated script execution
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import roc_curve, precision_recall_curve, confusion_matrix
from sklearn.ensemble import RandomForestClassifier

from AI.src.predictive_ml.training.dataset_loader import load_and_prepare_dataset
from AI.src.predictive_ml.training.model_trainer import ModelTrainer
from AI.src.predictive_ml.training.model_evaluator import evaluate_binary_classifier
from AI.src.predictive_ml.data.dataset_validator import TARGET_COLUMN
from AI.src.predictive_ml.models.followup_outcome_model import FOLLOWUP_CLASSES
from AI.src.predictive_ml.explainability.explainer import ModelExplainer


OUTPUT_MODELS_DIR = Path(__file__).resolve().parents[3] / "outputs" / "models"
OUTPUT_PRED_DIR = Path(__file__).resolve().parents[3] / "outputs" / "predictions"
OUTPUT_VIS_DIR = Path(__file__).resolve().parents[3] / "outputs" / "visualizations"


def run_training_pipeline(
    n_samples: int = 1500,
    random_seed: int = 42,
) -> Dict[str, Any]:
    """Execute complete training, evaluation, visualization, and serialization workflow."""
    print("=" * 60)
    print("PHARMALEAD AI: PREDICTIVE ML TRAINING PIPELINE (PHASE 6)")
    print("=" * 60)

    OUTPUT_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_PRED_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_VIS_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load / Prepare Dataset
    print("\n[Step 1/6] Generating and splitting reproducible dataset...")
    train_df, val_df, test_df, provenance = load_and_prepare_dataset(
        n_synthetic_samples=n_samples,
        random_state=random_seed,
    )
    print(f"Data Splits: Train={len(train_df)} rows, Val={len(val_df)} rows, Test={len(test_df)} rows.")
    print(f"Dataset Provenance: {provenance}")
    print(f"Target Distribution (Train): {train_df[TARGET_COLUMN].value_counts().to_dict()}")

    # 2. Compare Models on Validation Set
    print("\n[Step 2/6] Comparing candidate algorithms via 5-fold CV & validation set...")
    trainer = ModelTrainer(random_state=random_seed)
    best_name, best_model, preprocessor, best_val_metrics, comparison_records = trainer.train_and_compare(train_df, val_df)
    print(f"Algorithm Comparison Summary:")
    for comp in comparison_records:
        print(f"  • {comp['model_name']}: ROC-AUC={comp['roc_auc']:.4f}, F1={comp['f1_score']:.4f}, CV-AUC={comp.get('cv_roc_auc_mean', 0):.4f}")
    print(f"\n--> Selected Best Model: '{best_name}'")

    # 3. Final Retraining on Train+Val and Evaluation on Held-Out Test Set
    print("\n[Step 3/6] Retraining selected model on combined train+val and evaluating on held-out test set...")
    train_val_df = pd.concat([train_df, val_df], ignore_index=True)
    y_train_val = train_val_df[TARGET_COLUMN].values
    y_test = test_df[TARGET_COLUMN].values

    preprocessor.fit(train_val_df)
    X_train_val_trans = preprocessor.transform(train_val_df)
    X_test_trans = preprocessor.transform(test_df)

    best_model.fit(X_train_val_trans, y_train_val)
    test_probs = best_model.predict_proba(X_test_trans)[:, 1]
    test_preds = (test_probs >= 0.50).astype(int)

    test_metrics = evaluate_binary_classifier(y_test, test_preds, test_probs, model_name=best_name)
    print("Held-Out Test Set Performance:")
    print(f"  • Accuracy:        {test_metrics['accuracy']:.4f}")
    print(f"  • Precision:       {test_metrics['precision']:.4f}")
    print(f"  • Recall:          {test_metrics['recall']:.4f}")
    print(f"  • F1-Score:        {test_metrics['f1_score']:.4f}")
    print(f"  • ROC-AUC:         {test_metrics['roc_auc']:.4f}")
    print(f"  • PR-AUC:          {test_metrics['pr_auc']:.4f}")
    print(f"  • Brier Score:     {test_metrics['brier_score']:.4f}")
    print(f"  • Confusion Matrix: {test_metrics['confusion_matrix']}")

    # 4. Train Model C: Follow-up Outcome Predictor (Multiclass)
    print("\n[Step 4/6] Training Model C: Follow-up Action Outcome Predictor...")
    followup_model = RandomForestClassifier(n_estimators=100, max_depth=6, random_state=random_seed)
    y_followup = train_val_df["followup_outcome"].values
    followup_model.fit(X_train_val_trans, y_followup)
    followup_acc = float(followup_model.score(X_test_trans, test_df["followup_outcome"].values))
    print(f"Follow-up Model Test Accuracy: {followup_acc:.4f}")

    # 5. Model Explainability
    print("\n[Step 5/6] Computing model explainability and feature importances...")
    explainer = ModelExplainer(model=best_model, preprocessor=preprocessor)
    global_importances = explainer.get_global_feature_importance(test_df, y_test, top_k=10)
    print("Top Predictive Features:")
    for imp in global_importances[:5]:
        print(f"  {imp['rank']}. {imp['feature_name']}: {imp['importance_score']:.4f}")

    # 6. Save Artifacts, Predictions & Visualizations
    print("\n[Step 6/6] Serializing model artifacts, predictions, and diagnostic plots...")
    joblib.dump(best_model, OUTPUT_MODELS_DIR / "conversion_model.joblib")
    joblib.dump(preprocessor, OUTPUT_MODELS_DIR / "preprocessor.joblib")
    joblib.dump(followup_model, OUTPUT_MODELS_DIR / "followup_model.joblib")

    meta_payload = {
        "model_version": "v1.0.0",
        "selected_algorithm": best_name,
        "dataset_provenance": provenance,
        "training_samples": len(train_val_df),
        "test_samples": len(test_df),
        "test_metrics": test_metrics,
        "validation_metrics": best_val_metrics,
        "comparison_results": comparison_records,
        "top_features": global_importances,
    }
    with open(OUTPUT_MODELS_DIR / "model_metadata.json", "w", encoding="utf-8") as f:
        json.dump(meta_payload, f, indent=2)

    with open(OUTPUT_PRED_DIR / "evaluation_summary.json", "w", encoding="utf-8") as f:
        json.dump(test_metrics, f, indent=2)

    # Save sample predictions
    sample_preds_export = []
    for idx in range(min(15, len(test_df))):
        sample_preds_export.append({
            "lead_id": str(test_df.iloc[idx].get("lead_id", f"LEAD-{idx+1}")),
            "actual_conversion": int(y_test[idx]),
            "predicted_conversion_class": int(test_preds[idx]),
            "conversion_probability": round(float(test_probs[idx]), 4),
            "organization_type": str(test_df.iloc[idx].get("organization_type")),
            "purchase_intent": str(test_df.iloc[idx].get("purchase_intent")),
            "budget_inr": float(test_df.iloc[idx].get("budget_inr", 0.0)),
        })
    with open(OUTPUT_PRED_DIR / "sample_predictions.json", "w", encoding="utf-8") as f:
        json.dump(sample_preds_export, f, indent=2)

    # Generate Visualization Charts
    _plot_visualizations(test_df, y_test, test_probs, test_metrics, global_importances, comparison_records)

    print("\nTraining workflow completed successfully! Artifacts saved.")
    return meta_payload


def _plot_visualizations(test_df, y_test, test_probs, test_metrics, global_importances, comparison_records):
    """Generate and save publication-quality diagnostic plots."""
    # 1. Feature Distributions
    fig, axes = plt.subplots(1, 3, figsize=(15, 4))
    sns.histplot(test_df["qualification_score"], kde=True, ax=axes[0], color="#2563eb")
    axes[0].set_title("Qualification Score Distribution")
    axes[0].set_xlabel("Phase 2 Score")

    sns.histplot(test_df["engagement_score"], kde=True, ax=axes[1], color="#16a34a")
    axes[1].set_title("Engagement Score Distribution")
    axes[1].set_xlabel("Engagement [0-100]")

    sns.histplot(np.log1p(test_df["budget_inr"]), kde=True, ax=axes[2], color="#d97706")
    axes[2].set_title("Log Institutional Budget Distribution")
    axes[2].set_xlabel("Log(1 + Budget INR)")
    plt.tight_layout()
    plt.savefig(OUTPUT_VIS_DIR / "feature_distributions.png", dpi=150)
    plt.close()

    # 2. Confusion Matrix
    cm = np.array(test_metrics["confusion_matrix"])
    plt.figure(figsize=(5, 4))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", cbar=False,
                xticklabels=["Not Converted (0)", "Converted (1)"],
                yticklabels=["Not Converted (0)", "Converted (1)"])
    plt.title(f"Confusion Matrix ({test_metrics['model_name']})")
    plt.ylabel("Actual Outcome")
    plt.xlabel("Predicted Outcome")
    plt.tight_layout()
    plt.savefig(OUTPUT_VIS_DIR / "confusion_matrix.png", dpi=150)
    plt.close()

    # 3. ROC Curve
    fpr, tpr, _ = roc_curve(y_test, test_probs)
    plt.figure(figsize=(6, 5))
    plt.plot(fpr, tpr, color="#2563eb", lw=2, label=f"ROC (AUC = {test_metrics['roc_auc']:.3f})")
    plt.plot([0, 1], [0, 1], color="gray", lw=1, linestyle="--")
    plt.xlabel("False Positive Rate")
    plt.ylabel("True Positive Rate")
    plt.title("Receiver Operating Characteristic (ROC) Curve")
    plt.legend(loc="lower right")
    plt.tight_layout()
    plt.savefig(OUTPUT_VIS_DIR / "roc_curve.png", dpi=150)
    plt.close()

    # 4. Precision-Recall Curve
    prec, rec, _ = precision_recall_curve(y_test, test_probs)
    plt.figure(figsize=(6, 5))
    plt.plot(rec, prec, color="#16a34a", lw=2, label=f"PR (AUC = {test_metrics['pr_auc']:.3f})")
    plt.xlabel("Recall")
    plt.ylabel("Precision")
    plt.title("Precision-Recall (PR) Curve")
    plt.legend(loc="lower left")
    plt.tight_layout()
    plt.savefig(OUTPUT_VIS_DIR / "pr_curve.png", dpi=150)
    plt.close()

    # 5. Feature Importance Chart
    if global_importances:
        top_f = global_importances[:8]
        names = [f["feature_name"] for f in top_f][::-1]
        scores = [f["importance_score"] for f in top_f][::-1]
        plt.figure(figsize=(8, 5))
        plt.barh(names, scores, color="#3b82f6")
        plt.xlabel("Importance Score")
        plt.title("Top Predictive Feature Importances")
        plt.tight_layout()
        plt.savefig(OUTPUT_VIS_DIR / "feature_importance.png", dpi=150)
        plt.close()

    # 6. Model Comparison Chart
    if comparison_records:
        names = [c["model_name"] for c in comparison_records]
        roc_scores = [c["roc_auc"] for c in comparison_records]
        f1_scores = [c["f1_score"] for c in comparison_records]
        x = np.arange(len(names))
        width = 0.35

        plt.figure(figsize=(8, 4.5))
        plt.bar(x - width/2, roc_scores, width, label="ROC-AUC", color="#2563eb")
        plt.bar(x + width/2, f1_scores, width, label="F1-Score", color="#10b981")
        plt.xticks(x, names, rotation=10)
        plt.ylabel("Score")
        plt.title("Candidate Model Architecture Comparison")
        plt.ylim(0, 1.05)
        plt.legend(loc="lower right")
        plt.tight_layout()
        plt.savefig(OUTPUT_VIS_DIR / "model_comparison.png", dpi=150)
        plt.close()


if __name__ == "__main__":
    run_training_pipeline()
