"""Small in-process sliding-window limiter for expensive quiz generation.

This is deliberately simple: it protects a single API instance from a student
(or script) generating assessments in a loop. A multi-instance deployment
should move this to Redis or the API gateway; that limitation is documented
in the quiz README section.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

_LOCK = threading.Lock()
_EVENTS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def check(user_id: str, action: str, *, limit: int, window_seconds: int = 3600) -> tuple[bool, int]:
    """Returns (allowed, retry_after_seconds)."""
    now = time.monotonic()
    key = (user_id, action)
    with _LOCK:
        events = _EVENTS[key]
        while events and now - events[0] >= window_seconds:
            events.popleft()
        if len(events) >= max(1, limit):
            retry_after = max(1, int(window_seconds - (now - events[0])))
            return False, retry_after
        events.append(now)
        return True, 0


def reset() -> None:
    """Test helper — clears all counters."""
    with _LOCK:
        _EVENTS.clear()
