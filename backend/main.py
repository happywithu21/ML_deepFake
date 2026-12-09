"""
Unified FastAPI backend connecting Deceptra AI React frontend to the existing
independent detection modules in c:/Users/gourh/OneDrive/Desktop/capstone:
- text_scam_detection (predict_message)
- url_detection (predict_url)
- image_detection (predict_image)
- video_deepfake_detection (predict_video, when PyTorch & weights are available)
"""

from __future__ import annotations

import hashlib
import importlib.util
import re
import sys
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

CAPSTONE_ROOT = Path(__file__).resolve().parents[1]
if str(CAPSTONE_ROOT) not in sys.path:
    sys.path.insert(0, str(CAPSTONE_ROOT))

from image_detection.src.predict_image import predict_image  # noqa: E402
from text_scam_detection.src.predict import predict_message  # noqa: E402
from url_detection.src.predict_url import predict_url  # noqa: E402

VIDEO_WEIGHTS_PATH = CAPSTONE_ROOT / "video_deepfake_detection" / "models" / "video_deepfake_model.pt"
VIDEO_EVAL_REPORT_PATH = CAPSTONE_ROOT / "video_deepfake_detection" / "outputs" / "reports" / "video_evaluation_report.json"

MAX_IMAGE_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024
SECRET_RE = re.compile(r"(api[_-]?(?:key|secret|user)|password|token|secret)", re.IGNORECASE)


def _utc_timestamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def _sanitize_error_message(msg: str | None) -> str:
    if not msg:
        return "Detection provider temporarily unavailable."
    if SECRET_RE.search(msg) or ".env" in msg.lower():
        return "Backend detection provider is unavailable or needs configuration."
    return msg


def _video_module_ready() -> bool:
    has_torch = (
        importlib.util.find_spec("torch") is not None
        and importlib.util.find_spec("torchvision") is not None
    )
    return bool(has_torch and VIDEO_WEIGHTS_PATH.exists())


def _safe_case_id(prefix: str, seed_text: str) -> str:
    digest = hashlib.sha256(f"{seed_text}:{uuid.uuid4()}".encode("utf-8")).hexdigest()[:4].upper()
    return f"{prefix}-{digest}"


# Lightweight in-memory session store for dashboard metrics, history, and reports
_SESSION_HISTORY: list[dict[str, Any]] = []
_SESSION_REPORTS: list[dict[str, Any]] = []
_SESSION_COUNTS = {
    "totalScans": 0,
    "deepfakesDetected": 0,
    "suspiciousMessages": 0,
    "authenticMedia": 0,
    "moderateCount": 0,
}

