"""Patient Management API endpoints."""

from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db.base import utc_now
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.patient import Patient
from app.schemas.common import PaginatedResponse
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query
from app.core.exceptions import NotFoundException

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.get("", response_model=PaginatedResponse[PatientResponse])
def list_patients(
    search: Optional[str] = Query(default=None),
    gender: Optional[str] = Query(default=None),
    blood_group: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("patients:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PatientResponse]:
    stmt = select(Patient).where(Patient.is_deleted.is_(False))
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Patient.mrn.ilike(term),
                Patient.first_name.ilike(term),
                Patient.last_name.ilike(term),
                Patient.phone.ilike(term),
                Patient.email.ilike(term),
            )
        )
    if gender:
        stmt = stmt.where(Patient.gender == gender)
    if blood_group:
        stmt = stmt.where(Patient.blood_group == blood_group)
    if is_active is not None:
        stmt = stmt.where(Patient.is_active == is_active)

    stmt = stmt.order_by(Patient.created_at.desc())
    return paginate_query(db, stmt, page, page_size, PatientResponse.model_validate)


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    current_user: User = Depends(require_permissions("patients:write")),
    db: Session = Depends(get_db),
) -> PatientResponse:
    mrn = next_sequence_code(db, Patient, "mrn", "PAT")
    patient = Patient(
        mrn=mrn,
        hospital_id=current_user.hospital_id,
        **payload.model_dump(),
    )
    db.add(patient)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_PATIENT",
        resource_type="patient",
        resource_id=patient.mrn,
        details=f"Registered patient {patient.first_name} {patient.last_name}",
    )
    db.commit()
    db.refresh(patient)
    ws_manager.emit_event(
        event_type="patient.created",
        title="New Patient Registered",
        message=f"{patient.first_name} {patient.last_name} ({patient.mrn})",
        severity="info",
    )
    return PatientResponse.model_validate(patient)


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: UUID,
    _: User = Depends(require_permissions("patients:read")),
    db: Session = Depends(get_db),
) -> PatientResponse:
    patient = db.scalar(
        select(Patient).where(Patient.id == patient_id, Patient.is_deleted.is_(False))
    )
    if patient is None:
        raise NotFoundException("Patient", patient_id)
    return PatientResponse.model_validate(patient)


@router.patch("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: UUID,
    payload: PatientUpdate,
    current_user: User = Depends(require_permissions("patients:write")),
    db: Session = Depends(get_db),
) -> PatientResponse:
    patient = db.scalar(
        select(Patient).where(Patient.id == patient_id, Patient.is_deleted.is_(False))
    )
    if patient is None:
        raise NotFoundException("Patient", patient_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, key, value)

    record_audit(
        db,
        user=current_user,
        action="UPDATE_PATIENT",
        resource_type="patient",
        resource_id=patient.mrn,
        details="Updated patient demographics/medical profile",
    )
    db.commit()
    db.refresh(patient)
    ws_manager.emit_event(
        event_type="patient.created",
        title="New Patient Registered",
        message=f"{patient.first_name} {patient.last_name} ({patient.mrn})",
        severity="info",
    )
    return PatientResponse.model_validate(patient)


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(
    patient_id: UUID,
    current_user: User = Depends(require_permissions("patients:write")),
    db: Session = Depends(get_db),
) -> None:
    patient = db.scalar(
        select(Patient).where(Patient.id == patient_id, Patient.is_deleted.is_(False))
    )
    if patient is None:
        raise NotFoundException("Patient", patient_id)

    patient.is_deleted = True
    patient.deleted_at = utc_now()
    patient.is_active = False
    record_audit(
        db,
        user=current_user,
        action="ARCHIVE_PATIENT",
        resource_type="patient",
        resource_id=patient.mrn,
        details="Soft-deleted patient record",
    )
    db.commit()
