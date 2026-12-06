"""Shared Pydantic response schemas used across API modules."""

from __future__ import annotations

from datetime import datetime
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class HealthResponse(BaseModel):
    """Liveness health-check response."""

    status: str = Field(..., examples=["ok"])
    service: str = Field(..., examples=["Enterprise Hospital Management System"])
    version: str = Field(..., examples=["0.1.0"])
    environment: str = Field(..., examples=["development"])
    timestamp: datetime


class ReadinessResponse(BaseModel):
    """Readiness health-check response including database connectivity."""

    status: str = Field(..., examples=["ready"])
    database: str = Field(..., examples=["connected"])
    timestamp: datetime


class ErrorDetail(BaseModel):
    """Standardized error payload returned on 4xx/5xx responses."""

    code: str = Field(..., examples=["RESOURCE_NOT_FOUND"])
    message: str = Field(..., examples=["Patient with identifier '123' was not found."])
    request_id: Optional[str] = None
    details: Optional[object] = None


class ErrorResponse(BaseModel):
    """Wrapper for all standardized API error responses."""

    success: bool = False
    error: ErrorDetail


class PaginatedResponse(BaseModel, Generic[T]):
    """Standardized pagination envelope for list endpoints."""

    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int