app = FastAPI(
    title="Deceptra AI Multimodal Inference API",
    version="1.0.0",
    description="Unified FastAPI adapter over independent Text, URL, Image, and Video detection modules.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "https://deceptra-ai.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ScamAnalyzeRequest(BaseModel):
    channel: str = Field(default="sms", description="sms | email | chat | url")
    text: str = Field(..., min_length=1, description="Text message or URL payload to inspect")


def _record_session_entry(
    case_id: str,
    title: str,
    item_type: str,
    verdict: str,
    authenticity_score: int,
    confidence: float,
    risk_level: str,
    file_or_input: str,
    size_or_length: str,
    summary: str,
    sha256_hash: str,
    report_verdict: str,
) -> None:
    now_str = _utc_timestamp()
    _SESSION_COUNTS["totalScans"] += 1
    if risk_level in ("high", "critical"):
        if item_type == "scam":
            _SESSION_COUNTS["suspiciousMessages"] += 1
        else:
            _SESSION_COUNTS["deepfakesDetected"] += 1
    elif risk_level == "moderate":
        _SESSION_COUNTS["moderateCount"] += 1
    else:
        _SESSION_COUNTS["authenticMedia"] += 1

    _SESSION_HISTORY.insert(
        0,
        {
            "id": case_id,
            "title": title,
            "type": item_type,
            "timestamp": now_str,
            "verdict": verdict.replace("_", " ").title(),
            "authenticityScore": authenticity_score,
            "riskLevel": risk_level,
            "fileOrInput": file_or_input,
            "sizeOrLength": size_or_length,
        },
    )
    _SESSION_REPORTS.insert(
        0,
        {
            "id": f"REP-{case_id}",
            "referenceCode": case_id,
            "title": f"{title} — Forensic Analysis Report",
            "generatedAt": now_str,
            "targetSubject": file_or_input,
            "analyst": "Deceptra AI Python Backend",
            "verdict": report_verdict,
            "confidence": round(confidence, 1),
            "riskLevel": risk_level,
            "complianceStandard": "Capstone Multimodal Detection Pipeline",
            "hashSHA256": sha256_hash,
            "summary": summary,
        },
    )
    del _SESSION_HISTORY[50:]
    del _SESSION_REPORTS[50:]


def _map_image_prediction(
    res: dict[str, Any],
    filename: str,
    file_size_bytes: int,
    sha256_hex: str,
) -> dict[str, Any]:
    case_id = _safe_case_id("DEC", f"{filename}:{sha256_hex}")
    file_size_str = f"{file_size_bytes / (1024 * 1024):.2f} MB"
    ts = _utc_timestamp()

    if not res.get("success"):
        safe_err = _sanitize_error_message(res.get("error"))
        return {
            "id": case_id,
            "filename": filename,
            "fileSize": file_size_str,
            "timestamp": ts,
            "mediaType": "image",
            "verdict": "SUSPICIOUS_ANOMALY",
            "authenticityScore": 50,
            "detectionConfidence": 0.0,
            "riskLevel": "moderate",
            "primaryHypothesis": f"Image detection unavailable or rejected ({res.get('overall_status', 'Error')}).",
            "explainableSummary": (
                f"{safe_err} API errors or missing responses are never treated as proof that an image is authentic."
            ),
            "modalityFindings": [
                {
                    "id": "img-status",
                    "category": "Sightengine Image Analysis",
                    "status": "inconclusive",
                    "finding": res.get("overall_status", "Unavailable"),
                    "metric": "Score: Unavailable",
                    "score": 50,
                    "detail": safe_err,
                }
            ],
            "artifacts": [
                {"label": "Provider", "value": "Sightengine (genai, deepfake)", "anomaly": False, "type": "metadata"},
                {"label": "Review Status", "value": "Needs Further Review", "anomaly": True, "type": "metadata"},
            ],
            "recommendedActions": [
                "Do not assume the image is genuine when automated verification fails.",
                "Verify image format/size and retry once detection service is available.",
            ],
        }

    ai_info = res.get("ai_generated") or {}
    df_info = res.get("deepfake") or {}
    gen_scores = res.get("generator_scores") or {}
    ai_score = ai_info.get("score")
    df_score = df_info.get("score")

    available_scores = [float(s) for s in (ai_score, df_score) if isinstance(s, (int, float))]
    max_threat = max(available_scores) if available_scores else 0.5
    authenticity_score = max(0, min(100, int(round((1.0 - max_threat) * 100))))
    confidence = round(max(max_threat, 1.0 - max_threat) * 100, 1)

    if (ai_score is not None and ai_score >= 0.70) or (df_score is not None and df_score >= 0.70):
        verdict = "SYNTHETIC_GENERATED"
        risk_level = "critical" if max_threat >= 0.85 else "high"
        if df_score is not None and (ai_score is None or df_score > ai_score):
            hypothesis = "High Sightengine deepfake (face-swap) confidence score detected."
        else:
            hypothesis = "High Sightengine generative AI (genai) confidence score detected."
    elif res.get("needs_review") or max_threat >= 0.30:
        verdict = "SUSPICIOUS_ANOMALY"
        risk_level = "moderate"
        hypothesis = "Ambiguous or partial synthetic media score; manual forensic review recommended."
    else:
        verdict = "AUTHENTIC_VERIFIED"
        risk_level = "low"
        hypothesis = "Low AI-generation and face-swap deepfake scores from Sightengine (no guarantee of authenticity)."

    findings = [
        {
            "id": "img-genai",
            "category": "AI-Generated Detection (Sightengine genai)",
            "status": (
                "inconclusive"
                if not ai_info.get("available")
                else ("flagged" if ai_info.get("risk_level") in ("High", "Medium") else "clean")
            ),
            "finding": ai_info.get("label", "Unavailable"),
            "metric": f"AI Score: {ai_score:.3f}" if isinstance(ai_score, (int, float)) else "AI Score: Unavailable",
            "score": int(round(float(ai_score) * 100)) if isinstance(ai_score, (int, float)) else 50,
            "detail": "Independent Sightengine genai confidence estimate (0.0 to 1.0).",
        },
        {
            "id": "img-deepfake",
            "category": "Face-Swap Deepfake Detection (Sightengine deepfake)",
            "status": (
                "inconclusive"
                if not df_info.get("available")
                else ("flagged" if df_info.get("risk_level") in ("High", "Medium") else "clean")
            ),
            "finding": df_info.get("label", "Unavailable"),
            "metric": f"Deepfake Score: {df_score:.3f}" if isinstance(df_score, (int, float)) else "Deepfake Score: Unavailable",
            "score": int(round(float(df_score) * 100)) if isinstance(df_score, (int, float)) else 50,
            "detail": "Independent Sightengine deepfake face-manipulation estimate (0.0 to 1.0).",
        },
    ]

    meta = res.get("image_metadata") or {}
    artifacts = [
        {
            "label": "Image Dimensions",
            "value": f"{meta.get('width', '?')} x {meta.get('height', '?')} ({meta.get('format', 'IMG')})",
            "anomaly": False,
            "type": "metadata",
        },
        {
            "label": "Detection Provider",
            "value": f"{res.get('provider', 'Sightengine')} (genai + deepfake kept separate)",
            "anomaly": False,
            "type": "spatial",
        },
        {
            "label": "Custom Local ML",
            "value": "Not Trained Yet (Reserved)",
            "anomaly": False,
            "type": "spatial",
        },
    ]
    for gen_name, gen_val in list(gen_scores.items())[:4]:
        artifacts.append(
            {
                "label": f"Generator Hint: {gen_name}",
                "value": f"{float(gen_val):.3f}",
                "anomaly": float(gen_val) >= 0.30,
                "type": "frequency",
            }
        )

    actions = (
        [
            "Treat image as potentially synthetic and require out-of-band source verification.",
            "Preserve original file and SHA-256 hash before sharing or escalating.",
        ]
        if risk_level in ("high", "critical", "moderate")
        else [
            "Low Sightengine scores observed, though automated API checks do not guarantee authenticity.",
            "Verify provenance if the image is part of a high-stakes claim.",
        ]
    )

    return {
        "id": case_id,
        "filename": filename,
        "fileSize": file_size_str,
        "timestamp": ts,
        "mediaType": "image",
        "verdict": verdict,
        "authenticityScore": authenticity_score,
        "detectionConfidence": confidence,
        "riskLevel": risk_level,
        "primaryHypothesis": hypothesis,
        "explainableSummary": (
            f"Sightengine evaluated AI-generation ({ai_info.get('label')}) and face-swap deepfake "
            f"({df_info.get('label')}) separately. {res.get('safety_disclaimer', '')}"
        ).strip(),
        "modalityFindings": findings,
        "artifacts": artifacts,
        "recommendedActions": actions,
    }


def _map_video_prediction(
    res: dict[str, Any],
    filename: str,
    file_size_bytes: int,
    sha256_hex: str,
) -> dict[str, Any]:
    case_id = _safe_case_id("DEC", f"{filename}:{sha256_hex}")
    file_size_str = f"{file_size_bytes / (1024 * 1024):.2f} MB"
    ts = _utc_timestamp()

    if res.get("error"):
        safe_err = _sanitize_error_message(res.get("error"))
        return {
            "id": case_id,
            "filename": filename,
            "fileSize": file_size_str,
            "timestamp": ts,
            "mediaType": "video",
            "verdict": "SUSPICIOUS_ANOMALY",
            "authenticityScore": 50,
            "detectionConfidence": 0.0,
            "riskLevel": "moderate",
            "primaryHypothesis": "Video analysis could not complete cleanly.",
            "explainableSummary": safe_err,
            "modalityFindings": [
                {
                    "id": "vid-err",
                    "category": "Video Frame Extraction & Inference",
                    "status": "inconclusive",
                    "finding": "Unavailable / Error",
                    "metric": f"Frames analyzed: {res.get('frames_analyzed', 0)}",
                    "score": 50,
                    "detail": safe_err,
                }
            ],
            "artifacts": [],
            "recommendedActions": ["Verify video encoding/size and re-submit for analysis."],
        }

    mean_fake = float(res.get("mean_fake_probability", 0.5))
    maj_ratio = float(res.get("majority_fake_ratio", 0.0))
    frames_n = int(res.get("frames_analyzed", 0))
    faces_n = int(res.get("faces_detected_in_frames", 0))
    authenticity_score = max(0, min(100, int(round((1.0 - mean_fake) * 100))))
    confidence = round(float(res.get("confidence", 0.5)) * 100, 1)

    pred_label = res.get("predicted_label", "Unknown/Needs Review")
    if pred_label == "Fake":
        verdict = "TEMPORAL_MANIPULATION"
        risk_level = "critical" if mean_fake >= 0.85 else "high"
        hypothesis = "Frame-level CNN analysis flagged elevated synthetic face manipulation probability."
    elif pred_label == "Real":
        verdict = "AUTHENTIC_VERIFIED"
        risk_level = "low"
        hypothesis = "Sampled frames scored below deepfake threshold (probabilistic evidence only)."
    else:
        verdict = "SUSPICIOUS_ANOMALY"
        risk_level = "moderate"
        hypothesis = (
            "No faces detected across sampled frames or probability fell inside uncertainty band."
            if faces_n == 0
            else "Video score falls within the uncertainty band; manual inspection required."
        )

    eval_note = (
        ""
        if VIDEO_EVAL_REPORT_PATH.exists()
        else " Note: loaded prototype checkpoint without completed full test evaluation report."
    )

    return {
        "id": case_id,
        "filename": filename,
        "fileSize": file_size_str,
        "timestamp": ts,
        "mediaType": "video",
        "verdict": verdict,
        "authenticityScore": authenticity_score,
        "detectionConfidence": confidence,
        "riskLevel": risk_level,
        "primaryHypothesis": hypothesis,
        "explainableSummary": (
            f"Analyzed {frames_n} sampled frames ({faces_n} with frontal face crops). "
            f"Mean fake probability={mean_fake:.4f}, majority fake ratio={maj_ratio:.2f}.{eval_note}"
        ),
        "modalityFindings": [
            {
                "id": "vid-cnn",
                "category": "Frame-Level Deepfake CNN (MobileNetV2)",
                "status": "inconclusive" if pred_label == "Unknown/Needs Review" else ("flagged" if pred_label == "Fake" else "clean"),
                "finding": f"Predicted: {pred_label}",
                "metric": f"Mean Fake Prob: {mean_fake * 100:.1f}%",
                "score": int(round(mean_fake * 100)),
                "detail": f"Majority fake frame ratio: {maj_ratio * 100:.1f}% across {frames_n} frames.",
            },
            {
                "id": "vid-face",
                "category": "Haar Cascade Face Detection",
                "status": "clean" if faces_n > 0 else "inconclusive",
                "finding": f"Faces detected in {faces_n}/{frames_n} sampled frames",
                "metric": f"Face Coverage: {(faces_n / max(1, frames_n)) * 100:.0f}%",
                "score": int(round((faces_n / max(1, frames_n)) * 100)),
                "detail": "Zero-face clips are automatically routed to Needs Review.",
            },
        ],
        "artifacts": [
            {"label": "Frames Sampled", "value": str(frames_n), "anomaly": frames_n == 0, "type": "temporal"},
            {"label": "Face Crops Detected", "value": f"{faces_n}/{frames_n}", "anomaly": faces_n == 0, "type": "biometric"},
        ],
        "recommendedActions": [
            "Review individual suspicious frames and verify source provenance."
            if risk_level != "low"
            else "Automated frame evidence is probabilistic only; corroborate high-stakes clips externally."
        ],
    }


def _map_url_prediction(url_text: str) -> dict[str, Any]:
    res = predict_url(url_text, providers=["virustotal", "urlhaus"])
    case_id = _safe_case_id("SCAM", url_text)
    ts = _utc_timestamp()

    ml_info = res.get("ml_prediction") or {}
    ml_prob = ml_info.get("phishing_probability")
    ml_pct = int(round(float(ml_prob) * 100)) if isinstance(ml_prob, (int, float)) else 50
    provider_results = res.get("provider_results") or {}
    overall = res.get("overall_status", "Unknown / Needs Review")

    threats = [p for p, d in provider_results.items() if d.get("detected") is True]
    clean_apis = [p for p, d in provider_results.items() if d.get("detected") is False]
    failed_apis = [p for p, d in provider_results.items() if d.get("detected") is None]

    if overall == "Invalid URL":
        raise HTTPException(status_code=400, detail="Invalid URL format. Include a valid domain or http(s) scheme.")

    if threats:
        risk_score = max(92, ml_pct)
        risk_level = "critical"
        urgency = "Aggressive / Coercive"
        verdict = f"MALICIOUS URL FLAGGED ({', '.join(threats).upper()})"
    elif overall == "Suspicious":
        risk_score = max(72, ml_pct)
        risk_level = "high"
        urgency = "Elevated"
        verdict = "SUSPICIOUS URL (LEXICAL ML PROTOTYPE SIGNAL)"
    elif overall == "Suspicious (Needs Review)":
        risk_score = max(55, ml_pct)
        risk_level = "moderate"
        urgency = "Elevated"
        verdict = "SUSPICIOUS URL — NEEDS REVIEW"
    elif overall == "Not Detected":
        risk_score = max(5, min(30, ml_pct))
        risk_level = "low"
        urgency = "Normal"
        verdict = "NOT DETECTED IN QUERIED THREAT FEEDS (NO SAFETY GUARANTEE)"
    else:
        risk_score = max(45, ml_pct)
        risk_level = "moderate"
        urgency = "Normal"
        verdict = "UNKNOWN / NEEDS REVIEW"

    triggers: list[dict[str, Any]] = []
    for pname, pdata in provider_results.items():
        detected = pdata.get("detected")
        sev = "high" if detected is True else ("medium" if detected is None else "low")
        triggers.append(
            {
                "phrase": f"Threat Intel API: {pname}",
                "tactic": f"External Reputation ({pdata.get('status', 'unknown')})",
                "severity": sev,
                "explanation": _sanitize_error_message(pdata.get("details")),
            }
        )
    triggers.append(
        {
            "phrase": f"Sample ML Prototype ({ml_info.get('model_name', 'XGBoost')})",
            "tactic": f"Lexical Classifier -> {ml_info.get('predicted_label', 'Unknown')}",
            "severity": "high" if ml_pct >= 80 else ("medium" if ml_pct >= 50 else "low"),
            "explanation": (
                f"Estimated lexical phishing probability={ml_prob:.4f} (PhiUSIIL sample; separate from live API verdicts)."
                if isinstance(ml_prob, (int, float))
                else "ML prediction unavailable."
            ),
        }
    )
    for reason in res.get("detection_reasons") or []:
        if reason.startswith("[Lexical]"):
            triggers.append(
                {
                    "phrase": "Lexical URL Indicator",
                    "tactic": "URL Structure Heuristic",
                    "severity": "medium",
                    "explanation": reason.replace("[Lexical] ", ""),
                }
            )

    parsed = urlsplit(res.get("url") or url_text)
    lex = res.get("lexical_features") or {}
    summary = (
        f"External Threat APIs checked ({', '.join(res.get('providers_checked') or [])}): "
        f"{len(threats)} threat hit(s), {len(clean_apis)} not detected, {len(failed_apis)} unavailable/errored. "
        f"Sample Lexical ML prototype ({ml_info.get('model_name', 'XGBoost')}) scored {ml_pct}% phishing probability. "
        f"{res.get('safety_disclaimer', '')}"
    ).strip()

    return {
        "id": case_id,
        "channel": "url",
        "targetEntity": parsed.netloc or None,
        "timestamp": ts,
        "inputText": res.get("sanitized_url") or url_text,
        "riskScore": risk_score,
        "riskLevel": risk_level,
        "verdict": verdict,
        "summary": summary,
        "detectedTriggers": triggers,
        "urgencyLevel": urgency,
        "impersonationTarget": None,
        "domainAnalysis": {
            "domain": parsed.netloc or url_text,
            "sslStatus": (
                "HTTPS scheme present (does not guarantee safety)"
                if lex.get("is_https")
                else "Unencrypted HTTP scheme"
            ),
            "reputationScore": max(0, 100 - risk_score),
        },
        "safetyActions": [
            "Do not open untrusted links or enter credentials without independent domain verification.",
            "Treat missing VirusTotal/URLhaus entries and HTTPS certificates as non-guarantees of safety.",
        ],
    }


def _map_text_prediction(channel: str, text: str) -> dict[str, Any]:
    res = predict_message(text)
    case_id = _safe_case_id("SCAM", text)
    ts = _utc_timestamp()

    probs = res.get("model_probabilities") or {}
    susp_prob = float(probs.get("suspicious", 0.5))
    pred_label = res.get("predicted_label", "Unknown/Needs Review")
    scam_type = res.get("scam_type", "Uncertain")
    risk_raw = res.get("risk_level", "Unknown")

    if pred_label in ("Scam/Phishing", "Scam"):
        risk_score = max(75, int(round(susp_prob * 100)))
        risk_level = "critical" if susp_prob >= 0.90 else "high"
        urgency = "Aggressive / Coercive"
        verdict = f"{pred_label.upper()} — {scam_type.upper()}"
    elif pred_label == "Spam":
        risk_score = max(55, int(round(susp_prob * 100)))
        risk_level = "high" if risk_raw == "High" else "moderate"
        urgency = "Elevated"
        verdict = f"UNSOLICITED SPAM — {scam_type.upper()}"
    elif pred_label == "Unknown/Needs Review":
        risk_score = max(40, min(70, int(round(susp_prob * 100))))
        risk_level = "moderate"
        urgency = "Elevated" if res.get("extracted_urls") else "Normal"
        verdict = f"NEEDS REVIEW — {scam_type.upper()}"
    else:
        risk_score = min(25, int(round(susp_prob * 100)))
        risk_level = "low"
        urgency = "Normal"
        verdict = "LEGITIMATE / NO FRAUD INDICATORS DETECTED"

    triggers: list[dict[str, Any]] = []
    for idx, exp in enumerate(res.get("explanation") or []):
        sev = "high" if idx == 0 and risk_level in ("high", "critical") else ("medium" if risk_level != "low" else "low")
        triggers.append(
            {
                "phrase": scam_type if idx == 0 else "Model / Heuristic Signal",
                "tactic": f"{res.get('model_name', 'Linear SVM (Calibrated)')}",
                "severity": sev,
                "explanation": exp,
            }
        )

    return {
        "id": case_id,
        "channel": channel,
        "targetEntity": res.get("extracted_urls") or None,
        "timestamp": ts,
        "inputText": text,
        "riskScore": risk_score,
        "riskLevel": risk_level,
        "verdict": verdict,
        "summary": (
            f"Calibrated {res.get('model_name', 'Linear SVM')} suspicious probability={susp_prob:.4f} "
            f"(Language: {res.get('language', 'unknown')}). {res.get('safety_disclaimer', '')}"
        ).strip(),
        "detectedTriggers": triggers,
        "urgencyLevel": urgency,
        "impersonationTarget": scam_type if pred_label in ("Scam/Phishing", "Scam") else None,
        "safetyActions": (
            [
                "Do not click embedded links, share OTPs/PINs, or transfer money.",
                "Verify independently using official bank/employer contact channels.",
            ]
            if risk_level != "low"
            else [
                "No suspicious indicators matched, though automated classifiers do not guarantee message authenticity."
            ]
        ),
    }


@app.get("/")
def root() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "Deceptra AI Multimodal Inference API",
        "modules": {
            "text": "available",
            "url": "available",
            "image": "available",
            "video": "available" if _video_module_ready() else "coming_soon",
            "audio": "coming_soon",
        },
    }


