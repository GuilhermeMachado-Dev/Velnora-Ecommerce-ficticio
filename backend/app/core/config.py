from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = Path(__file__).resolve().parents[2]
STORE_CONFIG_PATH = ROOT_DIR / "store_config.json"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = f"sqlite+aiosqlite:///{(BACKEND_DIR / 'bacchi_demo.db').as_posix()}"
    redis_url: str = "redis://localhost:6379/0"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    cors_origins: str = "http://localhost:4321,http://127.0.0.1:4321,http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_database_url(self) -> str:
        if self.database_url.startswith("sqlite+aiosqlite:///./"):
            rel_name = self.database_url.removeprefix("sqlite+aiosqlite:///./")
            return f"sqlite+aiosqlite:///{(BACKEND_DIR / rel_name).as_posix()}"
        return self.database_url


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def load_store_config() -> dict[str, Any]:
    if STORE_CONFIG_PATH.exists():
        return json.loads(STORE_CONFIG_PATH.read_text(encoding="utf-8"))
    return {
        "brand_name": "BACCHI",
        "brand_subtitle": "Bacchi Studio",
        "tagline": "Dark Luxury & Streetwear Contemporâneo",
        "currency": "BRL",
        "rules": {
            "pix_discount_percent": 5,
            "max_installments_no_interest": 6,
            "free_shipping_threshold": 299.0,
            "exchange_policy_days": 30,
        },
        "ai_seller": {
            "assistant_name": "Consultor Bacchi",
            "tone": "Elegante, objetivo, prestativo e sem exageros",
            "whatsapp_fallback": "https://wa.me/5511999999999",
        },
    }
