"""FastAPI authentication and RBAC authorization dependencies.

Use `Depends(get_current_user)` to require a valid Bearer access token, and
`Depends(require_permissions("users:create"))` to enforce backend RBAC.
"""

from __future__ import annotations

from typing import Callable, Optional
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.security import decode_token
from app.db.session import get_db
from app.models.auth import User
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT access token and return the active User ORM record."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedException("Missing or invalid Authorization header.")

    payload = decode_token(credentials.credentials, expected_type="access")
    try:
        user_id = UUID(payload["sub"])
    except (ValueError, KeyError) as exc:
        raise UnauthorizedException("Invalid token subject.") from exc

    user = UserRepository(db).get_by_id(user_id)
    if user is None:
        raise UnauthorizedException("User no longer exists.")
    if not user.is_active:
        raise UnauthorizedException("User account is deactivated.")

    return user


def require_permissions(*required_permissions: str) -> Callable[[User], User]:
    """Dependency factory that enforces one or more RBAC permissions."""

    def _permission_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.role.name == "super_admin":
            return current_user

        user_permissions = {perm.code for perm in current_user.role.permissions}
        missing = [p for p in required_permissions if p not in user_permissions]
        if missing:
            raise ForbiddenException(
                f"Missing required permission(s): {', '.join(missing)}"
            )
        return current_user

    return _permission_checker
