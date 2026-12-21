import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


class RateLimiter:
    """In-memory sliding-window limit per client. Enough for one small instance; a shared store is needed to scale out."""

    def __init__(self, max_calls: int, window_seconds: float = 60.0, clock=time.monotonic):
        self.max_calls = max_calls
        self.window = window_seconds
        self.clock = clock
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = self.clock()
        q = self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if not q:
            self.hits.pop(key, None)  # keep the dict from growing with one-off clients
            q = self.hits[key]
        if len(q) >= self.max_calls:
            return False
        q.append(now)
        return True


def client_key(request: Request) -> str:
    """Behind Render's proxy the peer is the proxy, so the first X-Forwarded-For entry is the caller."""
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def limit(limiter_attr: str):
    """Dependency factory: the limiter lives on app.state so every app (and every test) gets a fresh one."""
    def dep(request: Request) -> None:
        if not getattr(request.app.state, limiter_attr).allow(client_key(request)):
            raise HTTPException(429, "too many requests, try again in a minute")
    return dep
