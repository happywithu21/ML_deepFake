"""
Shared utilities for external URL threat-intelligence API clients:
- Environment loading (.env) without hardcoding keys
- In-memory + optional JSON cache with TTL to avoid duplicate API requests
- URL sanitization for logs/reports (redacting sensitive query parameter values)
- Standardized provider response formatting
"""

from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from dotenv import load_dotenv


MODULE_ROOT = Path(__file__).resolve().parents[2]
CACHE_PATH = MODULE_ROOT / "datasets" / "raw" / "api_cache.json"

load_dotenv(MODULE_ROOT / ".env", override=False)


def get_api_timeout() -> float:
    """Return configured HTTP timeout in seconds."""
    try:
        return max(1.0, float(os.getenv("URL_API_TIMEOUT_SECONDS", "8.0")))
    except ValueError:
        return 8.0


def get_cache_ttl() -> int:
    """Return cache TTL in seconds."""
    try:
        return max(0, int(os.getenv("URL_API_CACHE_TTL_SECONDS", "3600")))
    except ValueError:
        return 3600


def sanitize_url_for_reporting(url: str) -> str:
    """
    Strip sensitive query parameter values when storing or displaying URLs
    in logs/caches/reports while preserving scheme, host, path, and param keys.
    """
    try:
        parts = urlsplit(url.strip())
        if not parts.query:
            return urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))
        keys_only = [(k, "REDACTED") for k, _ in parse_qsl(parts.query, keep_blank_values=True)]
        return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(keys_only), ""))
    except Exception:
        return url.split("?", 1)[0]


def make_url_cache_key(provider: str, url: str) -> str:
    """Hash provider + URL so raw query parameters are never stored as cache keys."""
    digest = hashlib.sha256(f"{provider}:{url.strip()}".encode("utf-8")).hexdigest()
    return f"{provider}:{digest[:24]}"


class TTLCache:
    """Lightweight thread-safe-friendly JSON + in-memory cache for URL API lookups."""

    def __init__(self, path: Path = CACHE_PATH) -> None:
        self.path = path
        self._store: dict[str, dict[str, Any]] = {}
        self._load()

    def _load(self) -> None:
        if self.path.exists():
            try:
                with open(self.path, "r", encoding="utf-8") as fp:
                    data = json.load(fp)
                if isinstance(data, dict):
                    self._store = data
            except Exception:
                self._store = {}

    def get(self, provider: str, url: str) -> dict[str, Any] | None:
        ttl = get_cache_ttl()
        if ttl <= 0:
            return None
        key = make_url_cache_key(provider, url)
        entry = self._store.get(key)
        if not entry:
            return None
        if time.time() - float(entry.get("cached_at", 0)) > ttl:
            self._store.pop(key, None)
            return None
        result = dict(entry["payload"])
        result["cached"] = True
        return result

    def set(self, provider: str, url: str, payload: dict[str, Any]) -> None:
        ttl = get_cache_ttl()
        if ttl <= 0:
            return
        key = make_url_cache_key(provider, url)
        self._store[key] = {
            "cached_at": time.time(),
            "payload": payload,
        }
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with open(self.path, "w", encoding="utf-8") as fp:
                json.dump(self._store, fp, indent=2)
        except Exception:
            pass


_SHARED_CACHE = TTLCache()


def get_shared_cache() -> TTLCache:
    return _SHARED_CACHE


def build_provider_response(
    provider: str,
    status: str,
    detected: bool | None,
    details: str,
    raw_summary: dict[str, Any] | None = None,
    cached: bool = False,
) -> dict[str, Any]:
    """
    Create a standardized provider response.
    status in {'malicious', 'phishing', 'suspicious', 'not_detected', 'unavailable', 'rate_limited', 'error'}
    detected is True if flagged as threat, False if checked & not in DB, None if check failed/unavailable.
    """
    return {
        "provider": provider,
        "status": status,
        "detected": detected,
        "details": details,
        "raw_summary": raw_summary or {},
        "cached": cached,
    }
