# Enterprise Hospital Management System (MedCore HMS)

A modular, enterprise-grade Hospital Management System built with **React + TypeScript + Tailwind CSS** on the frontend, **Python + FastAPI + SQLAlchemy + Alembic** on the backend, and **PostgreSQL** for relational data storage.

> **Current Status:** Phase 1 (Foundation) is implemented. Subsequent phases (Authentication & RBAC, Patients/Doctors/Appointments, Clinical/Inpatient, Billing/Pharmacy/Lab/Inventory, Reporting & Hardening) will be built incrementally.

---

## Project Structure

```text
hospital-management-system/
├── frontend/          # React + TypeScript + Vite + Tailwind CSS
├── backend/           # Python + FastAPI + SQLAlchemy + Alembic + Pytest
├── docs/              # Architecture, DB Schema, API, and Setup docs
├── docker-compose.yml # PostgreSQL, Backend, and Frontend containers
└── README.md
```

---

## Beginner-Friendly macOS Setup Guide

If you are new to Python and PostgreSQL, follow these steps in order.

### Prerequisites (macOS)
1. **Node.js 20+** (for the React frontend): verify with `node -v`
2. **Python 3.9+** (3.11+ recommended): verify with `python3 --version`
3. **Docker Desktop for Mac** (runs PostgreSQL without manual OS installation): download from [docker.com](https://www.docker.com/products/docker-desktop/) and verify with `docker --version` and `docker compose version`.

---

### 1. Start PostgreSQL with Docker Compose

From the `hospital-management-system/` root folder:

```bash
docker compose up -d db
```

Check that PostgreSQL is healthy:

```bash
docker compose ps
```

You should see `hms_postgres` with status `healthy`.

---

### 2. Set Up the Python Backend

#### What is a Virtual Environment (`venv`)?
In Python, a **virtual environment** is an isolated folder (`.venv`) inside your project that holds Python packages (`fastapi`, `sqlalchemy`, etc.) just for this project, so they don't conflict with macOS system Python or other projects.

```bash
cd backend

# 1. Create a virtual environment named .venv
python3 -m venv .venv

# 2. Activate it (your terminal prompt will show (.venv))
source .venv/bin/activate

# 3. Upgrade pip and install dependencies
pip install --upgrade pip
pip install -r requirements.txt
```

#### Configure `.env`
Copy the example environment file (already pre-filled for local development):

```bash
cp .env.example .env
```

> **Security Note:** Never commit `.env` to Git. In production, generate a strong `SECRET_KEY` with `openssl rand -hex 32`.

#### Run Database Migrations (Alembic)
**Alembic** tracks changes to your PostgreSQL tables (like Git tracks code changes). Apply the initial migration:

```bash
alembic upgrade head
```

#### Start the FastAPI Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Base URL: `http://localhost:8000/api/v1`
- Swagger UI (interactive API docs): `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`
- Readiness check (verifies PostgreSQL): `http://localhost:8000/api/v1/health/ready`

---

### 3. Set Up the React Frontend

Open a **new terminal tab**:

```bash
cd frontend

# 1. Configure environment variables
cp .env.example .env

# 2. Install Node dependencies
npm install

# 3. Start the Vite dev server
npm run dev
```

Open `http://localhost:5173` in your browser. You should see the **Phase 1 — Foundation & System Health** dashboard showing **Online** for FastAPI and **Connected** for PostgreSQL.

---

### 4. Running Automated Tests

**Backend (Pytest):**
```bash
cd backend
source .venv/bin/activate
pytest -v
```

**Frontend (Vitest + React Testing Library):**
```bash
cd frontend
npm test
```

---

### 5. Troubleshooting Common Issues on macOS

- **`docker: command not found`**: Install Docker Desktop for Mac and ensure it is running (whale icon in the top menu bar).
- **`psycopg` / `OperationalError: connection refused` on port 5432**: Make sure `docker compose up -d db` is running and `hms_postgres` is healthy.
- **`No module named 'app'` when running `alembic` or `pytest`**: Make sure you are inside the `backend/` directory with `.venv` activated (`source .venv/bin/activate`).
- **CORS error in browser**: Ensure `CORS_ORIGINS` in `backend/.env` includes `http://localhost:5173`.

---

## Documentation Index
- [Architecture Overview](docs/architecture.md)
- [Database Schema & Relationships](docs/database-schema.md)
- [REST API Documentation](docs/api-documentation.md)
- [Detailed Setup & Deployment Guide](docs/setup-guide.md)
