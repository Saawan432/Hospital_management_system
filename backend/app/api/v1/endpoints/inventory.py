"""Inventory, Vendors, and Stock Movements API endpoints."""

from __future__ import annotations

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, NotFoundException
from app.db.session import get_db
from app.dependencies.auth import require_permissions
from app.models.auth import User
from app.models.inventory import InventoryItem, StockMovement, Vendor
from app.schemas.common import PaginatedResponse
from app.schemas.inventory import (
    InventoryItemCreate,
    InventoryItemResponse,
    InventoryItemUpdate,
    StockMovementCreate,
    StockMovementResponse,
    VendorCreate,
    VendorResponse,
)
from app.services.audit_service import record_audit
from app.utils.code_generator import next_sequence_code
from app.utils.pagination import paginate_query

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def _item_to_response(item: InventoryItem) -> InventoryItemResponse:
    return InventoryItemResponse(
        id=item.id,
        sku=item.sku,
        name=item.name,
        category=item.category,
        vendor_id=item.vendor_id,
        vendor_name=item.vendor.name if item.vendor else None,
        unit=item.unit,
        stock_quantity=item.stock_quantity,
        reorder_level=item.reorder_level,
        unit_cost=item.unit_cost,
        location=item.location,
        is_active=item.is_active,
        is_low_stock=item.stock_quantity <= item.reorder_level,
        created_at=item.created_at,
    )


def _movement_to_response(mv: StockMovement) -> StockMovementResponse:
    return StockMovementResponse(
        id=mv.id,
        item_id=mv.item_id,
        item_name=mv.item.name,
        movement_type=mv.movement_type,
        quantity=mv.quantity,
        reference=mv.reference,
        notes=mv.notes,
        created_at=mv.created_at,
    )


@router.get("/vendors", response_model=List[VendorResponse])
def list_vendors(
    _: User = Depends(require_permissions("inventory:read")),
    db: Session = Depends(get_db),
) -> List[VendorResponse]:
    vendors = db.scalars(select(Vendor).order_by(Vendor.name.asc())).all()
    return [VendorResponse.model_validate(v) for v in vendors]


@router.post("/vendors", response_model=VendorResponse, status_code=status.HTTP_201_CREATED)
def create_vendor(
    payload: VendorCreate,
    current_user: User = Depends(require_permissions("inventory:write")),
    db: Session = Depends(get_db),
) -> VendorResponse:
    code = next_sequence_code(db, Vendor, "code", "VND", width=3)
    vendor = Vendor(code=code, **payload.model_dump())
    db.add(vendor)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="CREATE_VENDOR",
        resource_type="vendor",
        resource_id=vendor.code,
        details=f"Added vendor {vendor.name}",
    )
    db.commit()
    db.refresh(vendor)
    return VendorResponse.model_validate(vendor)


@router.get("/items", response_model=PaginatedResponse[InventoryItemResponse])
def list_inventory_items(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    low_stock_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("inventory:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[InventoryItemResponse]:
    stmt = select(InventoryItem)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(InventoryItem.name.ilike(term), InventoryItem.sku.ilike(term))
        )
    if category:
        stmt = stmt.where(InventoryItem.category == category)
    if low_stock_only:
        stmt = stmt.where(InventoryItem.stock_quantity <= InventoryItem.reorder_level)
    stmt = stmt.order_by(InventoryItem.name.asc())
    return paginate_query(db, stmt, page, page_size, _item_to_response)


@router.post("/items", response_model=InventoryItemResponse, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryItemCreate,
    current_user: User = Depends(require_permissions("inventory:write")),
    db: Session = Depends(get_db),
) -> InventoryItemResponse:
    if payload.vendor_id and db.get(Vendor, payload.vendor_id) is None:
        raise NotFoundException("Vendor", payload.vendor_id)
    sku = next_sequence_code(db, InventoryItem, "sku", "SUP")
    item = InventoryItem(sku=sku, **payload.model_dump())
    db.add(item)
    db.flush()
    if payload.stock_quantity > 0:
        db.add(
            StockMovement(
                item_id=item.id,
                movement_type="in",
                quantity=payload.stock_quantity,
                reference="OPENING-STOCK",
                performed_by_id=current_user.id,
                notes="Initial stock entry",
            )
        )
    record_audit(
        db,
        user=current_user,
        action="CREATE_INVENTORY_ITEM",
        resource_type="inventory",
        resource_id=item.sku,
        details=f"Added supply item {item.name}",
    )
    db.commit()
    db.refresh(item)
    return _item_to_response(item)


@router.patch("/items/{item_id}", response_model=InventoryItemResponse)
def update_inventory_item(
    item_id: UUID,
    payload: InventoryItemUpdate,
    current_user: User = Depends(require_permissions("inventory:write")),
    db: Session = Depends(get_db),
) -> InventoryItemResponse:
    item = db.get(InventoryItem, item_id)
    if item is None:
        raise NotFoundException("InventoryItem", item_id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    record_audit(
        db,
        user=current_user,
        action="UPDATE_INVENTORY_ITEM",
        resource_type="inventory",
        resource_id=item.sku,
        details=f"Updated supply item {item.name}",
    )
    db.commit()
    db.refresh(item)
    return _item_to_response(item)


@router.post(
    "/items/{item_id}/movements",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_stock_movement(
    item_id: UUID,
    payload: StockMovementCreate,
    current_user: User = Depends(require_permissions("inventory:write")),
    db: Session = Depends(get_db),
) -> StockMovementResponse:
    item = db.get(InventoryItem, item_id)
    if item is None:
        raise NotFoundException("InventoryItem", item_id)

    if payload.movement_type == "in":
        item.stock_quantity += payload.quantity
    elif payload.movement_type == "out":
        if item.stock_quantity < payload.quantity:
            raise ConflictException(
                f"Insufficient stock for {item.name}: available {item.stock_quantity}."
            )
        item.stock_quantity -= payload.quantity
    else:
        item.stock_quantity = payload.quantity

    mv = StockMovement(
        item_id=item.id,
        movement_type=payload.movement_type,
        quantity=payload.quantity,
        reference=payload.reference,
        performed_by_id=current_user.id,
        notes=payload.notes,
    )
    db.add(mv)
    db.flush()
    record_audit(
        db,
        user=current_user,
        action="STOCK_MOVEMENT",
        resource_type="inventory",
        resource_id=item.sku,
        details=f"Stock {payload.movement_type} ({payload.quantity}) for {item.name}",
    )
    db.commit()
    db.refresh(mv)
    return _movement_to_response(mv)


@router.get("/movements", response_model=PaginatedResponse[StockMovementResponse])
def list_stock_movements(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_permissions("inventory:read")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[StockMovementResponse]:
    stmt = select(StockMovement).order_by(StockMovement.created_at.desc())
    return paginate_query(db, stmt, page, page_size, _movement_to_response)
