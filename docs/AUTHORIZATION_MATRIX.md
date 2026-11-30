# PharmaLead AI — Role-Based Access Control (RBAC) Matrix

Authorization is enforced server-side in `backend/app/core/permissions.py` via JWT validation, role dependencies (`require_roles`), and record-level ownership checks (`enforce_lead_access`). Frontend role switching is never trusted by the API.

| Capability / Endpoint Group | Administrator | Sales Manager | Sales Representative | Business Development Manager |
| :--- | :---: | :---: | :---: | :---: |
| Authentication (`/auth/*`) | Allowed | Allowed | Allowed | Allowed |
| User Activation (`/users/{id}/activation`) | **Allowed** | Denied (`403`) | Denied (`403`) | Denied (`403`) |
| User & Role Directory (`/users`, `/users/roles`) | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
| Territories, Products & Reps (`POST`) | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
| Organizations & Contacts (`GET`, `POST`, `PATCH`) | Allowed | Allowed | Allowed | Allowed |
| Leads (`GET`, `PATCH`) | All Records | All Records | **Own Assigned / Created Only** | **Hospital, Research & Distributor Segments** |
| Lead Soft Archive (`DELETE /leads/{id}`) | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
| Raw Submission Approve / Reject | Allowed | Allowed | Denied (`403`) | Allowed |
| Assignment Create (`POST /assignments`) | Allowed | Allowed | Denied (`403`) | Allowed |
| Assignment Approve / Reject / Reassign | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
| Opportunities, Stakeholders, Activities, Tasks | Allowed | Allowed | Allowed | Allowed |
| Compliance Draft Review (`PATCH .../review`) | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
| Immutable Audit Logs (`GET /audit/logs`) | Allowed | Allowed | Denied (`403`) | Denied (`403`) |
