# PharmaLead AI — PostgreSQL Database Schema

All 27 tables use UUID string primary keys (`VARCHAR(36)`), timezone-aware `created_at` and `updated_at` (`TIMESTAMP WITH TIME ZONE`), explicit foreign keys, check constraints, and composite indexes managed via **Alembic** (`backend/alembic/versions/`).

## Table Inventory (27 Relational Tables)

### Identity & Access Management
1. `roles` — Canonical RBAC roles (`Administrator`, `Sales Manager`, `Sales Representative`, `Business Development Manager`).
2. `users` — Authenticated platform users (`email` unique, `password_hash` Argon2id, `role_id` FK -> `roles.id`, `is_active`).

### Lead, Organization & Catalogue Management
3. `territories` — Regional sales clusters (`code` unique, `name`, `region`, `cities` JSON).
4. `products` — Pharmaceutical & IVD catalogue (`sku_code` unique, `therapeutic_area`, `category`, `regulatory_class`).
5. `organizations` — Hospitals, clinics, labs, pharmacies, distributors, research institutions (`registration_number` unique, `territory_id` FK).
6. `contacts` — Institutional stakeholders (`organization_id` FK -> `organizations.id` CASCADE, unique `(organization_id, email)`).
7. `leads` — Core B2B leads (`organization_id` FK, `primary_contact_id` FK, `territory_id` FK, `assigned_rep_id` FK, `qualification_score` CHECK `0..100`, `is_archived`).
8. `uploaded_documents` — Validated upload metadata (`sha256_hash`, `size_bytes`, `mime_type`, `extension`).
9. `raw_lead_submissions` — Staging queue for uploaded/extracted leads (`document_id` FK, `extracted_fields` JSON, `extraction_status`, `finalized_lead_id` FK).
10. `lead_field_provenance` — Traceability per extracted field (`submission_id` FK, `lead_id` FK, `source_service`, `confidence`, `verified_by_human`).

### Qualification & Assignment (Append-Only Historical Ledgers)
11. `qualification_scores` — Append-only historical scores per lead (`lead_id` FK, `total_score` CHECK `0..100`, `components` JSON, `input_snapshot` JSON, `is_rule_based`, `source_service`).
12. `sales_representatives` — Field specialist capacity & performance (`user_id` FK, `employee_code` unique, `max_capacity` CHECK `>=1`, `active_lead_count` CHECK `>=0`).
13. `representative_territories` — M:N link (`representative_id`, `territory_id`, unique constraint).
14. `representative_specializations` — Therapeutic & segment expertise (`representative_id`, `therapeutic_area`, unique constraint).
15. `assignments` — Historical assignment recommendations, approvals, rejections, overrides, and reassignments (`lead_id` FK, `representative_id` FK, `eligibility_passed`, `score_breakdown` JSON).

### Opportunity, Stakeholder, Activity & Task Management
16. `opportunities` — Commercial deals (`lead_id` FK, `organization_id` FK, `assigned_rep_id` FK, `stage`, `estimated_value_lakhs`).
17. `opportunity_stage_history` — Audit ledger of stage transitions (`opportunity_id` FK, `previous_stage`, `new_stage`, `changed_by_id` FK).
18. `stakeholders` — Buying-committee contacts linked to an opportunity (`opportunity_id` FK, `organization_id` FK, `contact_id` FK).
19. `activities` — Calls, emails, meetings, demos, and summaries (`lead_id` FK, `opportunity_id` FK, `performed_by_id` FK).
20. `tasks` — Scheduled follow-ups with priority, due dates, and completion timestamps (`lead_id` FK, `opportunity_id` FK, `assigned_user_id` FK).

### Platform Operations, Governance & Intelligence
21. `notifications` — In-app user notifications (`recipient_user_id` FK, `is_read`, `read_at`).
22. `audit_logs` — Immutable security & compliance audit trail (`actor_user_id` FK, `action`, `entity_type`, `entity_id`, `change_metadata` JSON, `correlation_id`).
23. `consent_records` — Historical communication consent log (`contact_id` FK, `purpose`, `channel`, `consent_status`).
24. `approved_content` — Promotional/AI communication compliance queue (`lead_id` FK, `status`, `compliance_flags` JSON, `reviewed_by_id` FK).
25. `opportunity_risk_flags` — Stalled deal & risk alerts (`opportunity_id` FK, `risk_type`, `severity`, `source_service`).
26. `prediction_results` — Model & heuristic prediction store (`opportunity_id` FK, `lead_id` FK, `model_name`, `model_version`, `prediction_value`, `is_demonstration`).
27. `scenario_runs` — Commercial simulation & what-if runs (`scenario_type`, `parameters` JSON, `results` JSON, `is_demonstration`).
