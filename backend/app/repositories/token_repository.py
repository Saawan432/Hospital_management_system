"""Repository for RefreshToken and PasswordResetToken persistence."""

from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.auth import PasswordResetToken, RefreshToken


class TokenRepository:
    """Manages refresh tokens and password reset tokens in PostgreSQL."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self.db.add(token)
        self.db.flush()
        return token

    def get_refresh_token_by_hash(self, token_hash: str) -> Optional[RefreshToken]:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        return self.db.scalar(stmt)

    def revoke_all_user_refresh_tokens(self, user_id: UUID, revoked_at: datetime) -> None:
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=revoked_at)
        )
        self.db.execute(stmt)

    def create_password_reset_token(
        self, reset_token: PasswordResetToken
    ) -> PasswordResetToken:
        self.db.add(reset_token)
        self.db.flush()
        return reset_token

    def get_password_reset_by_hash(
        self, token_hash: str
    ) -> Optional[PasswordResetToken]:
        stmt = select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash
        )
        return self.db.scalar(stmt)
