"""Representative repository and lifecycle manager for PharmaLeadAI Member 4."""

from typing import Any, List, Optional


class RepresentativeManager:
    """Manages sales representatives, uniqueness, updates, and availability lookup."""

    def __init__(self) -> None:
        self.representatives: List[Any] = []

    def add_representative(self, representative: Any, raise_on_duplicate: bool = False) -> bool:
        """Add a representative while preventing duplicate representative IDs."""
        for rep in self.representatives:
            if rep.representative_id == representative.representative_id:
                if raise_on_duplicate:
                    raise ValueError(
                        f"Representative ID '{representative.representative_id}' already exists!"
                    )
                print("Representative ID already exists!")
                return False

        self.representatives.append(representative)
        print("Representative added successfully!")
        return True

    def get_representative(self, representative_id: str) -> Optional[Any]:
        """Find representative by ID, returning None if absent."""
        for rep in self.representatives:
            if rep.representative_id == representative_id:
                return rep

        return None

    def update_representative(self, representative_id: str, **updates: Any) -> Any:
        """Update an existing representative's fields after validation."""
        rep = self.get_representative(representative_id)
        if rep is None:
            raise KeyError(f"Representative '{representative_id}' not found.")
        rep.update(**updates)
        return rep

    def get_all_representatives(self) -> List[Any]:
        """Return all registered representatives."""
        return self.representatives

    def get_available_representatives(self) -> List[Any]:
        """Return representatives who are available and have spare capacity."""
        available = []

        for rep in self.representatives:
            if rep.is_available_for_assignment():
                available.append(rep)

        return available
