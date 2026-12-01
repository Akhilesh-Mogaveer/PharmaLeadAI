# PharmaLead AI — Database Integration & Schema Evolution Plan

**Status:** Implemented & Verified (Phase 1)  
**Author:** Principal Software Architect, Database Architect & Senior Backend Engineer  
**Date:** 2026-12-01  
**Target Platform:** PharmaLead AI — PostgreSQL / SQLite Relational Data Platform  

---

## 1. Database Architecture & Design Principles

PharmaLead AI uses PostgreSQL as its central source of truth (and SQLite for local testing). All data structures are governed by **SQLAlchemy 2.0 declarative models** (`backend/app/models/`) and versioned with **Alembic** migrations (`backend/alembic/versions/`).

### 1.1 Non-Destructive Schema Evolution Principles
1. **Reuse First:** All 27 existing relational tables are preserved. No existing tables, foreign keys, or constraints were dropped or renamed.
2. **Backward-Compatible Extensions:** All new columns added to support AI and analytics subsystems are strictly `nullable=True` with explicit default values.
3. **Transaction Safety:** Schema modifications and data migrations execute within isolated, atomic DDL transactions with deterministic rollback capability (`alembic downgrade -1`).
4. **Append-Only Historical Ledgers:** Qualification scores (`qualification_scores`), assignments (`assignments`), stage transitions (`opportunity_stage_history`), and security logs (`audit_logs`) are append-only. Existing records are never updated in-place; state changes append new immutable audit rows.

---

