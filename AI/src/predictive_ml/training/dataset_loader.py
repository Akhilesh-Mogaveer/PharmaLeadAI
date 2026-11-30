"""Dataset loading and train/validation/test splitting utilities.

Supports synthetic generation fallback or historical dataset ingestion,
with stratified splitting and leakage prevention.
"""

from __future__ import annotations
import pandas as pd
from typing import Tuple, Optional
from sklearn.model_selection import train_test_split

from ..data.dataset_generator import generate_synthetic_lead_dataset
from ..data.dataset_validator import DatasetValidator, TARGET_COLUMN
from ..features.feature_builder import compute_engineered_features


def load_and_prepare_dataset(
    csv_path: Optional[str] = None,
    n_synthetic_samples: int = 1500,
    random_state: int = 42,
    test_size: float = 0.20,
    val_size: float = 0.15,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, str]:
    """Load or generate dataset and perform stratified train/val/test splits."""
    validator = DatasetValidator()
    provenance = "synthetic_development_dataset"

    if csv_path:
        try:
            raw_df = pd.read_csv(csv_path)
            report = validator.validate_dataset(raw_df, is_training=True, provenance=f"file:{csv_path}")
            if report.is_valid:
                df = raw_df
                provenance = f"historical_file:{csv_path}"
            else:
                # Log error and fallback to synthetic
                print(f"Warning: Historical dataset at {csv_path} is invalid: {report.validation_errors}. Falling back to synthetic.")
                df = generate_synthetic_lead_dataset(n_samples=n_synthetic_samples, random_seed=random_state)
        except Exception as e:
            print(f"Warning: Could not read {csv_path} ({e}). Falling back to synthetic dataset.")
            df = generate_synthetic_lead_dataset(n_samples=n_synthetic_samples, random_seed=random_state)
    else:
        df = generate_synthetic_lead_dataset(n_samples=n_synthetic_samples, random_seed=random_state)

    # Compute non-leaking engineered features
    df = compute_engineered_features(df)

    # Stratified Train / Test split
    train_val_df, test_df = train_test_split(
        df,
        test_size=test_size,
        random_state=random_state,
        stratify=df[TARGET_COLUMN],
    )

    # Further split train_val into train and validation
    rel_val_size = val_size / (1.0 - test_size)
    train_df, val_df = train_test_split(
        train_val_df,
        test_size=rel_val_size,
        random_state=random_state,
        stratify=train_val_df[TARGET_COLUMN],
    )

    return train_df.reset_index(drop=True), val_df.reset_index(drop=True), test_df.reset_index(drop=True), provenance
