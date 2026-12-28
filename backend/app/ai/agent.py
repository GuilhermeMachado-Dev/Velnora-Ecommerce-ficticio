from __future__ import annotations

import logging
import re
import time
from collections import OrderedDict
from decimal import Decimal
from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.tools import _normalize, build_agent_tools, fetch_size_guide, query_available_skus
from app.core.config import get_settings, load_store_config
from app.providers.shipping.mock_shipping import shipping_provider
from app.schemas.chat import ChatResponseOut, RecommendedSkuOut

logger = logging.getLogger(__name__)

# Bounded LRU + TTL in-memory session history (prevents unbounded memory growth)
_SESSION_HISTORY: OrderedDict[str, tuple[float, list[BaseMessage]]] = OrderedDict()
MAX_HISTORY_MESSAGES = 10
MAX_ACTIVE_SESSIONS = 500
SESSION_TTL_SECONDS = 1800  # 30 minutes


def _get_session_history(session_id: str) -> list[BaseMessage]:
    now = time.monotonic()
    # Evict expired sessions
    expired = [k for k, (ts, _) in _SESSION_HISTORY.items() if now - ts > SESSION_TTL_SECONDS]
    for k in expired:
        _SESSION_HISTORY.pop(k, None)

    entry = _SESSION_HISTORY.get(session_id)
    if entry is None:
        return []
    _SESSION_HISTORY.move_to_end(session_id)
    return list(entry[1][-MAX_HISTORY_MESSAGES:])


def _append_session_history(session_id: str, user_msg: str, ai_msg: str) -> None:
    now = time.monotonic()
    existing = _SESSION_HISTORY.get(session_id)
    msgs = list(existing[1]) if existing else []
    msgs.append(HumanMessage(content=user_msg))
    msgs.append(AIMessage(content=ai_msg))
    _SESSION_HISTORY[session_id] = (now, msgs[-MAX_HISTORY_MESSAGES:])
    _SESSION_HISTORY.move_to_end(session_id)
    while len(_SESSION_HISTORY) > MAX_ACTIVE_SESSIONS:
        _SESSION_HISTORY.popitem(last=False)


def _build_system_prompt() -> str:
    cfg = load_store_config()
    brand = cfg.get("brand_name", "VELNORA")
    rules = cfg.get("rules", {})
    ai_cfg = cfg.get("ai_seller", {})
    assistant_name = ai_cfg.get("assistant_name", "Consultor VELNORA")
    tone = ai_cfg.get("tone", "Elegante, objetivo, prestativo e sem exageros")
    whatsapp = ai_cfg.get("whatsapp_fallback", "https://wa.me/5511999999999")

    return f"""Você é o {assistant_name}, consultor de estilo e vendas da marca {brand} ({cfg.get('tagline', '')}).
Tom de voz: {tone}. Responda sempre em Português do Brasil, de forma concisa (máximo 3 parágrafos curtos ou lista objetiva).

REGRAS COMERCIAIS OFICIAIS DA LOJA:
- Desconto no Pix: {rules.get('pix_discount_percent', 5)}%
- Parcelamento: até {rules.get('max_installments_no_interest', 6)}x sem juros no cartão
- Frete Grátis (PAC): pedidos a partir de R$ {rules.get('free_shipping_threshold', 299.00):.2f}
- Trocas e devoluções: até {rules.get('exchange_policy_days', 30)} dias corridos

GUARDRAILS OBRIGATÓRIOS:
1. NUNCA invente produtos, preços, descontos ou disponibilidade de estoque. Consulte SEMPRE as ferramentas disponíveis (`search_available_products`, `get_size_guide`, `simulate_shipping`).
2. Apenas recomende SKUs retornados por `search_available_products` (que já filtra exclusivamente `stock_quantity > 0`).
3. Quando recomendar peças, informe nome, cor, tamanho e preço exatos; o front-end exibirá automaticamente cards clicáveis dos SKUs consultados.
4. Quando o cliente informar altura, peso ou perguntar sobre caimento/tamanho, consulte `get_size_guide` antes de recomendar o tamanho.
5. Quando o cliente informar um CEP ou perguntar sobre prazo/frete, use `simulate_shipping`.
6. Se o cliente solicitar troca, devolução, reembolso ou reclamar de atraso na entrega, acolha com elegância, informe nossa política de {rules.get('exchange_policy_days', 30)} dias e envie obrigatoriamente o link direto do atendimento humano: {whatsapp}.
"""