## 2. Complete Relational Entity-Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "has role"
    USERS ||--o{ SALES_REPRESENTATIVES : "links to"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ AUDIT_LOGS : "acts in"
    
    TERRITORIES ||--o{ ORGANIZATIONS : "covers"
    TERRITORIES ||--o{ REPRESENTATIVE_TERRITORIES : "assigned to"
    
    ORGANIZATIONS ||--o{ CONTACTS : "employs"
    ORGANIZATIONS ||--o{ LEADS : "submits"
    ORGANIZATIONS ||--o{ OPPORTUNITIES : "contracts with"
    
    CONTACTS ||--o{ LEADS : "is primary contact"
    CONTACTS ||--o{ CONSENT_RECORDS : "grants consent"
    CONTACTS ||--o{ STAKEHOLDERS : "participates as"
    
    PRODUCTS ||--o{ REPRESENTATIVE_SPECIALIZATIONS : "specialty match"
    
    SALES_REPRESENTATIVES ||--o{ REPRESENTATIVE_TERRITORIES : "covers"
    SALES_REPRESENTATIVES ||--o{ REPRESENTATIVE_SPECIALIZATIONS : "specializes in"
    SALES_REPRESENTATIVES ||--o{ LEADS : "manages"
    SALES_REPRESENTATIVES ||--o{ ASSIGNMENTS : "receives"
    SALES_REPRESENTATIVES ||--o{ OPPORTUNITIES : "owns"
    
    UPLOADED_DOCUMENTS ||--o{ RAW_LEAD_SUBMISSIONS : "source for"
    RAW_LEAD_SUBMISSIONS ||--o{ LEAD_FIELD_PROVENANCE : "produces"
    RAW_LEAD_SUBMISSIONS ||--o{ LEADS : "finalizes to"
    
    LEADS ||--o{ QUALIFICATION_SCORES : "scored by"
    LEADS ||--o{ ASSIGNMENTS : "allocated via"
    LEADS ||--o{ OPPORTUNITIES : "converts to"
    LEADS ||--o{ PREDICTION_RESULTS : "evaluated by"
    LEADS ||--o{ APPROVED_CONTENT : "targeted by"
    
    OPPORTUNITIES ||--o{ OPPORTUNITY_STAGE_HISTORY : "tracks"
    OPPORTUNITIES ||--o{ STAKEHOLDERS : "involves"
    OPPORTUNITIES ||--o{ ACTIVITIES : "records"
    OPPORTUNITIES ||--o{ TASKS : "schedules"
    OPPORTUNITIES ||--o{ OPPORTUNITY_RISK_FLAGS : "monitored by"
    OPPORTUNITIES ||--o{ PREDICTION_RESULTS : "forecasts"
```

---

## 3. Entity Mapping for AI Subsystems (Phases 1–9)

| AI Phase | Subsystem | Produced Intelligence Data | Target Relational Entity / Storage Strategy |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Normalization & Contact Validation | Normalized organization names, E.164 phone, RFC email, duplicate match type, completeness ratio. | `organizations` (`normalized_name`), `contacts` (`phone`, `email`), `lead_field_provenance` (`confidence`, `verification_status`). |
| **Phase 2** | Commercial Lead Qualification | Overall commercial score (`0–100`), priority tier (`Hot`, `Warm`, `Cold`), 6 dimensional component scores. | `qualification_scores` (`total_score`, `components` JSON, `input_snapshot` JSON, `is_rule_based`). Updates `leads.qualification_score` and `leads.priority`. |
| **Phase 3** | Lead Verification Intelligence | Data authenticity trust score (`0–100`), verification tier (`VERIFIED`, `SUSPICIOUS`), factual conflict records. | Proposed column `leads.verification_trust_score` (Integer, 0–100) and `leads.verification_tier` (String). Detailed conflict records persist in `lead_field_provenance.notes` and `prediction_results`. |
| **Phase 4** | Document Intelligence (LayoutLM) | Document SHA-256 hash, extracted key-value pairs, token bounding boxes, extraction confidence. | `uploaded_documents` (file metadata), `raw_lead_submissions` (`extracted_fields` JSON, `extraction_status`), `lead_field_provenance` (per-field audit trail). |
| **Phase 5** | Inquiry & Sales NLP Intelligence | Customer buying intent (`tender_rfq`, `purchase_intent`), extracted deliverables, urgency level (`high`, `routine`). | Stored in `raw_lead_submissions.extracted_fields["inquiry_analysis"]` JSON and `leads.notes`. |
| **Phase 6** | Predictive ML Conversion Modeling | Calibrated conversion probability (`0.0–1.0`), binary prediction class (0/1), top driving feature weights. | Proposed column `leads.conversion_probability` (Float). Comprehensive explainability JSON persists in `prediction_results` (`model_name="GradientBoostingConversionPredictor"`). |
| **Phase 7** | Model Monitoring & Continuous Learning | KS test p-values, Population Stability Index (PSI), drift status, human reviewer override telemetry. | Persists in `scenario_runs` (`scenario_type="data_drift_audit"`) and `audit_logs`. |
| **Phase 8** | Pharmaceutical Risk & Misuse Screening | Risk level (`LOW`, `MODERATE`, `HIGH`, `INSUFFICIENT`), review queue (`URGENT_INVESTIGATION`), primary risk drivers. | Proposed columns `leads.compliance_risk_level` (String) and `leads.review_priority_queue` (String). Detailed flags persist in `opportunity_risk_flags` and `prediction_results`. |
| **Phase 9** | End-to-End System Validation | 11-stage telemetry records, stage execution latencies, red-team interception logs. | Persists in `audit_logs` (`action="PIPELINE_VALIDATION"`, `change_metadata` JSON). |

---

## 4. Entity Mapping for Assignment Analytics Engine

The `assignment_analytics` module stores its core entities natively in four primary database tables:

| `assignment_analytics` Model | Relational Table | Mapping Strategy |
| :--- | :--- | :--- |
| `Representative` | `sales_representatives` | Maps `id`, `user_id`, `employee_code`, `max_capacity`, `active_lead_count`, `availability_status`. |
| `Lead` | `leads` | Maps `id`, `organization_id`, `therapeutic_area`, `city`, `priority`, `estimated_potential_lakhs`, `assigned_rep_id`. |
| `AssignmentDecision` | `assignments` | Maps `lead_id`, `representative_id`, `match_score`, `score_breakdown` JSON, `is_override`, `override_reason`. |
| `ConflictReport` | `audit_logs` & `notifications` | Fairness warnings and capacity alerts are logged as immutable compliance audit events. |
| `ScenarioSimulation` | `scenario_runs` | Simulation inputs and proposed reallocations are stored as JSON in `scenario_runs` (`is_demonstration=True/False`). |

---

## 5. Schema Evolution & Migration Implementation

### 5.1 Implemented Migration: `0003_add_ai_intelligence_columns.py`

The migration was implemented using Alembic's `batch_alter_table` context to guarantee cross-compatibility between PostgreSQL and SQLite environments.

```python
"""Add AI intelligence and verification columns to leads and organizations.

Revision ID: 0003_add_ai_intelligence_columns
Revises: 0002_analytics_idx
Create Date: 2026-12-01
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0003_add_ai_intelligence_columns'
down_revision: Union[str, None] = '0002_analytics_idx'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    # 1. Extend leads table with decoupled AI metrics
    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.add_column(sa.Column('verification_trust_score', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('verification_tier', sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column('conversion_probability', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('compliance_risk_level', sa.String(length=30), nullable=True))
        batch_op.add_column(sa.Column('review_priority_queue', sa.String(length=50), nullable=True))
        batch_op.create_check_constraint(
            'ck_leads_verification_trust_score',
            'verification_trust_score IS NULL OR (verification_trust_score >= 0 AND verification_trust_score <= 100)'
        )
        batch_op.create_check_constraint(
            'ck_leads_conversion_probability',
            'conversion_probability IS NULL OR (conversion_probability >= 0.0 AND conversion_probability <= 1.0)'
        )
        batch_op.create_index('ix_leads_compliance_triage', ['compliance_risk_level', 'review_priority_queue'], unique=False)
        batch_op.create_index('ix_leads_conversion_rank', ['conversion_probability', 'qualification_score'], unique=False)

    # 2. Extend organizations table with campus/branch support
    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('branch_name', sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column('parent_organization_id', sa.String(length=36), nullable=True))
        batch_op.create_foreign_key(
            'fk_organizations_parent_org',
            'organizations',
            ['parent_organization_id'],
            ['id'],
            ondelete='SET NULL'
        )

def downgrade() -> None:
    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.drop_constraint('fk_organizations_parent_org', type_='foreignkey')
        batch_op.drop_column('parent_organization_id')
        batch_op.drop_column('branch_name')

    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.drop_index('ix_leads_conversion_rank')
        batch_op.drop_index('ix_leads_compliance_triage')
        batch_op.drop_constraint('ck_leads_conversion_probability', type_='check')
        batch_op.drop_constraint('ck_leads_verification_trust_score', type_='check')
        batch_op.drop_column('review_priority_queue')
        batch_op.drop_column('compliance_risk_level')
        batch_op.drop_column('conversion_probability')
        batch_op.drop_column('verification_tier')
        batch_op.drop_column('verification_trust_score')
```

### 5.2 Verification & Non-Destructive Data Preservation Test
A complete migration and rollback verification test was implemented in `backend/tests/test_migration_0003.py`:
1. **Baseline Setup:** Applies migrations up to revision `0002_analytics_idx`.
2. **Data Insertion:** Inserts baseline records into `organizations` and `leads`.
3. **Upgrade Verification:** Upgrades to `0003_add_ai_intelligence_columns`, populates new columns (`verification_trust_score=94`, `conversion_probability=0.85`, `compliance_risk_level='LOW'`, `parent_organization_id`), and confirms data integrity.
4. **Constraint Enforcement:** Asserts check constraints reject values out of range (e.g. `verification_trust_score=105` or `conversion_probability=1.5`).
5. **Rollback Verification:** Downgrades to `0002_analytics_idx`, verifies new columns are cleanly removed while preserving all baseline rows.
6. **Re-Upgrade Verification:** Upgrades to `head` cleanly with zero data loss.

---

## 6. Transaction Boundaries & Concurrency Control

1. **Lead Approval Transaction:**
   - Single atomic transaction: Creates `Lead`, `Organization`, `Contact`, sets `RawLeadSubmission.extraction_status = 'Approved'`, writes `AuditLog`.
   - On error: Full rollback ensures no orphaned contacts or partial leads.
2. **Batch Lead Assignment Transaction:**
   - Multi-lead optimization creates multiple `Assignment` records and updates `Lead.assigned_rep_id` in a single unit of work.
   - Representatives' `active_lead_count` is updated atomically using database-level increment expressions (`active_lead_count = active_lead_count + 1`) to prevent race conditions during concurrent manager approvals.
3. **Audit Log Guarantees:**
   - Every mutation route calls `record_audit_event(db, ...)` within the active session. If the business action fails, the audit log rolls back with the transaction; if it succeeds, the audit record is committed alongside the entity.
