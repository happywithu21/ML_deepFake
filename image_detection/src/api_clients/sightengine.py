"""
Sightengine API client for simultaneous AI-generated (`genai`) and
face-swap (`deepfake`) image detection.

Docs:
- AI-generated: https://sightengine.com/docs/ai-generated-image-detection
- Deepfake: https://sightengine.com/docs/deepfake-detection
- API Reference: https://sightengine.com/docs/reference
"""

from __future__ import annotations

import mimetypes
import os
from pathlib import Path
from typing import Any

import requests
from dotenv import load_dotenv


MODULE_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(MODULE_ROOT / ".env", override=False)

SIGHTENGINE_ENDPOINT = "https://api.sightengine.com/1.0/check.json"
SIGHTENGINE_MODELS = "genai,deepfake"
_PLACEHOLDER_VALUES = {"", "your_api_user", "your_api_secret", "changeme"}
_SENSITIVE_KEY_TOKENS = ("secret", "api_user", "api_key", "token", "password", "auth")


def get_api_timeout() -> float:
    """Return configured HTTP timeout in seconds."""
    try:
        return max(2.0, float(os.getenv("IMAGE_API_TIMEOUT_SECONDS", "15.0")))
    except ValueError:
        return 15.0


def _get_credentials() -> tuple[str, str]:
    api_user = os.getenv("SIGHTENGINE_API_USER", "").strip()
    api_secret = os.getenv("SIGHTENGINE_API_SECRET", "").strip()
    return api_user, api_secret


def credentials_configured() -> dict[str, bool]:
    """Return credential presence booleans without exposing secret values."""
    api_user, api_secret = _get_credentials()
    return {
        "api_user_configured": api_user not in _PLACEHOLDER_VALUES,
        "api_secret_configured": api_secret not in _PLACEHOLDER_VALUES,
        "ready": (
            api_user not in _PLACEHOLDER_VALUES
            and api_secret not in _PLACEHOLDER_VALUES
        ),
    }


def _sanitize_response_dict(obj: Any) -> Any:
    """Recursively scrub any credential-like fields before returning raw API payloads."""
    if isinstance(obj, dict):
        cleaned: dict[str, Any] = {}
        for key, val in obj.items():
            lowered = str(key).lower()
            if any(tok in lowered for tok in _SENSITIVE_KEY_TOKENS):
                continue
            cleaned[key] = _sanitize_response_dict(val)
        return cleaned
    if isinstance(obj, list):
        return [_sanitize_response_dict(item) for item in obj]
    return obj


def _extract_unit_score(value: Any) -> float | None:
    """Parse a numeric confidence score expected in [0.0, 1.0], or return None."""
    if isinstance(value, bool) or value is None:
        return None
    try:
        score = float(value)
    except (TypeError, ValueError):
        return None
    if not (0.0 <= score <= 1.0):
        return None
    return round(score, 6)


def _extract_generator_scores(raw_generators: Any) -> dict[str, float]:
    """Extract supported generator scores from `type.ai_generators` when returned."""
    if not isinstance(raw_generators, dict):
        return {}
    parsed: dict[str, float] = {}
    for name, val in raw_generators.items():
        score = _extract_unit_score(val)
        if score is not None:
            parsed[str(name)] = score
    return parsed


def _error_result(
    status: str,
    error: str,
    http_status: int | None = None,
    raw_response: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "success": False,
        "provider": "Sightengine",
        "status": status,
        "http_status": http_status,
        "ai_generated_score": None,
        "deepfake_score": None,
        "generator_scores": {},
        "raw_response": _sanitize_response_dict(raw_response) if raw_response is not None else None,
        "error": error,
    }


