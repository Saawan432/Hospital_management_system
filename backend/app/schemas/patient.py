"""Pydantic schemas for Patient Management."""

from __future__ import annotations

from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class PatientBase(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    date_of_birth: Optional[date] = None
    gender: str = Field(default="other", pattern="^(male|female|other)$")
    blood_group: Optional[str] = Field(default=None, max_length=10)
    phone: str = Field(..., min_length=5, max_length=50)
    email: Optional[EmailStr] = None
    address: Optional[str] = Field(default=None, max_length=500)
    city: Optional[str] = Field(default=None, max_length=100)
    allergies: Optional[str] = None
    medical_history: Optional[str] = None
    emergency_contact_name: Optional[str] = Field(default=None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(default=None, max_length=50)
    emergency_contact_relation: Optional[str] = Field(default=None, max_length=50)
    insurance_provider: Optional[str] = Field(default=None, max_length=150)
    insurance_number: Optional[str] = Field(default=None, max_length=100)


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    first_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(default=None, pattern="^(male|female|other)$")
    blood_group: Optional[str] = Field(default=None, max_length=10)
    phone: Optional[str] = Field(default=None, min_length=5, max_length=50)
    email: Optional[EmailStr] = None
    address: Optional[str] = Field(default=None, max_length=500)
    city: Optional[str] = Field(default=None, max_length=100)
    allergies: Optional[str] = None
    medical_history: Optional[str] = None
    emergency_contact_name: Optional[str] = Field(default=None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(default=None, max_length=50)
    emergency_contact_relation: Optional[str] = Field(default=None, max_length=50)
    insurance_provider: Optional[str] = Field(default=None, max_length=150)
    insurance_number: Optional[str] = Field(default=None, max_length=100)
    is_active: Optional[bool] = None


class PatientResponse(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    mrn: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
