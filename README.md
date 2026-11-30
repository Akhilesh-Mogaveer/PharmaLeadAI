# PharmaLead AI — Commercial Lead Intelligence & Enterprise CRM

An explainable, compliance-aware B2B pharmaceutical & life-sciences lead intelligence and commercial acceleration platform.

## Repository Architecture

- `frontend/` — Enterprise React 18 + Vite + TypeScript + Tailwind CSS UI across all 13 screens.
- `backend/` — Central FastAPI + SQLAlchemy 2.x + Alembic + PostgreSQL API infrastructure, Argon2/JWT authentication, RBAC, and automated `pytest` suites.
- `docs/` — Cross-team technical manuals:
  - `docs/API_CONTRACTS.md`
  - `docs/DATABASE_SCHEMA.md`
  - `docs/INTEGRATION_GUIDE.md`
  - `docs/AUTHORIZATION_MATRIX.md`

## Quick Start

### Backend (`http://localhost:8000`)

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Or with Docker Compose (PostgreSQL 16 + FastAPI):

```bash
cd backend
docker compose up --build -d
```

### Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```
