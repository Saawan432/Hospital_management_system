"""Pydantic schemas for Pharmacy Medicines and Dispensing."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class MedicineCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    generic_name: Optional[str] = Field(default=None, max_length=200)
    category: str = Field(..., min_length=2, max_length=80)
    manufacturer: Optional[str] = Field(default=None, max_length=150)
    batch_number: str = Field(..., min_length=1, max_length=80)
    expiry_date: date
    unit: str = Field(default="tablet", max_length=30)
    stock_quantity: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=50, ge=0)
    unit_price: Decimal = Field(..., ge=0)


class MedicineUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    generic_name: Optional[str] = Field(default=None, max_length=200)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    manufacturer: Optional[str] = Field(default=None, max_length=150)
    batch_number: Optional[str] = Field(default=None, min_length=1, max_length=80)
    expiry_date: Optional[date] = None
    unit: Optional[str] = Field(default=None, max_length=30)
    stock_quantity: Optional[int] = Field(default=None, ge=0)
    reorder_level: Optional[int] = Field(default=None, ge=0)
    unit_price: Optional[Decimal] = Field(default=None, ge=0)
    is_active: Optional[bool] = None


class MedicineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    sku: str
    name: str
    generic_name: Optional[str] = None
    category: str
    manufacturer: Optional[str] = None
    batch_number: str
    expiry_date: date
    unit: str
    stock_quantity: int
    reorder_level: int
    unit_price: Decimal
    is_active: bool
    is_low_stock: bool = False
    created_at: datetime


class DispenseCreate(BaseModel):
    patient_id: UUID
    prescription_id: Optional[UUID] = None
    quantity: int = Field(..., ge=1)
    notes: Optional[str] = None


class DispenseRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    medicine_id: UUID
    medicine_name: str
    patient_id: UUID
    patient_name: str
    prescription_id: Optional[UUID] = None
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    dispensed_at: datetime
    notes: Optional[str] = None
