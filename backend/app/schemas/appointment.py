"""Pydantic schemas for Appointment Scheduling."""

from __future__ import annotations

from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AppointmentCreate(BaseModel):
    patient_id: UUID
    doctor_id: UUID
    department_id: Optional[UUID] = None
    scheduled_date: date
    scheduled_time: str = Field(..., min_length=4, max_length=10)
    duration_minutes: int = Field(default=30, ge=10, le=180)
    appointment_type: str = Field(
        default="consultation",
        pattern="^(consultation|follow_up|emergency|procedure)$",
    )
    reason: Optional[str] = Field(default=None, max_length=500)
    notes: Optional[str] = None


class AppointmentUpdate(BaseModel):
    doctor_id: Optional[UUID] = None
    scheduled_date: Optional[date] = None
    scheduled_time: Optional[str] = Field(default=None, min_length=4, max_length=10)
    duration_minutes: Optional[int] = Field(default=None, ge=10, le=180)
    appointment_type: Optional[str] = Field(
        default=None,
        pattern="^(consultation|follow_up|emergency|procedure)$",
    )
    status: Optional[str] = Field(
        default=None,
        pattern="^(scheduled|confirmed|in_progress|completed|cancelled|no_show)$",
    )
    reason: Optional[str] = Field(default=None, max_length=500)
    notes: Optional[str] = None


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    appointment_number: str
    patient_id: UUID
    patient_name: str
    patient_mrn: str
    doctor_id: UUID
    doctor_name: str
    department_id: Optional[UUID] = None
    department_name: Optional[str] = None
    scheduled_date: date
    scheduled_time: str
    duration_minutes: int
    appointment_type: str
    status: str
    reason: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
