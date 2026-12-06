"""Ward, Bed, and Inpatient Admission ORM models."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, SoftDeleteMixin, TimestampMixin, UUIDMixin, utc_now
from app.models.doctor import Doctor
from app.models.patient import Patient


class Ward(UUIDMixin, TimestampMixin, Base):
    """Hospital ward containing inpatient beds."""

    __tablename__ = "wards"

    hospital_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("hospitals.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    ward_type: Mapped[str] = mapped_column(String(40), nullable=False, default="general", index=True)
    floor: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    daily_rate: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("150.00")
    )
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    beds: Mapped[List["Bed"]] = relationship(
        back_populates="ward",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class Bed(UUIDMixin, TimestampMixin, Base):
    """Individual bed inside a hospital ward."""

    __tablename__ = "beds"

    ward_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("wards.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    bed_number: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    room_number: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="available", index=True)
    notes: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    ward: Mapped[Ward] = relationship(back_populates="beds")


class Admission(UUIDMixin, TimestampMixin, SoftDeleteMixin, Base):
    """Inpatient admission, bed allocation, transfer, and discharge record."""

    __tablename__ = "admissions"

    admission_number: Mapped[str] = mapped_column(
        String(30), unique=True, nullable=False, index=True
    )
    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("patients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    doctor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("doctors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    bed_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("beds.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    admitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    discharged_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="admitted", index=True
    )
    admission_reason: Mapped[str] = mapped_column(String(500), nullable=False)
    diagnosis_on_admission: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    discharge_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    patient: Mapped[Patient] = relationship(lazy="selectin")
    doctor: Mapped[Doctor] = relationship(lazy="selectin")
    bed: Mapped[Bed] = relationship(lazy="selectin")
