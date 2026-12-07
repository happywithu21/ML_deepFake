"""
URL Prediction Module exposing reusable predict_url(url).

Combines:
1. Input URL validation (never opening external links locally)
2. Lexical feature extraction
3. Sample ML classifier prediction (prototype signal)
4. Optional threat-intelligence API lookups (Google Safe Browsing, VirusTotal,
   URLhaus, PhishTank) with caching, timeouts, and honest unknown handling.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

try:
    from .api_clients import query_all_providers, sanitize_url_for_reporting
    from .feature_extraction import FEATURE_COLUMNS, extract_url_features, validate_url
except ImportError:
    from api_clients import query_all_providers, sanitize_url_for_reporting
    from feature_extraction import FEATURE_COLUMNS, extract_url_features, validate_url


MODULE_ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = MODULE_ROOT / "models"


@lru_cache(maxsize=1)
def _load_url_model():
    model_path = MODELS_DIR / "url_classifier.pkl"
    meta_path = MODELS_DIR / "url_model_metadata.json"
    if not model_path.exists():
        raise FileNotFoundError(
            f"Trained sample URL model missing at {model_path}. Run src/train.py first."
        )
    model = joblib.load(model_path)
    meta = {}
    if meta_path.exists():
        with open(meta_path, "r", encoding="utf-8") as fp:
            meta = json.load(fp)
    return model, meta


def _build_lexical_reasons(features: dict[str, Any]) -> list[str]:
    reasons: list[str] = []
    if features["has_ip_address"]:
        reasons.append("URL uses a raw IP address instead of a registered domain name")
    if features["is_shortener"]:
        reasons.append("URL uses a link-shortening service that obscures the final destination")
    if features["suspicious_tld"]:
        reasons.append(f"URL uses a higher-risk or frequently abused TLD (.{features['tld']})")
    if features["suspicious_keyword_count"] > 0:
        reasons.append(
            f"URL contains {features['suspicious_keyword_count']} suspicious credential/lure keyword(s)"
        )
    if features["num_subdomains"] >= 3:
        reasons.append(f"Excessive subdomain nesting ({features['num_subdomains']} subdomains)")
    if features["has_at_symbol"]:
        reasons.append("URL contains '@' symbol in authority section")
    if features["has_double_slash_redirect"]:
        reasons.append("URL path contains '//' redirection pattern")
    if not features["is_https"]:
        reasons.append("URL uses unencrypted HTTP (note: HTTPS also does not guarantee safety)")
    return reasons


def predict_url(
    url: Any,
    check_apis: bool = True,
    providers: list[str] | None = None,
    use_cache: bool = True,
) -> dict[str, Any]:
    """
    Analyze a URL using lexical ML prototype + optional threat-intelligence APIs.

    API verdicts and ML prototype predictions are strictly separated in the output.
    Never treats API unavailability, non-detection, or HTTPS as proof of safety.
    """
    is_valid, normalized_url, validation_msg = validate_url(url)
    if not is_valid:
        return {
            "url": "" if url is None else str(url),
            "sanitized_url": "",
            "overall_status": "Invalid URL",
            "risk_level": "Unknown",
            "providers_checked": [],
            "provider_results": {},
            "ml_prediction": {
                "available": False,
                "predicted_label": "Invalid URL",
                "phishing_probability": None,
                "is_prototype_sample_model": True,
            },
            "detection_reasons": [validation_msg],
            "needs_review": True,
            "safety_disclaimer": "Invalid input URL; cannot determine safety.",
        }

    sanitized = sanitize_url_for_reporting(normalized_url)
    features = extract_url_features(normalized_url)
    lexical_reasons = _build_lexical_reasons(features)

    # Sample ML prediction (prototype signal)
    ml_model, ml_meta = _load_url_model()
    X_row = pd.DataFrame([{col: features[col] for col in FEATURE_COLUMNS}], columns=FEATURE_COLUMNS)
    ml_prob = float(ml_model.predict_proba(X_row)[0][1])
    ml_label = "Phishing/Malicious" if ml_prob >= 0.5 else "Legitimate"
    ml_prediction = {
        "available": True,
        "model_name": ml_meta.get("selected_model_name", "Sample URL Classifier"),
        "predicted_label": ml_label,
        "phishing_probability": round(ml_prob, 4),
        "is_prototype_sample_model": True,
        "note": (
            "Prototype ML estimate from lexical features only (PhiUSIIL sample); "
            "not a substitute for live threat intelligence."
        ),
    }

    # Optional external API queries
    provider_results: dict[str, dict[str, Any]] = {}
    providers_checked: list[str] = []
    if check_apis:
        provider_results = query_all_providers(
            normalized_url, providers=providers, use_cache=use_cache
        )
        providers_checked = list(provider_results.keys())

    api_threats = [
        name
        for name, res in provider_results.items()
        if res.get("detected") is True
    ]
    api_clean_not_found = [
        name
        for name, res in provider_results.items()
        if res.get("detected") is False
    ]
    api_failures = [
        name
        for name, res in provider_results.items()
        if res.get("detected") is None
    ]

    detection_reasons: list[str] = []
    for pname in api_threats:
        detection_reasons.append(f"[API:{pname}] {provider_results[pname]['details']}")
    detection_reasons.extend(f"[Lexical] {r}" for r in lexical_reasons)
    detection_reasons.append(
        f"[ML Prototype] {ml_prediction['model_name']} estimated phishing probability={ml_prob:.4f}"
    )

    # Combine API findings (authoritative when positive) with ML + lexical cues
    if api_threats:
        overall_status = "Malicious / Phishing"
        risk_level = "High"
        needs_review = False
    elif ml_prob >= 0.80 or (ml_prob >= 0.50 and len(lexical_reasons) >= 2):
        overall_status = "Suspicious"
        risk_level = "High" if ml_prob >= 0.85 and features["has_ip_address"] else "Medium"
        needs_review = True
        if api_failures and check_apis:
            detection_reasons.append(
                f"Threat API check incomplete ({len(api_failures)} provider(s) unavailable/errored); manual review required."
            )
    elif ml_prob >= 0.50 or lexical_reasons:
        overall_status = "Suspicious (Needs Review)"
        risk_level = "Medium" if ml_prob >= 0.50 else "Low"
        needs_review = True
    elif check_apis and api_clean_not_found and not api_failures:
        overall_status = "Not Detected"
        risk_level = "Low"
        needs_review = False
        detection_reasons.append(
            "Not found in queried threat databases and low ML score; absence from databases does not guarantee safety."
        )
    else:
        overall_status = "Unknown / Needs Review"
        risk_level = "Unknown" if (check_apis and not api_clean_not_found) else "Low"
        needs_review = True
        if check_apis and api_failures:
            detection_reasons.append(
                f"External API providers unavailable or errored ({', '.join(api_failures)}); never assume API failure means safe."
            )

    return {
        "url": normalized_url,
        "sanitized_url": sanitized,
        "overall_status": overall_status,
        "risk_level": risk_level,
        "providers_checked": providers_checked,
        "provider_results": provider_results,
        "ml_prediction": ml_prediction,
        "lexical_features": {k: features[k] for k in FEATURE_COLUMNS},
        "detection_reasons": detection_reasons,
        "needs_review": needs_review,
        "safety_disclaimer": (
            "Neither HTTPS nor absence from threat databases guarantees a URL is safe."
        ),
    }


if __name__ == "__main__":
    test_urls = [
        "http://192.168.1.10/sbi-kyc-update/login.php",
        "https://www.wikipedia.org",
        "https://bit.ly/free-prize-claim",
        "not a valid url",
    ]
    for u in test_urls:
        print(json.dumps(predict_url(u, check_apis=False), indent=2))
