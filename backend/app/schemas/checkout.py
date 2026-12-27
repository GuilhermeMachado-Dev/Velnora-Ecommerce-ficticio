from __future__ import annotations

import re
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
_VALID_UFS = {
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO",
    "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI",
    "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
}


class CartItemIn(BaseModel):
    variant_id: uuid.UUID
    quantity: int = Field(..., ge=1, le=50)


class ShippingQuoteIn(BaseModel):
    cep: str = Field(..., min_length=8, max_length=9)
    total_weight_grams: int = Field(default=600, ge=50, le=50000)
    subtotal: Decimal = Field(default=Decimal("0.00"), ge=0)

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)
        if len(digits) != 8:
            raise ValueError("Informe um CEP válido com 8 dígitos.")
        return f"{digits[:5]}-{digits[5:]}"


class ShippingOptionOut(BaseModel):
    code: str
    label: str
    carrier: str
    price: Decimal
    estimated_days_min: int
    estimated_days_max: int
    is_free: bool = False


class ShippingQuoteOut(BaseModel):
    cep: str
    region: str
    free_shipping_threshold: Decimal
    remaining_for_free_shipping: Decimal
    options: list[ShippingOptionOut]


class ShippingAddressIn(BaseModel):
    cep: str = Field(..., min_length=8, max_length=9)
    street: str = Field(..., min_length=2, max_length=180)
    number: str = Field(..., min_length=1, max_length=32)
    complement: str = Field(default="", max_length=120)
    neighborhood: str = Field(..., min_length=2, max_length=120)
    city: str = Field(..., min_length=2, max_length=120)
    state: str = Field(..., min_length=2, max_length=2)

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)
        if len(digits) != 8:
            raise ValueError("Informe um CEP válido com 8 dígitos.")
        return f"{digits[:5]}-{digits[5:]}"

    @field_validator("state")
    @classmethod
    def validate_state(cls, value: str) -> str:
        uf = value.strip().upper()
        if uf not in _VALID_UFS:
            raise ValueError("UF inválida. Informe uma sigla de estado brasileiro válida.")
        return uf


class OrderCreateIn(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=160)
    customer_email: str = Field(..., min_length=5, max_length=180)
    customer_phone: str = Field(..., min_length=8, max_length=40)
    shipping_address: ShippingAddressIn
    shipping_method: Literal["PAC", "SEDEX"] = "PAC"
    payment_method: Literal["pix", "credit_card"] = "pix"
    items: list[CartItemIn] = Field(..., min_length=1, max_length=30)

    @field_validator("customer_email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_REGEX.match(cleaned):
            raise ValueError("Informe um endereço de e-mail válido.")
        return cleaned


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    variant_id: uuid.UUID
    sku_code: str
    product_name: str
    product_slug: str
    color_name: str
    size: str
    image_url: str
    quantity: int
    unit_price: Decimal


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_number: str
    customer_name: str
    customer_email: str
    customer_phone: str
    shipping_address_json: dict[str, Any]
    shipping_method: str
    shipping_cost: Decimal
    subtotal: Decimal
    discount: Decimal
    total: Decimal
    payment_method: str
    payment_payload_json: dict[str, Any]
    status: str
    created_at: datetime
    items: list[OrderItemOut]


class SimulatePaymentOut(BaseModel):
    order: OrderOut
    stock_updates: list[dict[str, Any]]
    message: str
