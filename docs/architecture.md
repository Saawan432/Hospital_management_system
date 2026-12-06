# Architecture Overview

## Backend Layered Architecture (FastAPI)

The backend separates responsibilities into clean layers so business rules never leak into HTTP routing or raw SQL:

1. **Endpoints (`app/api/v1/endpoints/`)**: Handle HTTP requests, query parameters, status codes, and OpenAPI documentation.
2. **Schemas (`app/schemas/`)**: Pydantic models that validate incoming JSON and serialize outgoing responses. Database models are **never** returned directly.
3. **Services (`app/services/`)**: Contain business rules, transaction boundaries, and conflict checks (e.g., appointment overlap, bed double-allocation, stock deduction).
4. **Repositories (`app/repositories/`)**: Encapsulate SQLAlchemy queries against PostgreSQL.
5. **Models (`app/models/`)**: SQLAlchemy ORM classes defining tables, foreign keys, indexes, and constraints.
6. **Core (`app/core/`)**: Configuration (`config.py`), structured JSON logging (`logging.py`), centralized error handling (`exceptions.py`), and security (`security.py`).

## Frontend Architecture (React + TypeScript)

- **`api/`**: Typed Axios client with response error normalization (`NormalizedApiError`).
- **`features/`**: Self-contained domain modules (`auth`, `patients`, `appointments`, etc.).
- **`layouts/` & `components/`**: Reusable responsive sidebar shell, tables, forms, and status/loading/error primitives.
- **`routes/`**: React Router configuration and protected route wrappers (Phase 2).
