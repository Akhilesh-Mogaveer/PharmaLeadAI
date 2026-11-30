"""Representative domain model for PharmaLeadAI Member 4."""

from typing import Any, Dict, List


class Representative:
    """Represents a pharmaceutical sales representative with capacity and expertise."""

    def __init__(
        self,
        representative_id: str,
        name: str,
        territory: str,
        product_specialization: List[str],
        customer_segment_expertise: List[str],
        active_workload: int,
        maximum_capacity: int,
        availability: bool,
        previous_customer_relationships: List[str],
        performance_history: Dict[str, Any],
    ) -> None:
        if not isinstance(representative_id, str) or not representative_id.strip():
            raise ValueError("Representative ID must be a non-empty string")
        if not isinstance(name, str) or not name.strip():
            raise ValueError("Representative name must be a non-empty string")
        if not isinstance(territory, str) or not territory.strip():
            raise ValueError("Territory must be a non-empty string")
        if not isinstance(availability, bool):
            raise ValueError("Availability must be a boolean")
        if not isinstance(active_workload, int) or isinstance(active_workload, bool):
            raise ValueError("Workload must be an integer")
        if not isinstance(maximum_capacity, int) or isinstance(maximum_capacity, bool):
            raise ValueError("Maximum capacity must be an integer")

        if active_workload < 0:
            raise ValueError("Workload cannot be negative")

        if maximum_capacity <= 0:
            raise ValueError("Maximum capacity must be positive")

        if active_workload > maximum_capacity:
            raise ValueError("Workload cannot exceed maximum capacity")

        self.representative_id = representative_id.strip()
        self.name = name.strip()
        self.territory = territory.strip()
        self.product_specialization = list(product_specialization or [])
        self.customer_segment_expertise = list(customer_segment_expertise or [])
        self.active_workload = active_workload
        self.maximum_capacity = maximum_capacity
        self.availability = availability
        self.previous_customer_relationships = list(previous_customer_relationships or [])
        self.performance_history = dict(performance_history or {})

    # Check whether representative has capacity
    def has_capacity(self) -> bool:
        return self.active_workload < self.maximum_capacity

    # Calculate remaining capacity
    def get_remaining_capacity(self) -> int:
        return self.maximum_capacity - self.active_workload

    # Calculate capacity utilization percentage
    def get_capacity_utilization(self) -> float:
        return (self.active_workload / self.maximum_capacity) * 100

    # Check availability for assignment
    def is_available_for_assignment(self) -> bool:
        return self.availability and self.has_capacity()

    def update(self, **kwargs: Any) -> None:
        """Validate and apply updates to representative attributes."""
        allowed = {
            "name",
            "territory",
            "product_specialization",
            "customer_segment_expertise",
            "active_workload",
            "maximum_capacity",
            "availability",
            "previous_customer_relationships",
            "performance_history",
        }
        unknown = set(kwargs.keys()) - allowed
        if unknown:
            raise ValueError(f"Unsupported representative fields: {', '.join(sorted(unknown))}")

        candidate = {
            "representative_id": self.representative_id,
            "name": kwargs.get("name", self.name),
            "territory": kwargs.get("territory", self.territory),
            "product_specialization": kwargs.get(
                "product_specialization", self.product_specialization
            ),
            "customer_segment_expertise": kwargs.get(
                "customer_segment_expertise", self.customer_segment_expertise
            ),
            "active_workload": kwargs.get("active_workload", self.active_workload),
            "maximum_capacity": kwargs.get("maximum_capacity", self.maximum_capacity),
            "availability": kwargs.get("availability", self.availability),
            "previous_customer_relationships": kwargs.get(
                "previous_customer_relationships", self.previous_customer_relationships
            ),
            "performance_history": kwargs.get(
                "performance_history", self.performance_history
            ),
        }
        validated = Representative(**candidate)
        for field in allowed:
            setattr(self, field, getattr(validated, field))

    def to_dict(self) -> Dict[str, Any]:
        """Serialize representative attributes to a dictionary."""
        return {
            "representative_id": self.representative_id,
            "name": self.name,
            "territory": self.territory,
            "product_specialization": list(self.product_specialization),
            "customer_segment_expertise": list(self.customer_segment_expertise),
            "active_workload": self.active_workload,
            "maximum_capacity": self.maximum_capacity,
            "remaining_capacity": self.get_remaining_capacity(),
            "utilization_pct": round(self.get_capacity_utilization(), 2),
            "availability": self.availability,
            "is_available_for_assignment": self.is_available_for_assignment(),
            "previous_customer_relationships": list(self.previous_customer_relationships),
            "performance_history": dict(self.performance_history),
        }
