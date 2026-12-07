"""
OpenCV Frame Extraction & Face Detection Module for Video Deepfake Detection.

Samples frames at configurable intervals (never dumping every frame),
detects and crops faces with OpenCV Haar cascades (falling back cleanly to
the full frame while recording face_detected=False), and links every saved
frame image back to its original video_id.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pandas as pd


MODULE_ROOT = Path(__file__).resolve().parents[1]
FRAMES_ROOT = MODULE_ROOT / "datasets" / "processed" / "frames"
MANIFEST_OUT = MODULE_ROOT / "datasets" / "processed" / "extracted_frames_manifest.csv"


@dataclass
class ExtractionConfig:
    """Configurable parameters for frame sampling and face cropping."""

    frame_interval: int = 15
    max_frames_per_video: int = 20
    target_size: tuple[int, int] = (224, 224)
    face_margin: float = 0.20
    crop_faces: bool = True


def _get_face_cascade() -> Any | None:
    """
    Return OpenCV Haar Cascade classifier when available (OpenCV 4.x),
    or None when running an OpenCV 5.x build without legacy CascadeClassifier.
    """
    if not hasattr(cv2, "CascadeClassifier") or not hasattr(cv2, "data"):
        return None
    cascade_path = Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"
    cascade = cv2.CascadeClassifier(str(cascade_path))
    if cascade.empty():
        return None
    return cascade


def detect_and_crop_face(
    bgr_frame: np.ndarray,
    cascade: Any | None,
    margin: float = 0.20,
) -> tuple[np.ndarray, bool]:
    """
    Detect the largest frontal face in `bgr_frame` and return `(crop, True)`.
    Runs Haar detection on a bounded-width grayscale image for speed, then crops
    the original frame. Returns `(bgr_frame, False)` if none detected.
    """
    if cascade is None:
        return bgr_frame, False

    h_img, w_img = bgr_frame.shape[:2]
    max_detect_w = 480
    scale = min(1.0, max_detect_w / float(max(1, w_img)))
    if scale < 1.0:
        small = cv2.resize(bgr_frame, (int(w_img * scale), int(h_img * scale)), interpolation=cv2.INTER_AREA)
    else:
        small = bgr_frame

    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    faces = cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(30, 30),
    )
    if len(faces) == 0:
        return bgr_frame, False

    # Select the largest detected face bounding box and map back to original coords.
    sx, sy, sw, sh = max(faces, key=lambda box: int(box[2]) * int(box[3]))
    inv = 1.0 / scale
    x, y, w, h = int(sx * inv), int(sy * inv), int(sw * inv), int(sh * inv)
    pad_w = int(w * margin)
    pad_h = int(h * margin)

    x1 = max(0, x - pad_w)
    y1 = max(0, y - pad_h)
    x2 = min(w_img, x + w + pad_w)
    y2 = min(h_img, y + h + pad_h)
    return bgr_frame[y1:y2, x1:x2], True


def sample_frames_from_video(
    video_path: Path | str,
    config: ExtractionConfig | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    Read a video with OpenCV and sample frames in memory without storing to disk.
    Returns `(sampled_frames, video_info)` where each item holds `frame_index`,
    `rgb_resized`, and `face_detected`.
    """
    cfg = config or ExtractionConfig()
    vpath = Path(video_path)
    if not vpath.exists() or not vpath.is_file():
        raise FileNotFoundError(f"Video file not found: {vpath}")

    cap = cv2.VideoCapture(str(vpath))
    if not cap.isOpened():
        raise ValueError(f"Unable to open video file (corrupt or unsupported codec): {vpath}")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)

    sampled: list[dict[str, Any]] = []
    frame_idx = 0
    interval = max(1, int(cfg.frame_interval))

    try:
        cascade = _get_face_cascade() if cfg.crop_faces else None
        # If total frame count is known, seek directly to evenly spaced frame indices.
        if total_frames > 0:
            auto_step = max(interval, total_frames // max(1, cfg.max_frames_per_video))
            target_indices = list(range(0, total_frames, auto_step))[: cfg.max_frames_per_video]
            for target_idx in target_indices:
                cap.set(cv2.CAP_PROP_POS_FRAMES, float(target_idx))
                ok, frame = cap.read()
                if not ok:
                    continue
                if cascade is not None:
                    cropped, has_face = detect_and_crop_face(frame, cascade, margin=cfg.face_margin)
                else:
                    cropped, has_face = frame, False

                resized = cv2.resize(cropped, cfg.target_size, interpolation=cv2.INTER_AREA)
                rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)
                sampled.append(
                    {
                        "frame_index": int(target_idx),
                        "rgb_resized": rgb,
                        "face_detected": has_face,
                    }
                )
                frame_idx = int(target_idx) + 1
        else:
            auto_step = interval
            while len(sampled) < cfg.max_frames_per_video:
                if frame_idx % auto_step == 0:
                    ok, frame = cap.read()
                    if not ok:
                        break
                    if cascade is not None:
                        cropped, has_face = detect_and_crop_face(frame, cascade, margin=cfg.face_margin)
                    else:
                        cropped, has_face = frame, False

                    resized = cv2.resize(cropped, cfg.target_size, interpolation=cv2.INTER_AREA)
                    rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)
                    sampled.append(
                        {
                            "frame_index": frame_idx,
                            "rgb_resized": rgb,
                            "face_detected": has_face,
                        }
                    )
                else:
                    if not cap.grab():
                        break
                frame_idx += 1
    finally:
        cap.release()

    info = {
        "video_name": vpath.name,
        "total_frames_reported": total_frames,
        "frames_read": frame_idx,
        "fps": round(fps, 2),
        "frames_sampled": len(sampled),
        "faces_detected_count": sum(1 for item in sampled if item["face_detected"]),
    }
    return sampled, info


