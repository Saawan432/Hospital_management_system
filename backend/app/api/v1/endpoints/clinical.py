"""Electronic Medical Records (EMR): Encounters and Prescriptions API endpoints."""

from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundException
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.clinical import Encounter, Prescription
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.clinical import (
    EncounterCreate,
    EncounterResponse,
    EncounterUpdate,
    PrescriptionResponse,
)
from app.schemas.common import PaginatedResponse
from app.services.audit_service import record_audit
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/clinical", tags=["Clinical / EMR"])


def _rx_to_response(rx: Prescription) -> PrescriptionResponse:
    return PrescriptionResponse(
        id=rx.id,
        encounter_id=rx.encounter_id,
        patient_id=rx.patient_id,
        patient_name=f"{rx.patient.first_name} {rx.patient.last_name}" if rx.patient else None,
        doctor_id=rx.doctor_id,
        doctor_name=rx.doctor.full_name if rx.doctor else None,
        medication_name=rx.medication_name,
        dosage=rx.dosage,
        frequency=rx.frequency,
        duration_days=rx.duration_days,
        instructions=rx.instructions,
        status=rx.status,
        created_at=rx.created_at,
    )


def _enc_to_response(enc: Encounter) -> EncounterResponse:
    return EncounterResponse(
        id=enc.id,
        encounter_number=enc.encounter_number,
        patient_id=enc.patient_id,
        patient_name=f"{enc.patient.first_name} {enc.patient.last_name}",
        patient_mrn=enc.patient.mrn,
        doctor_id=enc.doctor_id,
        doctor_name=enc.doctor.full_name,
        appointment_id=enc.appointment_id,
        chief_complaint=enc.chief_complaint,
        blood_pressure=enc.blood_pressure,
        heart_rate=enc.heart_rate,
        temperature_c=enc.temperature_c,
        spo2=enc.spo2,
        weight_kg=enc.weight_kg,
        diagnosis=enc.diagnosis,
        clinical_notes=enc.clinical_notes,
        treatment_plan=enc.treatment_plan,
        follow_up_date=enc.follow_up_date,
        status=enc.status,
        prescriptions=[_rx_to_response(rx) for rx in enc.prescriptions],
        created_at=enc.created_at,
    )


@router.get("/encounters", response_model=PaginatedResponse[EncounterResponse])
def list_encounters(
    patient_id: Optional[UUID] = Query(default=None),
    doctor_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("clinical:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[EncounterResponse]:
    stmt = select(Encounter).where(Encounter.is_deleted.is_(False))
    if patient_id:
        stmt = stmt.where(Encounter.patient_id == patient_id)
    if doctor_id:
        stmt = stmt.where(Encounter.doctor_id == doctor_id)
    if status_filter:
        stmt = stmt.where(Encounter.status == status_filter)
    stmt = stmt.order_by(Encounter.created_at.desc())
    return paginate_query(db, stmt, page, page_size, _enc_to_response)


@router.post("/encounters", response_model=EncounterResponse, status_code=status.HTTP_201_CREATED)
def create_encounter(
    payload: EncounterCreate,
    current_user: User = Depends(require_permissions("clinical:write")),
    db: Session = Depends(get_db),
) -> EncounterResponse:
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)
    doctor = db.get(Doctor, payload.doctor_id)
    if doctor is None:
        raise NotFoundException("Doctor", payload.doctor_id)

    enc_num = next_sequence_code(db, Encounter, "encounter_number", "ENC")
    enc_data = payload.model_dump(exclude={"prescriptions"})
    encounter = Encounter(encounter_number=enc_num, **enc_data)
    db.add(encounter)
    db.flush()

    for rx in payload.prescriptions:
        db.add(
            Prescription(
                encounter_id=encounter.id,
                patient_id=payload.patient_id,
                doctor_id=payload.doctor_id,
                **rx.model_dump(),
            )
        )

    record_audit(
        db,
        user=current_user,
        action="CREATE_ENCOUNTER",
        resource_type="encounter",
        resource_id=encounter.encounter_number,
        details=f"Recorded clinical encounter for {patient.mrn}",
    )
    db.commit()
    db.refresh(encounter)
    return _enc_to_response(encounter)


@router.patch("/encounters/{encounter_id}", response_model=EncounterResponse)
def update_encounter(
    encounter_id: UUID,
    payload: EncounterUpdate,
    current_user: User = Depends(require_permissions("clinical:write")),
    db: Session = Depends(get_db),
) -> EncounterResponse:
    encounter = db.scalar(
        select(Encounter).where(Encounter.id == encounter_id, Encounter.is_deleted.is_(False))
    )
    if encounter is None:
        raise NotFoundException("Encounter", encounter_id)

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(encounter, key, value)

    record_audit(
        db,
        user=current_user,
        action="UPDATE_ENCOUNTER",
        resource_type="encounter",
        resource_id=encounter.encounter_number,
        details=f"Updated clinical encounter ({encounter.status})",
    )
    db.commit()
    db.refresh(encounter)
    return _enc_to_response(encounter)


@router.get("/prescriptions", response_model=PaginatedResponse[PrescriptionResponse])
def list_prescriptions(
    patient_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("clinical:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PrescriptionResponse]:
    stmt = select(Prescription)
    if patient_id:
        stmt = stmt.where(Prescription.patient_id == patient_id)
    if status_filter:
        stmt = stmt.where(Prescription.status == status_filter)
    stmt = stmt.order_by(Prescription.created_at.desc())
    return paginate_query(db, stmt, page, page_size, _rx_to_response)
