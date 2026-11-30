# PharmaLead AI — Versioned REST API Contracts (`/api/v1`)

All endpoints return a consistent JSON envelope and standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `422`, `500`).

## Common Envelope

### Success Response
```json
{
  "success": true,
  "message": "Lead created successfully.",
  "data": { "id": "...", "lead_code": "LEAD-1001-A1B2", "qualification_score": 92 },
  "meta": {}
}
```

### Structured Error Response
```json
{
  "success": false,
  "message": "Representative failed hard eligibility constraints.",
  "error": {
    "code": "INELIGIBLE_REPRESENTATIVE",
    "details": { "constraint_failures": ["Outside assigned territory (Mumbai)"] }
  },
  "meta": { "request_id": "9f82c1e0-..." }
}
```

---

## Authentication (`/api/v1/auth`)

- `POST /api/v1/auth/register` — Register user with Argon2id hashed password
- `POST /api/v1/auth/login` — Issue `access_token` + `refresh_token`
- `POST /api/v1/auth/refresh` — Rotate refresh token & issue new access token
- `POST /api/v1/auth/logout` — Revoke current JWT `jti`
- `GET /api/v1/auth/me` — Retrieve authenticated user & role
- `POST /api/v1/auth/change-password` — Verify current password & rotate hash

### Sample Login Request & Response
```json
// POST /api/v1/auth/login
{
  "email": "manager@pharmalead-demo.in",
  "password": "<env_configured_password>"
}
```
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "access_token": "eyJhbG...",
    "refresh_token": "eyJhbG...",
    "token_type": "bearer",
    "user": {
      "id": "uuid",
      "email": "manager@pharmalead-demo.in",
      "full_name": "Meenakshi Iyer",
      "role": "Sales Manager"
    }
  },
  "meta": {}
}
```

---

## Core CRM & Lead Endpoints

- **Organizations**: `POST /api/v1/organizations`, `GET /api/v1/organizations`, `GET /api/v1/organizations/{id}`, `PATCH /api/v1/organizations/{id}`
- **Contacts**: `POST /api/v1/contacts`, `GET /api/v1/contacts`, `GET /api/v1/contacts/{id}`, `PATCH /api/v1/contacts/{id}`
- **Leads**: `POST /api/v1/leads`, `GET /api/v1/leads` (supports `search`, `entity_type`, `therapeutic_area`, `lead_source`, `priority`, `min_score`, `max_score`, `assignment_status`, `territory_id`, `representative_id`, `sort_by`, `sort_dir`, `page`, `page_size`), `GET /api/v1/leads/{lead_id}`, `PATCH /api/v1/leads/{lead_id}`, `DELETE /api/v1/leads/{lead_id}` (soft archive)
- **Raw Submissions & Provenance**: `POST /api/v1/leads/submissions`, `GET /api/v1/leads/submissions`, `GET /api/v1/leads/submissions/{id}`, `PATCH /api/v1/leads/submissions/{id}/review`, `POST /api/v1/leads/submissions/{id}/approve`, `POST /api/v1/leads/submissions/{id}/reject`
- **Qualification Ledger**: `POST /api/v1/leads/{lead_id}/qualification`, `GET /api/v1/leads/{lead_id}/scores`, `GET /api/v1/leads/{lead_id}/qualification/latest`
- **Intelligent Assignment**: `POST /api/v1/assignments/recommend`, `POST /api/v1/assignments`, `GET /api/v1/assignments`, `GET /api/v1/assignments/{id}`, `PATCH /api/v1/assignments/{id}`, `POST /api/v1/assignments/{id}/approve`, `POST /api/v1/assignments/{id}/reject`, `POST /api/v1/assignments/{id}/reassign`
- **Opportunities & Stakeholders**: `POST /api/v1/opportunities`, `GET /api/v1/opportunities`, `GET /api/v1/opportunities/{id}`, `PATCH /api/v1/opportunities/{id}`, `DELETE /api/v1/opportunities/{id}`, `POST /api/v1/opportunities/{id}/stage`, `GET /api/v1/opportunities/{id}/activities`, `POST /api/v1/opportunities/{id}/stakeholders`, `GET /api/v1/opportunities/{id}/stakeholders`, `PATCH /api/v1/opportunities/stakeholders/{id}`, `DELETE /api/v1/opportunities/stakeholders/{id}`
- **Activities & Tasks**: `POST /api/v1/activities`, `GET /api/v1/activities`, `POST /api/v1/tasks`, `GET /api/v1/tasks`, `PATCH /api/v1/tasks/{id}`, `POST /api/v1/tasks/{id}/complete`
- **Uploads, Notifications, Audit, Compliance, Analytics, Predictions, Scenarios**:
  - `POST /api/v1/imports/upload`, `GET /api/v1/imports/documents`
  - `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`
  - `GET /api/v1/audit/logs`
  - `POST /api/v1/compliance/consents`, `GET /api/v1/compliance/consents`, `POST /api/v1/compliance/approved-content`, `GET /api/v1/compliance/approved-content`, `PATCH /api/v1/compliance/approved-content/{id}/review`
  - `GET /api/v1/analytics/overview`, `/leads`, `/opportunities`, `/representatives`, `/territories`
  - `GET /api/v1/predictions/opportunities`, `POST /api/v1/predictions/results`, `POST /api/v1/predictions/risk-flags`
  - `POST /api/v1/integrations/scenarios`, `GET /api/v1/integrations/scenarios`, `GET /api/v1/integrations/contracts`
