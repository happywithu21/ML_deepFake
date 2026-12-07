"""Google Safe Browsing API v4 client."""

from __future__ import annotations

import os
from typing import Any

import requests

from .base import (
    build_provider_response,
    get_api_timeout,
    get_shared_cache,
)


PROVIDER_NAME = "google_safe_browsing"
ENDPOINT = "https://safebrowsing.googleapis.com/v4/threatMatches:find"


def check_google_safe_browsing(url: str, use_cache: bool = True) -> dict[str, Any]:
    """Query Google Safe Browsing v4 for a single URL."""
    cache = get_shared_cache()
    if use_cache:
        cached = cache.get(PROVIDER_NAME, url)
        if cached is not None:
            return cached

    api_key = os.getenv("GOOGLE_SAFE_BROWSING_API_KEY", "").strip()
    if not api_key:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="unavailable",
            detected=None,
            details="GOOGLE_SAFE_BROWSING_API_KEY not configured in environment.",
        )

    payload = {
        "client": {"clientId": "multimodal-cyber-scam-detector", "clientVersion": "1.0.0"},
        "threatInfo": {
            "threatTypes": [
                "MALWARE",
                "SOCIAL_ENGINEERING",
                "UNWANTED_SOFTWARE",
                "POTENTIALLY_HARMFUL_APPLICATION",
            ],
            "platformTypes": ["ANY_PLATFORM"],
            "threatEntryTypes": ["URL"],
            "threatEntries": [{"url": url}],
        },
    }

    try:
        resp = requests.post(
            ENDPOINT,
            params={"key": api_key},
            json=payload,
            timeout=get_api_timeout(),
        )
        if resp.status_code == 429:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="rate_limited",
                detected=None,
                details="Google Safe Browsing quota/rate limit exceeded (HTTP 429).",
            )
        if resp.status_code >= 400:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="error",
                detected=None,
                details=f"Google Safe Browsing API error (HTTP {resp.status_code}).",
            )

        data = resp.json() if resp.content else {}
        matches = data.get("matches", [])
        if matches:
            threat_types = sorted({m.get("threatType", "UNKNOWN") for m in matches})
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="malicious",
                detected=True,
                details=f"Flagged by Google Safe Browsing: {', '.join(threat_types)}.",
                raw_summary={"threat_types": threat_types, "match_count": len(matches)},
            )
        else:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="not_detected",
                detected=False,
                details="Not found in Google Safe Browsing threat lists (does not guarantee safety).",
                raw_summary={"match_count": 0},
            )
        if use_cache:
            cache.set(PROVIDER_NAME, url, result)
        return result
    except requests.Timeout:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details="Google Safe Browsing request timed out.",
        )
    except requests.RequestException as exc:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details=f"Google Safe Browsing request failed: {type(exc).__name__}.",
        )
