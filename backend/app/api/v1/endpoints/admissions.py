"""Ward, Bed, and Inpatient Admission API endpoints."""

from __future__ import annotations

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, NotFoundException
from app.db.base import utc_now
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.admission import Admission, Bed, Ward
from app.models.auth import User
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.admission import (
    AdmissionCreate,
    AdmissionDischargeRequest,
    AdmissionResponse,
    AdmissionTransferRequest,
    BedCreate,
    BedResponse,
    BedUpdate,
    WardCreate,
    WardResponse,
)
from app.schemas.common import PaginatedResponse
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(tags=["Admissions & Beds"])


def _bed_to_response(bed: Bed) -> BedResponse:
    return BedResponse(
        id=bed.id,
        ward_id=bed.ward_id,
        ward_name=bed.ward.name if bed.ward else None,
        bed_number=bed.bed_number,
        room_number=bed.room_number,
        status=bed.status,
        notes=bed.notes,
    )


def _ward_to_response(ward: Ward) -> WardResponse:
    return WardResponse(
        id=ward.id,
        name=ward.name,
        code=ward.code,
        ward_type=ward.ward_type,
        floor=ward.floor,
        daily_rate=ward.daily_rate,
        description=ward.description,
        is_active=ward.is_active,
        beds=[_bed_to_response(b) for b in ward.beds],
    )


def _admission_to_response(adm: Admission) -> AdmissionResponse:
    return AdmissionResponse(
        id=adm.id,
        admission_number=adm.admission_number,
        patient_id=adm.patient_id,
        patient_name=f"{adm.patient.first_name} {adm.patient.last_name}",
        patient_mrn=adm.patient.mrn,
        doctor_id=adm.doctor_id,
        doctor_name=adm.doctor.full_name,
        bed_id=adm.bed_id,
        bed_number=adm.bed.bed_number,
        ward_name=adm.bed.ward.name if adm.bed.ward else "",
        admitted_at=adm.admitted_at,
        discharged_at=adm.discharged_at,
        status=adm.status,
        admission_reason=adm.admission_reason,
        diagnosis_on_admission=adm.diagnosis_on_admission,
        discharge_summary=adm.discharge_summary,
    )


@router.get("/wards", response_model=List[WardResponse])
def list_wards(
    _: User = Depends(require_permissions("admissions:read")),
    db: Session = Depends(get_db),
) -> List[WardResponse]:
    wards = db.scalars(select(Ward).order_by(Ward.name.asc())).all()
    return [_ward_to_response(w) for w in wards]


@router.post("/wards", response_model=WardResponse, status_code=status.HTTP_201_CREATED)
def create_ward(
    payload: WardCreate,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> WardResponse:
    if db.scalar(select(Ward).where(Ward.code == payload.code)) is not None:
        raise ConflictException(f"Ward with code '{payload.code}' already exists.")
    ward = Ward(hospital_id=current_user.hospital_id, **payload.model_dump())
    db.add(ward)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_WARD",
        resource_type="ward",
        resource_id=ward.code,
        details=f"Created ward {ward.name}",
    )
    db.commit()
    db.refresh(ward)
    return _ward_to_response(ward)


@router.get("/beds", response_model=List[BedResponse])
def list_beds(
    ward_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    _: User = Depends(require_permissions("admissions:read")),
    db: Session = Depends(get_db),
) -> List[BedResponse]:
    stmt = select(Bed)
    if ward_id:
        stmt = stmt.where(Bed.ward_id == ward_id)
    if status_filter:
        stmt = stmt.where(Bed.status == status_filter)
    beds = db.scalars(stmt.order_by(Bed.bed_number.asc())).all()
    return [_bed_to_response(b) for b in beds]


@router.post("/beds", response_model=BedResponse, status_code=status.HTTP_201_CREATED)
def create_bed(
    payload: BedCreate,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> BedResponse:
    ward = db.get(Ward, payload.ward_id)
    if ward is None:
        raise NotFoundException("Ward", payload.ward_id)
    bed = Bed(**payload.model_dump(), status="available")
    db.add(bed)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_BED",
        resource_type="bed",
        resource_id=bed.bed_number,
        details=f"Added bed {bed.bed_number} to ward {ward.name}",
    )
    db.commit()
    db.refresh(bed)
    return _bed_to_response(bed)


