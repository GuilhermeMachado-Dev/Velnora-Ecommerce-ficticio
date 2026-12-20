from __future__ import annotations

import json
import re
from decimal import Decimal
from typing import Any, Optional

from langchain_core.tools import StructuredTool
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Product
from app.providers.shipping.mock_shipping import shipping_provider
from app.schemas.chat import RecommendedSkuOut


def _normalize(text: str) -> str:
    return (
        text.lower()
        .replace("á", "a")
        .replace("à", "a")
        .replace("ã", "a")
        .replace("â", "a")
        .replace("é", "e")
        .replace("ê", "e")
        .replace("í", "i")
        .replace("ó", "o")
        .replace("õ", "o")
        .replace("ô", "o")
        .replace("ú", "u")
        .replace("ç", "c")
    )


async def query_available_skus(
    db: AsyncSession,
    query: str = "",
    category: Optional[str] = None,
    size: Optional[str] = None,
    max_price: Optional[float] = None,
    limit: int = 6,
) -> list[RecommendedSkuOut]:
    """Queries ONLY SKUs with stock_quantity > 0 from the real database."""
    stmt = (
        select(Product)
        .options(selectinload(Product.variants))
        .where(Product.is_active.is_(True))
    )
    if category:
        cat_norm = _normalize(category.strip())
        cat_map = {
            "camiseta": "camisetas",
            "camisetas": "camisetas",
            "t-shirt": "camisetas",
            "jaqueta": "jaquetas",
            "jaquetas": "jaquetas",
            "casaco": "jaquetas",
            "moletom": "jaquetas",
            "hoodie": "jaquetas",
            "calcado": "calcados",
            "calcados": "calcados",
            "tenis": "calcados",
            "sneaker": "calcados",
            "bota": "calcados",
            "acessorio": "acessorios",
            "acessorios": "acessorios",
            "bolsa": "acessorios",
            "anel": "acessorios",
            "oculos": "acessorios",
        }
        mapped = cat_map.get(cat_norm, cat_norm)
        if mapped in {"camisetas", "jaquetas", "calcados", "acessorios"}:
            stmt = stmt.where(Product.category == mapped)

    products = list((await db.scalars(stmt)).unique().all())
    query_tokens = [
        t
        for t in re.findall(r"[a-z0-9]+", _normalize(query))
        if len(t) >= 2 and t not in {"de", "da", "do", "um", "uma", "para", "com", "em", "na", "no", "ate", "por", "quero", "tem", "voce"}
    ]
    size_norm = size.strip().upper() if size else None
    max_price_dec = Decimal(str(max_price)) if max_price is not None and max_price > 0 else None

    scored_skus: list[tuple[int, RecommendedSkuOut]] = []
    seen_products: dict[str, int] = {}

    for product in products:
        prod_text = _normalize(
            f"{product.name} {product.description} {product.category} {product.material} {product.slug}"
        )
        for v in product.variants:
            if v.stock_quantity <= 0:
                continue
            if size_norm and v.size.upper() != size_norm:
                continue
            if max_price_dec is not None and v.price > max_price_dec:
                continue

            full_text = f"{prod_text} {_normalize(v.color_name)} {_normalize(v.size)}"
            score = 1 if product.featured else 0
            if query_tokens:
                hits = sum(1 for tok in query_tokens if tok in full_text)
                if hits == 0 and not category and not size_norm and max_price_dec is None:
                    continue
                score += hits * 3

            images = v.images_json or []
            scored_skus.append(
                (
                    score,
                    RecommendedSkuOut(
                        variant_id=str(v.id),
                        product_slug=product.slug,
                        sku_code=v.sku_code,
                        name=product.name,
                        color=v.color_name,
                        color_hex=v.color_hex,
                        size=v.size,
                        price=v.price,
                        stock_quantity=v.stock_quantity,
                        weight_grams=v.weight_grams,
                        image_url=images[0] if images else "",
                    ),
                )
            )

    scored_skus.sort(key=lambda pair: (-pair[0], pair[1].price))

    # Deduplicate to avoid flooding cards with 4 sizes of the same product unless size was not specified
    selected: list[RecommendedSkuOut] = []
    max_per_product = 1 if not size_norm else 2
    for _, sku in scored_skus:
        count = seen_products.get(sku.product_slug, 0)
        if count >= max_per_product:
            continue
        seen_products[sku.product_slug] = count + 1
        selected.append(sku)
        if len(selected) >= limit:
            break

    return selected


