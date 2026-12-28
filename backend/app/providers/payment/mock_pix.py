from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

from app.core.config import load_store_config
from app.providers.payment.base import PaymentProvider


class MockPixProvider(PaymentProvider):
    """Demo payment provider generating realistic EMV Pix payloads and installment breakdowns."""

    def create_charge(
        self,
        order_number: str,
        amount: Decimal,
        customer_name: str,
        customer_email: str,
        payment_method: str,
    ) -> dict[str, Any]:
        config = load_store_config()
        brand_name = str(config.get("brand_name", "VELNORA")).upper()[:25]
        rules = config.get("rules", {})
        max_installments = int(rules.get("max_installments_no_interest", 6))

        tx_hash = hashlib.sha256(f"{order_number}:{amount}:{customer_email}".encode()).hexdigest()[:16].upper()
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
        amount_str = f"{amount:.2f}"

        if payment_method == "pix":
            emv_payload = (
                f"00020126580014BR.GOV.BCB.PIX0136velnora-demo-{tx_hash.lower()}@pix.velnora.br"
                f"52040000530398654{len(amount_str):02d}{amount_str}"
                f"5802BR59{len(brand_name):02d}{brand_name}6009SAO PAULO"
                f"62{len(order_number) + 4:02d}05{len(order_number):02d}{order_number}6304{tx_hash[:4]}"
            )
            return {
                "provider": "mock_pix",
                "mode": "demo",
                "transaction_id": f"PIX-{tx_hash}",
                "copy_paste_code": emv_payload,
                "expires_at": expires_at,
                "amount": amount_str,
                "pix_discount_applied": True,
                "pix_discount_percent": rules.get("pix_discount_percent", 5),
            }

        installment_value = (amount / Decimal(max_installments)).quantize(Decimal("0.01"))
        return {
            "provider": "mock_card",
            "mode": "demo",
            "transaction_id": f"CRD-{tx_hash}",
            "amount": amount_str,
            "max_installments_no_interest": max_installments,
            "installment_preview": f"{max_installments}x de R$ {installment_value:.2f} sem juros",
            "expires_at": expires_at,
        }


payment_provider = MockPixProvider()
