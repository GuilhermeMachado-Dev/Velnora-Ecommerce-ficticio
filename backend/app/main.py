from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings, load_store_config

settings = get_settings()
store_config = load_store_config()

app = FastAPI(
    title=f"{store_config.get('brand_name', 'BACCHI')} E-Commerce API",
    description="API do E-Commerce Premium + Vendedor Consultivo IA (Demo PoC)",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Health"])
async def health_check() -> dict:
    return {
        "status": "ok",
        "brand": store_config.get("brand_name", "BACCHI"),
        "database_driver": "sqlite" if settings.resolved_database_url.startswith("sqlite") else "postgresql",
    }


@app.get("/api/config", tags=["Config"])
async def get_store_config() -> dict:
    return load_store_config()
