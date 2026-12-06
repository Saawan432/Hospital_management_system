"""Laboratory test orders, sample tracking, and result verification ORM model."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDMixin, utc_now
from app.models.doctor import Doctor
from app.models.patient import Patient


class LabTestOrder(UUIDMixin, TimestampMixin, Base):
    """Laboratory diagnostic test order and result record."""

    __tablename__ = "lab_test_orders"

    order_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("patients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    doctor_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("doctors.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    test_name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    test_category: Mapped[str] = mapped_column(String(80), nullable=False, default="Hematology")
    sample_type: Mapped[str] = mapped_column(String(60), nullable=False, default="Blood")
    sample_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="routine", index=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="ordered", index=True)
    ordered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    collected_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    result_value: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    reference_range: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    result_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_abnormal: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verified_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    patient: Mapped[Patient] = relationship(lazy="selectin")
    doctor: Mapped[Optional[Doctor]] = relationship(lazy="selectin")
