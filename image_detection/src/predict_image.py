"""
Reusable Image Deepfake & AI-Generated Image Prediction Module.

Exposes predict_image(image_path, config=None) and predict_image_bytes(...)
using Sightengine (`models=genai,deepfake`) while keeping AI-generation and
deepfake scores strictly separate and reserving an independent slot for a
future custom-trained local ML model.
"""

from __future__ import annotations

import json
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

try:
    from .api_clients import check_sightengine
    from .preprocessing import (
        temporary_image_file,
        validate_image_bytes,
        validate_image_file,
    )
except ImportError:
    from api_clients import check_sightengine
    from preprocessing import (
        temporary_image_file,
        validate_image_bytes,
        validate_image_file,
    )


SAFETY_DISCLAIMER = (
    "Detection labels reflect API confidence scores under configurable triage thresholds, "
    "not guaranteed image authenticity. AI-generated image detection and face-swap deepfake "
    "detection are independent signals and are never merged into a single probability."
)


@dataclass
class ImageRiskConfig:
    """Configurable triage thresholds for Sightengine confidence scores in [0.0, 1.0]."""

    ai_low_threshold: float = 0.30
    ai_high_threshold: float = 0.70
    deepfake_low_threshold: float = 0.30
    deepfake_high_threshold: float = 0.70
    max_size_mb: float | None = None
    timeout_seconds: float | None = None

    def __post_init__(self) -> None:
        if not (0.0 <= self.ai_low_threshold < self.ai_high_threshold <= 1.0):
            raise ValueError("AI thresholds must satisfy 0.0 <= ai_low_threshold < ai_high_threshold <= 1.0.")
        if not (0.0 <= self.deepfake_low_threshold < self.deepfake_high_threshold <= 1.0):
            raise ValueError(
                "Deepfake thresholds must satisfy 0.0 <= deepfake_low_threshold < deepfake_high_threshold <= 1.0."
            )


def _unavailable_signal(note: str) -> dict[str, Any]:
    return {
        "available": False,
        "score": None,
        "risk_level": "Unavailable",
        "label": "Unavailable",
        "note": note,
    }


def _classify_signal(
    score: float | None,
    low_threshold: float,
    high_threshold: float,
    kind: str,
) -> dict[str, Any]:
    if score is None:
        return _unavailable_signal(f"Sightengine did not return a {kind} score.")

    if score >= high_threshold:
        risk_level = "High"
        label = f"High {kind} score"
    elif score >= low_threshold:
        risk_level = "Medium"
        label = f"Medium {kind} score"
    else:
        risk_level = "Low"
        label = f"Low {kind} score"

    return {
        "available": True,
        "score": score,
        "risk_level": risk_level,
        "label": label,
    }


def _custom_ml_placeholder() -> dict[str, Any]:
    """Reserved status block for future independent custom-trained image ML models."""
    return {
        "available": False,
        "model_name": None,
        "status": "Not Trained Yet (Reserved in image_detection/models/)",
        "note": (
            "Future custom-trained image detection results will appear here "
            "separately from Sightengine external API verdicts."
        ),
    }


def _build_failure_response(
    overall_status: str,
    error: str,
    image_metadata: dict[str, Any] | None = None,
    config: ImageRiskConfig | None = None,
    raw_api_response: dict[str, Any] | None = None,
) -> dict[str, Any]:
    cfg = config or ImageRiskConfig()
    return {
        "success": False,
        "module": "image_detection",
        "overall_status": overall_status,
        "ai_generated": _unavailable_signal("Detection did not complete."),
        "deepfake": _unavailable_signal("Detection did not complete."),
        "generator_scores": {},
        "provider": "Sightengine",
        "custom_ml_prediction": _custom_ml_placeholder(),
        "image_metadata": image_metadata or {},
        "thresholds": asdict(cfg),
        "needs_review": True,
        "safety_disclaimer": SAFETY_DISCLAIMER,
        "raw_api_response": raw_api_response,
        "error": error,
    }


