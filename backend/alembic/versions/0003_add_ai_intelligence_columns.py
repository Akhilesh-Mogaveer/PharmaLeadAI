"""add_ai_intelligence_columns

Revision ID: 0003_add_ai_intelligence_columns
Revises: 0002_analytics_idx
Create Date: 2026-12-01 04:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "0003_add_ai_intelligence_columns"
down_revision: Union[str, None] = "0002_analytics_idx"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Extend organizations with branch hierarchy support
    with op.batch_alter_table("organizations") as batch_op:
        batch_op.add_column(sa.Column("branch_name", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("parent_organization_id", sa.String(length=36), nullable=True))
        batch_op.create_foreign_key(
            "fk_organizations_parent_org",
            "organizations",
            ["parent_organization_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_organizations_parent_org_id", ["parent_organization_id"], unique=False)

    # 2. Extend leads table with decoupled AI intelligence & verification metrics
    with op.batch_alter_table("leads") as batch_op:
        batch_op.add_column(sa.Column("verification_trust_score", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("verification_tier", sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column("conversion_probability", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("compliance_risk_level", sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column("review_priority_queue", sa.String(length=50), nullable=True))

        batch_op.create_check_constraint(
            "ck_leads_verification_trust_score",
            "verification_trust_score IS NULL OR (verification_trust_score >= 0 AND verification_trust_score <= 100)",
        )
        batch_op.create_check_constraint(
            "ck_leads_conversion_probability",
            "conversion_probability IS NULL OR (conversion_probability >= 0.0 AND conversion_probability <= 1.0)",
        )
        batch_op.create_index(
            "ix_leads_compliance_triage",
            ["compliance_risk_level", "review_priority_queue"],
            unique=False,
        )
        batch_op.create_index(
            "ix_leads_conversion_rank",
            ["conversion_probability", "qualification_score"],
            unique=False,
        )


def downgrade() -> None:
    # 1. Revert leads table extensions
    with op.batch_alter_table("leads") as batch_op:
        batch_op.drop_index("ix_leads_conversion_rank")
        batch_op.drop_index("ix_leads_compliance_triage")
        batch_op.drop_constraint("ck_leads_conversion_probability", type_="check")
        batch_op.drop_constraint("ck_leads_verification_trust_score", type_="check")
        batch_op.drop_column("review_priority_queue")
        batch_op.drop_column("compliance_risk_level")
        batch_op.drop_column("conversion_probability")
        batch_op.drop_column("verification_tier")
        batch_op.drop_column("verification_trust_score")

    # 2. Revert organizations table extensions
    with op.batch_alter_table("organizations") as batch_op:
        batch_op.drop_index("ix_organizations_parent_org_id")
        batch_op.drop_constraint("fk_organizations_parent_org", type_="foreignkey")
        batch_op.drop_column("parent_organization_id")
        batch_op.drop_column("branch_name")
