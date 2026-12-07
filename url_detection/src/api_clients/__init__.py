"""Unified exports for URL threat-intelligence API clients."""

from __future__ import annotations

from typing import Any

from .base import sanitize_url_for_reporting
from .google_safe_browsing import check_google_safe_browsing
from .phishtank import check_phishtank
from .urlhaus import check_urlhaus
from .virustotal import check_virustotal


PROVIDER_FUNCTIONS = {
    "google_safe_browsing": check_google_safe_browsing,
    "virustotal": check_virustotal,
    "urlhaus": check_urlhaus,
    "phishtank": check_phishtank,
}


def query_all_providers(
    url: str,
    providers: list[str] | None = None,
    use_cache: bool = True,
) -> dict[str, dict[str, Any]]:
    """Query selected (or all) threat-intelligence API providers for a URL."""
    selected = providers or list(PROVIDER_FUNCTIONS.keys())
    results: dict[str, dict[str, Any]] = {}
    for name in selected:
        fn = PROVIDER_FUNCTIONS.get(name)
        if fn is None:
            continue
        results[name] = fn(url, use_cache=use_cache)
    return results


__all__ = [
    "check_google_safe_browsing",
    "check_virustotal",
    "check_urlhaus",
    "check_phishtank",
    "query_all_providers",
    "sanitize_url_for_reporting",
]
