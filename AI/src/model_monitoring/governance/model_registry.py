"""Centralized model catalog, metadata registry, and version lifecycle management.

Tracks registered models, artifacts, dataset provenance, approval statuses,
and evaluation history in compliance with enterprise MLOps governance standards.
"""

from __future__ import annotations
import json
import datetime
import enum
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field


class ApprovalStatus(str, enum.Enum):
    """Lifecycle deployment status of a registered model."""
    APPROVED = "APPROVED"          # Active in production
    CANDIDATE = "CANDIDATE"        # Trained, undergoing evaluation
    DEPRECATED = "DEPRECATED"      # Superseded by newer version
    ARCHIVED = "ARCHIVED"          # Retired, kept for audit provenance


class ModelRegistryEntry(BaseModel):
    """Comprehensive governance metadata for a registered predictive model."""
    model_name: str
    model_version: str
    algorithm_name: str
    training_dataset_id: str
    dataset_provenance: str
    training_timestamp: str
    feature_list: List[str]
    target_definition: str
    evaluation_metrics: Dict[str, Any]
    artifact_path: str
    approval_status: ApprovalStatus = ApprovalStatus.CANDIDATE
    approved_by: Optional[str] = None
    approval_timestamp: Optional[str] = None
    known_limitations: List[str] = Field(default_factory=list)
    tags: Dict[str, str] = Field(default_factory=dict)


class ModelRegistry:
    """Manages the catalog and lifecycle states of all PharmaLead AI models."""

    def __init__(self, registry_dir: Optional[Path] = None) -> None:
        self.registry_dir = registry_dir or (Path(__file__).resolve().parents[3] / "outputs" / "model_registry")
        self.registry_dir.mkdir(parents=True, exist_ok=True)
        self._entries: Dict[str, ModelRegistryEntry] = {}
        self._load_registry()

    def _get_entry_key(self, model_name: str, model_version: str) -> str:
        return f"{model_name}:{model_version}"

    def register_model(self, entry: ModelRegistryEntry) -> None:
        """Register a new or candidate model into the catalog."""
        key = self._get_entry_key(entry.model_name, entry.model_version)
        self._entries[key] = entry
        self._save_entry(entry)

    def get_model(self, model_name: str, model_version: str) -> Optional[ModelRegistryEntry]:
        """Fetch model metadata by name and semantic version."""
        key = self._get_entry_key(model_name, model_version)
        return self._entries.get(key)

    def get_approved_champion(self, model_name: str = "conversion_model") -> Optional[ModelRegistryEntry]:
        """Retrieve the currently approved champion model for a specific task."""
        candidates = [
            e for e in self._entries.values()
            if model_name.lower() in e.model_name.lower() and e.approval_status == ApprovalStatus.APPROVED
        ]
        if not candidates:
            return None
        # Return most recently approved
        return sorted(candidates, key=lambda x: x.approval_timestamp or "", reverse=True)[0]

    def list_models(self, model_name: Optional[str] = None) -> List[ModelRegistryEntry]:
        """List all registered models, optionally filtered by name."""
        if model_name:
            return [e for e in self._entries.values() if model_name.lower() in e.model_name.lower()]
        return list(self._entries.values())

    def update_approval_status(
        self,
        model_name: str,
        model_version: str,
        new_status: ApprovalStatus,
        approver: str,
        comment: Optional[str] = None,
    ) -> Optional[ModelRegistryEntry]:
        """Promote, approve, or deprecate a model version."""
        entry = self.get_model(model_name, model_version)
        if not entry:
            return None

        # If approving a new champion, deprecate prior approved models
        if new_status == ApprovalStatus.APPROVED:
            for other_key, other_entry in self._entries.items():
                if other_entry.model_name == model_name and other_entry.approval_status == ApprovalStatus.APPROVED:
                    other_entry.approval_status = ApprovalStatus.DEPRECATED
                    self._save_entry(other_entry)

        entry.approval_status = new_status
        entry.approved_by = approver
        entry.approval_timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()
        if comment:
            entry.tags["approval_notes"] = comment

        self._save_entry(entry)
        return entry

    def _save_entry(self, entry: ModelRegistryEntry) -> None:
        """Persist registry entry JSON to disk."""
        filename = f"{entry.model_name}_{entry.model_version}.json"
        path = self.registry_dir / filename
        with open(path, "w", encoding="utf-8") as f:
            json.dump(entry.model_dump(), f, indent=2)

    def _load_registry(self) -> None:
        """Scan disk catalog and hydrate entries cache."""
        for json_file in self.registry_dir.glob("*.json"):
            try:
                with open(json_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    entry = ModelRegistryEntry(**data)
                    key = self._get_entry_key(entry.model_name, entry.model_version)
                    self._entries[key] = entry
            except Exception:
                continue
