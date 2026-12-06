"""Pydantic schemas for Wards, Beds, and Inpatient Admissions."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class BedResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ward_id: UUID
    ward_name: Optional[str] = None
    bed_number: str
    room_number: Optional[str] = None
    status: str
    notes: Optional[str] = None


class BedCreate(BaseModel):
    ward_id: UUID
    bed_number: str = Field(..., min_length=1, max_length=30)
    room_number: Optional[str] = Field(default=None, max_length=30)
    notes: Optional[str] = Field(default=None, max_length=255)


class BedUpdate(BaseModel):
    status: Optional[str] = Field(
        default=None,
        pattern="^(available|occupied|maintenance|reserved)$",
    )
    room_number: Optional[str] = Field(default=None, max_length=30)
    notes: Optional[str] = Field(default=None, max_length=255)


class WardCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=30)
    ward_type: str = Field(
        default="general",
        pattern="^(general|icu|pediatric|maternity|surgical|emergency)$",
    )
    floor: Optional[str] = Field(default=None, max_length=30)
    daily_rate: Decimal = Field(default=Decimal("150.00"), ge=0)
    description: Optional[str] = None


class WardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    code: str
    ward_type: str
    floor: Optional[str] = None
    daily_rate: Decimal
    description: Optional[str] = None
    is_active: bool
    beds: List[BedResponse] = Field(default_factory=list)


class AdmissionCreate(BaseModel):
    patient_id: UUID
    doctor_id: UUID
    bed_id: UUID
    admission_reason: str = Field(..., min_length=2, max_length=500)
    diagnosis_on_admission: Optional[str] = None


class AdmissionTransferRequest(BaseModel):
    new_bed_id: UUID
    notes: Optional[str] = None


class AdmissionDischargeRequest(BaseModel):
    discharge_summary: str = Field(..., min_length=2)


class AdmissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    admission_number: str
    patient_id: UUID
    patient_name: str
    patient_mrn: str
    doctor_id: UUID
    doctor_name: str
    bed_id: UUID
    bed_number: str
    ward_name: str
    admitted_at: datetime
    discharged_at: Optional[datetime] = None
    status: str
    admission_reason: str
    diagnosis_on_admission: Optional[str] = None
    discharge_summary: Optional[str] = None
