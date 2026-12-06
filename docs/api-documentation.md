# REST API Documentation

All API endpoints are versioned under `/api/v1`.

## Interactive Documentation
When the FastAPI backend is running:
- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI JSON**: `http://localhost:8000/api/v1/openapi.json`

## Standardized Error Format
All `4xx` and `5xx` errors return a consistent JSON structure:

```json
{
  "success": false,
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "Database connection is unavailable.",
    "request_id": "a1b2c3d4-..."
  }
}
```

## Phase 1 Endpoints
- `GET /api/v1/health` — Service liveness check (no auth required).
- `GET /api/v1/health/ready` — PostgreSQL connectivity readiness check (returns `200` when connected, `503` when unavailable).
