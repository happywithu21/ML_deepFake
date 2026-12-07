"""URLhaus (abuse.ch) API client."""

from __future__ import annotations

import os
from typing import Any

import requests

from .base import (
    build_provider_response,
    get_api_timeout,
    get_shared_cache,
)


PROVIDER_NAME = "urlhaus"
ENDPOINT = "https://urlhaus-api.abuse.ch/v1/url/"


def check_urlhaus(url: str, use_cache: bool = True) -> dict[str, Any]:
    """Query abuse.ch URLhaus API for malware/threat distribution URLs."""
    cache = get_shared_cache()
    if use_cache:
        cached = cache.get(PROVIDER_NAME, url)
        if cached is not None:
            return cached

    auth_key = os.getenv("URLHAUS_AUTH_KEY", "").strip()
    headers: dict[str, str] = {"User-Agent": "multimodal-cyber-scam-detector/1.0"}
    if auth_key:
        headers["Auth-Key"] = auth_key

    try:
        resp = requests.post(
            ENDPOINT,
            data={"url": url},
            headers=headers,
            timeout=get_api_timeout(),
        )
        if resp.status_code in (401, 403):
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="unavailable",
                detected=None,
                details="URLhaus Auth-Key required or invalid (HTTP 401/403).",
            )
        if resp.status_code == 429:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="rate_limited",
                detected=None,
                details="URLhaus rate limit exceeded (HTTP 429).",
            )
        if resp.status_code >= 400:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="error",
                detected=None,
                details=f"URLhaus API error (HTTP {resp.status_code}).",
            )

        data = resp.json()
        qstatus = data.get("query_status", "")
        if qstatus == "ok":
            threat = data.get("threat", "unknown_threat")
            url_status = data.get("url_status", "unknown")
            tags = data.get("tags") or []
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="malicious",
                detected=True,
                details=f"Listed in URLhaus (threat={threat}, url_status={url_status}).",
                raw_summary={"threat": threat, "url_status": url_status, "tags": tags},
            )
        elif qstatus == "no_results":
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="not_detected",
                detected=False,
                details="Not found in URLhaus database (does not guarantee safety).",
                raw_summary={"query_status": qstatus},
            )
        else:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="error",
                detected=None,
                details=f"Unexpected URLhaus query_status: {qstatus!r}.",
            )
            return result

        if use_cache:
            cache.set(PROVIDER_NAME, url, result)
        return result
    except requests.Timeout:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details="URLhaus request timed out.",
        )
    except requests.RequestException as exc:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details=f"URLhaus request failed: {type(exc).__name__}.",
        )
