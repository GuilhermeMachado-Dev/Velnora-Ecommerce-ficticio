from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agent import run_ai_seller
from app.core.cache import cache_service
from app.core.database import get_db
from app.core.security import get_client_ip
from app.schemas.chat import ChatRequestIn, ChatResponseOut

router = APIRouter(prefix="/api/chat", tags=["AI Seller"])


@router.post("", response_model=ChatResponseOut)
async def chat_with_ai_seller(
    payload: ChatRequestIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> ChatResponseOut:
    client_ip = get_client_ip(request)

    # Enforce rate limit by IP (prevents session_id spoofing) AND by session_id
    ip_allowed, _ = await cache_service.check_rate_limit(
        key=f"chat:ip:{client_ip}",
        max_requests=25,
        window_seconds=60,
    )
    sess_allowed, _ = await cache_service.check_rate_limit(
        key=f"chat:sess:{payload.session_id}",
        max_requests=25,
        window_seconds=60,
    )
    if not ip_allowed or not sess_allowed:
        raise HTTPException(
            status_code=429,
            detail="Muitas mensagens em pouco tempo. Aguarde alguns segundos antes de continuar.",
        )

    return await run_ai_seller(
        db=db,
        session_id=payload.session_id,
        message=payload.message,
    )
