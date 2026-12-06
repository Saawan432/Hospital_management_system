"""Pydantic schemas for Dashboard KPIs, Reports, Analytics, and Audit Logs."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ChartPoint(BaseModel):
    label: str
    value: float


class DashboardActivityItem(BaseModel):
    id: str
    type: str
    title: str
    subtitle: str
    timestamp: datetime
    status: str


class DashboardSummaryResponse(BaseModel):
    total_patients: int
    total_doctors: int
    appointments_today: int
    active_admissions: int
    total_beds: int
    occupied_beds: int
    bed_occupancy_rate: float
    total_revenue: Decimal
    outstanding_balance: Decimal
    pending_lab_orders: int
    low_stock_alerts: int
    appointments_by_status: Dict[str, int]
    revenue_by_category: List[ChartPoint]
    ward_occupancy: List[ChartPoint]
    recent_activities: List[DashboardActivityItem]


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_email: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime
