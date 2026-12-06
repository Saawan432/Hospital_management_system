"""Doctor Management API endpoints."""

from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, NotFoundException
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.doctor import Doctor
from app.models.hospital import Department
from app.schemas.common import PaginatedResponse
from app.schemas.doctor import DoctorCreate, DoctorResponse, DoctorUpdate
from app.services.audit_service import record_audit
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/doctors", tags=["Doctors"])


def _to_response(doc: Doctor) -> DoctorResponse:
    return DoctorResponse(
        id=doc.id,
        employee_code=doc.employee_code,
        department_id=doc.department_id,
        department_name=doc.department.name if doc.department else None,
        full_name=doc.full_name,
        email=doc.email,
        phone=doc.phone,
        specialization=doc.specialization,
        qualification=doc.qualification,
        license_number=doc.license_number,
        consultation_fee=doc.consultation_fee,
        available_days=doc.available_days,
        shift_start=doc.shift_start,
        shift_end=doc.shift_end,
        slot_duration_minutes=doc.slot_duration_minutes,
        bio=doc.bio,
        is_available=doc.is_available,
        is_active=doc.is_active,
        created_at=doc.created_at,
    )


@router.get("", response_model=PaginatedResponse[DoctorResponse])
def list_doctors(
    search: Optional[str] = Query(default=None),
    department_id: Optional[UUID] = Query(default=None),
    is_available: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("doctors:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[DoctorResponse]:
    stmt = select(Doctor)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Doctor.full_name.ilike(term),
                Doctor.specialization.ilike(term),
                Doctor.employee_code.ilike(term),
                Doctor.email.ilike(term),
            )
        )
    if department_id:
        stmt = stmt.where(Doctor.department_id == department_id)
    if is_available is not None:
        stmt = stmt.where(Doctor.is_available == is_available)

    stmt = stmt.order_by(Doctor.full_name.asc())
    return paginate_query(db, stmt, page, page_size, _to_response)


@router.post("", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
def create_doctor(
    payload: DoctorCreate,
    current_user: User = Depends(require_permissions("doctors:write")),
    db: Session = Depends(get_db),
) -> DoctorResponse:
    if db.scalar(select(Doctor).where(Doctor.email == payload.email)) is not None:
        raise ConflictException("A doctor with this email already exists.")
    if payload.department_id and db.get(Department, payload.department_id) is None:
        raise NotFoundException("Department", payload.department_id)

    code = next_sequence_code(db, Doctor, "employee_code", "DOC", width=3)
    doctor = Doctor(
        employee_code=code,
        hospital_id=current_user.hospital_id,
        **payload.model_dump(),
    )
    db.add(doctor)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_DOCTOR",
        resource_type="doctor",
        resource_id=doctor.employee_code,
        details=f"Added doctor {doctor.full_name} ({doctor.specialization})",
    )
    db.commit()
    db.refresh(doctor)
    return _to_response(doctor)


@router.patch("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: UUID,
    payload: DoctorUpdate,
    current_user: User = Depends(require_permissions("doctors:write")),
    db: Session = Depends(get_db),
) -> DoctorResponse:
    doctor = db.get(Doctor, doctor_id)
    if doctor is None:
        raise NotFoundException("Doctor", doctor_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(doctor, key, value)

    record_audit(
        db,
        user=current_user,
        action="UPDATE_DOCTOR",
        resource_type="doctor",
        resource_id=doctor.employee_code,
        details=f"Updated profile/schedule for {doctor.full_name}",
    )
    db.commit()
    db.refresh(doctor)
    return _to_response(doctor)
