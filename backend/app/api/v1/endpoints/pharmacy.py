"""Pharmacy Medicine Inventory and Dispensing API endpoints."""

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
from app.models.clinical import Prescription
from app.models.patient import Patient
from app.models.pharmacy import DispenseRecord, Medicine
from app.schemas.common import PaginatedResponse
from app.schemas.pharmacy import (
    DispenseCreate,
    DispenseRecordResponse,
    MedicineCreate,
    MedicineResponse,
    MedicineUpdate,
)
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/pharmacy", tags=["Pharmacy"])


def _med_to_response(med: Medicine) -> MedicineResponse:
    return MedicineResponse(
        id=med.id,
        sku=med.sku,
        name=med.name,
        generic_name=med.generic_name,
        category=med.category,
        manufacturer=med.manufacturer,
        batch_number=med.batch_number,
        expiry_date=med.expiry_date,
        unit=med.unit,
        stock_quantity=med.stock_quantity,
        reorder_level=med.reorder_level,
        unit_price=med.unit_price,
        is_active=med.is_active,
        is_low_stock=med.stock_quantity <= med.reorder_level,
        created_at=med.created_at,
    )


def _dispense_to_response(rec: DispenseRecord) -> DispenseRecordResponse:
    return DispenseRecordResponse(
        id=rec.id,
        medicine_id=rec.medicine_id,
        medicine_name=rec.medicine.name,
        patient_id=rec.patient_id,
        patient_name=f"{rec.patient.first_name} {rec.patient.last_name}",
        prescription_id=rec.prescription_id,
        quantity=rec.quantity,
        unit_price=rec.unit_price,
        total_price=rec.total_price,
        dispensed_at=rec.dispensed_at,
        notes=rec.notes,
    )


@router.get("/medicines", response_model=PaginatedResponse[MedicineResponse])
def list_medicines(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    low_stock_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("pharmacy:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[MedicineResponse]:
    stmt = select(Medicine)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Medicine.name.ilike(term),
                Medicine.generic_name.ilike(term),
                Medicine.sku.ilike(term),
                Medicine.batch_number.ilike(term),
            )
        )
    if category:
        stmt = stmt.where(Medicine.category == category)
    if low_stock_only:
        stmt = stmt.where(Medicine.stock_quantity <= Medicine.reorder_level)
    stmt = stmt.order_by(Medicine.name.asc())
    return paginate_query(db, stmt, page, page_size, _med_to_response)


@router.post("/medicines", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(
    payload: MedicineCreate,
    current_user: User = Depends(require_permissions("pharmacy:write")),
    db: Session = Depends(get_db),
) -> MedicineResponse:
    sku = next_sequence_code(db, Medicine, "sku", "MED")
    med = Medicine(sku=sku, **payload.model_dump())
    db.add(med)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="ADD_MEDICINE",
        resource_type="medicine",
        resource_id=med.sku,
        details=f"Added {med.name} (qty={med.stock_quantity})",
    )
    db.commit()
    db.refresh(med)
    return _med_to_response(med)


@router.patch("/medicines/{medicine_id}", response_model=MedicineResponse)
def update_medicine(
    medicine_id: UUID,
    payload: MedicineUpdate,
    current_user: User = Depends(require_permissions("pharmacy:write")),
    db: Session = Depends(get_db),
) -> MedicineResponse:
    med = db.get(Medicine, medicine_id)
    if med is None:
        raise NotFoundException("Medicine", medicine_id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(med, k, v)
    record_audit(
        db,
        user=current_user,
        action="UPDATE_MEDICINE",
        resource_type="medicine",
        resource_id=med.sku,
        details=f"Updated {med.name} (qty={med.stock_quantity})",
    )
    db.commit()
    db.refresh(med)
    return _med_to_response(med)


@router.post(
    "/medicines/{medicine_id}/dispense",
    response_model=DispenseRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def dispense_medicine(
    medicine_id: UUID,
    payload: DispenseCreate,
    current_user: User = Depends(require_permissions("pharmacy:write")),
    db: Session = Depends(get_db),
) -> DispenseRecordResponse:
    med = db.get(Medicine, medicine_id)
    if med is None:
        raise NotFoundException("Medicine", medicine_id)
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)
    if med.stock_quantity < payload.quantity:
        raise ConflictException(
            f"Insufficient stock for {med.name}: available {med.stock_quantity}, requested {payload.quantity}."
        )

    med.stock_quantity -= payload.quantity
    if payload.prescription_id:
        rx = db.get(Prescription, payload.prescription_id)
        if rx:
            rx.status = "dispensed"

    total_price = med.unit_price * payload.quantity
    rec = DispenseRecord(
        medicine_id=med.id,
        prescription_id=payload.prescription_id,
        patient_id=patient.id,
        dispensed_by_id=current_user.id,
        quantity=payload.quantity,
        unit_price=med.unit_price,
        total_price=total_price,
        notes=payload.notes,
    )
    db.add(rec)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="DISPENSE_MEDICINE",
        resource_type="medicine",
        resource_id=med.sku,
        details=f"Dispensed {payload.quantity} x {med.name} to {patient.mrn}",
    )
    db.commit()
    db.refresh(rec)
    if med.stock_quantity <= med.reorder_level:
        ws_manager.emit_event(
            event_type="pharmacy.low_stock",
            title="Low Pharmacy Stock Alert",
            message=f"{med.name} ({med.sku}) has only {med.stock_quantity} {med.unit}(s) left.",
            severity="warning",
        )
    return _dispense_to_response(rec)


@router.get("/dispense-records", response_model=PaginatedResponse[DispenseRecordResponse])
def list_dispense_records(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("pharmacy:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[DispenseRecordResponse]:
    stmt = select(DispenseRecord).order_by(DispenseRecord.dispensed_at.desc())
    return paginate_query(db, stmt, page, page_size, _dispense_to_response)
