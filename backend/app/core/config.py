from __future__ import annotations

import json
import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent
STORE_CONFIG_CANDIDATES = [
    BACKEND_DIR / "store_config.json",
    ROOT_DIR / "store_config.json",
]

_EPHEMERAL_FALLBACK_SECRET = secrets.token_urlsafe(48)


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url.removeprefix("postgres://")
    elif url.startswith("postgresql://") and "+asyncpg" not in url:
        url = "postgresql+asyncpg://" + url.removeprefix("postgresql://")

    if url.startswith("postgresql+asyncpg://"):
        parts = urlsplit(url)
        query_items = [
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if k.lower() not in {"sslmode", "channel_binding"}
        ]
        url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query_items), parts.fragment))
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    database_url: str = ""
    redis_url: str = "redis://localhost:6379/0"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Strict CORS configuration (never wildcard *.vercel.app)
    cors_origins: str = "http://localhost:4321,http://127.0.0.1:4321,http://localhost:3000"
    cors_allowed_origin_regex: str = ""

    # Admin authentication & security controls
    admin_username: str = "admin"
    admin_password: str = "bacchi-admin-2026"
    admin_secret_key: str = ""
    admin_session_ttl_seconds: int = 43200  # 12 hours
    allow_demo_payment_simulation: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_vercel(self) -> bool:
        return bool(os.environ.get("VERCEL"))

    @property
    def is_production(self) -> bool:
        return (
            self.app_env.strip().lower() == "production"
            or os.environ.get("VERCEL_ENV", "").strip().lower() == "production"
        )

    @property
    def effective_admin_secret(self) -> str:
        if self.admin_secret_key.strip():
            return self.admin_secret_key.strip()
        if self.is_production:
            return _EPHEMERAL_FALLBACK_SECRET
        return "bacchi-dev-local-secret-change-in-production"

    @property
    def resolved_database_url(self) -> str:
        raw = (
            self.database_url
            or os.environ.get("POSTGRES_URL", "")
            or os.environ.get("DATABASE_URL", "")
        ).strip()

        if raw:
            if raw.startswith("sqlite+aiosqlite:///./"):
                if self.is_vercel:
                    return "sqlite+aiosqlite:////tmp/bacchi_demo.db"
                rel_name = raw.removeprefix("sqlite+aiosqlite:///./")
                return f"sqlite+aiosqlite:///{(BACKEND_DIR / rel_name).as_posix()}"
            return _normalize_database_url(raw)

        if self.is_vercel:
            return "sqlite+aiosqlite:////tmp/bacchi_demo.db"
        return f"sqlite+aiosqlite:///{(BACKEND_DIR / 'bacchi_demo.db').as_posix()}"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def load_store_config() -> dict[str, Any]:
    for candidate in STORE_CONFIG_CANDIDATES:
        if candidate.exists():
            return json.loads(candidate.read_text(encoding="utf-8"))
    return {
        "brand_name": "VELNORA",
        "brand_subtitle": "VELNORA Studio",
        "tagline": "Moda Contemporânea & Streetwear Arquitetônico",
        "currency": "BRL",
        "rules": {
            "pix_discount_percent": 5,
            "max_installments_no_interest": 6,
            "free_shipping_threshold": 299.0,
            "exchange_policy_days": 30,
        },
        "ai_seller": {
            "assistant_name": "Consultor VELNORA",
            "tone": "Elegante, objetivo, consultivo, direto e sofisticado — sem exageros ou clichês",
            "whatsapp_fallback": "https://wa.me/5511999999999",
        },
    }
