"""Appointment Scheduling API endpoints."""

from __future__ import annotations

from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, NotFoundException
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.appointment import Appointment
from app.models.auth import User
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
)
from app.schemas.common import PaginatedResponse
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _to_response(apt: Appointment) -> AppointmentResponse:
    return AppointmentResponse(
        id=apt.id,
        appointment_number=apt.appointment_number,
        patient_id=apt.patient_id,
        patient_name=f"{apt.patient.first_name} {apt.patient.last_name}",
        patient_mrn=apt.patient.mrn,
        doctor_id=apt.doctor_id,
        doctor_name=apt.doctor.full_name,
        department_id=apt.department_id,
        department_name=apt.department.name if apt.department else None,
        scheduled_date=apt.scheduled_date,
        scheduled_time=apt.scheduled_time,
        duration_minutes=apt.duration_minutes,
        appointment_type=apt.appointment_type,
        status=apt.status,
        reason=apt.reason,
        notes=apt.notes,
        created_at=apt.created_at,
    )


@router.get("", response_model=PaginatedResponse[AppointmentResponse])
def list_appointments(
    doctor_id: Optional[UUID] = Query(default=None),
    patient_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    scheduled_date: Optional[date] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("appointments:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AppointmentResponse]:
    stmt = select(Appointment).where(Appointment.is_deleted.is_(False))
    if doctor_id:
        stmt = stmt.where(Appointment.doctor_id == doctor_id)
    if patient_id:
        stmt = stmt.where(Appointment.patient_id == patient_id)
    if status_filter:
        stmt = stmt.where(Appointment.status == status_filter)
    if scheduled_date:
        stmt = stmt.where(Appointment.scheduled_date == scheduled_date)

    stmt = stmt.order_by(Appointment.scheduled_date.desc(), Appointment.scheduled_time.asc())
    return paginate_query(db, stmt, page, page_size, _to_response)


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    current_user: User = Depends(require_permissions("appointments:write")),
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)
    doctor = db.get(Doctor, payload.doctor_id)
    if doctor is None or not doctor.is_active:
        raise NotFoundException("Doctor", payload.doctor_id)

    conflict = db.scalar(
        select(Appointment).where(
            Appointment.doctor_id == payload.doctor_id,
            Appointment.scheduled_date == payload.scheduled_date,
            Appointment.scheduled_time == payload.scheduled_time,
            Appointment.status.notin_(["cancelled", "no_show"]),
            Appointment.is_deleted.is_(False),
        )
    )
    if conflict is not None:
        raise ConflictException(
            f"{doctor.full_name} already has an appointment at {payload.scheduled_time} on {payload.scheduled_date}."
        )

    apt_num = next_sequence_code(db, Appointment, "appointment_number", "APT")
    apt = Appointment(
        appointment_number=apt_num,
        patient_id=payload.patient_id,
        doctor_id=payload.doctor_id,
        department_id=payload.department_id or doctor.department_id,
        scheduled_date=payload.scheduled_date,
        scheduled_time=payload.scheduled_time,
        duration_minutes=payload.duration_minutes,
        appointment_type=payload.appointment_type,
        status="scheduled",
        reason=payload.reason,
        notes=payload.notes,
    )
    db.add(apt)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_APPOINTMENT",
        resource_type="appointment",
        resource_id=apt.appointment_number,
        details=f"Scheduled {patient.mrn} with {doctor.full_name} on {payload.scheduled_date}",
    )
    db.commit()
    db.refresh(apt)
    ws_manager.emit_event(
        event_type="appointment.created",
        title="Appointment Scheduled",
        message=f"{apt.appointment_number}: {patient.first_name} {patient.last_name} with {doctor.full_name} ({payload.scheduled_date} {payload.scheduled_time})",
        severity="info",
    )
    return _to_response(apt)


@router.patch("/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: UUID,
    payload: AppointmentUpdate,
    current_user: User = Depends(require_permissions("appointments:write")),
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    apt = db.scalar(
        select(Appointment).where(
            Appointment.id == appointment_id, Appointment.is_deleted.is_(False)
        )
    )
    if apt is None:
        raise NotFoundException("Appointment", appointment_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(apt, key, value)

    record_audit(
        db,
        user=current_user,
        action="UPDATE_APPOINTMENT",
        resource_type="appointment",
        resource_id=apt.appointment_number,
        details=f"Updated appointment (status={apt.status})",
    )
    db.commit()
    db.refresh(apt)
    ws_manager.emit_event(
        event_type="appointment.created",
        title="Appointment Scheduled",
        message=f"{apt.appointment_number}: {patient.first_name} {patient.last_name} with {doctor.full_name} ({payload.scheduled_date} {payload.scheduled_time})",
        severity="info",
    )
    return _to_response(apt)
