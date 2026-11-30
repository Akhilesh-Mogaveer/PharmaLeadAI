"""FastAPI application factory for mounting PharmaLeadAI Assignment & Analytics routes."""

from typing import Optional

from .api_router import FASTAPI_AVAILABLE, create_assignment_analytics_router
from .dashboard_service import DashboardService

if FASTAPI_AVAILABLE:
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
else:  # pragma: no cover
    FastAPI = None
    CORSMiddleware = None


def create_app(
    db_path: Optional[str] = None,
    service: Optional[DashboardService] = None,
) -> "FastAPI":
    """Create a FastAPI application wired to DashboardService (with optional SQLite persistence)."""
    if not FASTAPI_AVAILABLE:
        raise ImportError("FastAPI is not installed. Install 'fastapi' to build the ASGI app.")

    svc = service or DashboardService(db_path=db_path)
    app = FastAPI(
        title="PharmaLeadAI — Assignment, Optimization & Analytics API",
        version="1.0.0",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health() -> dict:
        return {
            "status": "ok",
            "database_backed": svc.db_store is not None,
        }

    app.include_router(create_assignment_analytics_router(svc))
    return app
