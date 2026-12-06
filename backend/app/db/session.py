"""Database engine, session factory, and FastAPI dependency.

`SessionLocal` creates a new SQLAlchemy session per HTTP request via `get_db()`.
If an exception occurs during the request, `get_db()` rolls back the
transaction so partial writes are never committed.
"""

from __future__ import annotations

from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,  # Verifies stale connections before using them
    pool_size=10,
    max_overflow=20,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session and guarantee cleanup after the request."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_db_connection() -> bool:
    """Execute a lightweight `SELECT 1` to verify PostgreSQL connectivity."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True
