"""Roles and permissions API endpoints."""

from __future__ import annotations

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.schemas.role import PermissionResponse, RolePermissionsUpdate, RoleResponse
from app.services.role_service import RoleService

router = APIRouter(tags=["Roles & Permissions"])


@router.get(
    "/roles",
    response_model=List[RoleResponse],
    summary="List all roles and their assigned permissions (requires `roles:read`)",
)
def list_roles(
    _: User = Depends(require_permissions("roles:read")),
    db: Session = Depends(get_db),
) -> List[RoleResponse]:
    """Return all hospital roles with their current permission lists."""
    return RoleService(db).list_roles()


@router.get(
    "/permissions",
    response_model=List[PermissionResponse],
    summary="List all available RBAC permissions (requires `roles:read`)",
)
def list_permissions(
    _: User = Depends(require_permissions("roles:read")),
    db: Session = Depends(get_db),
) -> List[PermissionResponse]:
    """Return all granular system permissions grouped by module."""
    return RoleService(db).list_permissions()


@router.put(
    "/roles/{role_id}/permissions",
    response_model=RoleResponse,
    summary="Update permissions assigned to a role (requires `roles:manage`)",
)
def update_role_permissions(
    role_id: UUID,
    payload: RolePermissionsUpdate,
    _: User = Depends(require_permissions("roles:manage")),
    db: Session = Depends(get_db),
) -> RoleResponse:
    """Replace the permission set for a non-Super-Admin role."""
    return RoleService(db).update_role_permissions(role_id, payload.permission_codes)