def _assemble_prediction(
    api_result: dict[str, Any],
    metadata: dict[str, Any],
    cfg: ImageRiskConfig,
) -> dict[str, Any]:
    if not api_result.get("success"):
        return _build_failure_response(
            overall_status="API Unavailable / Error",
            error=api_result.get("error") or "Sightengine detection request failed.",
            image_metadata=metadata,
            config=cfg,
            raw_api_response=api_result.get("raw_response"),
        )

    ai_assessment = _classify_signal(
        api_result.get("ai_generated_score"),
        cfg.ai_low_threshold,
        cfg.ai_high_threshold,
        kind="AI-generation",
    )
    deepfake_assessment = _classify_signal(
        api_result.get("deepfake_score"),
        cfg.deepfake_low_threshold,
        cfg.deepfake_high_threshold,
        kind="deepfake",
    )

    partial_scores = not (ai_assessment["available"] and deepfake_assessment["available"])
    ambiguous = (
        ai_assessment["risk_level"] == "Medium"
        or deepfake_assessment["risk_level"] == "Medium"
    )
    needs_review = bool(partial_scores or ambiguous)
    overall_status = "Needs Further Review" if needs_review else "Analysis Complete"

    return {
        "success": True,
        "module": "image_detection",
        "overall_status": overall_status,
        "ai_generated": ai_assessment,
        "deepfake": deepfake_assessment,
        "generator_scores": api_result.get("generator_scores") or {},
        "provider": api_result.get("provider", "Sightengine"),
        "custom_ml_prediction": _custom_ml_placeholder(),
        "image_metadata": metadata,
        "thresholds": asdict(cfg),
        "needs_review": needs_review,
        "safety_disclaimer": SAFETY_DISCLAIMER,
        "raw_api_response": api_result.get("raw_response"),
        "error": None,
    }


def predict_image(
    image_path: str | Path,
    config: ImageRiskConfig | None = None,
) -> dict[str, Any]:
    """
    Validate a local image file and run Sightengine genai + deepfake detection.

    Never treats validation errors or API failures as a low-risk/safe image.
    """
    cfg = config or ImageRiskConfig()
    validation = validate_image_file(image_path, max_size_mb=cfg.max_size_mb)
    if not validation["valid"]:
        return _build_failure_response(
            overall_status="Validation Failed",
            error=validation["error"] or "Invalid image input.",
            image_metadata=validation.get("metadata"),
            config=cfg,
        )

    metadata = dict(validation["metadata"])
    safe_metadata = {k: v for k, v in metadata.items() if k != "resolved_path"}
    api_result = check_sightengine(
        image_path=metadata["resolved_path"],
        mime_type=metadata.get("mime_type"),
        timeout=cfg.timeout_seconds,
    )
    return _assemble_prediction(api_result, safe_metadata, cfg)


def predict_image_bytes(
    data: bytes,
    filename: str,
    config: ImageRiskConfig | None = None,
) -> dict[str, Any]:
    """
    Validate uploaded image bytes, analyze via a short-lived temp file, and delete it.
    """
    cfg = config or ImageRiskConfig()
    validation = validate_image_bytes(data, filename=filename, max_size_mb=cfg.max_size_mb)
    if not validation["valid"]:
        return _build_failure_response(
            overall_status="Validation Failed",
            error=validation["error"] or "Invalid uploaded image.",
            image_metadata=validation.get("metadata"),
            config=cfg,
        )

    metadata = validation["metadata"]
    suffix = metadata.get("extension") or Path(filename).suffix or ".jpg"
    with temporary_image_file(data, suffix=suffix) as tmp_path:
        api_result = check_sightengine(
            image_path=tmp_path,
            mime_type=metadata.get("mime_type"),
            timeout=cfg.timeout_seconds,
        )
    return _assemble_prediction(api_result, metadata, cfg)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        print(json.dumps(predict_image(sys.argv[1]), indent=2))
    else:
        print(json.dumps(predict_image("nonexistent_image.jpg"), indent=2))
