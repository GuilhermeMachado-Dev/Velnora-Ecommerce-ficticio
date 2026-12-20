from __future__ import annotations

from abc import ABC, abstractmethod
from decimal import Decimal

from app.schemas.checkout import ShippingQuoteOut


class ShippingProvider(ABC):
    """Plug-and-play contract for shipping providers (MockShipping -> MelhorEnvio)."""

    @abstractmethod
    def quote(
        self,
        cep: str,
        total_weight_grams: int,
        subtotal: Decimal,
    ) -> ShippingQuoteOut:
        raise NotImplementedError
