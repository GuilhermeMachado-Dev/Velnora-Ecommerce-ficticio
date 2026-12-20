from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.chat import router as chat_router
from app.api.checkout import router as checkout_router
from app.api.products import router as products_router
from app.core.cache import cache_service
from app.core.config import get_settings, load_store_config

settings = get_settings()
store_config = load_store_config()

app = FastAPI(
    title=f"{store_config.get('brand_name', 'BACCHI')} E-Commerce API",
    description="API do E-Commerce Premium + Vendedor Consultivo IA (Demo PoC)",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products_router)
app.include_router(checkout_router)
app.include_router(admin_router)
app.include_router(chat_router)


@app.get("/health", tags=["Health"])
async def health_check() -> dict:
    return {
        "status": "ok",
        "brand": store_config.get("brand_name", "BACCHI"),
        "database_driver": "sqlite" if settings.resolved_database_url.startswith("sqlite") else "postgresql",
        "cache_backend": await cache_service.backend_name(),
        "ai_configured": bool(settings.gemini_api_key),
    }


@app.get("/api/config", tags=["Config"])
async def get_store_config() -> dict:
    return load_store_config()
