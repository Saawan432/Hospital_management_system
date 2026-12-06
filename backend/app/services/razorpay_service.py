"""Razorpay payment gateway integration (Orders API & HMAC signature verification)."""

from __future__ import annotations

import hashlib
import hmac
from decimal import Decimal
from typing import Any, Dict

import httpx
from fastapi import status

from app.core.config import settings
from app.core.exceptions import AppException

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


def _ensure_configured() -> tuple[str, str]:
    key_id = settings.RAZORPAY_KEY_ID.strip()
    key_secret = settings.RAZORPAY_KEY_SECRET.strip()
    if not key_id or not key_secret:
        raise AppException(
            message=(
                "Razorpay is not configured. Set RAZORPAY_KEY_ID and "
                "RAZORPAY_KEY_SECRET in backend/.env and restart the backend."
            ),
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            error_code="RAZORPAY_NOT_CONFIGURED",
        )
    return key_id, key_secret


def create_order(
    *,
    amount: Decimal,
    receipt: str,
    currency: str = "INR",
    notes: Dict[str, str] | None = None,
) -> Dict[str, Any]:
    """Create a Razorpay Order via the Razorpay REST API."""
    key_id, key_secret = _ensure_configured()
    amount_paise = int((amount * 100).quantize(Decimal("1")))
    if amount_paise <= 0:
        raise AppException(
            message="Order amount must be greater than zero.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_AMOUNT",
        )

    payload: Dict[str, Any] = {
        "amount": amount_paise,
        "currency": currency,
        "receipt": receipt[:40],
        "notes": notes or {},
    }

    try:
        response = httpx.post(
            RAZORPAY_ORDERS_URL,
            auth=(key_id, key_secret),
            json=payload,
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise AppException(
            message=f"Unable to reach Razorpay API: {exc}",
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code="RAZORPAY_UPSTREAM_ERROR",
        ) from exc

    if response.status_code >= 400:
        detail = response.json().get("error", {}).get("description", response.text)
        raise AppException(
            message=f"Razorpay order creation failed: {detail}",
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code="RAZORPAY_ORDER_FAILED",
        )

    data = response.json()
    return {
        "order_id": data["id"],
        "amount": data["amount"],
        "currency": data["currency"],
        "key_id": key_id,
    }


def verify_payment_signature(
    *,
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
) -> bool:
    """Verify Razorpay Checkout HMAC-SHA256 signature."""
    _, key_secret = _ensure_configured()
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(
        key_secret.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, razorpay_signature)
