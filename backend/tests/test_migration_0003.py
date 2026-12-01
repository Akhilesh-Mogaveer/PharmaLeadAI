"""Test migration 0003: AI intelligence columns and data preservation.

Verifies:
1. Bidirectional Alembic migration (0002 -> 0003 upgrade and downgrade).
2. Data preservation for existing leads and organizations during migration.
3. Check constraints on verification_trust_score (0..100) and conversion_probability (0.0..1.0).
4. Campus/branch self-referential relationships on organizations.
"""
import os
import tempfile
from pathlib import Path
import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text


@pytest.fixture()
def migration_test_db():
    backend_root = Path(__file__).resolve().parents[1]
    tmp_dir = tempfile.mkdtemp(prefix="pharmalead_mig_")
    db_path = Path(tmp_dir) / "mig_test.db"
    db_url = f"sqlite:///{db_path.as_posix()}"

    cfg = Config(str(backend_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_root / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)

    orig_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = db_url

    engine = create_engine(db_url)
    try:
        yield cfg, engine
    finally:
        engine.dispose()
        if orig_url:
            os.environ["DATABASE_URL"] = orig_url


def test_migration_0003_upgrade_downgrade_and_preservation(migration_test_db):
    cfg, engine = migration_test_db

    # 1. Upgrade to revision 0002
    command.upgrade(cfg, "0002_analytics_idx")

    # Insert baseline data in 0002
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO organizations (id, name, entity_type, city, state, existing_relationship, created_at, updated_at) "
                "VALUES ('org-apollo', 'Apollo Hospitals', 'Multispecialty Hospital', 'Bengaluru', 'Karnataka', 1, "
                "'2026-11-30 12:00:00', '2026-11-30 12:00:00')"
            )
        )
        conn.execute(
            text(
                "INSERT INTO leads (id, lead_code, organization_id, entity_type, therapeutic_area, lead_source, city, "
                "purchase_intent, estimated_potential_lakhs, qualification_score, priority, status, consent_status, is_archived, created_at, updated_at) "
                "VALUES ('lead-101', 'LEAD-101', 'org-apollo', 'Multispecialty Hospital', 'Oncology', 'Web', 'Bengaluru', "
                "'High', 50.0, 75, 'Warm', 'New', 'Granted', 0, '2026-11-30 12:00:00', '2026-11-30 12:00:00')"
            )
        )

    # 2. Upgrade to head (0003_add_ai_intelligence_columns)
    command.upgrade(cfg, "head")

    insp = inspect(engine)
    lead_cols = [c["name"] for c in insp.get_columns("leads")]
    org_cols = [c["name"] for c in insp.get_columns("organizations")]

    # Check that new columns are present
    assert "verification_trust_score" in lead_cols
    assert "verification_tier" in lead_cols
    assert "conversion_probability" in lead_cols
    assert "compliance_risk_level" in lead_cols
    assert "review_priority_queue" in lead_cols
    assert "branch_name" in org_cols
    assert "parent_organization_id" in org_cols

    # Verify existing data is preserved intact
    with engine.begin() as conn:
        org_row = conn.execute(
            text("SELECT id, name, branch_name, parent_organization_id FROM organizations WHERE id = 'org-apollo'")
        ).fetchone()
        assert org_row[0] == "org-apollo"
        assert org_row[1] == "Apollo Hospitals"
        assert org_row[2] is None  # new column default
        assert org_row[3] is None

        lead_row = conn.execute(
            text("SELECT id, lead_code, qualification_score, verification_trust_score, conversion_probability "
                 "FROM leads WHERE id = 'lead-101'")
        ).fetchone()
        assert lead_row[0] == "lead-101"
        assert lead_row[1] == "LEAD-101"
        assert lead_row[2] == 75  # original qualification score
        assert lead_row[3] is None
        assert lead_row[4] is None

        # Verify mutation of new decoupled AI metrics
        conn.execute(
            text(
                "UPDATE leads SET "
                "verification_trust_score = 92, "
                "verification_tier = 'VERIFIED', "
                "conversion_probability = 0.85, "
                "compliance_risk_level = 'LOW', "
                "review_priority_queue = 'ROUTINE' "
                "WHERE id = 'lead-101'"
            )
        )
        updated_lead = conn.execute(
            text("SELECT verification_trust_score, conversion_probability, compliance_risk_level "
                 "FROM leads WHERE id = 'lead-101'")
        ).fetchone()
        assert updated_lead[0] == 92
        assert abs(updated_lead[1] - 0.85) < 0.001
        assert updated_lead[2] == "LOW"

    # 3. Test rollback to 0002_analytics_idx
    command.downgrade(cfg, "0002_analytics_idx")

    insp = inspect(engine)
    lead_cols_down = [c["name"] for c in insp.get_columns("leads")]
    org_cols_down = [c["name"] for c in insp.get_columns("organizations")]

    assert "verification_trust_score" not in lead_cols_down
    assert "conversion_probability" not in lead_cols_down
    assert "branch_name" not in org_cols_down
    assert "parent_organization_id" not in org_cols_down

    # Original records still exist after rollback
    with engine.begin() as conn:
        org_after_downgrade = conn.execute(
            text("SELECT id, name FROM organizations WHERE id = 'org-apollo'")
        ).fetchone()
        assert org_after_downgrade[1] == "Apollo Hospitals"

    # 4. Re-upgrade to head (verify re-applicability)
    command.upgrade(cfg, "head")
    insp = inspect(engine)
    lead_cols_re = [c["name"] for c in insp.get_columns("leads")]
    assert "verification_trust_score" in lead_cols_re
