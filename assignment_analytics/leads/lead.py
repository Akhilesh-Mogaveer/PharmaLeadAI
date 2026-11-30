"""Lead domain model for PharmaLeadAI Member 4 module."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional

VALID_PRIORITIES = {"High", "Medium", "Low", "Hot", "Warm", "Cold"}
VALID_ASSIGNMENT_STATUSES = {
    "Unassigned",
    "Assigned",
    "Converted",
    "Lost",
    "Escalated",
}
VALID_OUTCOMES = {"Won", "Lost", "Converted", "Disqualified"}


def _require_non_empty_str(value: Any, field_name: str) -> str:
    """Validate that a value is a non-empty string and return it stripped."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field_name} must be a non-empty string.")
    return value.strip()


def _normalize_choice(value: Any, allowed: set, field_name: str) -> str:
    """Validate and normalize a string choice against an allowed set."""
    raw = _require_non_empty_str(value, field_name)
    lookup = {item.lower(): item for item in allowed}
    normalized = lookup.get(raw.lower())
    if normalized is None:
        valid_list = ", ".join(sorted(allowed))
        raise ValueError(f"Invalid {field_name} '{value}'. Allowed values: {valid_list}.")
    return normalized


class Lead:
    """Represents a B2B pharmaceutical or healthcare lead eligible for assignment."""

    def __init__(
        self,
        lead_id: str,
        customer_name: str,
        territory: str,
        product: str,
        customer_type: str,
        priority: str,
        customer_id: Optional[str] = None,
        lead_source: Optional[str] = None,
        city: Optional[str] = None,
        contact_name: Optional[str] = None,
        contact_email: Optional[str] = None,
        assigned_rep_id: Optional[str] = None,
        assignment_status: str = "Unassigned",
        outcome: Optional[str] = None,
        estimated_value: float = 0.0,
        qualification_score: Optional[float] = None,
        notes: str = "",
        created_at: Optional[str] = None,
    ) -> None:
        self.lead_id = _require_non_empty_str(lead_id, "lead_id")
        self.customer_name = _require_non_empty_str(customer_name, "customer_name")
        self.territory = _require_non_empty_str(territory, "territory")
        self.product = _require_non_empty_str(product, "product")
        self.customer_type = _require_non_empty_str(customer_type, "customer_type")
        self.priority = _normalize_choice(priority, VALID_PRIORITIES, "priority")

        self.customer_id: Optional[str] = (
            _require_non_empty_str(customer_id, "customer_id")
            if customer_id is not None
            else None
        )
        self.lead_source: Optional[str] = (
            _require_non_empty_str(lead_source, "lead_source")
            if lead_source is not None
            else None
        )
        self.city: Optional[str] = (
            _require_non_empty_str(city, "city") if city is not None else None
        )
        self.contact_name: Optional[str] = (
            _require_non_empty_str(contact_name, "contact_name")
            if contact_name is not None
            else None
        )
        self.contact_email: Optional[str] = (
            _require_non_empty_str(contact_email, "contact_email")
            if contact_email is not None
            else None
        )

        if assigned_rep_id is not None:
            self.assigned_rep_id: Optional[str] = _require_non_empty_str(
                assigned_rep_id, "assigned_rep_id"
            )
            if assignment_status == "Unassigned":
                assignment_status = "Assigned"
        else:
            self.assigned_rep_id = None

        self.assignment_status = _normalize_choice(
            assignment_status, VALID_ASSIGNMENT_STATUSES, "assignment_status"
        )

        if self.assigned_rep_id is None and self.assignment_status == "Assigned":
            raise ValueError("assignment_status cannot be 'Assigned' without assigned_rep_id.")

        if outcome is not None:
            self.outcome: Optional[str] = _normalize_choice(outcome, VALID_OUTCOMES, "outcome")
        else:
            self.outcome = None

        if not isinstance(estimated_value, (int, float)) or isinstance(estimated_value, bool):
            raise ValueError("estimated_value must be a number.")
        if estimated_value < 0:
            raise ValueError("estimated_value cannot be negative.")
        self.estimated_value = float(estimated_value)

        if qualification_score is not None:
            if not isinstance(qualification_score, (int, float)) or isinstance(
                qualification_score, bool
            ):
                raise ValueError("qualification_score must be a number.")
            if not 0 <= qualification_score <= 100:
                raise ValueError("qualification_score must be between 0 and 100.")
            self.qualification_score: Optional[float] = float(qualification_score)
        else:
            self.qualification_score = None

        if not isinstance(notes, str):
            raise ValueError("notes must be a string.")
        self.notes = notes

        self.created_at = created_at or datetime.now(timezone.utc).isoformat()

    def display_lead(self) -> None:
        """Print a human-readable summary of the lead."""
        print("Lead ID:", self.lead_id)
        print("Customer:", self.customer_name)
        print("Territory:", self.territory)
        print("Product:", self.product)
        print("Customer Type:", self.customer_type)
        print("Priority:", self.priority)
        if self.lead_source:
            print("Lead Source:", self.lead_source)
        print("Assignment Status:", self.assignment_status)
        if self.assigned_rep_id:
            print("Assigned Representative:", self.assigned_rep_id)

    def is_assigned(self) -> bool:
        """Return True if the lead currently has an assigned representative."""
        return self.assigned_rep_id is not None

    def assign_to(self, representative_id: str) -> None:
        """Assign this lead to a representative and update assignment status."""
        rep_id = _require_non_empty_str(representative_id, "representative_id")
        self.assigned_rep_id = rep_id
        if self.assignment_status in {"Unassigned", "Escalated"}:
            self.assignment_status = "Assigned"

    def unassign(self) -> None:
        """Clear representative assignment and reset status to Unassigned."""
        self.assigned_rep_id = None
        self.assignment_status = "Unassigned"

    def update(self, **kwargs: Any) -> None:
        """Validate and apply updates to mutable lead attributes."""
        allowed_fields = {
            "customer_name",
            "territory",
            "product",
            "customer_type",
            "priority",
            "customer_id",
            "lead_source",
            "city",
            "contact_name",
            "contact_email",
            "assigned_rep_id",
            "assignment_status",
            "outcome",
            "estimated_value",
            "qualification_score",
            "notes",
        }
        unknown = set(kwargs.keys()) - allowed_fields
        if unknown:
            raise ValueError(f"Unsupported lead fields: {', '.join(sorted(unknown))}")

        candidate = {
            "lead_id": self.lead_id,
            "customer_name": kwargs.get("customer_name", self.customer_name),
            "territory": kwargs.get("territory", self.territory),
            "product": kwargs.get("product", self.product),
            "customer_type": kwargs.get("customer_type", self.customer_type),
            "priority": kwargs.get("priority", self.priority),
            "customer_id": kwargs.get("customer_id", self.customer_id),
            "lead_source": kwargs.get("lead_source", self.lead_source),
            "city": kwargs.get("city", self.city),
            "contact_name": kwargs.get("contact_name", self.contact_name),
            "contact_email": kwargs.get("contact_email", self.contact_email),
            "assigned_rep_id": kwargs.get("assigned_rep_id", self.assigned_rep_id),
            "assignment_status": kwargs.get("assignment_status", self.assignment_status),
            "outcome": kwargs.get("outcome", self.outcome),
            "estimated_value": kwargs.get("estimated_value", self.estimated_value),
            "qualification_score": kwargs.get("qualification_score", self.qualification_score),
            "notes": kwargs.get("notes", self.notes),
            "created_at": self.created_at,
        }
        if (
            "assigned_rep_id" in kwargs
            and kwargs["assigned_rep_id"] is None
            and "assignment_status" not in kwargs
        ):
            candidate["assignment_status"] = "Unassigned"

        validated = Lead(**candidate)
        for field in allowed_fields:
            setattr(self, field, getattr(validated, field))

    def to_dict(self) -> Dict[str, Any]:
        """Serialize the lead to a JSON-friendly dictionary."""
        return {
            "lead_id": self.lead_id,
            "customer_id": self.customer_id,
            "customer_name": self.customer_name,
            "territory": self.territory,
            "product": self.product,
            "customer_type": self.customer_type,
            "priority": self.priority,
            "lead_source": self.lead_source,
            "city": self.city,
            "contact_name": self.contact_name,
            "contact_email": self.contact_email,
            "assigned_rep_id": self.assigned_rep_id,
            "assignment_status": self.assignment_status,
            "outcome": self.outcome,
            "estimated_value": self.estimated_value,
            "qualification_score": self.qualification_score,
            "notes": self.notes,
            "created_at": self.created_at,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Lead":
        """Create a Lead instance from a dictionary."""
        if not isinstance(data, dict):
            raise TypeError("data must be a dictionary.")
        return cls(
            lead_id=data["lead_id"],
            customer_name=data["customer_name"],
            territory=data["territory"],
            product=data["product"],
            customer_type=data["customer_type"],
            priority=data["priority"],
            customer_id=data.get("customer_id"),
            lead_source=data.get("lead_source"),
            city=data.get("city"),
            contact_name=data.get("contact_name"),
            contact_email=data.get("contact_email"),
            assigned_rep_id=data.get("assigned_rep_id"),
            assignment_status=data.get("assignment_status", "Unassigned"),
            outcome=data.get("outcome"),
            estimated_value=data.get("estimated_value", 0.0),
            qualification_score=data.get("qualification_score"),
            notes=data.get("notes", ""),
            created_at=data.get("created_at"),
        )
