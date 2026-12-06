"""Helpers for generating sequential human-readable business codes (e.g. PAT-0001)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session


def next_sequence_code(
    db: Session,
    model: Any,
    column_name: str,
    prefix: str,
    width: int = 4,
) -> str:
    """Return the next sequential code like `PAT-0007` based on existing rows."""
    col = getattr(model, column_name)
    total = db.scalar(select(func.count()).select_from(model)) or 0
    candidate_num = int(total) + 1
    while True:
        code = f"{prefix}-{candidate_num:0{width}d}"
        exists = db.scalar(select(model.id).where(col == code))
        if exists is None:
            return code
        candidate_num += 1
