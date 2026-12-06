"""Aggregate model imports so Alembic and SQLAlchemy register all tables."""

from app.db.base import Base
from app.models.admission import Admission, Bed, Ward
from app.models.appointment import Appointment
from app.models.audit import AuditLog
from app.models.auth import (
    PasswordResetToken,
    Permission,
    RefreshToken,
    Role,
    User,
    role_permissions,
)
from app.models.billing import Invoice, InvoiceItem, Payment
from app.models.clinical import Encounter, Prescription
from app.models.doctor import Doctor
from app.models.hospital import Department, Hospital, HospitalService
from app.models.inventory import InventoryItem, StockMovement, Vendor
from app.models.laboratory import LabTestOrder
from app.models.patient import Patient
from app.models.pharmacy import DispenseRecord, Medicine

__all__ = [
    "Base",
    "Hospital",
    "Department",
    "HospitalService",
    "Permission",
    "Role",
    "User",
    "RefreshToken",
    "PasswordResetToken",
    "role_permissions",
    "Patient",
    "Doctor",
    "Appointment",
    "Encounter",
    "Prescription",
    "Ward",
    "Bed",
    "Admission",
    "Invoice",
    "InvoiceItem",
    "Payment",
    "Medicine",
    "DispenseRecord",
    "LabTestOrder",
    "Vendor",
    "InventoryItem",
    "StockMovement",
    "AuditLog",
]