def extract_dataset_frames(
    video_manifest_df: pd.DataFrame,
    frames_root: Path | str = FRAMES_ROOT,
    manifest_out: Path | str = MANIFEST_OUT,
    config: ExtractionConfig | None = None,
) -> pd.DataFrame:
    """
    Extract sampled frames from every video in `video_manifest_df` into
    `<frames_root>/<label_name>/<video_id>/frame_XXXX.jpg` and write frame manifest.
    """
    cfg = config or ExtractionConfig()
    out_root = Path(frames_root)
    out_root.mkdir(parents=True, exist_ok=True)

    rows: list[dict[str, Any]] = []
    for _, vrow in video_manifest_df.iterrows():
        video_id = str(vrow["video_id"])
        video_path = Path(str(vrow["video_path"]))
        label = int(vrow["label"])
        label_name = str(vrow["label_name"]).lower()
        source_group_id = str(vrow["source_group_id"]) if "source_group_id" in vrow else video_id
        source_category = str(vrow["source_category"]) if "source_category" in vrow else label_name

        try:
            sampled, _ = sample_frames_from_video(video_path, config=cfg)
        except Exception as exc:
            print(f"[WARN] Skipping unreadable video {video_path}: {exc}")
            continue

        vid_dir = out_root / label_name / video_id
        vid_dir.mkdir(parents=True, exist_ok=True)

        for item in sampled:
            fname = f"frame_{item['frame_index']:05d}.jpg"
            fpath = vid_dir / fname
            bgr = cv2.cvtColor(item["rgb_resized"], cv2.COLOR_RGB2BGR)
            cv2.imwrite(str(fpath), bgr, [cv2.IMWRITE_JPEG_QUALITY, 85])
            rows.append(
                {
                    "frame_path": str(fpath.resolve()),
                    "video_id": video_id,
                    "source_group_id": source_group_id,
                    "source_category": source_category,
                    "video_path": str(video_path),
                    "frame_index": int(item["frame_index"]),
                    "face_detected": bool(item["face_detected"]),
                    "label": label,
                    "label_name": "Fake" if label == 1 else "Real",
                }
            )

    df_frames = pd.DataFrame(rows)
    manifest_file = Path(manifest_out)
    manifest_file.parent.mkdir(parents=True, exist_ok=True)
    df_frames.to_csv(manifest_file, index=False)
    return df_frames
