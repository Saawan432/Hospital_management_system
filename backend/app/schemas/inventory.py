"""Pydantic schemas for Inventory, Vendors, and Stock Movements."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class VendorCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    contact_person: Optional[str] = Field(default=None, max_length=150)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=50)
    address: Optional[str] = Field(default=None, max_length=400)


class VendorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    is_active: bool


class InventoryItemCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=80)
    vendor_id: Optional[UUID] = None
    unit: str = Field(default="box", max_length=30)
    stock_quantity: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=20, ge=0)
    unit_cost: Decimal = Field(default=Decimal("0.00"), ge=0)
    location: Optional[str] = Field(default=None, max_length=120)


class InventoryItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    vendor_id: Optional[UUID] = None
    unit: Optional[str] = Field(default=None, max_length=30)
    reorder_level: Optional[int] = Field(default=None, ge=0)
    unit_cost: Optional[Decimal] = Field(default=None, ge=0)
    location: Optional[str] = Field(default=None, max_length=120)
    is_active: Optional[bool] = None


class InventoryItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    sku: str
    name: str
    category: str
    vendor_id: Optional[UUID] = None
    vendor_name: Optional[str] = None
    unit: str
    stock_quantity: int
    reorder_level: int
    unit_cost: Decimal
    location: Optional[str] = None
    is_active: bool
    is_low_stock: bool = False
    created_at: datetime


class StockMovementCreate(BaseModel):
    movement_type: str = Field(..., pattern="^(in|out|adjustment)$")
    quantity: int = Field(..., ge=1)
    reference: Optional[str] = Field(default=None, max_length=100)
    notes: Optional[str] = None


class StockMovementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    item_id: UUID
    item_name: str
    movement_type: str
    quantity: int
    reference: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