@router.patch("/beds/{bed_id}", response_model=BedResponse)
def update_bed(
    bed_id: UUID,
    payload: BedUpdate,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> BedResponse:
    bed = db.get(Bed, bed_id)
    if bed is None:
        raise NotFoundException("Bed", bed_id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(bed, k, v)
    record_audit(
        db,
        user=current_user,
        action="UPDATE_BED",
        resource_type="bed",
        resource_id=bed.bed_number,
        details=f"Updated bed status to {bed.status}",
    )
    db.commit()
    db.refresh(bed)
    return _bed_to_response(bed)


@router.get("/admissions", response_model=PaginatedResponse[AdmissionResponse])
def list_admissions(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    patient_id: Optional[UUID] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("admissions:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AdmissionResponse]:
    stmt = select(Admission).where(Admission.is_deleted.is_(False))
    if status_filter:
        stmt = stmt.where(Admission.status == status_filter)
    if patient_id:
        stmt = stmt.where(Admission.patient_id == patient_id)
    stmt = stmt.order_by(Admission.admitted_at.desc())
    return paginate_query(db, stmt, page, page_size, _admission_to_response)


@router.post("/admissions", response_model=AdmissionResponse, status_code=status.HTTP_201_CREATED)
def admit_patient(
    payload: AdmissionCreate,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> AdmissionResponse:
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)
    doctor = db.get(Doctor, payload.doctor_id)
    if doctor is None:
        raise NotFoundException("Doctor", payload.doctor_id)
    bed = db.get(Bed, payload.bed_id)
    if bed is None:
        raise NotFoundException("Bed", payload.bed_id)
    if bed.status != "available":
        raise ConflictException(f"Bed {bed.bed_number} is currently '{bed.status}'.")

    bed.status = "occupied"
    adm_num = next_sequence_code(db, Admission, "admission_number", "ADM")
    admission = Admission(
        admission_number=adm_num,
        patient_id=payload.patient_id,
        doctor_id=payload.doctor_id,
        bed_id=payload.bed_id,
        admission_reason=payload.admission_reason,
        diagnosis_on_admission=payload.diagnosis_on_admission,
        status="admitted",
    )
    db.add(admission)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="ADMIT_PATIENT",
        resource_type="admission",
        resource_id=admission.admission_number,
        details=f"Admitted {patient.mrn} to bed {bed.bed_number}",
    )
    db.commit()
    db.refresh(admission)
    ws_manager.emit_event(
        event_type="admission.admitted",
        title="Patient Admitted",
        message=f"{admission.admission_number}: {patient.first_name} {patient.last_name} assigned to Bed {bed.bed_number}",
        severity="warning",
    )
    return _admission_to_response(admission)


@router.post("/admissions/{admission_id}/transfer", response_model=AdmissionResponse)
def transfer_patient(
    admission_id: UUID,
    payload: AdmissionTransferRequest,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> AdmissionResponse:
    admission = db.get(Admission, admission_id)
    if admission is None or admission.is_deleted:
        raise NotFoundException("Admission", admission_id)
    if admission.status == "discharged":
        raise ConflictException("Cannot transfer a discharged patient.")

    new_bed = db.get(Bed, payload.new_bed_id)
    if new_bed is None:
        raise NotFoundException("Bed", payload.new_bed_id)
    if new_bed.status != "available":
        raise ConflictException(f"Target bed {new_bed.bed_number} is '{new_bed.status}'.")

    old_bed = admission.bed
    old_bed.status = "available"
    new_bed.status = "occupied"
    admission.bed_id = new_bed.id
    admission.status = "transferred"

    record_audit(
        db,
        user=current_user,
        action="TRANSFER_BED",
        resource_type="admission",
        resource_id=admission.admission_number,
        details=f"Transferred from {old_bed.bed_number} to {new_bed.bed_number}",
    )
    db.commit()
    db.refresh(admission)
    return _admission_to_response(admission)


@router.post("/admissions/{admission_id}/discharge", response_model=AdmissionResponse)
def discharge_patient(
    admission_id: UUID,
    payload: AdmissionDischargeRequest,
    current_user: User = Depends(require_permissions("admissions:write")),
    db: Session = Depends(get_db),
) -> AdmissionResponse:
    admission = db.get(Admission, admission_id)
    if admission is None or admission.is_deleted:
        raise NotFoundException("Admission", admission_id)
    if admission.status == "discharged":
        raise ConflictException("Patient is already discharged.")

    admission.status = "discharged"
    admission.discharged_at = utc_now()
    admission.discharge_summary = payload.discharge_summary
    admission.bed.status = "available"

    record_audit(
        db,
        user=current_user,
        action="DISCHARGE_PATIENT",
        resource_type="admission",
        resource_id=admission.admission_number,
        details=f"Discharged patient from bed {admission.bed.bed_number}",
    )
    db.commit()
    db.refresh(admission)
    ws_manager.emit_event(
        event_type="admission.discharged",
        title="Patient Discharged",
        message=f"{admission.admission_number} discharged (Bed {admission.bed.bed_number} now available)",
        severity="success",
    )
    return _admission_to_response(admission)