def _classify_sightengine_failure(
    http_status: int,
    payload: dict[str, Any] | None,
) -> tuple[str, str]:
    err_obj = (payload or {}).get("error") if isinstance(payload, dict) else None
    err_type = str(err_obj.get("type", "")).lower() if isinstance(err_obj, dict) else ""
    err_msg = str(err_obj.get("message", "")).strip() if isinstance(err_obj, dict) else ""
    err_code = err_obj.get("code") if isinstance(err_obj, dict) else None

    if http_status in (401, 403) or "credential" in err_type or "auth" in err_type:
        return (
            "auth_error",
            f"Sightengine authentication failed (HTTP {http_status}"
            + (f", code={err_code}" if err_code is not None else "")
            + "). Verify SIGHTENGINE_API_USER and SIGHTENGINE_API_SECRET.",
        )

    if http_status == 429 or "limit" in err_type or "quota" in err_type or "usage" in err_type:
        return (
            "rate_limited",
            f"Sightengine rate or usage limit reached (HTTP {http_status}"
            + (f": {err_msg}" if err_msg else "")
            + ").",
        )

    if http_status >= 500:
        return (
            "service_error",
            f"Sightengine service error (HTTP {http_status}). Please try again later.",
        )

    if "media" in err_type or "image" in err_type or "file" in err_msg.lower() or http_status == 400:
        return (
            "invalid_image" if ("media" in err_type or "image" in err_msg.lower()) else "api_error",
            f"Sightengine rejected the request (HTTP {http_status}"
            + (f": {err_msg}" if err_msg else "")
            + ").",
        )

    detail = err_msg or f"HTTP {http_status}"
    return "api_error", f"Sightengine API error ({detail})."


def check_sightengine(
    image_path: str | Path,
    mime_type: str | None = None,
    timeout: float | None = None,
) -> dict[str, Any]:
    """
    Send an image file to Sightengine check.json using models=genai,deepfake.

    Never returns credentials, never treats failures as safe, and never fabricates scores.
    """
    creds = credentials_configured()
    if not creds["ready"]:
        return _error_result(
            status="unavailable",
            error=(
                "Sightengine credentials are not configured. Set SIGHTENGINE_API_USER "
                "and SIGHTENGINE_API_SECRET in image_detection/.env."
            ),
        )

    path = Path(image_path)
    if not path.exists() or not path.is_file():
        return _error_result(status="invalid_image", error=f"Image file not found: {path.name}")

    api_user, api_secret = _get_credentials()
    detected_mime = mime_type or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    req_timeout = timeout if timeout is not None else get_api_timeout()

    try:
        with path.open("rb") as fh:
            response = requests.post(
                SIGHTENGINE_ENDPOINT,
                files={"media": (path.name, fh, detected_mime)},
                data={
                    "models": SIGHTENGINE_MODELS,
                    "api_user": api_user,
                    "api_secret": api_secret,
                },
                timeout=req_timeout,
            )
    except requests.Timeout:
        return _error_result(
            status="timeout",
            error=f"Sightengine request timed out after {req_timeout:.1f}s.",
        )
    except requests.RequestException as exc:
        return _error_result(
            status="network_error",
            error=f"Network error contacting Sightengine ({type(exc).__name__}).",
        )
    except OSError as exc:
        return _error_result(
            status="invalid_image",
            error=f"Unable to read image file ({type(exc).__name__}).",
        )

    try:
        payload = response.json() if response.content else {}
    except ValueError:
        return _error_result(
            status="invalid_response",
            http_status=response.status_code,
            error=f"Sightengine returned non-JSON response (HTTP {response.status_code}).",
        )

    if not isinstance(payload, dict):
        return _error_result(
            status="invalid_response",
            http_status=response.status_code,
            error="Sightengine returned an unexpected response structure.",
        )

    if response.status_code >= 400 or payload.get("status") != "success":
        err_status, err_msg = _classify_sightengine_failure(response.status_code, payload)
        return _error_result(
            status=err_status,
            error=err_msg,
            http_status=response.status_code,
            raw_response=payload,
        )

    type_block = payload.get("type")
    if not isinstance(type_block, dict):
        return _error_result(
            status="invalid_response",
            http_status=response.status_code,
            raw_response=payload,
            error="Sightengine response succeeded but omitted the 'type' detection object.",
        )

    ai_score = _extract_unit_score(type_block.get("ai_generated"))
    deepfake_score = _extract_unit_score(type_block.get("deepfake"))
    generator_scores = _extract_generator_scores(type_block.get("ai_generators"))

    if ai_score is None and deepfake_score is None:
        return _error_result(
            status="invalid_response",
            http_status=response.status_code,
            raw_response=payload,
            error="Sightengine response did not include 'type.ai_generated' or 'type.deepfake' scores.",
        )

    status = "ok" if (ai_score is not None and deepfake_score is not None) else "partial"
    return {
        "success": True,
        "provider": "Sightengine",
        "status": status,
        "http_status": response.status_code,
        "ai_generated_score": ai_score,
        "deepfake_score": deepfake_score,
        "generator_scores": generator_scores,
        "raw_response": _sanitize_response_dict(payload),
        "error": None,
    }
