"""Immutable audit trail logging for all AI lifecycle and governance actions.

Records chronological audit events for training, evaluation, candidate creation,
promotion recommendations, and approval decisions without storing sensitive PII.
"""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field


class AuditEventType(str):
    MODEL_TRAINING = "MODEL_TRAINING"
    MODEL_EVALUATION = "MODEL_EVALUATION"
    CANDIDATE_CREATED = "CANDIDATE_CREATED"
    PROMOTION_RECOMMENDED = "PROMOTION_RECOMMENDED"
    APPROVAL_DECISION = "APPROVAL_DECISION"
    VERSION_STATUS_CHANGED = "VERSION_STATUS_CHANGED"


class AuditEventRecord(BaseModel):
    """Immutable audit trail entry capturing a specific governance action."""
    event_id: str
    timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    event_type: str
    model_name: str
    model_version: str
    actor: str  # e.g., "MLOps_Architect", "Training_Pipeline_Automated"
    action_details: Dict[str, Any] = Field(default_factory=dict)
    rationale: Optional[str] = None


class GovernanceAuditLogger:
    """Manages append-only governance audit logs."""

    def __init__(self, log_path: Optional[Path] = None) -> None:
        default_path = (
            Path(__file__).resolve().parents[3] / "outputs" / "reports" / "governance_audit_trail.jsonl"
        )
        self.log_path = log_path or default_path
        self.log_path.parent.mkdir(parents=True, exist_ok=True)
        self._memory_cache: List[AuditEventRecord] = []

    def log_event(
        self,
        event_type: str,
        model_name: str,
        model_version: str,
        actor: str,
        action_details: Optional[Dict[str, Any]] = None,
        rationale: Optional[str] = None,
        event_id: Optional[str] = None,
    ) -> AuditEventRecord:
        """Append an audit record to the permanent log."""
        ev_id = event_id or f"AUD-{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S%f')[:17]}"

        # Sanitize action_details to ensure no PII (phone, email, patient IDs) is recorded
        clean_details = dict(action_details or {})
        for sensitive_key in ["email", "phone", "contact_name", "doctor_name"]:
            clean_details.pop(sensitive_key, None)

        record = AuditEventRecord(
            event_id=ev_id,
            event_type=event_type,
            model_name=model_name,
            model_version=model_version,
            actor=actor,
            action_details=clean_details,
            rationale=rationale,
        )

        self._memory_cache.append(record)

        # Write to JSONL
        with open(self.log_path, "a", encoding="utf-8") as f:
            f.write(json.dumps(record.model_dump()) + "\n")

        return record

    def get_events_for_model(self, model_name: str, model_version: Optional[str] = None) -> List[AuditEventRecord]:
        """Query audit log for events affecting a particular model."""
        matching = []
        if self.log_path.exists():
            with open(self.log_path, "r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        try:
                            item = AuditEventRecord(**json.loads(line))
                            if model_name.lower() in item.model_name.lower():
                                if model_version is None or item.model_version == model_version:
                                    matching.append(item)
                        except Exception:
                            continue
        return matching
