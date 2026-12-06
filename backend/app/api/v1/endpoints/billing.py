"""Billing, Invoices, and Payments API endpoints."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.billing import Invoice, InvoiceItem, Payment
from app.models.patient import Patient
from app.schemas.billing import (
    InvoiceCreate,
    InvoiceResponse,
    PaymentCreate,
    PaymentResponse,
    RazorpayOrderCreate,
    RazorpayOrderResponse,
    RazorpayVerifyRequest,
)
from app.schemas.common import PaginatedResponse
from app.services import razorpay_service
from app.services.audit_service import record_audit
from app.services.ws_manager import ws_manager
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/billing", tags=["Billing & Payments"])


def _to_response(inv: Invoice) -> InvoiceResponse:
    balance = max(Decimal("0.00"), inv.total_amount - inv.paid_amount)
    return InvoiceResponse(
        id=inv.id,
        invoice_number=inv.invoice_number,
        patient_id=inv.patient_id,
        patient_name=f"{inv.patient.first_name} {inv.patient.last_name}",
        patient_mrn=inv.patient.mrn,
        issue_date=inv.issue_date,
        due_date=inv.due_date,
        subtotal=inv.subtotal,
        tax_amount=inv.tax_amount,
        discount_amount=inv.discount_amount,
        total_amount=inv.total_amount,
        paid_amount=inv.paid_amount,
        balance_due=balance,
        status=inv.status,
        notes=inv.notes,
        items=inv.items,
        payments=inv.payments,
        created_at=inv.created_at,
    )


@router.get("/invoices", response_model=PaginatedResponse[InvoiceResponse])
def list_invoices(
    patient_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("billing:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InvoiceResponse]:
    stmt = select(Invoice).where(Invoice.is_deleted.is_(False))
    if patient_id:
        stmt = stmt.where(Invoice.patient_id == patient_id)
    if status_filter:
        stmt = stmt.where(Invoice.status == status_filter)
    stmt = stmt.order_by(Invoice.created_at.desc())
    return paginate_query(db, stmt, page, page_size, _to_response)


@router.post("/invoices", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate,
    current_user: User = Depends(require_permissions("billing:write")),
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    patient = db.get(Patient, payload.patient_id)
    if patient is None or patient.is_deleted:
        raise NotFoundException("Patient", payload.patient_id)

    issue_dt = payload.issue_date or date.today()
    due_dt = payload.due_date or (issue_dt + timedelta(days=14))

    subtotal = Decimal("0.00")
    line_items = []
    for item in payload.items:
        line_total = (item.unit_price * item.quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        line_items.append(
            InvoiceItem(
                description=item.description,
                category=item.category,
                quantity=item.quantity,
                unit_price=item.unit_price,
                total_price=line_total,
            )
        )

    total = max(Decimal("0.00"), subtotal + payload.tax_amount - payload.discount_amount)
    inv_num = next_sequence_code(db, Invoice, "invoice_number", "INV")
    invoice = Invoice(
        invoice_number=inv_num,
        patient_id=payload.patient_id,
        appointment_id=payload.appointment_id,
        admission_id=payload.admission_id,
        issue_date=issue_dt,
        due_date=due_dt,
        subtotal=subtotal,
        tax_amount=payload.tax_amount,
        discount_amount=payload.discount_amount,
        total_amount=total,
        paid_amount=Decimal("0.00"),
        status="issued" if total > 0 else "paid",
        notes=payload.notes,
        items=line_items,
    )
    db.add(invoice)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_INVOICE",
        resource_type="invoice",
        resource_id=invoice.invoice_number,
        details=f"Issued invoice {invoice.invoice_number} for {patient.mrn} (${total})",
    )
    db.commit()
    db.refresh(invoice)
    return _to_response(invoice)


def _get_payable_invoice(db: Session, invoice_id: UUID, amount: Decimal) -> Invoice:
    invoice = db.get(Invoice, invoice_id)
    if invoice is None or invoice.is_deleted:
        raise NotFoundException("Invoice", invoice_id)
    if invoice.status == "cancelled":
        raise ConflictException("Cannot record payment on a cancelled invoice.")
    balance = invoice.total_amount - invoice.paid_amount
    if amount > balance:
        raise ConflictException(
            f"Payment amount (${amount}) exceeds remaining balance (${balance})."
        )
    return invoice


def _apply_payment_to_invoice(
    db: Session,
    *,
    invoice: Invoice,
    current_user: User,
    amount: Decimal,
    payment_method: str,
    reference_number: Optional[str],
    notes: Optional[str],
) -> PaymentResponse:
    receipt_num = next_sequence_code(db, Payment, "receipt_number", "RCP")
    payment = Payment(
        invoice_id=invoice.id,
        receipt_number=receipt_num,
        amount=amount,
        payment_method=payment_method,
        reference_number=reference_number,
        received_by_id=current_user.id,
        notes=notes,
    )
    db.add(payment)
    invoice.paid_amount = invoice.paid_amount + amount
    invoice.status = "paid" if invoice.paid_amount >= invoice.total_amount else "partial"

    db.flush()
    record_audit(
        db,
        user=current_user,
        action="RECORD_PAYMENT",
        resource_type="payment",
        resource_id=payment.receipt_number,
        details=f"Recorded ${amount} ({payment_method}) for {invoice.invoice_number}",
    )
    db.commit()
    db.refresh(payment)
    ws_manager.emit_event(
        event_type="billing.payment_received",
        title="Payment Received",
        message=f"{payment.receipt_number}: ${amount} via {payment_method} for {invoice.invoice_number}",
        severity="success",
    )
    return PaymentResponse.model_validate(payment)


@router.post(
    "/invoices/{invoice_id}/payments",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_payment(
    invoice_id: UUID,
    payload: PaymentCreate,
    current_user: User = Depends(require_permissions("billing:write")),
    db: Session = Depends(get_db),
) -> PaymentResponse:
    invoice = _get_payable_invoice(db, invoice_id, payload.amount)
    return _apply_payment_to_invoice(
        db,
        invoice=invoice,
        current_user=current_user,
        amount=payload.amount,
        payment_method=payload.payment_method,
        reference_number=payload.reference_number,
        notes=payload.notes,
    )


@router.post(
    "/invoices/{invoice_id}/razorpay/order",
    response_model=RazorpayOrderResponse,
)
def create_razorpay_order(
    invoice_id: UUID,
    payload: RazorpayOrderCreate,
    _: User = Depends(require_permissions("billing:write")),
    db: Session = Depends(get_db),
) -> RazorpayOrderResponse:
    invoice = _get_payable_invoice(db, invoice_id, payload.amount)
    order = razorpay_service.create_order(
        amount=payload.amount,
        receipt=invoice.invoice_number,
        currency=payload.currency.upper(),
        notes={"invoice_id": str(invoice.id), "invoice_number": invoice.invoice_number},
    )
    return RazorpayOrderResponse(
        order_id=order["order_id"],
        amount=order["amount"],
        currency=order["currency"],
        key_id=order["key_id"],
        invoice_number=invoice.invoice_number,
    )


@router.post(
    "/invoices/{invoice_id}/razorpay/verify",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
)
def verify_razorpay_payment(
    invoice_id: UUID,
    payload: RazorpayVerifyRequest,
    current_user: User = Depends(require_permissions("billing:write")),
    db: Session = Depends(get_db),
) -> PaymentResponse:
    invoice = _get_payable_invoice(db, invoice_id, payload.amount)
    is_valid = razorpay_service.verify_payment_signature(
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
    )
    if not is_valid:
        raise AppException(
            message="Invalid Razorpay payment signature.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_RAZORPAY_SIGNATURE",
        )
    return _apply_payment_to_invoice(
        db,
        invoice=invoice,
        current_user=current_user,
        amount=payload.amount,
        payment_method="razorpay",
        reference_number=payload.razorpay_payment_id,
        notes=f"Razorpay Order {payload.razorpay_order_id}",
    )
