"""PhishTank API client."""

from __future__ import annotations

import os
from typing import Any

import requests

from .base import (
    build_provider_response,
    get_api_timeout,
    get_shared_cache,
)


PROVIDER_NAME = "phishtank"
ENDPOINT = "https://checkurl.phishtank.com/checkurl/"


def check_phishtank(url: str, use_cache: bool = True) -> dict[str, Any]:
    """Query PhishTank checkurl endpoint for verified phishing URLs."""
    cache = get_shared_cache()
    if use_cache:
        cached = cache.get(PROVIDER_NAME, url)
        if cached is not None:
            return cached

    app_key = os.getenv("PHISHTANK_APP_KEY", "").strip()
    user_agent = os.getenv(
        "PHISHTANK_USER_AGENT",
        "phishtank/multimodal-cyber-scam-detector-v1",
    ).strip()

    form_data: dict[str, str] = {"url": url, "format": "json"}
    if app_key:
        form_data["app_key"] = app_key

    try:
        resp = requests.post(
            ENDPOINT,
            data=form_data,
            headers={"User-Agent": user_agent},
            timeout=get_api_timeout(),
        )
        if resp.status_code in (429, 509):
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="rate_limited",
                detected=None,
                details=f"PhishTank rate/bandwidth limit reached (HTTP {resp.status_code}).",
            )
        if resp.status_code >= 400:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="error",
                detected=None,
                details=f"PhishTank API error (HTTP {resp.status_code}).",
            )

        data = resp.json().get("results", {})
        in_db = bool(data.get("in_database", False))
        valid = bool(data.get("valid", False))
        verified = bool(data.get("verified", False))

        if in_db and valid:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="phishing",
                detected=True,
                details="Confirmed phishing URL in PhishTank database.",
                raw_summary={
                    "in_database": in_db,
                    "valid": valid,
                    "verified": verified,
                    "phish_id": data.get("phish_id"),
                },
            )
        elif in_db:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="not_detected",
                detected=False,
                details="URL exists in PhishTank history but is marked invalid/expired.",
                raw_summary={"in_database": in_db, "valid": valid, "verified": verified},
            )
        else:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="not_detected",
                detected=False,
                details="Not found in PhishTank database (does not guarantee safety).",
                raw_summary={"in_database": False},
            )

        if use_cache:
            cache.set(PROVIDER_NAME, url, result)
        return result
    except requests.Timeout:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details="PhishTank request timed out.",
        )
    except requests.RequestException as exc:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details=f"PhishTank request failed: {type(exc).__name__}.",
        )
