"""Laboratory Test Orders, Sample Tracking, and Results API endpoints."""

from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundException
from app.db.base import utc_now
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.doctor import Doctor
from app.models.laboratory import LabTestOrder
from app.models.patient import Patient
from app.schemas.common import PaginatedResponse
from app.schemas.laboratory import LabOrderCreate, LabOrderResponse, LabOrderUpdate
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/laboratory", tags=["Laboratory"])


def _to_response(order: LabTestOrder) -> LabOrderResponse:
    return LabOrderResponse(
        id=order.id,
        order_number=order.order_number,
        patient_id=order.patient_id,
        patient_name=f"{order.patient.first_name} {order.patient.last_name}",
        patient_mrn=order.patient.mrn,
        doctor_id=order.doctor_id,
        doctor_name=order.doctor.full_name if order.doctor else None,
        test_name=order.test_name,
        test_category=order.test_category,
        sample_type=order.sample_type,
        sample_id=order.sample_id,
        priority=order.priority,
        status=order.status,
        ordered_at=order.ordered_at,
        collected_at=order.collected_at,
        completed_at=order.completed_at,
        result_value=order.result_value,
        reference_range=order.reference_range,
        result_summary=order.result_summary,
        is_abnormal=order.is_abnormal,
        notes=order.notes,
    )


@router.get("/orders", response_model=PaginatedResponse[LabOrderResponse])
def list_lab_orders(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("laboratory:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[LabOrderResponse]:
    stmt = select(LabTestOrder)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                LabTestOrder.order_number.ilike(term),
                LabTestOrder.test_name.ilike(term),
                LabTestOrder.sample_id.ilike(term),
            )
        )
    if status_filter:
        stmt = stmt.where(LabTestOrder.status == status_filter)
    if priority:
        stmt = stmt.where(LabTestOrder.priority == priority)
    stmt = stmt.order_by(LabTestOrder.ordered_at.desc())
    return paginate_query(db, stmt, page, page_size, _to_response)


@router.post("/orders", response_model=LabOrderResponse, status_code=status.HTTP_201_CREATED)
def create_lab_order(
    payload: LabOrderCreate,
    current_user: User = Depends(require_permissions("laboratory:write")),
    db: Session = Depends(get_db),
) -> LabOrderResponse:
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)
    if payload.doctor_id and db.get(Doctor, payload.doctor_id) is None:
        raise NotFoundException("Doctor", payload.doctor_id)

    order_num = next_sequence_code(db, LabTestOrder, "order_number", "LAB")
    order = LabTestOrder(order_number=order_num, **payload.model_dump())
    db.add(order)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_LAB_ORDER",
        resource_type="lab_order",
        resource_id=order.order_number,
        details=f"Ordered {order.test_name} ({order.priority}) for {patient.mrn}",
    )
    db.commit()
    db.refresh(order)
    ws_manager.emit_event(
        event_type="lab.order_created",
        title="New Lab Order",
        message=f"{order.order_number}: {order.test_name} ({order.priority.upper()}) for {patient.mrn}",
        severity="warning" if order.priority in ("stat", "urgent") else "info",
    )
    return _to_response(order)


@router.patch("/orders/{order_id}", response_model=LabOrderResponse)
def update_lab_order(
    order_id: UUID,
    payload: LabOrderUpdate,
    current_user: User = Depends(require_permissions("laboratory:write")),
    db: Session = Depends(get_db),
) -> LabOrderResponse:
    order = db.get(LabTestOrder, order_id)
    if order is None:
        raise NotFoundException("LabTestOrder", order_id)

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(order, k, v)

    if data.get("status") == "sample_collected" and order.collected_at is None:
        order.collected_at = utc_now()
    if data.get("status") == "completed":
        order.completed_at = utc_now()
        order.verified_by_id = current_user.id

    record_audit(
        db,
        user=current_user,
        action="UPDATE_LAB_ORDER",
        resource_type="lab_order",
        resource_id=order.order_number,
        details=f"Updated lab order status to {order.status}",
    )
    db.commit()
    db.refresh(order)
    ws_manager.emit_event(
        event_type="lab.order_updated",
        title=f"Lab Order {order.status.replace('_', ' ').title()}",
        message=f"{order.order_number}: {order.test_name}",
        severity="danger" if order.is_abnormal else "success",
    )
    return _to_response(order)
