"""Enterprise API contract schemas for pagination, filtering, sorting and response envelopes.

Conforms to PharmaLead AI Phase 0 API Contract Specification.
Supports camelCase frontend aliases via populate_by_name.
"""
from typing import Any, Dict, Generic, List, Optional, TypeVar
from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")


class PaginationParams(BaseModel):
    """Query parameter model for paginated list endpoints."""

    model_config = ConfigDict(populate_by_name=True)

    page: int = Field(default=1, ge=1, description="Page number starting at 1")
    page_size: int = Field(default=20, ge=1, le=100, alias="pageSize", description="Records per page (1..100)")
    sort_by: Optional[str] = Field(default=None, alias="sortBy", description="Field to sort by")
    sort_order: str = Field(default="desc", alias="sortOrder", description="Sort order: 'asc' or 'desc'")


class PaginationMeta(BaseModel):
    """Pagination metadata conforming to enterprise contract."""

    model_config = ConfigDict(populate_by_name=True)

    total_count: int = Field(..., alias="totalCount", description="Total matching records across all pages")
    page: int = Field(default=1, description="Current page number")
    page_size: int = Field(default=20, alias="pageSize", description="Items per page")
    total_pages: int = Field(default=1, alias="totalPages", description="Total calculated pages")
    has_next: bool = Field(default=False, alias="hasNext", description="Whether a next page exists")
    has_prev: bool = Field(default=False, alias="hasPrev", description="Whether a previous page exists")
    correlation_id: Optional[str] = Field(default=None, alias="correlationId", description="Distributed request correlation ID")


class ErrorDetail(BaseModel):
    """Field-level or business-rule validation error detail."""

    model_config = ConfigDict(populate_by_name=True)

    field: Optional[str] = None
    issue: str
    code: Optional[str] = None


class ErrorEnvelope(BaseModel):
    """Standardized error envelope matching enterprise API specification."""

    model_config = ConfigDict(populate_by_name=True)

    success: bool = False
    message: str
    error: Dict[str, Any] = Field(default_factory=dict)
    meta: Dict[str, Any] = Field(default_factory=dict)


class StandardEnvelope(BaseModel, Generic[T]):
    """Standard successful enterprise response envelope."""

    model_config = ConfigDict(populate_by_name=True)

    success: bool = True
    message: str = "Operation completed successfully."
    data: T
    meta: Optional[Dict[str, Any]] = None


class PaginatedResponse(BaseModel, Generic[T]):
    """Standard paginated response envelope."""

    model_config = ConfigDict(populate_by_name=True)

    success: bool = True
    message: str = "Records retrieved successfully."
    data: List[T]
    meta: PaginationMeta
