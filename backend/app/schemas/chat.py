from __future__ import annotations

from decimal import Decimal
from pydantic import BaseModel, Field


class ChatRequestIn(BaseModel):
    session_id: str = Field(..., min_length=3, max_length=128)
    message: str = Field(..., min_length=1, max_length=1200)


class RecommendedSkuOut(BaseModel):
    variant_id: str
    product_slug: str
    sku_code: str
    name: str
    color: str
    color_hex: str
    size: str
    price: Decimal
    stock_quantity: int
    weight_grams: int
    image_url: str


class ChatResponseOut(BaseModel):
    reply: str
    recommended_skus: list[RecommendedSkuOut] = Field(default_factory=list)
    engine: str = "gemini"
