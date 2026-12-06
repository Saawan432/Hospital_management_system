"""User management business logic."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import (
    AppException,
    ConflictException,
    NotFoundException,
)
from app.core.security import hash_password
from app.models.auth import User
from app.repositories.role_repository import RoleRepository
from app.repositories.token_repository import TokenRepository
from app.repositories.user_repository import UserRepository
from app.schemas.common import PaginatedResponse
from app.schemas.user import UserCreate, UserResponse, UserUpdate


class UserService:
    """Handles user creation, updates, listing, and activation/deactivation."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.roles = RoleRepository(db)
        self.tokens = TokenRepository(db)

    def list_users(
        self,
        *,
        search: Optional[str] = None,
        role_id: Optional[UUID] = None,
        is_active: Optional[bool] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[UserResponse]:
        items, total = self.users.list_users(
            search=search,
            role_id=role_id,
            is_active=is_active,
            page=page,
            page_size=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse[UserResponse](
            items=[UserResponse.model_validate(u) for u in items],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_user(self, user_id: UUID) -> UserResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundException("User", user_id)
        return UserResponse.model_validate(user)

    def create_user(self, payload: UserCreate) -> UserResponse:
        if self.users.get_by_email(payload.email) is not None:
            raise ConflictException(
                f"A user with email '{payload.email}' already exists."
            )

        role = self.roles.get_by_id(payload.role_id)
        if role is None:
            raise NotFoundException("Role", payload.role_id)

        user = User(
            email=payload.email.lower(),
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip() if payload.phone else None,
            hashed_password=hash_password(payload.password),
            role_id=role.id,
            hospital_id=payload.hospital_id,
            is_active=True,
        )
        self.users.create(user)
        self.db.commit()
        created = self.users.get_by_id(user.id)
        return UserResponse.model_validate(created)

    def update_user(self, user_id: UUID, payload: UserUpdate) -> UserResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundException("User", user_id)

        if payload.role_id is not None:
            role = self.roles.get_by_id(payload.role_id)
            if role is None:
                raise NotFoundException("Role", payload.role_id)
            user.role_id = role.id

        if payload.full_name is not None:
            user.full_name = payload.full_name.strip()
        if payload.phone is not None:
            user.phone = payload.phone.strip() or None
        if payload.hospital_id is not None:
            user.hospital_id = payload.hospital_id

        self.db.commit()
        updated = self.users.get_by_id(user.id)
        return UserResponse.model_validate(updated)

    def set_user_active_status(
        self,
        user_id: UUID,
        *,
        is_active: bool,
        actor_id: UUID,
    ) -> UserResponse:
        if user_id == actor_id and not is_active:
            raise AppException(
                message="You cannot deactivate your own account.",
                status_code=400,
                error_code="SELF_DEACTIVATION_FORBIDDEN",
            )

        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundException("User", user_id)

        user.is_active = is_active
        if not is_active:
            self.tokens.revoke_all_user_refresh_tokens(
                user.id, datetime.now(timezone.utc)
            )
        self.db.commit()
        updated = self.users.get_by_id(user.id)
        return UserResponse.model_validate(updated)
