"""Model training, cross-validation, and algorithm comparison engine.

Compares Baseline Logistic Regression, Random Forest, and HistGradientBoostingClassifier
using consistent preprocessing, 5-fold stratified cross-validation, and held-out validation.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, List, Optional
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.base import BaseEstimator

from ..features.feature_builder import create_preprocessor_pipeline
from ..data.dataset_validator import TARGET_COLUMN
from .model_evaluator import evaluate_binary_classifier


class ModelTrainer:
    """Orchestrates model comparison, cross-validation, and selection."""

    def __init__(self, random_state: int = 42) -> None:
        self.random_state = random_state
        self.preprocessor = create_preprocessor_pipeline()
        self.candidate_models: Dict[str, BaseEstimator] = {
            "Logistic Regression (Baseline)": LogisticRegression(
                class_weight="balanced",
                max_iter=1000,
                random_state=random_state,
            ),
            "Random Forest": RandomForestClassifier(
                n_estimators=100,
                max_depth=8,
                min_samples_split=5,
                class_weight="balanced",
                random_state=random_state,
            ),
            "HistGradientBoosting": HistGradientBoostingClassifier(
                max_iter=100,
                max_depth=5,
                class_weight="balanced",
                random_state=random_state,
            ),
        }

    def train_and_compare(
        self,
        train_df: pd.DataFrame,
        val_df: pd.DataFrame,
    ) -> Tuple[str, BaseEstimator, Any, Dict[str, Any], List[Dict[str, Any]]]:
        """Fit preprocessor, execute cross-validation, evaluate candidates on validation set, and select best model."""
        y_train = train_df[TARGET_COLUMN].values
        y_val = val_df[TARGET_COLUMN].values

        # 1. Fit preprocessor strictly on training data (Leakage Prevention)
        self.preprocessor.fit(train_df)
        X_train_trans = self.preprocessor.transform(train_df)
        X_val_trans = self.preprocessor.transform(val_df)

        comparison_results: List[Dict[str, Any]] = []
        best_name = ""
        best_score = -1.0
        best_model: Optional[BaseEstimator] = None

        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=self.random_state)

        for name, clf in self.candidate_models.items():
            # 5-fold CV on train set
            cv_scores = cross_val_score(clf, X_train_trans, y_train, cv=cv, scoring="roc_auc")
            cv_mean = float(np.mean(cv_scores))
            cv_std = float(np.std(cv_scores))

            # Train on full train set and evaluate on validation set
            clf.fit(X_train_trans, y_train)
            val_prob = clf.predict_proba(X_val_trans)[:, 1]
            val_pred = (val_prob >= 0.50).astype(int)

            eval_metrics = evaluate_binary_classifier(y_val, val_pred, val_prob, model_name=name)
            eval_metrics["cv_roc_auc_mean"] = round(cv_mean, 4)
            eval_metrics["cv_roc_auc_std"] = round(cv_std, 4)

            comparison_results.append(eval_metrics)

            # Selection criterion: ROC-AUC on validation set + F1 balance
            selection_score = eval_metrics["roc_auc"] * 0.70 + eval_metrics["f1_score"] * 0.30
            if selection_score > best_score:
                best_score = selection_score
                best_name = name
                best_model = clf

        best_summary = next(r for r in comparison_results if r["model_name"] == best_name)
        return best_name, best_model, self.preprocessor, best_summary, comparison_results
