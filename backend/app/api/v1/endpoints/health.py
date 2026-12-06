"""Health-check endpoints for liveness and PostgreSQL readiness."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, status
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.core.exceptions import AppException
from app.db.session import check_db_connection
from app.schemas.common import ErrorResponse, HealthResponse, ReadinessResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/health", tags=["Health"])


@router.get(
    "",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Service liveness check",
    description=(
        "Verifies that the FastAPI application process is running and able to "
        "respond to HTTP requests. No authentication required."
    ),
)
def get_health() -> HealthResponse:
    """Return service liveness metadata."""
    return HealthResponse(
        status="ok",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp=datetime.now(timezone.utc),
    )


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": ErrorResponse,
            "description": "PostgreSQL database is unreachable.",
        }
    },
    summary="Service & database readiness check",
    description=(
        "Executes a lightweight `SELECT 1` query against PostgreSQL to confirm "
        "that the backend can connect to the database. No authentication required."
    ),
)
def get_readiness() -> ReadinessResponse:
    """Verify PostgreSQL connectivity and return readiness status."""
    try:
        check_db_connection()
    except SQLAlchemyError as exc:
        logger.error("Database readiness check failed: %s", exc)
        raise AppException(
            message="Database connection is unavailable.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            error_code="DATABASE_UNAVAILABLE",
        ) from exc

    return ReadinessResponse(
        status="ready",
        database="connected",
        timestamp=datetime.now(timezone.utc),
    )