@app.get("/health")
def health() -> dict[str, Any]:
    return root()


@app.post("/api/v1/analyze/media")
async def analyze_media(
    file: UploadFile = File(...),
    mediaType: str = Form(...),
    sha256: str = Form(""),
) -> dict[str, Any]:
    media_type = mediaType.strip().lower()
    if media_type not in {"image", "video", "audio"}:
        raise HTTPException(status_code=400, detail=f"Unsupported mediaType: {mediaType}")

    raw_bytes = await file.read()
    filename = file.filename or f"upload.{media_type}"
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    computed_sha = sha256.strip() or hashlib.sha256(raw_bytes).hexdigest()

    if media_type == "audio":
        result = {
            "id": _safe_case_id("DEC", f"{filename}:{computed_sha}"),
            "filename": filename,
            "fileSize": f"{len(raw_bytes) / (1024 * 1024):.2f} MB",
            "timestamp": _utc_timestamp(),
            "mediaType": "audio",
            "verdict": "SUSPICIOUS_ANOMALY",
            "authenticityScore": 50,
            "detectionConfidence": 0.0,
            "riskLevel": "moderate",
            "primaryHypothesis": "Audio Deepfake Detection — Coming Soon (module not yet enabled).",
            "explainableSummary": (
                "Audio deepfake inference is currently unavailable on the backend. "
                "No synthetic or authentic confidence scores were fabricated."
            ),
            "modalityFindings": [
                {
                    "id": "aud-coming-soon",
                    "category": "Audio Deepfake Detection",
                    "status": "inconclusive",
                    "finding": "Coming Soon / Unavailable",
                    "metric": "Score: Unavailable",
                    "score": 50,
                    "detail": "Audio detection module is deferred and not yet active.",
                }
            ],
            "artifacts": [],
            "recommendedActions": ["Audio deepfake analysis is coming soon; verify voice requests via callback."],
        }
    elif media_type == "image":
        if len(raw_bytes) > MAX_IMAGE_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Image exceeds 20 MB upload limit.")
        suffix = Path(filename).suffix.lower() or ".jpg"
        tmp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                tmp.write(raw_bytes)
                tmp_path = Path(tmp.name)
            img_res = predict_image(tmp_path)
        finally:
            if tmp_path is not None:
                tmp_path.unlink(missing_ok=True)
        result = _map_image_prediction(img_res, filename, len(raw_bytes), computed_sha)
    else:
        # Video modality: wire only if torch/torchvision and model weights exist
        if not _video_module_ready():
            result = {
                "id": _safe_case_id("DEC", f"{filename}:{computed_sha}"),
                "filename": filename,
                "fileSize": f"{len(raw_bytes) / (1024 * 1024):.2f} MB",
                "timestamp": _utc_timestamp(),
                "mediaType": "video",
                "verdict": "SUSPICIOUS_ANOMALY",
                "authenticityScore": 50,
                "detectionConfidence": 0.0,
                "riskLevel": "moderate",
                "primaryHypothesis": "Video Deepfake Detection — Coming Soon (model weights or PyTorch unavailable).",
                "explainableSummary": "Video model is not yet active; no video scores were fabricated.",
                "modalityFindings": [
                    {
                        "id": "vid-unavailable",
                        "category": "Video Deepfake Detection",
                        "status": "inconclusive",
                        "finding": "Coming Soon / Unavailable",
                        "metric": "Score: Unavailable",
                        "score": 50,
                        "detail": "Awaiting trained model weights.",
                    }
                ],
                "artifacts": [],
                "recommendedActions": ["Video deepfake detection is not yet active; verify video externally."],
            }
        else:
            if len(raw_bytes) > MAX_VIDEO_UPLOAD_BYTES:
                raise HTTPException(status_code=413, detail="Video exceeds 100 MB upload limit.")
            from video_deepfake_detection.src.predict_video import predict_video

            suffix = Path(filename).suffix.lower() or ".mp4"
            tmp_path = None
            try:
                with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                    tmp.write(raw_bytes)
                    tmp_path = Path(tmp.name)
                vid_res = predict_video(tmp_path)
            finally:
                if tmp_path is not None:
                    tmp_path.unlink(missing_ok=True)
            result = _map_video_prediction(vid_res, filename, len(raw_bytes), computed_sha)

    _record_session_entry(
        case_id=result["id"],
        title=filename,
        item_type=media_type,
        verdict=result["verdict"],
        authenticity_score=result["authenticityScore"],
        confidence=result["detectionConfidence"],
        risk_level=result["riskLevel"],
        file_or_input=f"{result['fileSize']} {media_type.upper()}",
        size_or_length=filename,
        summary=result["explainableSummary"],
        sha256_hash=computed_sha,
        report_verdict=result["verdict"],
    )
    return result


