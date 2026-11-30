"""add_opportunity_analytics_index

Revision ID: 0002_analytics_idx
Revises: 0001_initial
Create Date: 2026-11-30 14:45:00

"""
from typing import Sequence, Union
from alembic import op

revision: str = "0002_analytics_idx"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_opportunities_stage_archived",
        "opportunities",
        ["stage", "is_archived"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_opportunities_stage_archived", table_name="opportunities")
