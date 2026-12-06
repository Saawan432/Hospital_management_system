"""Authentication API endpoints: login, refresh, logout, me, password reset."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.rate_limiter import rate_limit_login, rate_limit_password_reset
from app.db.session import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.schemas.auth import (
    AuthenticatedUserResponse,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    PasswordResetRequestResponse,
    RefreshTokenRequest,
    TokenResponse,
)
from app.schemas.common import ErrorResponse
from app.services.auth_service import AuthService, build_authenticated_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(rate_limit_login)],
    responses={
        401: {"model": ErrorResponse, "description": "Invalid credentials or inactive account."},
        429: {"model": ErrorResponse, "description": "Too many login attempts."},
    },
    summary="Authenticate user and issue JWT access & refresh tokens",
)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Validate email/password and return access token, refresh token, and user profile."""
    user_agent = request.headers.get("User-Agent")
    ip_address = request.client.host if request.client else None
    return AuthService(db).login(
        payload.email,
        payload.password,
        user_agent=user_agent,
        ip_address=ip_address,
    )


@router.post(
    "/refresh",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    responses={401: {"model": ErrorResponse, "description": "Invalid, expired, or reused refresh token."}},
    summary="Rotate refresh token and issue a new token pair",
)
def refresh_tokens(
    payload: RefreshTokenRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Exchange a valid refresh token for a new access + refresh token pair."""
    user_agent = request.headers.get("User-Agent")
    ip_address = request.client.host if request.client else None
    return AuthService(db).refresh(
        payload.refresh_token,
        user_agent=user_agent,
        ip_address=ip_address,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Logout and revoke refresh token(s)",
)
def logout(
    payload: LogoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Revoke the provided refresh token (or all active sessions if omitted)."""
    AuthService(db).logout(current_user.id, payload.refresh_token)
    return MessageResponse(message="Logged out successfully.")


@router.get(
    "/me",
    response_model=AuthenticatedUserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current authenticated user profile and permissions",
)
def get_me(current_user: User = Depends(get_current_user)) -> AuthenticatedUserResponse:
    """Return the currently authenticated user's profile, role, and permissions."""
    return build_authenticated_user(current_user)


@router.post(
    "/password-reset/request",
    response_model=PasswordResetRequestResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(rate_limit_password_reset)],
    summary="Request a password reset token",
)
def request_password_reset(
    payload: PasswordResetRequest,
    db: Session = Depends(get_db),
) -> PasswordResetRequestResponse:
    """Generate a single-use password reset token if the email belongs to an active user."""
    return AuthService(db).request_password_reset(payload.email)


@router.post(
    "/password-reset/confirm",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    responses={400: {"model": ErrorResponse, "description": "Invalid or expired reset token."}},
    summary="Confirm password reset with token and new password",
)
def confirm_password_reset(
    payload: PasswordResetConfirmRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Set a new password using a valid reset token and revoke active sessions."""
    AuthService(db).confirm_password_reset(payload.token, payload.new_password)
    return MessageResponse(message="Password has been reset successfully.")
