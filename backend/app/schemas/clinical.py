"""Pydantic schemas for EMR Encounters and Prescriptions."""

from __future__ import annotations

from datetime import date, datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PrescriptionCreate(BaseModel):
    medication_name: str = Field(..., min_length=1, max_length=200)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=100)
    duration_days: int = Field(default=5, ge=1, le=365)
    instructions: Optional[str] = None


class PrescriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    encounter_id: UUID
    patient_id: UUID
    patient_name: Optional[str] = None
    doctor_id: UUID
    doctor_name: Optional[str] = None
    medication_name: str
    dosage: str
    frequency: str
    duration_days: int
    instructions: Optional[str] = None
    status: str
    created_at: datetime


class EncounterCreate(BaseModel):
    patient_id: UUID
    doctor_id: UUID
    appointment_id: Optional[UUID] = None
    chief_complaint: str = Field(..., min_length=2, max_length=500)
    blood_pressure: Optional[str] = Field(default=None, max_length=20)
    heart_rate: Optional[int] = Field(default=None, ge=20, le=250)
    temperature_c: Optional[str] = Field(default=None, max_length=10)
    spo2: Optional[int] = Field(default=None, ge=50, le=100)
    weight_kg: Optional[str] = Field(default=None, max_length=10)
    diagnosis: Optional[str] = None
    clinical_notes: Optional[str] = None
    treatment_plan: Optional[str] = None
    follow_up_date: Optional[date] = None
    status: str = Field(default="open", pattern="^(open|completed)$")
    prescriptions: List[PrescriptionCreate] = Field(default_factory=list)


class EncounterUpdate(BaseModel):
    chief_complaint: Optional[str] = Field(default=None, min_length=2, max_length=500)
    blood_pressure: Optional[str] = Field(default=None, max_length=20)
    heart_rate: Optional[int] = Field(default=None, ge=20, le=250)
    temperature_c: Optional[str] = Field(default=None, max_length=10)
    spo2: Optional[int] = Field(default=None, ge=50, le=100)
    weight_kg: Optional[str] = Field(default=None, max_length=10)
    diagnosis: Optional[str] = None
    clinical_notes: Optional[str] = None
    treatment_plan: Optional[str] = None
    follow_up_date: Optional[date] = None
    status: Optional[str] = Field(default=None, pattern="^(open|completed)$")


class EncounterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    encounter_number: str
    patient_id: UUID
    patient_name: str
    patient_mrn: str
    doctor_id: UUID
    doctor_name: str
    appointment_id: Optional[UUID] = None
    chief_complaint: str
    blood_pressure: Optional[str] = None
    heart_rate: Optional[int] = None
    temperature_c: Optional[str] = None
    spo2: Optional[int] = None
    weight_kg: Optional[str] = None
    diagnosis: Optional[str] = None
    clinical_notes: Optional[str] = None
    treatment_plan: Optional[str] = None
    follow_up_date: Optional[date] = None
    status: str
    prescriptions: List[PrescriptionResponse] = Field(default_factory=list)
    created_at: datetime
