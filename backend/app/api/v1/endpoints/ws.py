"""WebSocket endpoint for real-time hospital notifications and live alerts."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import func, select

from app.core.exceptions import UnauthorizedException
from app.core.security import decode_token
from app.db.session import SessionLocal
from app.models.admission import Admission
from app.models.inventory import InventoryItem
from app.models.laboratory import LabTestOrder
from app.models.pharmacy import Medicine
from app.repositories.user_repository import UserRepository
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/ws", tags=["WebSockets"])


def _build_initial_snapshot() -> dict:
    with SessionLocal() as db:
        pending_labs = int(
            db.scalar(
                select(func.count(LabTestOrder.id)).where(
                    LabTestOrder.status.in_(["ordered", "sample_collected", "processing"])
                )
            )
            or 0
        )
        low_meds = int(
            db.scalar(
                select(func.count(Medicine.id)).where(
                    Medicine.stock_quantity <= Medicine.reorder_level
                )
            )
            or 0
        )
        low_supplies = int(
            db.scalar(
                select(func.count(InventoryItem.id)).where(
                    InventoryItem.stock_quantity <= InventoryItem.reorder_level
                )
            )
            or 0
        )
        active_admissions = int(
            db.scalar(
                select(func.count(Admission.id)).where(
                    Admission.status.in_(["admitted", "transferred"]),
                    Admission.is_deleted.is_(False),
                )
            )
            or 0
        )
        return {
            "pending_lab_orders": pending_labs,
            "low_stock_alerts": low_meds + low_supplies,
            "active_admissions": active_admissions,
        }


@router.websocket("/notifications")
async def notifications_socket(
    websocket: WebSocket,
    token: str = Query(default=""),
) -> None:
    """Authenticate via JWT access token and stream live HMS notifications."""
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    try:
        payload = decode_token(token, expected_type="access")
        user_id = UUID(payload["sub"])
    except (UnauthorizedException, ValueError, KeyError):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    with SessionLocal() as db:
        user = UserRepository(db).get_by_id(user_id)
        if user is None or not user.is_active:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

    await ws_manager.connect(websocket)
    try:
        snapshot = _build_initial_snapshot()
        await websocket.send_json(
            {
                "type": "snapshot",
                "title": "Live Feed Connected",
                "message": "Real-time hospital notifications active.",
                "severity": "info",
                "data": snapshot,
            }
        )
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
