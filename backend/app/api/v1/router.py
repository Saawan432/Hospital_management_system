"""Top-level API v1 router aggregating all module routers."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admissions,
    appointments,
    auth,
    billing,
    clinical,
    dashboard,
    doctors,
    health,
    inventory,
    laboratory,
    patients,
    pharmacy,
    roles,
    settings,
    users,
    ws,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(roles.router)
api_router.include_router(dashboard.router)
api_router.include_router(patients.router)
api_router.include_router(doctors.router)
api_router.include_router(appointments.router)
api_router.include_router(clinical.router)
api_router.include_router(admissions.router)
api_router.include_router(billing.router)
api_router.include_router(pharmacy.router)
api_router.include_router(laboratory.router)
api_router.include_router(inventory.router)
api_router.include_router(settings.router)
api_router.include_router(ws.router)
