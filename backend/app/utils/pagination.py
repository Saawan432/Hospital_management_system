"""Pagination helper for consistent list responses."""

from __future__ import annotations

import math
from typing import Any, Callable, List, Tuple, TypeVar

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.schemas.common import PaginatedResponse

T = TypeVar("T")


def paginate_query(
    db: Session,
    stmt: Any,
    page: int,
    page_size: int,
    mapper: Callable[[Any], T] | None = None,
) -> PaginatedResponse[T]:
    """Execute a SQLAlchemy select statement with total count and pagination."""
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = int(db.scalar(count_stmt) or 0)
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    rows: List[Any] = list(
        db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    )
    items = [mapper(row) for row in rows] if mapper else rows
    return PaginatedResponse[T](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