@app.post("/api/v1/analyze/scam")
def analyze_scam(payload: ScamAnalyzeRequest) -> dict[str, Any]:
    channel = payload.channel.strip().lower()
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Input text or URL cannot be empty.")

    if channel == "url":
        result = _map_url_prediction(text)
    elif channel in {"sms", "email", "chat"}:
        result = _map_text_prediction(channel, text)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported channel: {payload.channel}")

    sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
    auth_score = max(0, min(100, 100 - int(result["riskScore"])))
    _record_session_entry(
        case_id=result["id"],
        title=(text[:36] + "...") if len(text) > 36 else text,
        item_type="scam",
        verdict=result["verdict"],
        authenticity_score=auth_score,
        confidence=float(result["riskScore"]),
        risk_level=result["riskLevel"],
        file_or_input=f"{channel.upper()} Payload",
        size_or_length=f"{len(text)} chars",
        summary=result["summary"],
        sha256_hash=sha,
        report_verdict="SOCIAL_ENGINEERING_ALERT" if result["riskLevel"] != "low" else "AUTHENTIC_VERIFIED",
    )
    return result


@app.get("/api/v1/metrics")
def get_metrics() -> dict[str, Any]:
    total = _SESSION_COUNTS["totalScans"]
    if total == 0:
        return {
            "totalScans": 0,
            "totalScansDelta": "Live session ready",
            "deepfakesDetected": 0,
            "deepfakesRatio": "0.0% synthetic/high-risk",
            "suspiciousMessages": 0,
            "authenticMedia": 0,
            "authenticRatio": "0.0% low-risk",
            "dailyIngestion": [{"day": datetime.now(timezone.utc).strftime("%d"), "auth": 0, "flag": 0}],
            "riskDistribution": {
                "criticalHighPercent": 0.0,
                "criticalHighCount": 0,
                "moderatePercent": 0.0,
                "moderateCount": 0,
                "authenticPercent": 0.0,
                "authenticCount": 0,
            },
        }

    high_crit = _SESSION_COUNTS["deepfakesDetected"] + _SESSION_COUNTS["suspiciousMessages"]
    mod = _SESSION_COUNTS["moderateCount"]
    auth = _SESSION_COUNTS["authenticMedia"]
    return {
        "totalScans": total,
        "totalScansDelta": f"{total} live session scan(s)",
        "deepfakesDetected": _SESSION_COUNTS["deepfakesDetected"],
        "deepfakesRatio": f"{(_SESSION_COUNTS['deepfakesDetected'] / total) * 100:.1f}% media flagged",
        "suspiciousMessages": _SESSION_COUNTS["suspiciousMessages"],
        "authenticMedia": auth,
        "authenticRatio": f"{(auth / total) * 100:.1f}% low-risk",
        "dailyIngestion": [{"day": datetime.now(timezone.utc).strftime("%d"), "auth": auth, "flag": high_crit}],
        "riskDistribution": {
            "criticalHighPercent": round((high_crit / total) * 100, 1),
            "criticalHighCount": high_crit,
            "moderatePercent": round((mod / total) * 100, 1),
            "moderateCount": mod,
            "authenticPercent": round((auth / total) * 100, 1),
            "authenticCount": auth,
        },
    }


