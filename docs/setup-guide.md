# Detailed Setup, Testing & Deployment Guide (macOS)

## Running with Full Docker Compose
To run PostgreSQL, FastAPI, and Vite together inside containers:

```bash
docker compose up --build
```

## Running Locally (Recommended for Development)
1. Start only PostgreSQL in Docker:
   ```bash
   docker compose up -d db
   ```
2. Run migrations and start FastAPI:
   ```bash
   cd backend
   source .venv/bin/activate
   alembic upgrade head
   uvicorn app.main:app --reload --port 8000
   ```
3. Start Vite frontend:
   ```bash
   cd frontend
   npm run dev
   ```

## Privacy & Compliance Note
Patient health information (PHI) is sensitive. Before deploying to production, conduct a formal compliance assessment for your jurisdiction (e.g., HIPAA in the US, GDPR in the EU, DPDP in India), enable TLS/HTTPS, rotate `SECRET_KEY`, restrict `CORS_ORIGINS`, and enable encrypted PostgreSQL backups.
