from __future__ import annotations

import time
from collections import defaultdict
from typing import Optional

from app.core.config import get_settings


class RateLimiterAndCache:
    """Uses Redis when available and transparently falls back to in-memory storage."""

    def __init__(self) -> None:
        self._memory_hits: dict[str, list[float]] = defaultdict(list)
        self._redis = None
        self._redis_checked = False

    async def _get_redis(self):
        if self._redis_checked:
            return self._redis
        self._redis_checked = True
        try:
            import redis.asyncio as aioredis

            client = aioredis.from_url(
                get_settings().redis_url,
                socket_connect_timeout=0.35,
                socket_timeout=0.35,
                decode_responses=True,
            )
            await client.ping()
            self._redis = client
        except Exception:
            self._redis = None
        return self._redis

    async def check_rate_limit(
        self,
        key: str,
        max_requests: int = 20,
        window_seconds: int = 60,
    ) -> tuple[bool, int]:
        redis_client = await self._get_redis()
        if redis_client is not None:
            try:
                redis_key = f"rl:{key}"
                count = await redis_client.incr(redis_key)
                if count == 1:
                    await redis_client.expire(redis_key, window_seconds)
                return count <= max_requests, max(0, max_requests - int(count))
            except Exception:
                pass

        now = time.monotonic()
        bucket = [ts for ts in self._memory_hits[key] if now - ts < window_seconds]
        if len(bucket) >= max_requests:
            self._memory_hits[key] = bucket
            return False, 0
        bucket.append(now)
        self._memory_hits[key] = bucket
        return True, max(0, max_requests - len(bucket))

    async def backend_name(self) -> str:
        return "redis" if (await self._get_redis()) is not None else "memory"


cache_service = RateLimiterAndCache()
