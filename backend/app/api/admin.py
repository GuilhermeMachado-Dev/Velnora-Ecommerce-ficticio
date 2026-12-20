from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.checkout import serialize_order
from app.core.database import get_db
from app.models import Order, OrderItem, ProductVariant
from app.schemas.checkout import OrderOut
from app.schemas.product import InventoryRowOut, StockUpdateIn, VariantOut

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/orders", response_model=list[OrderOut])
async def list_admin_orders(db: AsyncSession = Depends(get_db)) -> list[OrderOut]:
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items)
            .selectinload(OrderItem.variant)
            .selectinload(ProductVariant.product)
        )
        .order_by(desc(Order.created_at))
    )
    orders = (await db.scalars(stmt)).unique().all()
    return [serialize_order(o) for o in orders]


@router.get("/inventory", response_model=list[InventoryRowOut])
async def list_admin_inventory(db: AsyncSession = Depends(get_db)) -> list[InventoryRowOut]:
    stmt = (
        select(ProductVariant)
        .options(selectinload(ProductVariant.product))
        .order_by(ProductVariant.sku_code)
    )
    variants = (await db.scalars(stmt)).all()
    rows: list[InventoryRowOut] = []
    for v in variants:
        images = v.images_json or []
        rows.append(
            InventoryRowOut(
                variant_id=v.id,
                product_id=v.product_id,
                product_name=v.product.name,
                product_slug=v.product.slug,
                category=v.product.category,
                sku_code=v.sku_code,
                color_name=v.color_name,
                color_hex=v.color_hex,
                size=v.size,
                price=v.price,
                stock_quantity=v.stock_quantity,
                image_url=images[0] if images else "",
            )
        )
    return rows


@router.patch("/variants/{variant_id}/stock", response_model=VariantOut)
async def update_variant_stock(
    variant_id: uuid.UUID,
    payload: StockUpdateIn,
    db: AsyncSession = Depends(get_db),
) -> VariantOut:
    variant = await db.get(ProductVariant, variant_id)
    if variant is None:
        raise HTTPException(status_code=404, detail="SKU não encontrado.")

    variant.stock_quantity = payload.stock_quantity
    await db.commit()
    await db.refresh(variant)
    return VariantOut.model_validate(variant)
