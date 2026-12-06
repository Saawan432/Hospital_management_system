"""Dashboard KPIs, Reports Analytics, and Audit Logs API endpoints."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import get_current_user, require_permissions
from app.models.admission import Admission, Bed, Ward
from app.models.appointment import Appointment
from app.models.audit import AuditLog
from app.models.auth import User
from app.models.billing import Invoice, InvoiceItem
from app.models.doctor import Doctor
from app.models.inventory import InventoryItem
from app.models.laboratory import LabTestOrder
from app.models.patient import Patient
from app.models.pharmacy import Medicine
from app.schemas.common import PaginatedResponse
from app.schemas.dashboard import (
    AuditLogResponse,
    ChartPoint,
    DashboardActivityItem,
    DashboardSummaryResponse,
)
from app.utils.pagination import paginate_query

router = APIRouter(tags=["Dashboard & Reports"])


@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    today = date.today()

    total_patients = int(
        db.scalar(select(func.count(Patient.id)).where(Patient.is_deleted.is_(False))) or 0
    )
    total_doctors = int(
        db.scalar(select(func.count(Doctor.id)).where(Doctor.is_active.is_(True))) or 0
    )
    appointments_today = int(
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.scheduled_date == today,
                Appointment.is_deleted.is_(False),
            )
        )
        or 0
    )
    active_admissions = int(
        db.scalar(
            select(func.count(Admission.id)).where(
                Admission.status.in_(["admitted", "transferred"]),
                Admission.is_deleted.is_(False),
            )
        )
        or 0
    )
    total_beds = int(db.scalar(select(func.count(Bed.id))) or 0)
    occupied_beds = int(
        db.scalar(select(func.count(Bed.id)).where(Bed.status == "occupied")) or 0
    )
    bed_occupancy_rate = (
        round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0
    )

    total_revenue = Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Invoice.paid_amount), 0)).where(
                Invoice.is_deleted.is_(False)
            )
        )
        or 0
    )
    total_billed = Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Invoice.total_amount), 0)).where(
                Invoice.is_deleted.is_(False), Invoice.status != "cancelled"
            )
        )
        or 0
    )
    outstanding_balance = max(Decimal("0.00"), total_billed - total_revenue)

    pending_lab_orders = int(
        db.scalar(
            select(func.count(LabTestOrder.id)).where(
                LabTestOrder.status.in_(["ordered", "sample_collected", "processing"])
            )
        )
        or 0
    )
    low_stock_meds = int(
        db.scalar(
            select(func.count(Medicine.id)).where(
                Medicine.stock_quantity <= Medicine.reorder_level
            )
        )
        or 0
    )
    low_stock_supplies = int(
        db.scalar(
            select(func.count(InventoryItem.id)).where(
                InventoryItem.stock_quantity <= InventoryItem.reorder_level
            )
        )
        or 0
    )

    # Appointments by status
    appt_rows = db.execute(
        select(Appointment.status, func.count(Appointment.id))
        .where(Appointment.is_deleted.is_(False))
        .group_by(Appointment.status)
    ).all()
    appointments_by_status: Dict[str, int] = {row[0]: int(row[1]) for row in appt_rows}

    # Revenue by invoice item category
    rev_rows = db.execute(
        select(InvoiceItem.category, func.coalesce(func.sum(InvoiceItem.total_price), 0))
        .group_by(InvoiceItem.category)
    ).all()
    revenue_by_category: List[ChartPoint] = [
        ChartPoint(label=str(row[0]).title(), value=float(row[1])) for row in rev_rows
    ]

    # Ward occupancy breakdown
    wards = db.scalars(select(Ward).order_by(Ward.name.asc())).all()
    ward_occupancy: List[ChartPoint] = []
    for w in wards:
        total_w = len(w.beds)
        occ_w = sum(1 for b in w.beds if b.status == "occupied")
        pct = round((occ_w / total_w) * 100, 1) if total_w > 0 else 0.0
        ward_occupancy.append(ChartPoint(label=w.name, value=pct))

    # Recent activity from audit logs + recent appointments
    recent_audits = db.scalars(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(8)
    ).all()
    recent_activities = [
        DashboardActivityItem(
            id=str(a.id),
            type=a.resource_type,
            title=a.action.replace("_", " ").title(),
            subtitle=a.details or a.user_email or "System event",
            timestamp=a.created_at,
            status="info",
        )
        for a in recent_audits
    ]

    return DashboardSummaryResponse(
        total_patients=total_patients,
        total_doctors=total_doctors,
        appointments_today=appointments_today,
        active_admissions=active_admissions,
        total_beds=total_beds,
        occupied_beds=occupied_beds,
        bed_occupancy_rate=bed_occupancy_rate,
        total_revenue=total_revenue,
        outstanding_balance=outstanding_balance,
        pending_lab_orders=pending_lab_orders,
        low_stock_alerts=low_stock_meds + low_stock_supplies,
        appointments_by_status=appointments_by_status,
        revenue_by_category=revenue_by_category,
        ward_occupancy=ward_occupancy,
        recent_activities=recent_activities,
    )


@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogResponse])
def list_audit_logs(
    action: Optional[str] = Query(default=None),
    resource_type: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: User = Depends(require_permissions("audit:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AuditLogResponse]:
    stmt = select(AuditLog)
    if action:
        stmt = stmt.where(AuditLog.action.ilike(f"%{action.strip()}%"))
    if resource_type:
        stmt = stmt.where(AuditLog.resource_type == resource_type)
    stmt = stmt.order_by(AuditLog.created_at.desc())
    return paginate_query(db, stmt, page, page_size, AuditLogResponse.model_validate)