@app.get("/api/v1/history")
def get_history() -> list[dict[str, Any]]:
    return list(_SESSION_HISTORY)


@app.get("/api/v1/reports")
def get_reports() -> list[dict[str, Any]]:
    return list(_SESSION_REPORTS)


# ==============================================================================
# Direct / Raw Model Endpoints & Simple Model_frontend.html Dashboard
# ==============================================================================


class RawTextRequest(BaseModel):
    text: str = Field(..., min_length=1)


class RawUrlRequest(BaseModel):
    url: str = Field(..., min_length=1)
    check_apis: bool = Field(default=True)


@app.get("/model-frontend")
def serve_model_frontend():
    frontend_path = CAPSTONE_ROOT / "Model_frontend.html"
    if not frontend_path.exists():
        raise HTTPException(status_code=404, detail="Model_frontend.html not found.")
    return FileResponse(frontend_path, media_type="text/html")


@app.post("/api/raw/text")
def raw_text_predict(payload: RawTextRequest) -> dict[str, Any]:
    return predict_message(payload.text)


@app.post("/api/raw/url")
def raw_url_predict(payload: RawUrlRequest) -> dict[str, Any]:
    return predict_url(
        payload.url,
        check_apis=payload.check_apis,
        providers=["virustotal", "urlhaus"],
    )


