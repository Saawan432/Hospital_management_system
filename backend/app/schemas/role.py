"""Pydantic schemas for roles and permissions."""

from __future__ import annotations

from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class PermissionResponse(BaseModel):
    id: UUID
    code: str
    module: str
    description: Optional[str] = None

    model_config = {"from_attributes": True}


class RoleResponse(BaseModel):
    id: UUID
    name: str
    display_name: str
    description: Optional[str] = None
    is_system: bool
    permissions: List[PermissionResponse]

    model_config = {"from_attributes": True}


class RolePermissionsUpdate(BaseModel):
    permission_codes: List[str] = Field(..., min_length=0)
