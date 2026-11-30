"""Lead repository and lifecycle manager for PharmaLeadAI."""

from typing import Any, Dict, List, Optional

from .lead import Lead


class LeadManager:
    """Manages leads with duplicate ID prevention, validation, and status tracking."""

    def __init__(self) -> None:
        self._leads: Dict[str, Lead] = {}

    def add_lead(self, lead: Lead) -> Lead:
        """Add a validated Lead while preventing duplicate lead IDs."""
        if not isinstance(lead, Lead):
            raise TypeError("lead must be an instance of Lead.")
        if lead.lead_id in self._leads:
            raise ValueError(f"Duplicate lead ID '{lead.lead_id}' already exists.")
        self._leads[lead.lead_id] = lead
        return lead

    def get_lead(self, lead_id: str) -> Optional[Lead]:
        """Retrieve a lead by ID, or None if it does not exist."""
        if not isinstance(lead_id, str) or not lead_id.strip():
            raise ValueError("lead_id must be a non-empty string.")
        return self._leads.get(lead_id.strip())

    def update_lead(self, lead_id: str, **updates: Any) -> Lead:
        """Update an existing lead's attributes after input validation."""
        lead = self.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        lead.update(**updates)
        return lead

    def remove_lead(self, lead_id: str) -> Lead:
        """Remove and return a lead by ID."""
        lead = self.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        return self._leads.pop(lead.lead_id)

    def list_leads(
        self,
        territory: Optional[str] = None,
        product: Optional[str] = None,
        priority: Optional[str] = None,
        assignment_status: Optional[str] = None,
        assigned_rep_id: Optional[str] = None,
    ) -> List[Lead]:
        """Return leads optionally filtered by territory, product, priority, or status."""
        results = list(self._leads.values())
        if territory is not None:
            results = [lead for lead in results if lead.territory.lower() == territory.strip().lower()]
        if product is not None:
            results = [lead for lead in results if lead.product.lower() == product.strip().lower()]
        if priority is not None:
            results = [lead for lead in results if lead.priority.lower() == priority.strip().lower()]
        if assignment_status is not None:
            results = [
                lead
                for lead in results
                if lead.assignment_status.lower() == assignment_status.strip().lower()
            ]
        if assigned_rep_id is not None:
            results = [lead for lead in results if lead.assigned_rep_id == assigned_rep_id.strip()]
        return results

    def get_all_leads(self) -> List[Lead]:
        """Return all stored leads in insertion order."""
        return list(self._leads.values())

    def get_unassigned_leads(self) -> List[Lead]:
        """Return leads that are not yet assigned to a representative."""
        return [lead for lead in self._leads.values() if not lead.is_assigned()]

    def get_assigned_leads(self) -> List[Lead]:
        """Return leads that currently have an assigned representative."""
        return [lead for lead in self._leads.values() if lead.is_assigned()]

    def get_leads_by_representative(self, representative_id: str) -> List[Lead]:
        """Return all leads currently assigned to a specific representative."""
        if not isinstance(representative_id, str) or not representative_id.strip():
            raise ValueError("representative_id must be a non-empty string.")
        rep_id = representative_id.strip()
        return [lead for lead in self._leads.values() if lead.assigned_rep_id == rep_id]

    def assign_lead(
        self, lead_id: str, representative_id: str, allow_reassign: bool = False
    ) -> Lead:
        """Mark a lead as assigned to a representative, preventing duplicate assignment by default."""
        lead = self.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        if lead.is_assigned() and not allow_reassign:
            raise ValueError(
                f"Lead '{lead_id}' is already assigned to representative '{lead.assigned_rep_id}'."
            )
        lead.assign_to(representative_id)
        return lead

    def unassign_lead(self, lead_id: str) -> Lead:
        """Reset a lead's assignment status back to Unassigned."""
        lead = self.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        lead.unassign()
        return lead

    def get_status_summary(self) -> Dict[str, Any]:
        """Return counts of total, assigned, unassigned, and status-grouped leads."""
        leads = self.get_all_leads()
        by_status: Dict[str, int] = {}
        for lead in leads:
            by_status[lead.assignment_status] = by_status.get(lead.assignment_status, 0) + 1

        return {
            "total": len(leads),
            "assigned": sum(1 for lead in leads if lead.is_assigned()),
            "unassigned": sum(1 for lead in leads if not lead.is_assigned()),
            "by_status": by_status,
        }