@app.post("/api/raw/image")
async def raw_image_predict(file: UploadFile = File(...)) -> dict[str, Any]:
    raw_bytes = await file.read()
    filename = file.filename or "upload.jpg"
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(raw_bytes) > MAX_IMAGE_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 20 MB upload limit.")

    suffix = Path(filename).suffix.lower() or ".jpg"
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw_bytes)
            tmp_path = Path(tmp.name)
        res = predict_image(tmp_path)
    finally:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)

    if res.get("error"):
        res["error"] = _sanitize_error_message(res["error"])
    return res


@app.post("/api/raw/video")
async def raw_video_predict(file: UploadFile = File(...)) -> dict[str, Any]:
    raw_bytes = await file.read()
    filename = file.filename or "upload.mp4"
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded video file is empty.")
    if len(raw_bytes) > MAX_VIDEO_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Video exceeds 100 MB upload limit.")
    if not _video_module_ready():
        return {
            "video_name": filename,
            "predicted_label": "Unavailable / Coming Soon",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": 0,
            "frame_predictions": [],
            "needs_review": True,
            "error": "PyTorch or trained video weights are not available.",
        }

    from video_deepfake_detection.src.predict_video import predict_video

    suffix = Path(filename).suffix.lower() or ".mp4"
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw_bytes)
            tmp_path = Path(tmp.name)
        res = predict_video(tmp_path)
    finally:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)

    res["checkpoint_note"] = (
        "Evaluated report available."
        if VIDEO_EVAL_REPORT_PATH.exists()
        else "Prototype checkpoint loaded (full test evaluation report not yet finalized)."
    )
    return res
