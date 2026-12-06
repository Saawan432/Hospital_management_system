"""Pydantic schemas for Billing, Invoices, and Payments."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class InvoiceItemCreate(BaseModel):
    description: str = Field(..., min_length=1, max_length=255)
    category: str = Field(
        default="consultation",
        pattern="^(consultation|bed|pharmacy|lab|procedure|other)$",
    )
    quantity: int = Field(default=1, ge=1)
    unit_price: Decimal = Field(..., ge=0)


class InvoiceItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    category: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal


class PaymentCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    payment_method: str = Field(
        default="card",
        pattern="^(cash|card|bank_transfer|insurance|upi|razorpay)$",
    )
    reference_number: Optional[str] = Field(default=None, max_length=100)
    notes: Optional[str] = None


class RazorpayOrderCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)


class RazorpayOrderResponse(BaseModel):
    order_id: str
    amount: int
    currency: str
    key_id: str
    invoice_number: str


class RazorpayVerifyRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=1)
    razorpay_payment_id: str = Field(..., min_length=1)
    razorpay_signature: str = Field(..., min_length=1)
    amount: Decimal = Field(..., gt=0)


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_id: UUID
    receipt_number: str
    amount: Decimal
    payment_method: str
    reference_number: Optional[str] = None
    paid_at: datetime
    notes: Optional[str] = None


class InvoiceCreate(BaseModel):
    patient_id: UUID
    appointment_id: Optional[UUID] = None
    admission_id: Optional[UUID] = None
    issue_date: Optional[date] = None
    due_date: Optional[date] = None
    tax_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    discount_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = None
    items: List[InvoiceItemCreate] = Field(..., min_length=1)


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_number: str
    patient_id: UUID
    patient_name: str
    patient_mrn: str
    issue_date: date
    due_date: date
    subtotal: Decimal
    tax_amount: Decimal
    discount_amount: Decimal
    total_amount: Decimal
    paid_amount: Decimal
    balance_due: Decimal
    status: str
    notes: Optional[str] = None
    items: List[InvoiceItemResponse] = Field(default_factory=list)
    payments: List[PaymentResponse] = Field(default_factory=list)
    created_at: datetime
