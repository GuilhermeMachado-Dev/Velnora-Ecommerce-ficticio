from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class VariantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID
    sku_code: str
    color_name: str
    color_hex: str
    size: str
    price: Decimal
    stock_quantity: int
    weight_grams: int
    images_json: list[str]


class ProductListItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    name: str
    description: str
    category: str
    brand: str
    material: str
    featured: bool
    is_active: bool
    min_price: Decimal
    max_price: Decimal
    total_stock: int
    primary_image: str
    secondary_image: str
    available_colors: list[dict[str, str]]
    available_sizes: list[str]
    variants: list[VariantOut]


class ProductDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    name: str
    description: str
    category: str
    brand: str
    material: str
    size_guide_json: dict[str, Any]
    featured: bool
    is_active: bool
    created_at: datetime
    variants: list[VariantOut]


class StockUpdateIn(BaseModel):
    stock_quantity: int = Field(..., ge=0, le=9999)


class InventoryRowOut(BaseModel):
    variant_id: uuid.UUID
    product_id: uuid.UUID
    product_name: str
    product_slug: str
    category: str
    sku_code: str
    color_name: str
    color_hex: str
    size: str
    price: Decimal
    stock_quantity: int
    image_url: str