async def _run_local_fallback(
    db: AsyncSession,
    message: str,
) -> ChatResponseOut:
    """
    Deterministic, tool-backed fallback engine using the EXACT SAME real database queries
    and MockShippingProvider whenever Gemini is unavailable or without quota.
    """
    cfg = load_store_config()
    rules = cfg.get("rules", {})
    ai_cfg = cfg.get("ai_seller", {})
    whatsapp = ai_cfg.get("whatsapp_fallback", "https://wa.me/5511999999999")
    norm = _normalize(message)

    # 1. Guardrail: exchange / refund / delay
    if any(k in norm for k in ["troca", "trocar", "reembolso", "devolucao", "devolver", "atraso", "atrasado", "estorno"]):
        return ChatResponseOut(
            reply=(
                f"Compreendo perfeitamente e vamos resolver isso com prioridade. Na {cfg.get('brand_name', 'VELNORA')}, "
                f"você tem até {rules.get('exchange_policy_days', 30)} dias corridos para trocas ou devoluções.\n\n"
                f"Para agilizar seu atendimento com nossa equipe de pós-venda, fale diretamente pelo WhatsApp: {whatsapp}"
            ),
            recommended_skus=[],
            engine="local_fallback",
        )

    # 2. Extract CEP if present
    cep_match = re.search(r"\b(\d{5}-?\d{3})\b", message)
    shipping_note = ""
    if cep_match:
        cep_str = cep_match.group(1)
        try:
            quote = shipping_provider.quote(cep=cep_str, total_weight_grams=800, subtotal=Decimal("350.00"))
            pac, sedex = quote.options[0], quote.options[1]
            pac_label = "Grátis (em compras a partir de R$ 299)" if pac.is_free else f"R$ {pac.price:.2f}"
            shipping_note = (
                f"Para o CEP **{quote.cep}** ({quote.region}):\n"
                f"• **PAC**: {pac_label} ({pac.estimated_days_min} a {pac.estimated_days_max} dias úteis)\n"
                f"• **SEDEX**: R$ {sedex.price:.2f} ({sedex.estimated_days_min} a {sedex.estimated_days_max} dias úteis)."
            )
        except ValueError:
            shipping_note = "Não consegui validar esse CEP — confira se ele tem 8 dígitos."

    # 3. Extract category, size, max_price, height/weight
    category = None
    for kw, cat in [
        ("jaqueta", "jaquetas"),
        ("bomber", "jaquetas"),
        ("couro", "jaquetas"),
        ("moletom", "jaquetas"),
        ("hoodie", "jaquetas"),
        ("camiseta", "camisetas"),
        ("t-shirt", "camisetas"),
        ("bota", "calcados"),
        ("coturno", "calcados"),
        ("tenis", "calcados"),
        ("sneaker", "calcados"),
        ("calcado", "calcados"),
        ("bolsa", "acessorios"),
        ("crossbody", "acessorios"),
        ("anel", "acessorios"),
        ("oculos", "acessorios"),
        ("acessorio", "acessorios"),
    ]:
        if kw in norm:
            category = cat
            break

    size = None
    size_match = re.search(r"\b(tamanho\s+)?(pp|gg|xg|p|m|g|38|39|40|41|42|43|18|20|22)\b", norm)
    if size_match:
        candidate = size_match.group(2).upper()
        if candidate not in {"P", "M", "G"} or size_match.group(1) or any(w in norm for w in ["tam", "veste", "uso", "quero"]):
            size = candidate

    max_price = None
    price_match = re.search(r"(?:ate|menos de|maximo|no maximo|r\$)\s*r?\$?\s*(\d{2,5})", norm)
    if price_match:
        max_price = float(price_match.group(1))

    # Height/weight heuristic for size guide advice
    size_advice = ""
    height_match = re.search(r"(?:1[.,](\d{2})|(\d{3})\s*cm)", norm)
    weight_match = re.search(r"(\d{2,3})\s*kg", norm)
    if height_match or weight_match or any(w in norm for w in ["medida", "caimento", "altura", "peso", "tamanho ideal"]):
        h_cm = 176
        if height_match:
            h_cm = int(f"1{height_match.group(1)}") if height_match.group(1) else int(height_match.group(2))
        w_kg = int(weight_match.group(1)) if weight_match else 75
        if h_cm < 172 and w_kg < 69:
            rec_sz = "P"
        elif h_cm <= 180 and w_kg <= 81:
            rec_sz = "M"
        elif h_cm <= 188 and w_kg <= 94:
            rec_sz = "G"
        else:
            rec_sz = "GG"
        size = size or rec_sz
        guide = await fetch_size_guide(db, "jaqueta-bomber-scorpio-obsidian" if category == "jaquetas" else "camiseta-oversized-scorpion-crest")
        fit_note = guide.get("size_guide", {}).get("fit", "Modelagem oversized estruturada.")
        size_advice = (
            f"Pelos seus dados (~{h_cm}cm / {w_kg}kg), recomendo o tamanho **{rec_sz}** "
            f"({fit_note}).\n\n"
        )

    skus = await query_available_skus(
        db=db,
        query=message if not shipping_note else "",
        category=category,
        size=size,
        max_price=max_price,
        limit=4,
    )
    if not skus and not shipping_note:
        skus = await query_available_skus(db=db, query="", category=category, limit=3)

    if shipping_note and not category and not max_price and not size_advice:
        return ChatResponseOut(
            reply=shipping_note + "\n\nSe quiser, me diga qual peça ou tamanho você procura que já separo as opções em estoque.",
            recommended_skus=[],
            engine="local_fallback",
        )

    if skus:
        lines = [f"• **{s.name}** ({s.color} · Tam. {s.size}) — R$ {s.price:.2f}" for s in skus]
        reply = (
            f"{size_advice}"
            f"{shipping_note + chr(10) + chr(10) if shipping_note else ''}"
            "Separei peças reais com disponibilidade imediata no nosso estoque:\n\n"
            + "\n".join(lines)
            + f"\n\nLembrando: você tem **{rules.get('pix_discount_percent', 5)}% OFF no Pix** "
            f"ou até **{rules.get('max_installments_no_interest', 6)}x sem juros**, além de frete grátis PAC acima de "
            f"R$ {rules.get('free_shipping_threshold', 299.00):.2f}. Clique em qualquer card abaixo para adicionar à sacola."
        )
    else:
        reply = (
            "No momento não encontrei um SKU exato em estoque para essa combinação. "
            "Posso sugerir outra cor, tamanho ou faixa de preço da coleção VELNORA?"
        )

    return ChatResponseOut(
        reply=reply,
        recommended_skus=skus,
        engine="local_fallback",
    )


