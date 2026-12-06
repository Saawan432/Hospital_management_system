"""Pydantic schemas for Doctor Management."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class DoctorCreate(BaseModel):
    department_id: Optional[UUID] = None
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(..., min_length=5, max_length=50)
    specialization: str = Field(..., min_length=2, max_length=150)
    qualification: Optional[str] = Field(default=None, max_length=200)
    license_number: Optional[str] = Field(default=None, max_length=100)
    consultation_fee: Decimal = Field(default=Decimal("100.00"), ge=0)
    available_days: str = Field(default="Mon,Tue,Wed,Thu,Fri", max_length=120)
    shift_start: str = Field(default="09:00", max_length=10)
    shift_end: str = Field(default="17:00", max_length=10)
    slot_duration_minutes: int = Field(default=30, ge=10, le=120)
    bio: Optional[str] = None
    is_available: bool = True


class DoctorUpdate(BaseModel):
    department_id: Optional[UUID] = None
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, min_length=5, max_length=50)
    specialization: Optional[str] = Field(default=None, min_length=2, max_length=150)
    qualification: Optional[str] = Field(default=None, max_length=200)
    license_number: Optional[str] = Field(default=None, max_length=100)
    consultation_fee: Optional[Decimal] = Field(default=None, ge=0)
    available_days: Optional[str] = Field(default=None, max_length=120)
    shift_start: Optional[str] = Field(default=None, max_length=10)
    shift_end: Optional[str] = Field(default=None, max_length=10)
    slot_duration_minutes: Optional[int] = Field(default=None, ge=10, le=120)
    bio: Optional[str] = None
    is_available: Optional[bool] = None
    is_active: Optional[bool] = None


class DoctorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    employee_code: str
    department_id: Optional[UUID] = None
    department_name: Optional[str] = None
    full_name: str
    email: str
    phone: str
    specialization: str
    qualification: Optional[str] = None
    license_number: Optional[str] = None
    consultation_fee: Decimal
    available_days: str
    shift_start: str
    shift_end: str
    slot_duration_minutes: int
    bio: Optional[str] = None
    is_available: bool
    is_active: bool
    created_at: datetime
