"""Pydantic schemas for Laboratory Test Orders and Results."""

from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class LabOrderCreate(BaseModel):
    patient_id: UUID
    doctor_id: Optional[UUID] = None
    test_name: str = Field(..., min_length=2, max_length=150)
    test_category: str = Field(default="Hematology", max_length=80)
    sample_type: str = Field(default="Blood", max_length=60)
    priority: str = Field(default="routine", pattern="^(routine|urgent|stat)$")
    notes: Optional[str] = None


class LabOrderUpdate(BaseModel):
    status: Optional[str] = Field(
        default=None,
        pattern="^(ordered|sample_collected|processing|completed|cancelled)$",
    )
    sample_id: Optional[str] = Field(default=None, max_length=50)
    result_value: Optional[str] = Field(default=None, max_length=200)
    reference_range: Optional[str] = Field(default=None, max_length=150)
    result_summary: Optional[str] = None
    is_abnormal: Optional[bool] = None
    notes: Optional[str] = None


class LabOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_number: str
    patient_id: UUID
    patient_name: str
    patient_mrn: str
    doctor_id: Optional[UUID] = None
    doctor_name: Optional[str] = None
    test_name: str
    test_category: str
    sample_type: str
    sample_id: Optional[str] = None
    priority: str
    status: str
    ordered_at: datetime
    collected_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    result_value: Optional[str] = None
    reference_range: Optional[str] = None
    result_summary: Optional[str] = None
    is_abnormal: bool
    notes: Optional[str] = None
