"""VirusTotal API v3 URL lookup client."""

from __future__ import annotations

import base64
import os
from typing import Any

import requests

from .base import (
    build_provider_response,
    get_api_timeout,
    get_shared_cache,
)


PROVIDER_NAME = "virustotal"
BASE_URL = "https://www.virustotal.com/api/v3/urls"


def _encode_vt_url_id(url: str) -> str:
    return base64.urlsafe_b64encode(url.encode("utf-8")).decode("ascii").rstrip("=")


def check_virustotal(url: str, use_cache: bool = True) -> dict[str, Any]:
    """Query VirusTotal API v3 URL report endpoint."""
    cache = get_shared_cache()
    if use_cache:
        cached = cache.get(PROVIDER_NAME, url)
        if cached is not None:
            return cached

    api_key = os.getenv("VIRUSTOTAL_API_KEY", "").strip()
    if not api_key:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="unavailable",
            detected=None,
            details="VIRUSTOTAL_API_KEY not configured in environment.",
        )

    url_id = _encode_vt_url_id(url)
    try:
        resp = requests.get(
            f"{BASE_URL}/{url_id}",
            headers={"x-apikey": api_key, "Accept": "application/json"},
            timeout=get_api_timeout(),
        )
        if resp.status_code == 429:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="rate_limited",
                detected=None,
                details="VirusTotal rate/quota limit reached (HTTP 429; free tier 4 req/min).",
            )
        if resp.status_code == 404:
            result = build_provider_response(
                provider=PROVIDER_NAME,
                status="not_detected",
                detected=False,
                details="URL not found in VirusTotal database (does not guarantee safety).",
                raw_summary={"malicious": 0, "suspicious": 0},
            )
            if use_cache:
                cache.set(PROVIDER_NAME, url, result)
            return result
        if resp.status_code >= 400:
            return build_provider_response(
                provider=PROVIDER_NAME,
                status="error",
                detected=None,
                details=f"VirusTotal API error (HTTP {resp.status_code}).",
            )

        data = resp.json().get("data", {}).get("attributes", {})
        stats = data.get("last_analysis_stats", {})
        malicious = int(stats.get("malicious", 0))
        suspicious = int(stats.get("suspicious", 0))
        harmless = int(stats.get("harmless", 0))
        undetected = int(stats.get("undetected", 0))

        if malicious > 0:
            status = "malicious"
            detected = True
            details = f"Flagged malicious by {malicious} engine(s) and suspicious by {suspicious} engine(s) on VirusTotal."
        elif suspicious > 0:
            status = "suspicious"
            detected = True
            details = f"Flagged suspicious by {suspicious} engine(s) on VirusTotal."
        else:
            status = "not_detected"
            detected = False
            details = (
                f"0 malicious/suspicious detections across VirusTotal engines "
                f"(harmless={harmless}, undetected={undetected}; does not guarantee safety)."
            )

        result = build_provider_response(
            provider=PROVIDER_NAME,
            status=status,
            detected=detected,
            details=details,
            raw_summary={
                "malicious": malicious,
                "suspicious": suspicious,
                "harmless": harmless,
                "undetected": undetected,
            },
        )
        if use_cache:
            cache.set(PROVIDER_NAME, url, result)
        return result
    except requests.Timeout:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details="VirusTotal request timed out.",
        )
    except requests.RequestException as exc:
        return build_provider_response(
            provider=PROVIDER_NAME,
            status="error",
            detected=None,
            details=f"VirusTotal request failed: {type(exc).__name__}.",
        )
