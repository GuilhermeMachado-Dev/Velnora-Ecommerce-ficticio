from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.checkout import serialize_order
from app.core.cache import cache_service
from app.core.database import get_db
from app.core.security import (
    clear_admin_cookie,
    create_admin_token,
    get_client_ip,
    require_admin,
    set_admin_cookie,
    verify_admin_credentials,
)
from app.models import Order, OrderItem, ProductVariant
from app.schemas.checkout import OrderOut
from app.schemas.product import InventoryRowOut, StockUpdateIn, VariantOut

router = APIRouter(prefix="/api/admin", tags=["Admin"])


class AdminLoginIn(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class AdminLoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    expires_in: int


@router.post("/login", response_model=AdminLoginOut)
async def admin_login(
    payload: AdminLoginIn,
    request: Request,
    response: Response,
) -> AdminLoginOut:
    client_ip = get_client_ip(request)
    allowed, _remaining = await cache_service.check_rate_limit(
        key=f"admin-login:{client_ip}",
        max_requests=10,
        window_seconds=300,
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Muitas tentativas de login. Aguarde alguns minutos.",
        )

    if not verify_admin_credentials(payload.username, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário ou senha inválidos.",
        )

    token, ttl = create_admin_token(payload.username.strip())
    set_admin_cookie(response, token, ttl)
    return AdminLoginOut(
        access_token=token,
        username=payload.username.strip(),
        expires_in=ttl,
    )


@router.post("/logout")
async def admin_logout(response: Response) -> dict[str, bool]:
    clear_admin_cookie(response)
    return {"ok": True}


@router.get("/me")
async def admin_me(admin: dict[str, Any] = Depends(require_admin)) -> dict[str, Any]:
    return {"authenticated": True, "username": admin["sub"], "role": admin["role"]}


@router.get("/orders", response_model=list[OrderOut])
async def list_admin_orders(
    _admin: dict[str, Any] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[OrderOut]:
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
async def list_admin_inventory(
    _admin: dict[str, Any] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[InventoryRowOut]:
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
    _admin: dict[str, Any] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> VariantOut:
    variant = await db.get(ProductVariant, variant_id)
    if variant is None:
        raise HTTPException(status_code=404, detail="SKU não encontrado.")

    variant.stock_quantity = payload.stock_quantity
    await db.commit()
    await db.refresh(variant)
    return VariantOut.model_validate(variant)