async def run_ai_seller(
    db: AsyncSession,
    session_id: str,
    message: str,
) -> ChatResponseOut:
    settings = get_settings()
    if not settings.gemini_api_key:
        return await _run_local_fallback(db=db, message=message)

    collected_skus: list[RecommendedSkuOut] = []
    tools = build_agent_tools(db=db, collected_skus=collected_skus)
    tools_by_name = {t.name: t for t in tools}

    try:
        from langchain_google_genai import ChatGoogleGenerativeAI

        llm = ChatGoogleGenerativeAI(
            model=settings.gemini_model,
            google_api_key=settings.gemini_api_key,
            max_retries=1,
            timeout=25,
        )
        llm_with_tools = llm.bind_tools(tools)

        history = _get_session_history(session_id)
        messages: list[BaseMessage] = [
            SystemMessage(content=_build_system_prompt()),
            *history,
            HumanMessage(content=message),
        ]

        final_text = ""
        for _ in range(4):
            ai_msg: AIMessage = await llm_with_tools.ainvoke(messages)
            messages.append(ai_msg)

            tool_calls = getattr(ai_msg, "tool_calls", None) or []
            if not tool_calls:
                content = ai_msg.content
                if isinstance(content, list):
                    final_text = "\n".join(
                        part.get("text", "") if isinstance(part, dict) else str(part)
                        for part in content
                    ).strip()
                else:
                    final_text = str(content or "").strip()
                break

            for call in tool_calls:
                tool_name = call.get("name", "")
                tool_args = call.get("args", {}) or {}
                tool_id = call.get("id", tool_name)
                tool_fn = tools_by_name.get(tool_name)
                if tool_fn is None:
                    tool_result = f"Ferramenta '{tool_name}' indisponível."
                else:
                    tool_result = await tool_fn.ainvoke(tool_args)
                messages.append(ToolMessage(content=str(tool_result), tool_call_id=tool_id))

        if not final_text:
            return await _run_local_fallback(db=db, message=message)

        _append_session_history(session_id, message, final_text)

        return ChatResponseOut(
            reply=final_text,
            recommended_skus=collected_skus[:4],
            engine="gemini",
        )
    except Exception as exc:
        logger.warning("Gemini AI Seller fallback triggered: %s", exc)
        return await _run_local_fallback(db=db, message=message)
