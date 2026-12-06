"""User management API endpoints protected by RBAC permissions."""

from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "",
    response_model=PaginatedResponse[UserResponse],
    summary="List and search user accounts (requires `users:read`)",
)
def list_users(
    search: Optional[str] = Query(default=None, description="Filter by name or email"),
    role_id: Optional[UUID] = Query(default=None, description="Filter by role UUID"),
    is_active: Optional[bool] = Query(default=None, description="Filter by active status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("users:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[UserResponse]:
    """Return paginated users filtered by search term, role, and active status."""
    return UserService(db).list_users(
        search=search,
        role_id=role_id,
        is_active=is_active,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse, "description": "Email already exists."}},
    summary="Create a new user account (requires `users:create`)",
)
def create_user(
    payload: UserCreate,
    _: User = Depends(require_permissions("users:create")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Create a new staff/hospital user with an assigned role."""
    return UserService(db).create_user(payload)


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    responses={404: {"model": ErrorResponse, "description": "User not found."}},
    summary="Get user by ID (requires `users:read`)",
)
def get_user(
    user_id: UUID,
    _: User = Depends(require_permissions("users:read")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Fetch a single user account by UUID."""
    return UserService(db).get_user(user_id)


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    responses={404: {"model": ErrorResponse, "description": "User or role not found."}},
    summary="Update user profile or role (requires `users:update`)",
)
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    _: User = Depends(require_permissions("users:update")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update user name, phone, role, or hospital assignment."""
    return UserService(db).update_user(user_id, payload)


@router.post(
    "/{user_id}/deactivate",
    response_model=UserResponse,
    summary="Deactivate a user account (requires `users:deactivate`)",
)
def deactivate_user(
    user_id: UUID,
    current_user: User = Depends(require_permissions("users:deactivate")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Deactivate a user and immediately revoke all of their active refresh tokens."""
    return UserService(db).set_user_active_status(
        user_id, is_active=False, actor_id=current_user.id
    )


@router.post(
    "/{user_id}/activate",
    response_model=UserResponse,
    summary="Reactivate a deactivated user account (requires `users:deactivate`)",
)
def activate_user(
    user_id: UUID,
    current_user: User = Depends(require_permissions("users:deactivate")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Reactivate a previously deactivated user account."""
    return UserService(db).set_user_active_status(
        user_id, is_active=True, actor_id=current_user.id
    )
