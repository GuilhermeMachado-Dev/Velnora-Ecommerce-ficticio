from __future__ import annotations

import re
from decimal import Decimal, ROUND_HALF_UP

from app.core.config import load_store_config
from app.providers.shipping.base import ShippingProvider
from app.schemas.checkout import ShippingOptionOut, ShippingQuoteOut

CEP_REGIONS: dict[str, tuple[str, Decimal, Decimal, tuple[int, int], tuple[int, int]]] = {
    "0": ("Grande São Paulo (SP)", Decimal("16.90"), Decimal("28.90"), (2, 4), (1, 2)),
    "1": ("Interior de São Paulo (SP)", Decimal("19.90"), Decimal("32.90"), (3, 5), (1, 3)),
    "2": ("Rio de Janeiro / Espírito Santo", Decimal("22.90"), Decimal("36.90"), (3, 6), (2, 3)),
    "3": ("Minas Gerais", Decimal("23.90"), Decimal("38.90"), (4, 6), (2, 3)),
    "4": ("Bahia / Sergipe", Decimal("29.90"), Decimal("49.90"), (6, 9), (3, 5)),
    "5": ("Nordeste (PE/AL/PB/RN)", Decimal("31.90"), Decimal("52.90"), (6, 10), (3, 5)),
    "6": ("Norte / Nordeste (CE/PA/AM)", Decimal("35.90"), Decimal("59.90"), (7, 12), (4, 6)),
    "7": ("Centro-Oeste (DF/GO/MT/MS)", Decimal("26.90"), Decimal("43.90"), (4, 7), (2, 4)),
    "8": ("Sul (PR/SC)", Decimal("23.90"), Decimal("39.90"), (3, 6), (2, 3)),
    "9": ("Rio Grande do Sul", Decimal("25.90"), Decimal("42.90"), (4, 7), (2, 4)),
}


class MockShippingProvider(ShippingProvider):
    """Realistic region + weight shipping simulator with white-label free shipping rule."""

    def quote(
        self,
        cep: str,
        total_weight_grams: int,
        subtotal: Decimal,
    ) -> ShippingQuoteOut:
        clean_cep = re.sub(r"\D", "", cep)
        if len(clean_cep) != 8:
            raise ValueError("CEP inválido. Informe 8 dígitos.")

        formatted_cep = f"{clean_cep[:5]}-{clean_cep[5:]}"
        first_digit = clean_cep[0]
        region_name, pac_base, sedex_base, pac_days, sedex_days = CEP_REGIONS.get(
            first_digit,
            ("Brasil", Decimal("26.90"), Decimal("44.90"), (4, 8), (2, 4)),
        )

        # Extra weight surcharge beyond 1kg (in steps of 500g)
        extra_grams = max(0, total_weight_grams - 1000)
        extra_steps = Decimal((extra_grams + 499) // 500)
        pac_weight_add = extra_steps * Decimal("3.50")
        sedex_weight_add = extra_steps * Decimal("6.20")

        pac_price = (pac_base + pac_weight_add).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        sedex_price = (sedex_base + sedex_weight_add).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        rules = load_store_config().get("rules", {})
        free_threshold = Decimal(str(rules.get("free_shipping_threshold", 299.00))).quantize(Decimal("0.01"))
        qualifies_free = subtotal >= free_threshold
        remaining = max(Decimal("0.00"), (free_threshold - subtotal).quantize(Decimal("0.01")))

        if qualifies_free:
            pac_final = Decimal("0.00")
            sedex_final = max(Decimal("12.90"), (sedex_price - pac_price)).quantize(Decimal("0.01"))
        else:
            pac_final = pac_price
            sedex_final = sedex_price

        return ShippingQuoteOut(
            cep=formatted_cep,
            region=region_name,
            free_shipping_threshold=free_threshold,
            remaining_for_free_shipping=remaining,
            options=[
                ShippingOptionOut(
                    code="PAC",
                    label="Entrega Standard (PAC)" + (" — Grátis" if qualifies_free else ""),
                    carrier="VELNORA Express / Correios",
                    price=pac_final,
                    estimated_days_min=pac_days[0],
                    estimated_days_max=pac_days[1],
                    is_free=qualifies_free,
                ),
                ShippingOptionOut(
                    code="SEDEX",
                    label="Entrega Prioritária (SEDEX)",
                    carrier="VELNORA Air / Correios",
                    price=sedex_final,
                    estimated_days_min=sedex_days[0],
                    estimated_days_max=sedex_days[1],
                    is_free=False,
                ),
            ],
        )


shipping_provider = MockShippingProvider()
