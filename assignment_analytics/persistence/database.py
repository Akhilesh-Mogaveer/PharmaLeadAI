"""SQLite persistence layer for PharmaLeadAI assignment and analytics records."""

import json
import os
import sqlite3
from typing import Any, Dict, List, Optional

from ..leads.lead import Lead
from ..representatives.representative import Representative


class DatabaseStore:
    """Lightweight SQLite store backing leads, reps, opportunities, tasks, activities, and logs."""

    def __init__(self, db_path: str = ":memory:") -> None:
        self.db_path = db_path
        if db_path != ":memory:":
            parent = os.path.dirname(os.path.abspath(db_path))
            if parent:
                os.makedirs(parent, exist_ok=True)
        # Keep a persistent connection for ":memory:" and standard path access.
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def close(self) -> None:
        """Close the underlying SQLite connection."""
        if self._conn is not None:
            self._conn.close()
            self._conn = None

    def _init_schema(self) -> None:
        cur = self._conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS representatives (
                representative_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                territory TEXT NOT NULL,
                product_specialization TEXT NOT NULL,
                customer_segment_expertise TEXT NOT NULL,
                active_workload INTEGER NOT NULL,
                maximum_capacity INTEGER NOT NULL,
                availability INTEGER NOT NULL,
                previous_customer_relationships TEXT NOT NULL,
                performance_history TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS leads (
                lead_id TEXT PRIMARY KEY,
                customer_id TEXT,
                customer_name TEXT NOT NULL,
                territory TEXT NOT NULL,
                product TEXT NOT NULL,
                customer_type TEXT NOT NULL,
                priority TEXT NOT NULL,
                lead_source TEXT,
                city TEXT,
                contact_name TEXT,
                contact_email TEXT,
                assigned_rep_id TEXT,
                assignment_status TEXT NOT NULL,
                outcome TEXT,
                estimated_value REAL NOT NULL,
                qualification_score REAL,
                notes TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS opportunities (
                opportunity_id TEXT PRIMARY KEY,
                lead_id TEXT,
                organization_id TEXT,
                organization_name TEXT,
                city TEXT,
                therapeutic_area TEXT,
                product_interest TEXT,
                estimated_value REAL NOT NULL,
                assigned_rep_id TEXT,
                assigned_rep_name TEXT,
                stage TEXT NOT NULL,
                days_in_stage INTEGER NOT NULL,
                last_activity_at TEXT,
                days_since_last_activity INTEGER,
                next_follow_up TEXT,
                engagement_score REAL,
                previous_engagement_score REAL,
                engagement_history TEXT NOT NULL,
                stage_history TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS follow_up_tasks (
                task_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                task_type TEXT NOT NULL,
                lead_id TEXT,
                opportunity_id TEXT,
                organization_name TEXT,
                assigned_rep_id TEXT,
                assigned_rep_name TEXT,
                priority TEXT,
                due_date TEXT NOT NULL,
                status TEXT NOT NULL,
                notes TEXT NOT NULL,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS activity_events (
                event_id TEXT PRIMARY KEY,
                lead_id TEXT,
                opportunity_id TEXT,
                organization_name TEXT,
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                actor TEXT NOT NULL,
                timestamp TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS assignment_logs (
                log_id TEXT PRIMARY KEY,
                lead_id TEXT NOT NULL,
                organization_name TEXT NOT NULL,
                recommended_rep_id TEXT,
                recommended_rep_name TEXT,
                final_rep_id TEXT,
                final_rep_name TEXT NOT NULL,
                action_type TEXT NOT NULL,
                reason TEXT NOT NULL,
                actor TEXT NOT NULL,
                match_score REAL,
                timestamp TEXT NOT NULL
            );
            """
        )
        self._conn.commit()

    # ------------------------------------------------------------------
    # Representatives
    # ------------------------------------------------------------------
    def save_representative(self, rep: Representative) -> None:
        self._conn.execute(
            """
            INSERT INTO representatives (
                representative_id, name, territory, product_specialization,
                customer_segment_expertise, active_workload, maximum_capacity,
                availability, previous_customer_relationships, performance_history
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(representative_id) DO UPDATE SET
                name = excluded.name,
                territory = excluded.territory,
                product_specialization = excluded.product_specialization,
                customer_segment_expertise = excluded.customer_segment_expertise,
                active_workload = excluded.active_workload,
                maximum_capacity = excluded.maximum_capacity,
                availability = excluded.availability,
                previous_customer_relationships = excluded.previous_customer_relationships,
                performance_history = excluded.performance_history
            """,
            (
                rep.representative_id,
                rep.name,
                rep.territory,
                json.dumps(rep.product_specialization),
                json.dumps(rep.customer_segment_expertise),
                rep.active_workload,
                rep.maximum_capacity,
                1 if rep.availability else 0,
                json.dumps(rep.previous_customer_relationships),
                json.dumps(rep.performance_history),
            ),
        )
        self._conn.commit()

    def load_representatives(self) -> List[Representative]:
        rows = self._conn.execute(
            "SELECT * FROM representatives ORDER BY rowid ASC"
        ).fetchall()
        return [
            Representative(
                representative_id=row["representative_id"],
                name=row["name"],
                territory=row["territory"],
                product_specialization=json.loads(row["product_specialization"]),
                customer_segment_expertise=json.loads(row["customer_segment_expertise"]),
                active_workload=int(row["active_workload"]),
                maximum_capacity=int(row["maximum_capacity"]),
                availability=bool(row["availability"]),
                previous_customer_relationships=json.loads(
                    row["previous_customer_relationships"]
                ),
                performance_history=json.loads(row["performance_history"]),
            )
            for row in rows
        ]

    # ------------------------------------------------------------------
    # Leads
    # ------------------------------------------------------------------
    def save_lead(self, lead: Lead) -> None:
        self._conn.execute(
            """
            INSERT INTO leads (
                lead_id, customer_id, customer_name, territory, product,
                customer_type, priority, lead_source, city, contact_name,
                contact_email, assigned_rep_id, assignment_status, outcome,
                estimated_value, qualification_score, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(lead_id) DO UPDATE SET
                customer_id = excluded.customer_id,
                customer_name = excluded.customer_name,
                territory = excluded.territory,
                product = excluded.product,
                customer_type = excluded.customer_type,
                priority = excluded.priority,
                lead_source = excluded.lead_source,
                city = excluded.city,
                contact_name = excluded.contact_name,
                contact_email = excluded.contact_email,
                assigned_rep_id = excluded.assigned_rep_id,
                assignment_status = excluded.assignment_status,
                outcome = excluded.outcome,
                estimated_value = excluded.estimated_value,
                qualification_score = excluded.qualification_score,
                notes = excluded.notes
            """,
            (
                lead.lead_id,
                lead.customer_id,
                lead.customer_name,
                lead.territory,
                lead.product,
                lead.customer_type,
                lead.priority,
                lead.lead_source,
                lead.city,
                lead.contact_name,
                lead.contact_email,
                lead.assigned_rep_id,
                lead.assignment_status,
                lead.outcome,
                lead.estimated_value,
                lead.qualification_score,
                lead.notes,
                lead.created_at,
            ),
        )
        self._conn.commit()

    def load_leads(self) -> List[Lead]:
        rows = self._conn.execute("SELECT * FROM leads ORDER BY rowid ASC").fetchall()
        return [
            Lead(
                lead_id=row["lead_id"],
                customer_id=row["customer_id"],
                customer_name=row["customer_name"],
                territory=row["territory"],
                product=row["product"],
                customer_type=row["customer_type"],
                priority=row["priority"],
                lead_source=row["lead_source"],
                city=row["city"],
                contact_name=row["contact_name"],
                contact_email=row["contact_email"],
                assigned_rep_id=row["assigned_rep_id"],
                assignment_status=row["assignment_status"],
                outcome=row["outcome"],
                estimated_value=float(row["estimated_value"]),
                qualification_score=row["qualification_score"],
                notes=row["notes"],
                created_at=row["created_at"],
            )
            for row in rows
        ]

    # ------------------------------------------------------------------
    # Opportunities
    # ------------------------------------------------------------------
    def save_opportunity(self, opp: Dict[str, Any]) -> None:
        self._conn.execute(
            """
            INSERT INTO opportunities (
                opportunity_id, lead_id, organization_id, organization_name, city,
                therapeutic_area, product_interest, estimated_value, assigned_rep_id,
                assigned_rep_name, stage, days_in_stage, last_activity_at,
                days_since_last_activity, next_follow_up, engagement_score,
                previous_engagement_score, engagement_history, stage_history
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(opportunity_id) DO UPDATE SET
                lead_id = excluded.lead_id,
                organization_id = excluded.organization_id,
                organization_name = excluded.organization_name,
                city = excluded.city,
                therapeutic_area = excluded.therapeutic_area,
                product_interest = excluded.product_interest,
                estimated_value = excluded.estimated_value,
                assigned_rep_id = excluded.assigned_rep_id,
                assigned_rep_name = excluded.assigned_rep_name,
                stage = excluded.stage,
                days_in_stage = excluded.days_in_stage,
                last_activity_at = excluded.last_activity_at,
                days_since_last_activity = excluded.days_since_last_activity,
                next_follow_up = excluded.next_follow_up,
                engagement_score = excluded.engagement_score,
                previous_engagement_score = excluded.previous_engagement_score,
                engagement_history = excluded.engagement_history,
                stage_history = excluded.stage_history
            """,
            (
                opp["opportunity_id"],
                opp.get("lead_id"),
                opp.get("organization_id"),
                opp.get("organization_name"),
                opp.get("city"),
                opp.get("therapeutic_area"),
                opp.get("product_interest"),
                float(opp.get("estimated_value", 0.0)),
                opp.get("assigned_rep_id"),
                opp.get("assigned_rep_name"),
                opp["stage"],
                int(opp.get("days_in_stage", 0)),
                opp.get("last_activity_at"),
                opp.get("days_since_last_activity"),
                opp.get("next_follow_up"),
                opp.get("engagement_score"),
                opp.get("previous_engagement_score"),
                json.dumps(opp.get("engagement_history") or []),
                json.dumps(opp.get("history") or []),
            ),
        )
        self._conn.commit()

    def load_opportunities(self) -> List[Dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT * FROM opportunities ORDER BY rowid ASC"
        ).fetchall()
        results: List[Dict[str, Any]] = []
        for row in rows:
            results.append(
                {
                    "opportunity_id": row["opportunity_id"],
                    "id": row["opportunity_id"],
                    "lead_id": row["lead_id"],
                    "leadId": row["lead_id"],
                    "organization_id": row["organization_id"],
                    "organizationId": row["organization_id"],
                    "organization_name": row["organization_name"],
                    "organizationName": row["organization_name"],
                    "city": row["city"],
                    "therapeutic_area": row["therapeutic_area"],
                    "therapeuticArea": row["therapeutic_area"],
                    "product_interest": row["product_interest"],
                    "productInterest": row["product_interest"],
                    "estimated_value": float(row["estimated_value"]),
                    "estimatedValueLakhs": float(row["estimated_value"]),
                    "assigned_rep_id": row["assigned_rep_id"],
                    "assignedRepId": row["assigned_rep_id"],
                    "assigned_rep_name": row["assigned_rep_name"],
                    "assignedRepName": row["assigned_rep_name"],
                    "stage": row["stage"],
                    "days_in_stage": int(row["days_in_stage"]),
                    "daysInStage": int(row["days_in_stage"]),
                    "last_activity_at": row["last_activity_at"],
                    "days_since_last_activity": row["days_since_last_activity"],
                    "next_follow_up": row["next_follow_up"],
                    "engagement_score": row["engagement_score"],
                    "previous_engagement_score": row["previous_engagement_score"],
                    "engagement_history": json.loads(row["engagement_history"]),
                    "history": json.loads(row["stage_history"]),
                }
            )
        return results

    # ------------------------------------------------------------------
    # Follow-Up Tasks, Activity Events & Assignment Decision Logs
    # ------------------------------------------------------------------
    def save_task(self, task: Dict[str, Any]) -> None:
        self._conn.execute(
            """
            INSERT INTO follow_up_tasks (
                task_id, title, task_type, lead_id, opportunity_id,
                organization_name, assigned_rep_id, assigned_rep_name,
                priority, due_date, status, notes, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(task_id) DO UPDATE SET
                title = excluded.title,
                task_type = excluded.task_type,
                lead_id = excluded.lead_id,
                opportunity_id = excluded.opportunity_id,
                organization_name = excluded.organization_name,
                assigned_rep_id = excluded.assigned_rep_id,
                assigned_rep_name = excluded.assigned_rep_name,
                priority = excluded.priority,
                due_date = excluded.due_date,
                status = excluded.status,
                notes = excluded.notes,
                completed_at = excluded.completed_at
            """,
            (
                task["task_id"],
                task["title"],
                task.get("task_type", "Follow-up Call"),
                task.get("lead_id"),
                task.get("opportunity_id"),
                task.get("organization_name"),
                task.get("assigned_rep_id"),
                task.get("assigned_rep_name"),
                task.get("priority"),
                task["due_date"],
                task["status"],
                task.get("notes", ""),
                task.get("completed_at"),
            ),
        )
        self._conn.commit()

    def load_tasks(self) -> List[Dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT * FROM follow_up_tasks ORDER BY rowid ASC"
        ).fetchall()
        return [
            {
                "task_id": row["task_id"],
                "id": row["task_id"],
                "title": row["title"],
                "task_type": row["task_type"],
                "type": row["task_type"],
                "lead_id": row["lead_id"],
                "leadId": row["lead_id"],
                "opportunity_id": row["opportunity_id"],
                "opportunityId": row["opportunity_id"],
                "organization_name": row["organization_name"],
                "organizationName": row["organization_name"],
                "assigned_rep_id": row["assigned_rep_id"],
                "assignedRepId": row["assigned_rep_id"],
                "assigned_rep_name": row["assigned_rep_name"],
                "assignedRepName": row["assigned_rep_name"],
                "priority": row["priority"],
                "due_date": row["due_date"],
                "dueDate": row["due_date"],
                "status": row["status"],
                "notes": row["notes"],
                "completed_at": row["completed_at"],
                "completedAt": row["completed_at"],
            }
            for row in rows
        ]

    def save_activity_event(self, event: Dict[str, Any]) -> None:
        self._conn.execute(
            """
            INSERT INTO activity_events (
                event_id, lead_id, opportunity_id, organization_name,
                category, title, description, actor, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(event_id) DO UPDATE SET
                lead_id = excluded.lead_id,
                opportunity_id = excluded.opportunity_id,
                organization_name = excluded.organization_name,
                category = excluded.category,
                title = excluded.title,
                description = excluded.description,
                actor = excluded.actor,
                timestamp = excluded.timestamp
            """,
            (
                event["event_id"],
                event.get("lead_id"),
                event.get("opportunity_id"),
                event.get("organization_name"),
                event["category"],
                event["title"],
                event.get("description", ""),
                event.get("actor", "System"),
                event["timestamp"],
            ),
        )
        self._conn.commit()

    def load_activity_events(self) -> List[Dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT * FROM activity_events ORDER BY rowid DESC"
        ).fetchall()
        return [
            {
                "event_id": row["event_id"],
                "id": row["event_id"],
                "lead_id": row["lead_id"],
                "leadId": row["lead_id"],
                "opportunity_id": row["opportunity_id"],
                "opportunityId": row["opportunity_id"],
                "organization_name": row["organization_name"],
                "organizationName": row["organization_name"],
                "category": row["category"],
                "title": row["title"],
                "description": row["description"],
                "actor": row["actor"],
                "timestamp": row["timestamp"],
            }
            for row in rows
        ]

    def save_assignment_log(self, log_entry: Dict[str, Any]) -> None:
        self._conn.execute(
            """
            INSERT INTO assignment_logs (
                log_id, lead_id, organization_name, recommended_rep_id,
                recommended_rep_name, final_rep_id, final_rep_name,
                action_type, reason, actor, match_score, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(log_id) DO NOTHING
            """,
            (
                log_entry["id"],
                log_entry["lead_id"],
                log_entry["organizationName"],
                log_entry.get("recommended_rep_id"),
                log_entry["recommendedRepName"],
                log_entry.get("final_rep_id"),
                log_entry["finalRepName"],
                log_entry["actionType"],
                log_entry["reason"],
                log_entry["actor"],
                log_entry.get("match_score"),
                log_entry["timestamp"],
            ),
        )
        self._conn.commit()

    def load_assignment_logs(self) -> List[Dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT * FROM assignment_logs ORDER BY rowid DESC"
        ).fetchall()
        return [
            {
                "id": row["log_id"],
                "leadId": row["lead_id"],
                "lead_id": row["lead_id"],
                "organizationName": row["organization_name"],
                "recommended_rep_id": row["recommended_rep_id"],
                "recommendedRepName": row["recommended_rep_name"],
                "final_rep_id": row["final_rep_id"],
                "finalRepName": row["final_rep_name"],
                "actionType": row["action_type"],
                "reason": row["reason"],
                "actor": row["actor"],
                "match_score": row["match_score"],
                "timestamp": row["timestamp"],
            }
            for row in rows
        ]
