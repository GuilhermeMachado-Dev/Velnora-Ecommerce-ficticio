from __future__ import annotations

import logging
import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.cache import cache_service
from app.core.config import get_settings, load_store_config
from app.core.database import get_db
from app.core.security import extract_token_from_request, get_client_ip, require_admin, verify_admin_token

logger = logging.getLogger(__name__)
from app.models import Order, OrderItem, ProductVariant
from app.providers.payment.mock_pix import payment_provider
from app.providers.shipping.mock_shipping import shipping_provider
from app.schemas.checkout import (
    OrderCreateIn,
    OrderItemOut,
    OrderOut,
    ShippingQuoteIn,
    ShippingQuoteOut,
    SimulatePaymentOut,
)

router = APIRouter(prefix="/api/checkout", tags=["Checkout"])


def serialize_order(order: Order) -> OrderOut:
    items_out: list[OrderItemOut] = []
    for item in order.items:
        variant = item.variant
        product = variant.product if variant else None
        images = variant.images_json if variant and variant.images_json else []
        items_out.append(
            OrderItemOut(
                id=item.id,
                variant_id=item.variant_id,
                sku_code=variant.sku_code if variant else "N/A",
                product_name=product.name if product else "Produto",
                product_slug=product.slug if product else "",
                color_name=variant.color_name if variant else "",
                size=variant.size if variant else "",
                image_url=images[0] if images else "",
                quantity=item.quantity,
                unit_price=item.unit_price,
            )
        )
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        customer_name=order.customer_name,
        customer_email=order.customer_email,
        customer_phone=order.customer_phone,
        shipping_address_json=order.shipping_address_json,
        shipping_method=order.shipping_method,
        shipping_cost=order.shipping_cost,
        subtotal=order.subtotal,
        discount=order.discount,
        total=order.total,
        payment_method=order.payment_method,
        payment_payload_json=order.payment_payload_json,
        status=order.status,
        created_at=order.created_at,
        items=items_out,
    )


async def _load_order(db: AsyncSession, order_id: uuid.UUID) -> Order | None:
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items)
            .selectinload(OrderItem.variant)
            .selectinload(ProductVariant.product)
        )
        .where(Order.id == order_id)
    )
    return await db.scalar(stmt)


