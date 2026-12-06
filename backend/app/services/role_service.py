"""Role and permission management service."""

from __future__ import annotations

from typing import List
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, NotFoundException
from app.repositories.role_repository import RoleRepository
from app.schemas.role import PermissionResponse, RoleResponse


class RoleService:
    """Handles listing roles/permissions and updating role permission sets."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.roles = RoleRepository(db)

    def list_roles(self) -> List[RoleResponse]:
        return [RoleResponse.model_validate(r) for r in self.roles.list_roles()]

    def list_permissions(self) -> List[PermissionResponse]:
        return [
            PermissionResponse.model_validate(p)
            for p in self.roles.list_permissions()
        ]

    def update_role_permissions(
        self, role_id: UUID, permission_codes: List[str]
    ) -> RoleResponse:
        role = self.roles.get_by_id(role_id)
        if role is None:
            raise NotFoundException("Role", role_id)

        if role.name == "super_admin":
            raise AppException(
                message="Super Admin permissions cannot be modified.",
                status_code=400,
                error_code="SYSTEM_ROLE_IMMUTABLE",
            )

        permissions = self.roles.get_permissions_by_codes(permission_codes)
        found_codes = {p.code for p in permissions}
        unknown_codes = [c for c in permission_codes if c not in found_codes]
        if unknown_codes:
            raise AppException(
                message=f"Unknown permission code(s): {', '.join(unknown_codes)}",
                status_code=400,
                error_code="INVALID_PERMISSION_CODE",
            )

        role.permissions = permissions
        self.db.commit()
        updated = self.roles.get_by_id(role.id)
        return RoleResponse.model_validate(updated)
