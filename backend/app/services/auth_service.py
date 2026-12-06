"""Authentication business logic: login, refresh rotation, logout, password reset."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException, UnauthorizedException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_secure_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.auth import PasswordResetToken, RefreshToken, User
from app.repositories.token_repository import TokenRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    AuthenticatedUserResponse,
    PasswordResetRequestResponse,
    TokenResponse,
)

logger = logging.getLogger(__name__)


def _to_utc(dt: datetime) -> datetime:
    """Ensure a datetime is timezone-aware UTC (handles SQLite naive datetimes in tests)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def build_authenticated_user(user: User) -> AuthenticatedUserResponse:
    """Map a User ORM object to the AuthenticatedUserResponse Pydantic schema."""
    permission_codes = sorted({perm.code for perm in user.role.permissions})
    return AuthenticatedUserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        is_active=user.is_active,
        hospital_id=user.hospital_id,
        role_name=user.role.name,
        role_display_name=user.role.display_name,
        permissions=permission_codes,
        last_login_at=user.last_login_at,
    )


class AuthService:
    """Handles login, token rotation, logout, and password reset workflows."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.tokens = TokenRepository(db)

    def _issue_token_pair(
        self,
        user: User,
        *,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> TupleResult:
        permission_codes = sorted({perm.code for perm in user.role.permissions})
        access_token = create_access_token(
            subject=str(user.id),
            role=user.role.name,
            permissions=permission_codes,
            hospital_id=str(user.hospital_id) if user.hospital_id else None,
        )
        refresh_token, jti, expires_at = create_refresh_token(subject=str(user.id))

        stored_refresh = RefreshToken(
            user_id=user.id,
            token_hash=hash_token(refresh_token),
            jti=jti,
            expires_at=expires_at,
            user_agent=user_agent[:255] if user_agent else None,
            ip_address=ip_address,
        )
        self.tokens.create_refresh_token(stored_refresh)
        return access_token, refresh_token, jti

    def login(
        self,
        email: str,
        password: str,
        *,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> TokenResponse:
        user = self.users.get_by_email(email)
        if user is None or not verify_password(password, user.hashed_password):
            raise UnauthorizedException("Invalid email or password.")

        if not user.is_active:
            raise UnauthorizedException("Your account has been deactivated.")

        now = datetime.now(timezone.utc)
        user.last_login_at = now
        access_token, refresh_token, _ = self._issue_token_pair(
            user, user_agent=user_agent, ip_address=ip_address
        )
        self.db.commit()
        self.db.refresh(user)

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in_seconds=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=build_authenticated_user(user),
        )

    def refresh(
        self,
        raw_refresh_token: str,
        *,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> TokenResponse:
        payload = decode_token(raw_refresh_token, expected_type="refresh")
        user_id = UUID(payload["sub"])
        now = datetime.now(timezone.utc)

        token_record = self.tokens.get_refresh_token_by_hash(
            hash_token(raw_refresh_token)
        )
        if token_record is None:
            raise UnauthorizedException("Refresh token is invalid.")

        # Reuse detection: if a previously rotated/revoked token is replayed,
        # revoke all active sessions for this user immediately.
        if token_record.revoked_at is not None:
            logger.warning("Refresh token reuse detected for user_id=%s", user_id)
            self.tokens.revoke_all_user_refresh_tokens(user_id, now)
            self.db.commit()
            raise UnauthorizedException(
                "Refresh token has already been used or revoked."
            )

        if _to_utc(token_record.expires_at) <= now:
            raise UnauthorizedException("Refresh token has expired.")

        user = self.users.get_by_id(user_id)
        if user is None or not user.is_active:
            raise UnauthorizedException("User account is inactive or missing.")

        access_token, new_refresh_token, new_jti = self._issue_token_pair(
            user, user_agent=user_agent, ip_address=ip_address
        )
        token_record.revoked_at = now
        token_record.replaced_by_jti = new_jti
        self.db.commit()

        return TokenResponse(
            access_token=access_token,
            refresh_token=new_refresh_token,
            expires_in_seconds=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=build_authenticated_user(user),
        )

    def logout(self, user_id: UUID, raw_refresh_token: Optional[str] = None) -> None:
        now = datetime.now(timezone.utc)
        if raw_refresh_token:
            token_record = self.tokens.get_refresh_token_by_hash(
                hash_token(raw_refresh_token)
            )
            if token_record and token_record.user_id == user_id:
                token_record.revoked_at = now
        else:
            self.tokens.revoke_all_user_refresh_tokens(user_id, now)
        self.db.commit()

    def request_password_reset(self, email: str) -> PasswordResetRequestResponse:
        user = self.users.get_by_email(email)
        dev_token: Optional[str] = None

        if user and user.is_active:
            raw_token = generate_secure_token()
            reset_record = PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
            self.tokens.create_password_reset_token(reset_record)
            self.db.commit()
            if settings.ENVIRONMENT != "production":
                dev_token = raw_token

        return PasswordResetRequestResponse(
            message=(
                "If an active account with that email exists, a password reset "
                "instruction has been generated."
            ),
            dev_reset_token=dev_token,
        )

    def confirm_password_reset(self, raw_token: str, new_password: str) -> None:
        now = datetime.now(timezone.utc)
        reset_record = self.tokens.get_password_reset_by_hash(hash_token(raw_token))

        if (
            reset_record is None
            or reset_record.used_at is not None
            or _to_utc(reset_record.expires_at) <= now
        ):
            raise AppException(
                message="Password reset token is invalid or has expired.",
                status_code=400,
                error_code="INVALID_RESET_TOKEN",
            )

        user = self.users.get_by_id(reset_record.user_id)
        if user is None or not user.is_active:
            raise AppException(
                message="Account is unavailable for password reset.",
                status_code=400,
                error_code="INVALID_RESET_TOKEN",
            )

        user.hashed_password = hash_password(new_password)
        reset_record.used_at = now
        self.tokens.revoke_all_user_refresh_tokens(user.id, now)
        self.db.commit()


TupleResult = tuple[str, str, str]
