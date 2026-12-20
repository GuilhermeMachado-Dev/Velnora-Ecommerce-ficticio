from __future__ import annotations

from abc import ABC, abstractmethod
from decimal import Decimal
from typing import Any


class PaymentProvider(ABC):
    """Plug-and-play contract for payment gateways (MockPix -> Asaas / Pagar.me)."""

    @abstractmethod
    def create_charge(
        self,
        order_number: str,
        amount: Decimal,
        customer_name: str,
        customer_email: str,
        payment_method: str,
    ) -> dict[str, Any]:
        raise NotImplementedError
