# PharmaLead AI — Central FastAPI Backend

Production-structured Python + FastAPI + SQLAlchemy 2.x + Alembic + PostgreSQL backend powering PharmaLead AI.

## Stack

- **Framework**: FastAPI + Pydantic v2 + Uvicorn
- **Database & ORM**: PostgreSQL 16 (`psycopg` v3) + SQLAlchemy 2.0 + Alembic migrations
- **Security**: Argon2id password hashing (`argon2-cffi`), JWT (`HS256` access + refresh rotation + `jti` revocation), centralized RBAC & record-level ownership checks, magic-byte file upload validation

## 1. Run with Docker Compose (Recommended Full PostgreSQL Stack)

```bash
cd backend
cp .env.example .env
docker compose up --build -d
```

- FastAPI Swagger UI: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`
- PostgreSQL 16 is bound strictly to `127.0.0.1:5432` (never exposed publicly).

## 2. Run Locally (Python Virtual Environment)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and strong JWT_SECRET_KEY

# Run Alembic schema migrations:
alembic upgrade head

# Optional: seed baseline roles & ABC Multispecialty Hospital demo scenario:
python scripts/seed_demo.py

# Start FastAPI server:
uvicorn app.main:app --reload --port 8000
```

## 3. Run Automated Tests

```bash
cd backend
pytest -v
```
