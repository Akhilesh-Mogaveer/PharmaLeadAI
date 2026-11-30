from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampUUIDMixin, utc_now


class QualificationScore(Base, TimestampUUIDMixin):
    """Append-only historical qualification scores per lead (never overwrites prior versions)."""

    __tablename__ = "qualification_scores"
    __table_args__ = (
        CheckConstraint("total_score >= 0 AND total_score <= 100", name="ck_qual_score_0_100"),
        CheckConstraint(
            "data_completeness >= 0 AND data_completeness <= 100",
            name="ck_qual_completeness_0_100",
        ),
    )

    lead_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    total_score: Mapped[int] = mapped_column(Integer, nullable=False)
    components: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    scoring_version: Mapped[str] = mapped_column(String(40), default="rule-v1.0", nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    input_snapshot: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    data_completeness: Mapped[int] = mapped_column(Integer, default=80, nullable=False)
    source_service: Mapped[str] = mapped_column(
        String(80), default="rule_based_fallback", nullable=False
    )
    is_rule_based: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    scored_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False, index=True
    )

    lead: Mapped["Lead"] = relationship("Lead", back_populates="qualification_scores")


class Assignment(Base, TimestampUUIDMixin):
    """Full historical assignment recommendations, approvals, rejections, and reassignments."""

    __tablename__ = "assignments"

    lead_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True
    )
    representative_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    recommended_rep_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="SET NULL"), nullable=True
    )
    assignment_status: Mapped[str] = mapped_column(
        String(40), default="Pending Approval", nullable=False, index=True
    )
    eligibility_passed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    match_score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    score_breakdown: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    recommendation_reason: Mapped[str] = mapped_column(Text, nullable=False)
    override_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_service: Mapped[str] = mapped_column(
        String(80), default="assignment_rule_engine_v1", nullable=False
    )
    created_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decided_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    lead: Mapped["Lead"] = relationship("Lead", back_populates="assignments")
    representative: Mapped["SalesRepresentative"] = relationship(
        "SalesRepresentative", back_populates="assignments", foreign_keys=[representative_id]
    )


class Opportunity(Base, TimestampUUIDMixin):
    __tablename__ = "opportunities"
    __table_args__ = (
        Index("ix_opportunities_stage_archived", "stage", "is_archived"),
    )

    opportunity_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    lead_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    assigned_rep_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    therapeutic_area: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    product_interest: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    stage: Mapped[str] = mapped_column(String(40), default="New", nullable=False, index=True)
    estimated_value_lakhs: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("30.00"), nullable=False
    )
    expected_close_date: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    next_followup_date: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    lead: Mapped["Lead"] = relationship("Lead", back_populates="opportunities")
    stage_history: Mapped[List["OpportunityStageHistory"]] = relationship(
        "OpportunityStageHistory", back_populates="opportunity", cascade="all, delete-orphan"
    )
    stakeholders: Mapped[List["Stakeholder"]] = relationship(
        "Stakeholder", back_populates="opportunity", cascade="all, delete-orphan"
    )
    activities: Mapped[List["Activity"]] = relationship(
        "Activity", back_populates="opportunity", cascade="all, delete-orphan"
    )
    tasks: Mapped[List["Task"]] = relationship(
        "Task", back_populates="opportunity", cascade="all, delete-orphan"
    )
    risk_flags: Mapped[List["OpportunityRiskFlag"]] = relationship(
        "OpportunityRiskFlag", back_populates="opportunity", cascade="all, delete-orphan"
    )


class OpportunityStageHistory(Base, TimestampUUIDMixin):
    __tablename__ = "opportunity_stage_history"

    opportunity_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    previous_stage: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    new_stage: Mapped[str] = mapped_column(String(40), nullable=False)
    changed_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    opportunity: Mapped["Opportunity"] = relationship("Opportunity", back_populates="stage_history")


class Stakeholder(Base, TimestampUUIDMixin):
    __tablename__ = "stakeholders"

    opportunity_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    contact_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stakeholder_role: Mapped[str] = mapped_column(String(100), nullable=False)
    influence_level: Mapped[str] = mapped_column(String(40), default="High", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    opportunity: Mapped["Opportunity"] = relationship("Opportunity", back_populates="stakeholders")


class Activity(Base, TimestampUUIDMixin):
    __tablename__ = "activities"

    activity_type: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    lead_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=True, index=True
    )
    opportunity_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=True, index=True
    )
    subject: Mapped[str] = mapped_column(String(220), nullable=False)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    outcome: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    performed_by_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    opportunity: Mapped[Optional["Opportunity"]] = relationship("Opportunity", back_populates="activities")


class Task(Base, TimestampUUIDMixin):
    __tablename__ = "tasks"

    title: Mapped[str] = mapped_column(String(220), nullable=False)
    task_type: Mapped[str] = mapped_column(String(60), default="Follow-up", nullable=False)
    priority: Mapped[str] = mapped_column(String(20), default="Warm", nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(30), default="Pending", nullable=False, index=True)
    due_date: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    lead_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=True, index=True
    )
    opportunity_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=True, index=True
    )
    assigned_rep_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("sales_representatives.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assigned_user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    opportunity: Mapped[Optional["Opportunity"]] = relationship("Opportunity", back_populates="tasks")
