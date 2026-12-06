"""Repository for Role and Permission database queries."""

from __future__ import annotations

from typing import List, Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.auth import Permission, Role


class RoleRepository:
    """Encapsulates SQLAlchemy queries for `Role` and `Permission` records."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list_roles(self) -> List[Role]:
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .order_by(Role.display_name.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, role_id: UUID) -> Optional[Role]:
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.id == role_id)
        )
        return self.db.scalar(stmt)

    def get_by_name(self, name: str) -> Optional[Role]:
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.name == name)
        )
        return self.db.scalar(stmt)

    def list_permissions(self) -> List[Permission]:
        stmt = select(Permission).order_by(Permission.module.asc(), Permission.code.asc())
        return list(self.db.scalars(stmt).all())

    def get_permissions_by_codes(self, codes: List[str]) -> List[Permission]:
        if not codes:
            return []
        stmt = select(Permission).where(Permission.code.in_(codes))
        return list(self.db.scalars(stmt).all())
