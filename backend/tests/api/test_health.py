"""Tests for Phase 1 health-check and OpenAPI endpoints."""

from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError


def test_health_liveness(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "timestamp" in body
    assert "X-Request-ID" in response.headers


def test_health_readiness_success(client: TestClient) -> None:
    with patch("app.api.v1.endpoints.health.check_db_connection", return_value=True):
        response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["database"] == "connected"


def test_health_readiness_db_unavailable(client: TestClient) -> None:
    with patch(
        "app.api.v1.endpoints.health.check_db_connection",
        side_effect=OperationalError("SELECT 1", {}, Exception("connection refused")),
    ):
        response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "DATABASE_UNAVAILABLE"


def test_openapi_docs_available(client: TestClient) -> None:
    response = client.get("/docs")
    assert response.status_code == 200
    schema_response = client.get("/api/v1/openapi.json")
    assert schema_response.status_code == 200
    assert "/api/v1/health" in schema_response.json()["paths"]
