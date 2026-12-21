from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings

settings = get_settings()
db_url = settings.resolved_database_url
is_sqlite = db_url.startswith("sqlite")

engine_kwargs: dict = {
    "echo": False,
    "future": True,
}
if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    engine_kwargs["pool_pre_ping"] = True
    # Supabase/Neon cloud Postgres requires SSL; disable asyncpg statement cache for pgbouncer poolers
    if "localhost" not in db_url and "127.0.0.1" not in db_url:
        engine_kwargs["connect_args"] = {"ssl": "require", "statement_cache_size": 0}

engine = create_async_engine(db_url, **engine_kwargs)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    pass


_init_lock = asyncio.Lock()
_db_initialized = False


async def ensure_db_initialized() -> None:
    """Idempotently creates tables and seeds initial catalog on fresh/ephemeral environments."""
    global _db_initialized
    if _db_initialized:
        return
    async with _init_lock:
        if _db_initialized:
            return
        from app.models import Order, OrderItem, Product, ProductVariant  # noqa: F401
        from app.seed import seed_database

        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with AsyncSessionLocal() as session:
            count = await session.scalar(select(func.count(Product.id)))

        if not count:
            await seed_database()

        _db_initialized = True


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    await ensure_db_initialized()
    async with AsyncSessionLocal() as session:
        yield session
