from __future__ import annotations

import asyncio
import time
from collections import defaultdict, deque
from dataclasses import dataclass


@dataclass
class RateLimitResult:
    allowed: bool
    retry_after_seconds: int


class InMemoryRateLimiter:
    """Simple async-safe sliding-window rate limiter.

    Note: this is process-local. In multi-instance deployments, replace with Redis.
    """

    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def allow(self, key: str, max_requests: int, window_seconds: int) -> RateLimitResult:
        now = time.monotonic()
        min_allowed_ts = now - float(window_seconds)

        async with self._lock:
            queue = self._events[key]

            while queue and queue[0] <= min_allowed_ts:
                queue.popleft()

            if len(queue) >= max_requests:
                oldest = queue[0]
                retry_after = max(1, int((oldest + float(window_seconds)) - now) + 1)
                return RateLimitResult(allowed=False, retry_after_seconds=retry_after)

            queue.append(now)
            return RateLimitResult(allowed=True, retry_after_seconds=0)


rate_limiter = InMemoryRateLimiter()
