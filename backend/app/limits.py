"""Daily question limits: per visitor (IP and browser ID) and a global cap.

Counters live in memory and reset at midnight UTC. That's fine for local
development and a single server; before deploying with more than one server
process, move them to a shared store such as Redis.
"""

from __future__ import annotations

import datetime as dt
import threading
from collections import defaultdict

from . import config


class DailyLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._day = self._today()
        self._counts: dict[str, int] = defaultdict(int)
        self._global = 0

    @staticmethod
    def _today() -> str:
        return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")

    def _roll(self) -> None:
        today = self._today()
        if today != self._day:
            self._day, self._counts, self._global = today, defaultdict(int), 0

    def _keys(self, ip: str, visitor_id: str | None) -> list[str]:
        keys = [f"ip:{ip}"]
        if visitor_id:
            keys.append(f"visitor:{visitor_id}")
        return keys

    def remaining(self, ip: str, visitor_id: str | None) -> dict:
        with self._lock:
            self._roll()
            used = max(self._counts[k] for k in self._keys(ip, visitor_id))
            return {
                "remaining": max(0, config.QUESTIONS_PER_VISITOR_PER_DAY - used),
                "limit": config.QUESTIONS_PER_VISITOR_PER_DAY,
                "oracle_resting": self._global >= config.QUESTIONS_GLOBAL_PER_DAY or not config.ORACLE_ENABLED,
            }

    def try_consume(self, ip: str, visitor_id: str | None) -> str | None:
        """Use up one question. Returns None if allowed, or a reason code if not."""
        with self._lock:
            self._roll()
            if self._global >= config.QUESTIONS_GLOBAL_PER_DAY:
                return "global_limit"
            keys = self._keys(ip, visitor_id)
            if any(self._counts[k] >= config.QUESTIONS_PER_VISITOR_PER_DAY for k in keys):
                return "visitor_limit"
            for k in keys:
                self._counts[k] += 1
            self._global += 1
            return None

    def refund(self, ip: str, visitor_id: str | None) -> None:
        """Give a question back when the oracle failed to answer."""
        with self._lock:
            for k in self._keys(ip, visitor_id):
                if self._counts[k] > 0:
                    self._counts[k] -= 1
            if self._global > 0:
                self._global -= 1


limiter = DailyLimiter()