@router.post("/shipping-quote", response_model=ShippingQuoteOut)
async def get_shipping_quote(
    payload: ShippingQuoteIn,
    request: Request,
) -> ShippingQuoteOut:
    client_ip = get_client_ip(request)
    allowed, _ = await cache_service.check_rate_limit(
        key=f"checkout:quote:{client_ip}",
        max_requests=40,
        window_seconds=60,
    )
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail="Muitas consultas de frete. Aguarde alguns segundos.",
        )
    try:
        return shipping_provider.quote(
            cep=payload.cep,
            total_weight_grams=payload.total_weight_grams,
            subtotal=payload.subtotal,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/orders", response_model=OrderOut, status_code=201)
async def create_order(
    payload: OrderCreateIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> OrderOut:
    client_ip = get_client_ip(request)
    allowed, _ = await cache_service.check_rate_limit(
        key=f"checkout:order:{client_ip}",
        max_requests=15,
        window_seconds=300,
    )
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail="Muitos pedidos em pouco tempo. Aguarde alguns minutos.",
        )
    # Aggregate duplicate variant_ids defensively
    qty_by_variant: dict[uuid.UUID, int] = {}
    for item in payload.items:
        qty_by_variant[item.variant_id] = qty_by_variant.get(item.variant_id, 0) + item.quantity

    variant_ids = list(qty_by_variant.keys())
    result = await db.scalars(
        select(ProductVariant)
        .options(selectinload(ProductVariant.product))
        .where(ProductVariant.id.in_(variant_ids))
    )
    variants = {v.id: v for v in result.all()}

    if len(variants) != len(variant_ids):
        raise HTTPException(status_code=404, detail="Um ou mais SKUs do carrinho não foram encontrados.")

    subtotal = Decimal("0.00")
    total_weight = 0
    for vid, qty in qty_by_variant.items():
        variant = variants[vid]
        if variant.stock_quantity < qty:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Estoque insuficiente para {variant.product.name} "
                    f"({variant.color_name} / {variant.size}). Disponível: {variant.stock_quantity}."
                ),
            )
        subtotal += variant.price * qty
        total_weight += variant.weight_grams * qty

    subtotal = subtotal.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    try:
        quote = shipping_provider.quote(
            cep=payload.shipping_address.cep,
            total_weight_grams=max(100, total_weight),
            subtotal=subtotal,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    selected_option = next(
        (opt for opt in quote.options if opt.code == payload.shipping_method),
        quote.options[0],
    )
    shipping_cost = selected_option.price

    rules = load_store_config().get("rules", {})
    pix_discount_pct = Decimal(str(rules.get("pix_discount_percent", 5)))
    if payload.payment_method == "pix":
        discount = (subtotal * pix_discount_pct / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    else:
        discount = Decimal("0.00")

    total = (subtotal - discount + shipping_cost).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    # Collision-resistant order number safe under concurrent checkouts
    order_number = f"BAC-{datetime.now(timezone.utc).strftime('%y%m%d')}-{secrets.token_hex(3).upper()}"

    payment_payload = payment_provider.create_charge(
        order_number=order_number,
        amount=total,
        customer_name=payload.customer_name,
        customer_email=payload.customer_email,
        payment_method=payload.payment_method,
    )

    order = Order(
        order_number=order_number,
        customer_name=payload.customer_name,
        customer_email=payload.customer_email,
        customer_phone=payload.customer_phone,
        shipping_address_json=payload.shipping_address.model_dump(),
        shipping_method=selected_option.code,
        shipping_cost=shipping_cost,
        subtotal=subtotal,
        discount=discount,
        total=total,
        payment_method=payload.payment_method,
        payment_payload_json=payment_payload,
        status="pending",
    )
    db.add(order)
    await db.flush()

    for vid, qty in qty_by_variant.items():
        variant = variants[vid]
        db.add(
            OrderItem(
                order_id=order.id,
                variant_id=variant.id,
                quantity=qty,
                unit_price=variant.price,
            )
        )

    await db.commit()
    loaded = await _load_order(db, order.id)
    assert loaded is not None
    return serialize_order(loaded)


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: uuid.UUID,
    _admin: dict[str, Any] = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> OrderOut:
    order = await _load_order(db, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Pedido não encontrado.")
    return serialize_order(order)


@router.post("/{order_id}/simulate-payment", response_model=SimulatePaymentOut)
async def simulate_payment_approval(
    order_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> SimulatePaymentOut:
    """
    Demo webhook simulator: atomically validates & decrements stock_quantity for each SKU
    and transitions the order to `paid` within a single SQL transaction.
    In production, blocked unless explicitly enabled AND authenticated as Admin.
    """
    settings = get_settings()
    if not settings.allow_demo_payment_simulation:
        raise HTTPException(
            status_code=403,
            detail="Simulação de pagamento desabilitada neste ambiente.",
        )
    if settings.is_production:
        token = extract_token_from_request(request)
        if not token or verify_admin_token(token) is None:
            raise HTTPException(
                status_code=403,
                detail="Em produção, a aprovação simulada exige autenticação administrativa.",
            )
    order = await _load_order(db, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Pedido não encontrado.")

    if order.status == "paid":
        return SimulatePaymentOut(
            order=serialize_order(order),
            stock_updates=[],
            message="Pedido já estava confirmado e pago (operação idempotente).",
        )

    if order.status == "cancelled":
        raise HTTPException(status_code=409, detail="Não é possível aprovar um pedido cancelado.")

    stock_updates: list[dict] = []
    try:
        for item in order.items:
            previous_stock = item.variant.stock_quantity if item.variant else 0
            stmt = (
                update(ProductVariant)
                .where(
                    ProductVariant.id == item.variant_id,
                    ProductVariant.stock_quantity >= item.quantity,
                )
                .values(stock_quantity=ProductVariant.stock_quantity - item.quantity)
            )
            res = await db.execute(stmt)
            if res.rowcount != 1:
                await db.rollback()
                sku_label = item.variant.sku_code if item.variant else str(item.variant_id)
                raise HTTPException(
                    status_code=409,
                    detail=f"Estoque insuficiente durante a baixa atômica do SKU {sku_label}.",
                )
            stock_updates.append(
                {
                    "variant_id": str(item.variant_id),
                    "sku_code": item.variant.sku_code if item.variant else "",
                    "previous_stock": previous_stock,
                    "decremented": item.quantity,
                    "new_stock": previous_stock - item.quantity,
                }
            )

        order.status = "paid"
        payload_copy = dict(order.payment_payload_json or {})
        payload_copy["simulated_approval"] = True
        order.payment_payload_json = payload_copy

        await db.commit()
    except HTTPException:
        raise
    except Exception as exc:
        await db.rollback()
        logger.exception("Payment transaction failed for order %s: %s", order_id, exc)
        raise HTTPException(
            status_code=500,
            detail="Erro interno ao processar a transação de pagamento. Tente novamente.",
        ) from exc

    db.expire_all()
    refreshed = await _load_order(db, order_id)
    assert refreshed is not None
    return SimulatePaymentOut(
        order=serialize_order(refreshed),
        stock_updates=stock_updates,
        message=f"Pagamento do pedido {refreshed.order_number} aprovado! Estoque atualizado em tempo real.",
    )
