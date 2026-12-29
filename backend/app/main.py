from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.chat import router as chat_router
from app.api.checkout import router as checkout_router
from app.api.products import router as products_router
from app.core.cache import cache_service
from app.core.config import get_settings, load_store_config
from app.core.database import ensure_db_initialized

settings = get_settings()
store_config = load_store_config()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_db_initialized()
    yield


app = FastAPI(
    title=f"{store_config.get('brand_name', 'VELNORA')} E-Commerce API",
    description="API do E-Commerce VELNORA + Vendedor Consultivo IA",
    version="0.4.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    response: Response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    return response


cors_kwargs: dict = {
    "allow_origins": settings.cors_origin_list,
    "allow_credentials": True,
    "allow_methods": ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    "allow_headers": ["Authorization", "Content-Type", "Accept"],
}
if settings.cors_allowed_origin_regex.strip():
    cors_kwargs["allow_origin_regex"] = settings.cors_allowed_origin_regex.strip()

app.add_middleware(CORSMiddleware, **cors_kwargs)

app.include_router(products_router)
app.include_router(checkout_router)
app.include_router(admin_router)
app.include_router(chat_router)


@app.get("/health", tags=["Health"])
async def health_check() -> dict:
    await ensure_db_initialized()
    return {
        "status": "ok",
        "brand": store_config.get("brand_name", "VELNORA"),
        "database_driver": "sqlite" if settings.resolved_database_url.startswith("sqlite") else "postgresql",
        "cache_backend": await cache_service.backend_name(),
        "ai_configured": bool(settings.gemini_api_key),
        "vercel": settings.is_vercel,
    }


@app.get("/api/config", tags=["Config"])
async def get_store_config() -> dict:
    return load_store_config()
