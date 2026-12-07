"""
Video Deepfake Prediction Module exposing reusable predict_video(video_path).

Handles:
- Missing or invalid video files
- Frame extraction and OpenCV face detection (including zero-face fallback warnings)
- Frame-level probability prediction and video-level aggregation
- Graceful handling when PyTorch or trained model weights are not yet present
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np

try:
    from .frame_extraction import ExtractionConfig, sample_frames_from_video
    from .preprocessing import preprocess_rgb_frame
    from .train import build_backbone_model
except ImportError:
    from frame_extraction import ExtractionConfig, sample_frames_from_video
    from preprocessing import preprocess_rgb_frame
    from train import build_backbone_model


MODULE_ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = MODULE_ROOT / "models"
DEFAULT_MODEL_PATH = MODELS_DIR / "video_deepfake_model.pt"
DEFAULT_CONFIG_PATH = MODELS_DIR / "video_model_config.json"


def predict_video(
    video_path: Any,
    model_path: Path | str | None = None,
    config_path: Path | str | None = None,
    frame_interval: int = 15,
    max_frames: int = 20,
    aggregation: str = "mean_prob",
    fake_threshold: float = 0.50,
    uncertainty_band: tuple[float, float] = (0.35, 0.65),
) -> dict[str, Any]:
    """
    Analyze a video file and return structured deepfake detection output.
    """
    if video_path is None or not isinstance(video_path, (str, Path)) or not str(video_path).strip():
        return {
            "video_name": "",
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": 0,
            "frame_predictions": [],
            "needs_review": True,
            "error": "Video path must be a non-empty string or Path.",
        }

    vpath = Path(video_path)
    if not vpath.exists() or not vpath.is_file():
        return {
            "video_name": vpath.name,
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": 0,
            "frame_predictions": [],
            "needs_review": True,
            "error": f"Video file not found: {vpath}",
        }

    cfg_file = Path(config_path) if config_path else DEFAULT_CONFIG_PATH
    backbone = "mobilenet_v2"
    target_size = (224, 224)
    if cfg_file.exists():
        try:
            with open(cfg_file, "r", encoding="utf-8") as fp:
                loaded_cfg = json.load(fp)
            backbone = str(loaded_cfg.get("backbone", backbone))
            ts = loaded_cfg.get("target_size", [224, 224])
            target_size = (int(ts[0]), int(ts[1]))
        except Exception:
            pass

    ext_cfg = ExtractionConfig(
        frame_interval=frame_interval,
        max_frames_per_video=max_frames,
        target_size=target_size,
        crop_faces=True,
    )

    try:
        sampled, video_info = sample_frames_from_video(vpath, config=ext_cfg)
    except Exception as exc:
        return {
            "video_name": vpath.name,
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": 0,
            "frame_predictions": [],
            "needs_review": True,
            "error": f"Failed to decode video frames: {exc}",
        }

    if not sampled:
        return {
            "video_name": vpath.name,
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": 0,
            "frame_predictions": [],
            "needs_review": True,
            "error": "No readable frames could be extracted from the video.",
        }

    weights_file = Path(model_path) if model_path else DEFAULT_MODEL_PATH
    try:
        import torch
    except ImportError:
        return {
            "video_name": vpath.name,
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": len(sampled),
            "faces_detected_in_frames": video_info["faces_detected_count"],
            "frame_predictions": [],
            "needs_review": True,
            "error": (
                "PyTorch is not installed in this environment. Install dependencies from "
                "video_deepfake_detection/requirements.txt and train a model before running neural inference."
            ),
        }

    if not weights_file.exists():
        return {
            "video_name": vpath.name,
            "predicted_label": "Unknown/Needs Review",
            "confidence": 0.0,
            "risk_level": "Unknown",
            "frames_analyzed": len(sampled),
            "faces_detected_in_frames": video_info["faces_detected_count"],
            "frame_predictions": [],
            "needs_review": True,
            "error": (
                f"Trained model weights not found at {weights_file}. "
                "Place your video dataset and run src/train.py first."
            ),
        }

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = build_backbone_model(backbone=backbone, pretrained=False).to(device)
    model.load_state_dict(torch.load(weights_file, map_location=device))
    model.eval()

    batch_tensors = np.stack(
        [preprocess_rgb_frame(item["rgb_resized"], target_size=target_size) for item in sampled],
        axis=0,
    )
    with torch.no_grad():
        logits = model(torch.from_numpy(batch_tensors).to(device)).squeeze(1)
        probs = torch.sigmoid(logits).cpu().numpy().tolist()

    frame_predictions = [
        {
            "frame_index": int(item["frame_index"]),
            "face_detected": bool(item["face_detected"]),
            "fake_probability": round(float(p), 4),
            "predicted_frame_label": "Fake" if p >= fake_threshold else "Real",
        }
        for item, p in zip(sampled, probs)
    ]

    mean_fake_prob = float(np.mean(probs))
    majority_fake_ratio = float(np.mean([1.0 if p >= fake_threshold else 0.0 for p in probs]))
    score = majority_fake_ratio if aggregation == "majority_vote" else mean_fake_prob

    faces_count = int(video_info["faces_detected_count"])
    no_faces = faces_count == 0
    uncertain = uncertainty_band[0] <= mean_fake_prob <= uncertainty_band[1]
    needs_review = bool(no_faces or uncertain)

    if no_faces:
        predicted_label = "Unknown/Needs Review"
        risk_level = "Medium" if mean_fake_prob >= fake_threshold else "Unknown"
        confidence = round(max(mean_fake_prob, 1.0 - mean_fake_prob), 4)
    elif uncertain:
        predicted_label = "Unknown/Needs Review"
        risk_level = "Medium"
        confidence = round(max(mean_fake_prob, 1.0 - mean_fake_prob), 4)
    elif score >= fake_threshold:
        predicted_label = "Fake"
        confidence = round(mean_fake_prob, 4)
        risk_level = "High" if mean_fake_prob >= 0.80 else "Medium"
    else:
        predicted_label = "Real"
        confidence = round(1.0 - mean_fake_prob, 4)
        risk_level = "Low"

    return {
        "video_name": vpath.name,
        "predicted_label": predicted_label,
        "confidence": confidence,
        "risk_level": risk_level,
        "frames_analyzed": len(frame_predictions),
        "faces_detected_in_frames": faces_count,
        "aggregation_method": aggregation,
        "mean_fake_probability": round(mean_fake_prob, 4),
        "majority_fake_ratio": round(majority_fake_ratio, 4),
        "frame_predictions": frame_predictions,
        "needs_review": needs_review,
        "safety_disclaimer": (
            "Frame-level deepfake detection provides probabilistic evidence only and does not "
            "constitute definitive proof of video authenticity."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(predict_video("non_existent_sample.mp4"), indent=2))
