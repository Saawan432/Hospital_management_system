"""Lightweight sliding-window rate limiter for sensitive endpoints."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict

from fastapi import Request, status

from app.core.config import settings
from app.core.exceptions import AppException


class RateLimitExceededException(AppException):
    """Raised when a client exceeds the allowed request rate."""

    def __init__(self, retry_after_seconds: int) -> None:
        super().__init__(
            message=(
                f"Too many requests. Please try again in {retry_after_seconds} seconds."
            ),
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="RATE_LIMIT_EXCEEDED",
            details={"retry_after_seconds": retry_after_seconds},
        )


class SlidingWindowRateLimiter:
    """In-memory per-IP sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        if settings.ENVIRONMENT == "testing":
            return

        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            timestamps = self._hits[key]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - timestamps[0])))
                raise RateLimitExceededException(retry_after)

            timestamps.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


login_rate_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60)
password_reset_rate_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=60)


def rate_limit_login(request: Request) -> None:
    """FastAPI dependency to rate-limit login attempts per client IP."""
    client_ip = request.client.host if request.client else "unknown"
    login_rate_limiter.check(f"login:{client_ip}")


def rate_limit_password_reset(request: Request) -> None:
    """FastAPI dependency to rate-limit password reset requests per client IP."""
    client_ip = request.client.host if request.client else "unknown"
    password_reset_rate_limiter.check(f"pwd_reset:{client_ip}")
