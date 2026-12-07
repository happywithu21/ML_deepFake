"""
Video Frame Preprocessing & Leakage-Free Video-ID Splitting.

Provides:
- Image normalization helpers (ImageNet statistics for MobileNetV2/EfficientNet-B0)
- Video-identity-grouped train/val/test splitting (StratifiedGroupKFold on video_id)
  so frames from the same video NEVER appear in both train and validation/test sets.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from PIL import Image
from sklearn.model_selection import StratifiedGroupKFold


RANDOM_SEED = 42
MODULE_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = MODULE_ROOT / "datasets" / "processed"
REPORTS_DIR = MODULE_ROOT / "outputs" / "reports"

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def preprocess_rgb_frame(
    rgb_array: np.ndarray,
    target_size: tuple[int, int] = (224, 224),
) -> np.ndarray:
    """
    Resize an RGB uint8 image to `target_size`, scale to [0, 1], normalize with
    ImageNet mean/std, and transpose to CHW float32 tensor layout.
    """
    img = Image.fromarray(rgb_array)
    if img.size != target_size:
        img = img.resize(target_size, Image.Resampling.BILINEAR)
    arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
    return np.transpose(arr, (2, 0, 1)).astype(np.float32)


def split_frames_by_video_id(
    frames_manifest_path: Path | str | None = None,
    output_dir: Path | str | None = None,
    seed: int = RANDOM_SEED,
) -> dict[str, Any]:
    """
    Split extracted frames into train (~64%), val (~16%), and test (~20%)
    strictly grouped by `video_id` to guarantee zero frame-level leakage.
    """
    manifest = Path(frames_manifest_path) if frames_manifest_path else (PROCESSED_DIR / "extracted_frames_manifest.csv")
    if not manifest.exists():
        raise FileNotFoundError(
            f"Frames manifest not found at {manifest}. Run frame_extraction.py first."
        )

    df = pd.read_csv(manifest)
    if df.empty:
        raise ValueError("Frames manifest is empty; no extracted frames available for splitting.")

    group_col = "source_group_id" if "source_group_id" in df.columns else "video_id"
    unique_videos = df["video_id"].nunique()
    unique_groups = df[group_col].nunique()
    if unique_groups < 5:
        raise ValueError(
            f"Need at least 5 distinct {group_col} groups across classes for 5-fold grouped splitting; found {unique_groups}."
        )

    out_dir = Path(output_dir) if output_dir else PROCESSED_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    # For FaceForensics++, split YouTube pair components (yt_comp_*) with StratifiedGroupKFold
    # and assign the 3 large disjoint actor connected components (act_comp_*) across
    # train/val/test so every split remains ~64/16/20 with both sources & zero leakage.
    is_ffpp_groups = (
        group_col == "source_group_id"
        and df[group_col].astype(str).str.startswith("yt_comp_").any()
        and df[group_col].astype(str).str.startswith("act_comp_").any()
    )

    if is_ffpp_groups:
        yt_df = df[df[group_col].astype(str).str.startswith("yt_comp_")].reset_index(drop=True)
        act_df = df[df[group_col].astype(str).str.startswith("act_comp_")].reset_index(drop=True)

        outer_sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed)
        tv_idx, te_idx = next(outer_sgkf.split(yt_df, yt_df["label"], groups=yt_df[group_col]))
        yt_tv = yt_df.iloc[tv_idx].reset_index(drop=True)
        yt_test = yt_df.iloc[te_idx].reset_index(drop=True)

        inner_sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed)
        tr_idx, va_idx = next(inner_sgkf.split(yt_tv, yt_tv["label"], groups=yt_tv[group_col]))
        yt_train = yt_tv.iloc[tr_idx].reset_index(drop=True)
        yt_val = yt_tv.iloc[va_idx].reset_index(drop=True)

        # Sort actor components by descending size -> largest->train, 2nd->test, 3rd->val (or >=3 components)
        act_sizes = act_df.groupby(group_col)["video_id"].nunique().sort_values(ascending=False).index.tolist()
        train_act_groups = set(act_sizes[:-2]) if len(act_sizes) >= 3 else set(act_sizes[:1])
        test_act_groups = {act_sizes[-2]} if len(act_sizes) >= 3 else (set(act_sizes[1:]) if len(act_sizes) == 2 else set())
        val_act_groups = {act_sizes[-1]} if len(act_sizes) >= 3 else set()

        df_train = pd.concat([yt_train, act_df[act_df[group_col].isin(train_act_groups)]], ignore_index=True)
        df_val = pd.concat([yt_val, act_df[act_df[group_col].isin(val_act_groups)]], ignore_index=True)
        df_test = pd.concat([yt_test, act_df[act_df[group_col].isin(test_act_groups)]], ignore_index=True)
    else:
        # Outer 80/20 split by source_group_id (or video_id)
        outer_sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed)
        trainval_idx, test_idx = next(outer_sgkf.split(df, df["label"], groups=df[group_col]))
        df_trainval = df.iloc[trainval_idx].reset_index(drop=True)
        df_test = df.iloc[test_idx].reset_index(drop=True)

        # Inner 80/20 split of trainval -> ~64% train, ~16% val
        inner_sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed)
        train_idx, val_idx = next(inner_sgkf.split(df_trainval, df_trainval["label"], groups=df_trainval[group_col]))
        df_train = df_trainval.iloc[train_idx].reset_index(drop=True)
        df_val = df_trainval.iloc[val_idx].reset_index(drop=True)

    # Verify zero video_id and source_group_id overlap across all three splits.
    v_tr, v_va, v_te = set(df_train["video_id"]), set(df_val["video_id"]), set(df_test["video_id"])
    g_tr, g_va, g_te = set(df_train[group_col]), set(df_val[group_col]), set(df_test[group_col])
    if (v_tr & v_va) or (v_tr & v_te) or (v_va & v_te) or (g_tr & g_va) or (g_tr & g_te) or (g_va & g_te):
        raise AssertionError("Group or Video-ID leakage detected across train/val/test splits!")

    df_train.to_csv(out_dir / "train_frames.csv", index=False)
    df_val.to_csv(out_dir / "val_frames.csv", index=False)
    df_test.to_csv(out_dir / "test_frames.csv", index=False)

    summary = {
        "group_column": group_col,
        "total_frames": int(len(df)),
        "total_videos": int(unique_videos),
        "total_groups": int(unique_groups),
        "train_frames": int(len(df_train)),
        "train_videos": int(len(v_tr)),
        "train_groups": int(len(g_tr)),
        "val_frames": int(len(df_val)),
        "val_videos": int(len(v_va)),
        "val_groups": int(len(g_va)),
        "test_frames": int(len(df_test)),
        "test_videos": int(len(v_te)),
        "test_groups": int(len(g_te)),
        "face_detection_rate": round(float(df["face_detected"].mean()), 4),
    }
    with open(REPORTS_DIR / "video_preprocessing_summary.json", "w", encoding="utf-8") as fp:
        json.dump(summary, fp, indent=2)

    return summary
