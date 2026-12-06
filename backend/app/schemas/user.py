"""Pydantic schemas for user management."""

from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)
    role_id: UUID
    hospital_id: Optional[UUID] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=50)
    role_id: Optional[UUID] = None
    hospital_id: Optional[UUID] = None


class RoleSummary(BaseModel):
    id: UUID
    name: str
    display_name: str

    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    is_active: bool
    hospital_id: Optional[UUID] = None
    role: RoleSummary
    last_login_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
