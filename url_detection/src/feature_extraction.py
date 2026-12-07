"""
URL validation and lexical/structural feature extraction module.

Extracts interpretable lexical URL features without fetching or opening
external websites on the local machine.
"""

from __future__ import annotations

import ipaddress
import math
import re
from collections import Counter
from typing import Any
from urllib.parse import urlsplit

import pandas as pd


SHORTENER_DOMAINS = frozenset(
    {
        "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
        "adf.ly", "bit.do", "mcaf.ee", "su.pr", "surl.li", "rb.gy", "cutt.ly",
        "short.link", "tiny.cc", "lnkd.in", "rebrand.ly", "bl.ink", "v.gd",
    }
)

SUSPICIOUS_TLDS = frozenset(
    {
        "xyz", "top", "club", "site", "online", "click", "link", "work",
        "gq", "tk", "ml", "cf", "ga", "ru", "buzz", "info", "live", "one",
    }
)

SUSPICIOUS_PATH_KEYWORDS = (
    "login", "signin", "verify", "verification", "update", "secure", "account",
    "banking", "kyc", "pan", "aadhaar", "upi", "wallet", "confirm", "suspend",
    "blocked", "password", "credential", "webscr", "ebayisapi", "paypal",
    "claim", "prize", "reward", "bonus", "gift", "otp", "auth", "recover",
)

SPECIAL_CHAR_RE = re.compile(r"[^A-Za-z0-9]")
DOMAIN_LABEL_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?$")

FEATURE_COLUMNS = [
    "url_length",
    "domain_length",
    "path_length",
    "query_length",
    "num_dots",
    "num_hyphens",
    "num_digits",
    "num_special_chars",
    "has_ip_address",
    "is_https",
    "num_subdomains",
    "is_shortener",
    "suspicious_keyword_count",
    "suspicious_tld",
    "has_at_symbol",
    "has_double_slash_redirect",
    "digit_ratio",
    "domain_entropy",
]


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    counts = Counter(text)
    length = len(text)
    return round(
        -sum((c / length) * math.log2(c / length) for c in counts.values()),
        4,
    )


def _extract_hostname_and_port(netloc: str) -> str:
    host = netloc.split("@")[-1].strip()
    if host.startswith("["):
        end = host.find("]")
        return host[1:end] if end != -1 else host
    return host.split(":", 1)[0].lower()


def _is_ip_address(host: str) -> bool:
    if not host:
        return False
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


def validate_url(url: Any) -> tuple[bool, str, str]:
    """
    Validate and normalize a user-submitted URL string without making network calls.
    Returns (is_valid, normalized_url, reason).
    """
    if url is None or not isinstance(url, str):
        return False, "", "URL must be a non-empty string."

    raw = url.strip()
    if not raw or any(ch.isspace() for ch in raw):
        return False, "", "URL cannot be empty or contain whitespace."

    lower = raw.lower()
    if lower.startswith(("javascript:", "data:", "vbscript:", "file:")):
        return False, "", f"Unsupported or unsafe URI scheme in input."

    candidate = raw if "://" in raw else f"http://{raw}"
    try:
        parts = urlsplit(candidate)
    except ValueError:
        return False, "", "Malformed URL structure."

    if parts.scheme.lower() not in ("http", "https"):
        return False, "", f"Unsupported scheme '{parts.scheme}'; only http/https URLs are supported."

    host = _extract_hostname_and_port(parts.netloc)
    if not host:
        return False, "", "Missing hostname/domain in URL."

    if not _is_ip_address(host):
        labels = host.split(".")
        if len(labels) < 2 or any(not DOMAIN_LABEL_RE.match(lbl) for lbl in labels):
            return False, "", f"Invalid hostname '{host}'."

    return True, candidate, "Valid URL"


def extract_url_features(url: str) -> dict[str, Any]:
    """Extract lexical and structural features from a single URL string."""
    is_valid, normalized, _ = validate_url(url)
    target = normalized if is_valid else str(url or "").strip()
    parts = urlsplit(target if "://" in target else f"http://{target}")

    host = _extract_hostname_and_port(parts.netloc)
    path_and_query = f"{parts.path or ''}?{parts.query}" if parts.query else (parts.path or "")

    is_ip = _is_ip_address(host)
    labels = [lbl for lbl in host.split(".") if lbl]
    tld = labels[-1] if (len(labels) >= 2 and not is_ip) else ""

    # Count subdomains beyond apex domain (strip leading www. only for subdomain count? keep raw minus 2)
    if is_ip or len(labels) <= 2:
        num_subdomains = 0
    else:
        effective = labels[1:] if labels[0] == "www" and len(labels) > 2 else labels
        num_subdomains = max(0, len(effective) - 2)

    lower_full = target.lower()
    lower_pq = path_and_query.lower()
    kw_hits = sum(1 for kw in SUSPICIOUS_PATH_KEYWORDS if kw in lower_pq or kw in host)

    num_digits = sum(ch.isdigit() for ch in target)
    url_len = len(target)
    has_double_slash_redirect = "//" in (parts.path or "")

    return {
        "normalized_url": target,
        "domain": host,
        "tld": tld,
        "url_length": url_len,
        "domain_length": len(host),
        "path_length": len(parts.path or ""),
        "query_length": len(parts.query or ""),
        "num_dots": target.count("."),
        "num_hyphens": target.count("-"),
        "num_digits": num_digits,
        "num_special_chars": len(SPECIAL_CHAR_RE.findall(target)),
        "has_ip_address": int(is_ip),
        "is_https": int(parts.scheme.lower() == "https"),
        "num_subdomains": num_subdomains,
        "is_shortener": int(host in SHORTENER_DOMAINS or any(host.endswith(f".{s}") for s in SHORTENER_DOMAINS)),
        "suspicious_keyword_count": kw_hits,
        "suspicious_tld": int(tld in SUSPICIOUS_TLDS),
        "has_at_symbol": int("@" in parts.netloc),
        "has_double_slash_redirect": int(has_double_slash_redirect),
        "digit_ratio": round(num_digits / url_len, 4) if url_len > 0 else 0.0,
        "domain_entropy": _shannon_entropy(host),
    }


def extract_features_dataframe(urls: pd.Series | list[str]) -> pd.DataFrame:
    """Vectorized wrapper extracting the ordered ML feature columns for a sequence of URLs."""
    records = [extract_url_features(str(u)) for u in urls]
    return pd.DataFrame(records)
