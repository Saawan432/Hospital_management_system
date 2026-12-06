"""Doctor profile and scheduling ORM model."""

from __future__ import annotations

import uuid
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDMixin
from app.models.hospital import Department


class Doctor(UUIDMixin, TimestampMixin, Base):
    """Represents a physician/specialist with department and schedule metadata."""

    __tablename__ = "doctors"

    hospital_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("hospitals.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    department_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("departments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    employee_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(50), nullable=False)
    specialization: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    qualification: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    license_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    consultation_fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("100.00")
    )
    available_days: Mapped[str] = mapped_column(
        String(120), nullable=False, default="Mon,Tue,Wed,Thu,Fri"
    )
    shift_start: Mapped[str] = mapped_column(String(10), nullable=False, default="09:00")
    shift_end: Mapped[str] = mapped_column(String(10), nullable=False, default="17:00")
    slot_duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)

    department: Mapped[Optional[Department]] = relationship(lazy="selectin")
