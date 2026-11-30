"""Safe model artifact loader with singleton caching.

Loads trained estimators, preprocessing pipelines, and metadata from disk,
caching loaded objects to prevent redundant I/O during inference.
"""

from __future__ import annotations
import os
import json
import joblib
from pathlib import Path
from typing import Dict, Any, Optional, Tuple


DEFAULT_MODEL_DIR = Path(__file__).resolve().parents[3] / "outputs" / "models"


class ModelArtifactLoader:
    """Singleton loader and cache for trained machine learning artifacts."""

    _instance: Optional[ModelArtifactLoader] = None
    _cache: Dict[str, Any] = {}

    def __new__(cls, *args, **kwargs):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._cache = {}
        return cls._instance

    def __init__(self, model_dir: Optional[Path] = None) -> None:
        self.model_dir = Path(model_dir) if model_dir else DEFAULT_MODEL_DIR

    def load_conversion_artifacts(
        self,
        force_reload: bool = False,
    ) -> Tuple[Any, Any, Dict[str, Any]]:
        """Load conversion estimator, preprocessor, and metadata."""
        if not force_reload and "conversion_model" in self._cache and "preprocessor" in self._cache:
            return self._cache["conversion_model"], self._cache["preprocessor"], self._cache.get("metadata", {})

        model_path = self.model_dir / "conversion_model.joblib"
        prep_path = self.model_dir / "preprocessor.joblib"
        meta_path = self.model_dir / "model_metadata.json"

        if not model_path.exists() or not prep_path.exists():
            raise FileNotFoundError(
                f"Model artifacts not found in {self.model_dir}. Please run the training pipeline first: 'python AI/src/predictive_ml/training/train.py'."
            )

        model = joblib.load(model_path)
        preprocessor = joblib.load(prep_path)

        metadata: Dict[str, Any] = {}
        if meta_path.exists():
            with open(meta_path, "r", encoding="utf-8") as f:
                metadata = json.load(f)

        self._cache["conversion_model"] = model
        self._cache["preprocessor"] = preprocessor
        self._cache["metadata"] = metadata

        return model, preprocessor, metadata

    def load_followup_artifacts(
        self,
        force_reload: bool = False,
    ) -> Tuple[Any, Any, Dict[str, Any]]:
        """Load follow-up outcome estimator, preprocessor, and metadata."""
        if not force_reload and "followup_model" in self._cache and "preprocessor" in self._cache:
            return self._cache["followup_model"], self._cache["preprocessor"], self._cache.get("metadata", {})

        followup_path = self.model_dir / "followup_model.joblib"
        prep_path = self.model_dir / "preprocessor.joblib"
        meta_path = self.model_dir / "model_metadata.json"

        if not followup_path.exists() or not prep_path.exists():
            raise FileNotFoundError(
                f"Followup model artifacts not found in {self.model_dir}."
            )

        model = joblib.load(followup_path)
        preprocessor = joblib.load(prep_path)

        metadata: Dict[str, Any] = {}
        if meta_path.exists():
            with open(meta_path, "r", encoding="utf-8") as f:
                metadata = json.load(f)

        self._cache["followup_model"] = model
        self._cache["preprocessor"] = preprocessor

        return model, preprocessor, metadata

    def is_model_available(self) -> bool:
        """Check if serialized model artifacts exist on disk."""
        model_path = self.model_dir / "conversion_model.joblib"
        prep_path = self.model_dir / "preprocessor.joblib"
        return model_path.exists() and prep_path.exists()

    def clear_cache(self) -> None:
        """Reset internal artifact cache."""
        self._cache.clear()
