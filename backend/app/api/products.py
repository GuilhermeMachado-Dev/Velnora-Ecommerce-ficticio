from __future__ import annotations

from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models import Product
from app.schemas.product import ProductDetailOut, ProductListItemOut, VariantOut

router = APIRouter(prefix="/api/products", tags=["Products"])

SIZE_ORDER = {"PP": 1, "P": 2, "M": 3, "G": 4, "GG": 5, "XG": 6, "U": 7}


def _size_sort_key(size: str) -> tuple[int, str]:
    if size in SIZE_ORDER:
        return (SIZE_ORDER[size], size)
    if size.isdigit():
        return (100 + int(size), size)
    return (500, size)


def _serialize_product_list_item(product: Product) -> ProductListItemOut:
    variants = sorted(product.variants, key=lambda v: (v.color_name, _size_sort_key(v.size)))
    prices = [v.price for v in variants] or [Decimal("0.00")]
    total_stock = sum(v.stock_quantity for v in variants)

    first_images = next((v.images_json for v in variants if v.images_json), [])
    primary_image = first_images[0] if first_images else ""
    secondary_image = first_images[1] if len(first_images) > 1 else primary_image

    seen_colors: dict[str, str] = {}
    sizes_set: set[str] = set()
    for v in variants:
        if v.color_name not in seen_colors:
            seen_colors[v.color_name] = v.color_hex
        sizes_set.add(v.size)

    return ProductListItemOut(
        id=product.id,
        slug=product.slug,
        name=product.name,
        description=product.description,
        category=product.category,
        brand=product.brand,
        material=product.material,
        featured=product.featured,
        is_active=product.is_active,
        min_price=min(prices),
        max_price=max(prices),
        total_stock=total_stock,
        primary_image=primary_image,
        secondary_image=secondary_image,
        available_colors=[{"name": name, "hex": hex_code} for name, hex_code in seen_colors.items()],
        available_sizes=sorted(sizes_set, key=_size_sort_key),
        variants=[VariantOut.model_validate(v) for v in variants],
    )


@router.get("", response_model=list[ProductListItemOut])
async def list_products(
    category: Optional[str] = Query(default=None),
    color: Optional[str] = Query(default=None),
    size: Optional[str] = Query(default=None),
    min_price: Optional[Decimal] = Query(default=None, ge=0),
    max_price: Optional[Decimal] = Query(default=None, ge=0),
    q: Optional[str] = Query(default=None),
    in_stock_only: bool = Query(default=False),
    featured: Optional[bool] = Query(default=None),
    sort: str = Query(default="featured"),
    db: AsyncSession = Depends(get_db),
) -> list[ProductListItemOut]:
    stmt = (
        select(Product)
        .options(selectinload(Product.variants))
        .where(Product.is_active.is_(True))
    )
    if category and category.lower() != "todos":
        stmt = stmt.where(Product.category == category.lower())
    if featured is not None:
        stmt = stmt.where(Product.featured.is_(featured))

    result = await db.scalars(stmt)
    products = list(result.unique().all())

    filtered: list[ProductListItemOut] = []
    q_norm = q.strip().lower() if q else None
    color_norm = color.strip().lower() if color else None
    size_norm = size.strip().upper() if size else None

    for product in products:
        if q_norm:
            haystack = f"{product.name} {product.description} {product.category} {product.material}".lower()
            if q_norm not in haystack:
                continue

        matching_variants = []
        for v in product.variants:
            if in_stock_only and v.stock_quantity <= 0:
                continue
            if color_norm and color_norm not in v.color_name.lower():
                continue
            if size_norm and v.size.upper() != size_norm:
                continue
            if min_price is not None and v.price < min_price:
                continue
            if max_price is not None and v.price > max_price:
                continue
            matching_variants.append(v)

        if not matching_variants:
            continue

        filtered.append(_serialize_product_list_item(product))

    if sort == "price_asc":
        filtered.sort(key=lambda p: p.min_price)
    elif sort == "price_desc":
        filtered.sort(key=lambda p: p.min_price, reverse=True)
    elif sort == "newest":
        filtered.sort(key=lambda p: p.name)
    else:
        filtered.sort(key=lambda p: (not p.featured, p.min_price))

    return filtered


@router.get("/{slug}", response_model=ProductDetailOut)
async def get_product_by_slug(
    slug: str,
    db: AsyncSession = Depends(get_db),
) -> ProductDetailOut:
    stmt = (
        select(Product)
        .options(selectinload(Product.variants))
        .where(Product.slug == slug, Product.is_active.is_(True))
    )
    product = await db.scalar(stmt)
    if product is None:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")

    sorted_variants = sorted(product.variants, key=lambda v: (v.color_name, _size_sort_key(v.size)))
    return ProductDetailOut(
        id=product.id,
        slug=product.slug,
        name=product.name,
        description=product.description,
        category=product.category,
        brand=product.brand,
        material=product.material,
        size_guide_json=product.size_guide_json,
        featured=product.featured,
        is_active=product.is_active,
        created_at=product.created_at,
        variants=[VariantOut.model_validate(v) for v in sorted_variants],
    )
