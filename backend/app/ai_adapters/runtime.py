"""Safe AI Runtime, Model Artifact Validation, Timeout Guard, and Fallback Telemetry.

Centralizes access to AI Phases 1-9 without duplicating AI logic inside the FastAPI backend.
Handles path resolution, artifact validation, singleton service caching, bounded execution
timeouts, and explicit fallback marking so downstream consumers always know whether an output
came from the live AI subsystem or a deterministic fallback.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from datetime import datetime, timezone
import hashlib
import json
import logging
from pathlib import Path
import sys
import threading
import time
from typing import Any, Callable, Dict, Optional, TypeVar

logger = logging.getLogger("pharmalead.ai_adapters.runtime")

T = TypeVar("T")

REPO_ROOT = Path(__file__).resolve().parents[3]
AI_ROOT = REPO_ROOT / "AI"
AI_MODEL_DIR = AI_ROOT / "outputs" / "models"
AI_REGISTRY_DIR = AI_ROOT / "outputs" / "model_registry"
AI_MONITORING_DIR = AI_ROOT / "outputs" / "monitoring"


def ensure_ai_sys_path() -> Path:
    """Ensure repository root is on sys.path so `AI.src.*` imports cleanly."""
    root_str = str(REPO_ROOT)
    if root_str not in sys.path:
        sys.path.insert(0, root_str)
    return REPO_ROOT


def utc_iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ArtifactValidationResult:
    """Structured result describing disk validation of serialized AI model artifacts."""

    def __init__(
        self,
        valid: bool,
        model_dir: Path,
        artifacts: Dict[str, Dict[str, Any]],
        model_version: str = "untrained",
        errors: Optional[list[str]] = None,
    ) -> None:
        self.valid = valid
        self.model_dir = model_dir
        self.artifacts = artifacts
        self.model_version = model_version
        self.errors = errors or []

    def to_dict(self) -> Dict[str, Any]:
        return {
            "valid": self.valid,
            "model_dir": str(self.model_dir),
            "model_version": self.model_version,
            "artifacts": self.artifacts,
            "errors": self.errors,
            "validated_at": utc_iso_now(),
        }


class AIModelRuntime:
    """Thread-safe singleton managing AI service initialization, artifact checks, and timeouts."""

    _instance: Optional["AIModelRuntime"] = None
    _lock = threading.Lock()

    def __new__(cls) -> "AIModelRuntime":
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance

    def __init__(self) -> None:
        if getattr(self, "_initialized", False):
            return
        ensure_ai_sys_path()
        self._services: Dict[str, Any] = {}
        self._service_lock = threading.Lock()
        self._executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="pharmalead-ai")
        self._last_artifact_validation: Optional[ArtifactValidationResult] = None
        self._initialized = True

    def validate_ml_artifacts(self, model_dir: Optional[Path] = None, force: bool = False) -> ArtifactValidationResult:
        """Validate serialized Phase 6/7 ML artifacts and metadata on disk."""
        if self._last_artifact_validation is not None and not force and model_dir is None:
            return self._last_artifact_validation

        target_dir = Path(model_dir) if model_dir else AI_MODEL_DIR
        required_files = [
            "conversion_model.joblib",
            "preprocessor.joblib",
            "model_metadata.json",
        ]
        optional_files = ["followup_model.joblib"]
        artifact_info: Dict[str, Dict[str, Any]] = {}
        errors: list[str] = []
        model_version = "unknown"

        for fname in required_files + optional_files:
            fpath = target_dir / fname
            is_req = fname in required_files
            if not fpath.exists():
                artifact_info[fname] = {"exists": False, "required": is_req, "size_bytes": 0}
                if is_req:
                    errors.append(f"Missing required artifact: {fpath}")
                continue
            size = fpath.stat().st_size
            if size == 0:
                artifact_info[fname] = {"exists": True, "required": is_req, "size_bytes": 0, "valid": False}
                if is_req:
                    errors.append(f"Empty required artifact: {fpath}")
                continue
            digest = hashlib.sha256(fpath.read_bytes()).hexdigest()[:16]
            artifact_info[fname] = {
                "exists": True,
                "required": is_req,
                "size_bytes": size,
                "sha256_prefix": digest,
                "valid": True,
            }

        meta_path = target_dir / "model_metadata.json"
        if meta_path.exists() and meta_path.stat().st_size > 0:
            try:
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
                model_version = str(meta.get("model_version", "v1.0.0"))
                artifact_info["model_metadata.json"]["selected_algorithm"] = meta.get("selected_algorithm")
                artifact_info["model_metadata.json"]["model_version"] = model_version
            except Exception as exc:
                errors.append(f"Corrupt model_metadata.json: {exc}")

        result = ArtifactValidationResult(
            valid=len(errors) == 0,
            model_dir=target_dir,
            artifacts=artifact_info,
            model_version=model_version,
            errors=errors,
        )
        if model_dir is None:
            self._last_artifact_validation = result
        return result

    def get_or_create_service(self, key: str, factory: Callable[[], Any]) -> Any:
        """Thread-safe lazy singleton service initializer."""
        if key in self._services:
            return self._services[key]
        with self._service_lock:
            if key not in self._services:
                ensure_ai_sys_path()
                self._services[key] = factory()
            return self._services[key]

    def run_with_timeout(
        self,
        operation_name: str,
        fn: Callable[[], T],
        timeout_seconds: float = 12.0,
    ) -> tuple[Optional[T], Optional[str], float]:
        """
        Execute an AI call under a strict timeout boundary.
        Returns (result, error_message, elapsed_ms).
        """
        ensure_ai_sys_path()
        started = time.perf_counter()
        future = self._executor.submit(fn)
        try:
            result = future.result(timeout=timeout_seconds)
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            return result, None, elapsed_ms
        except FuturesTimeoutError:
            future.cancel()
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            msg = f"AI service '{operation_name}' timed out after {timeout_seconds}s"
            logger.warning(msg)
            return None, msg, elapsed_ms
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            msg = f"AI service '{operation_name}' failed: {type(exc).__name__}: {exc}"
            logger.exception(msg)
            return None, msg, elapsed_ms

    def get_readiness_report(self) -> Dict[str, Any]:
        """Inspect AI subsystem importability and serialized artifact health."""
        ensure_ai_sys_path()
        artifact_check = self.validate_ml_artifacts(force=True)
        modules = {
            "phase1_lead_intelligence": "AI.src.lead_intelligence",
            "phase2_lead_qualification": "AI.src.lead_qualification.service",
            "phase3_lead_verification": "AI.src.lead_verification.verification_service",
            "phase4_document_intelligence": "AI.src.document_intelligence.pipeline",
            "phase5_inquiry_intelligence": "AI.src.inquiry_intelligence.service",
            "phase5_sales_intelligence": "AI.src.sales_intelligence.service",
            "phase6_predictive_ml": "AI.src.predictive_ml.inference.prediction_service",
            "phase7_model_monitoring": "AI.src.model_monitoring",
            "phase8_pharma_risk_intelligence": "AI.src.pharma_risk_intelligence.assessment.risk_assessment_service",
            "phase9_system_validation": "AI.src.system_validation.architecture_audit",
        }
        module_status: Dict[str, Dict[str, Any]] = {}
        for label, mod_path in modules.items():
            try:
                __import__(mod_path)
                module_status[label] = {"available": True, "module": mod_path}
            except Exception as exc:
                module_status[label] = {"available": False, "module": mod_path, "error": str(exc)}

        all_modules_ok = all(item["available"] for item in module_status.values())
        return {
            "status": "ready" if (all_modules_ok and artifact_check.valid) else "degraded",
            "all_modules_importable": all_modules_ok,
            "artifacts": artifact_check.to_dict(),
            "modules": module_status,
            "cached_services": sorted(self._services.keys()),
            "checked_at": utc_iso_now(),
        }


def get_ai_runtime() -> AIModelRuntime:
    return AIModelRuntime()