async def fetch_size_guide(db: AsyncSession, product_slug: str) -> dict[str, Any]:
    product = await db.scalar(
        select(Product)
        .options(selectinload(Product.variants))
        .where(Product.slug == product_slug, Product.is_active.is_(True))
    )
    if product is None:
        # Try fuzzy match by name/slug
        all_products = list((await db.scalars(select(Product).options(selectinload(Product.variants)))).unique().all())
        norm_q = _normalize(product_slug)
        product = next(
            (p for p in all_products if norm_q in _normalize(p.slug) or norm_q in _normalize(p.name)),
            None,
        )

    if product is None:
        return {"error": f"Produto '{product_slug}' não encontrado no catálogo."}

    in_stock_sizes = sorted({v.size for v in product.variants if v.stock_quantity > 0})
    return {
        "product_slug": product.slug,
        "product_name": product.name,
        "material": product.material,
        "available_sizes_in_stock": in_stock_sizes,
        "size_guide": product.size_guide_json,
    }


def build_agent_tools(
    db: AsyncSession,
    collected_skus: list[RecommendedSkuOut],
) -> list[StructuredTool]:
    async def search_available_products(
        query: str = "",
        category: Optional[str] = None,
        size: Optional[str] = None,
        max_price: Optional[float] = None,
    ) -> str:
        """
        Busca produtos e SKUs EXCLUSIVAMENTE com estoque disponível (stock_quantity > 0) no banco real.
        Use para responder dúvidas de disponibilidade, preços, sugestões de peças, cores e tamanhos.
        Parâmetros opcionais: query (palavra-chave), category (camisetas|jaquetas|calcados|acessorios),
        size (ex: P, M, G, GG, 40, 42, U, 20), max_price (preço máximo em BRL).
        """
        skus = await query_available_skus(
            db=db,
            query=query,
            category=category,
            size=size,
            max_price=max_price,
            limit=4,
        )
        existing_ids = {s.variant_id for s in collected_skus}
        for sku in skus:
            if sku.variant_id not in existing_ids:
                collected_skus.append(sku)
                existing_ids.add(sku.variant_id)

        if not skus:
            return json.dumps(
                {
                    "found": 0,
                    "message": "Nenhum SKU com estoque positivo corresponde exatamente a esses critérios.",
                },
                ensure_ascii=False,
            )

        return json.dumps(
            {
                "found": len(skus),
                "skus": [
                    {
                        "variant_id": s.variant_id,
                        "sku_code": s.sku_code,
                        "product_slug": s.product_slug,
                        "name": s.name,
                        "color": s.color,
                        "size": s.size,
                        "price_brl": float(s.price),
                        "stock_quantity": s.stock_quantity,
                        "weight_grams": s.weight_grams,
                    }
                    for s in skus
                ],
            },
            ensure_ascii=False,
        )

    async def get_size_guide(product_slug: str) -> str:
        """
        Retorna a tabela oficial de medidas (cm, altura/peso recomendados e modelagem) de um produto do banco
        para orientar o cliente sobre o tamanho exato.
        """
        guide = await fetch_size_guide(db=db, product_slug=product_slug)
        return json.dumps(guide, ensure_ascii=False)

    async def simulate_shipping(
        cep: str,
        total_weight_grams: int = 800,
        subtotal: float = 0.0,
    ) -> str:
        """
        Simula prazo e valor de frete PAC e SEDEX para um CEP brasileiro (8 dígitos),
        aplicando automaticamente a regra de frete grátis da loja.
        """
        try:
            quote = shipping_provider.quote(
                cep=cep,
                total_weight_grams=max(100, int(total_weight_grams)),
                subtotal=Decimal(str(max(0.0, subtotal))),
            )
            return quote.model_dump_json()
        except ValueError as exc:
            return json.dumps({"error": str(exc)}, ensure_ascii=False)

    return [
        StructuredTool.from_function(
            coroutine=search_available_products,
            name="search_available_products",
            description=(
                "Busca SKUs com estoque positivo (stock_quantity > 0) no banco real por palavra-chave (query), "
                "categoria (camisetas, jaquetas, calcados, acessorios), tamanho (size) ou preço máximo (max_price)."
            ),
        ),
        StructuredTool.from_function(
            coroutine=get_size_guide,
            name="get_size_guide",
            description=(
                "Consulta a tabela estruturada de medidas (size_guide_json) de um produto pelo slug ou nome "
                "para recomendar o tamanho ideal conforme altura, peso ou medidas."
            ),
        ),
        StructuredTool.from_function(
            coroutine=simulate_shipping,
            name="simulate_shipping",
            description=(
                "Calcula prazos e valores de frete PAC e SEDEX para um CEP brasileiro de 8 dígitos, "
                "considerando peso em gramas e subtotal para regra de frete grátis."
            ),
        ),
    ]
