"""
Configurable Video Dataset Loader for Video Deepfake Detection.

Supports:
1. Standard directory layout: <root>/real/*.mp4 and <root>/fake/*.mp4
2. FaceForensics++ layout: <root>/[data/]original_sequences/* and manipulated_sequences/*
   with leakage-free connected-component `source_group_id` assignment.
3. CSV annotation file: columns ['video_path', 'label'] (optional 'video_id', 'source_group_id')
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any

import pandas as pd


MODULE_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_RAW_DIR = MODULE_ROOT / "datasets" / "raw"
PROCESSED_DIR = MODULE_ROOT / "datasets" / "processed"
SUPPORTED_VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".m4v"}


def _normalize_label(raw_label: Any) -> int:
    if isinstance(raw_label, (int, float)) and int(raw_label) in (0, 1):
        return int(raw_label)
    val = str(raw_label).strip().lower()
    if val in {"0", "real", "authentic", "original", "genuine"}:
        return 0
    if val in {"1", "fake", "deepfake", "manipulated", "synthetic"}:
        return 1
    raise ValueError(f"Unsupported video label value: {raw_label!r}")


def _make_video_id(video_path: Path) -> str:
    digest = hashlib.sha256(str(video_path.resolve()).encode("utf-8")).hexdigest()[:10]
    return f"{video_path.stem}_{digest}"


def _build_union_find_groups(pairs: list[tuple[str, str]]) -> dict[str, str]:
    """Return mapping from node ID -> connected-component representative ID."""
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        while parent.get(x, x) != x:
            parent[x] = parent.get(parent[x], parent[x])
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            # Keep lexicographically smallest ID as deterministic root.
            if ra < rb:
                parent[rb] = ra
            else:
                parent[ra] = rb

    for a, b in pairs:
        parent.setdefault(a, a)
        parent.setdefault(b, b)
        union(a, b)

    return {node: find(node) for node in parent}


def _assign_ffpp_source_groups(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Assign connected-component `source_group_id` for FaceForensics++ videos so
    neither target background nor donor identity leaks across train/val/test splits.
    """
    yt_pairs: list[tuple[str, str]] = []
    act_pairs: list[tuple[str, str]] = []

    for rec in records:
        cat = rec["source_category"]
        stem = Path(rec["video_path"]).stem
        if cat in {"Deepfakes", "Face2Face", "FaceShifter", "FaceSwap", "NeuralTextures"} and "_" in stem:
            parts = stem.split("_", 1)
            yt_pairs.append((parts[0], parts[1]))
        elif cat == "DeepFakeDetection" and "__" in stem:
            pair_part = stem.split("__", 1)[0]
            if "_" in pair_part:
                a, b = pair_part.split("_", 1)
                act_pairs.append((a, b))

    yt_map = _build_union_find_groups(yt_pairs)
    act_map = _build_union_find_groups(act_pairs)

    for rec in records:
        cat = rec["source_category"]
        stem = Path(rec["video_path"]).stem
        if cat == "youtube":
            node = stem
            rec["source_group_id"] = f"yt_comp_{yt_map.get(node, node)}"
        elif cat in {"Deepfakes", "Face2Face", "FaceShifter", "FaceSwap", "NeuralTextures"}:
            node = stem.split("_", 1)[0]
            rec["source_group_id"] = f"yt_comp_{yt_map.get(node, node)}"
        elif cat == "actors":
            actor_id = stem.split("__", 1)[0]
            rec["source_group_id"] = f"act_comp_{act_map.get(actor_id, actor_id)}"
        elif cat == "DeepFakeDetection":
            actor_id = stem.split("__", 1)[0].split("_", 1)[0]
            rec["source_group_id"] = f"act_comp_{act_map.get(actor_id, actor_id)}"
        else:
            rec["source_group_id"] = rec["video_id"]

    return records


def _resolve_ffpp_root(root: Path) -> Path | None:
    for candidate in (root, root / "data"):
        if (candidate / "original_sequences").is_dir() and (candidate / "manipulated_sequences").is_dir():
            return candidate
    return None


def _load_ffpp_directory(ffpp_root: Path) -> pd.DataFrame:
    """Load FaceForensics++ original_sequences (Real=0) and manipulated_sequences (Fake=1)."""
    records: list[dict[str, Any]] = []
    seq_specs = [
        (ffpp_root / "original_sequences", 0, "Real"),
        (ffpp_root / "manipulated_sequences", 1, "Fake"),
    ]
    for seq_dir, label, label_name in seq_specs:
        for cat_dir in sorted(p for p in seq_dir.iterdir() if p.is_dir()):
            cat_name = cat_dir.name
            for video_file in sorted(cat_dir.rglob("*")):
                if (
                    video_file.is_file()
                    and video_file.suffix.lower() in SUPPORTED_VIDEO_EXTS
                    and video_file.stat().st_size > 0
                ):
                    records.append(
                        {
                            "video_id": f"{cat_name}_{_make_video_id(video_file)}",
                            "video_path": str(video_file.resolve()),
                            "label": label,
                            "label_name": label_name,
                            "source_category": cat_name,
                            "source_format": "faceforensics_directory",
                        }
                    )

    records = _assign_ffpp_source_groups(records)
    return pd.DataFrame(
        records,
        columns=[
            "video_id",
            "video_path",
            "label",
            "label_name",
            "source_category",
            "source_group_id",
            "source_format",
        ],
    )


def load_from_directory(dataset_dir: Path | str = DEFAULT_RAW_DIR) -> pd.DataFrame:
    """
    Scan <dataset_dir>/real + <dataset_dir>/fake or FaceForensics++
    original_sequences + manipulated_sequences directories.
    """
    root = Path(dataset_dir)
    if not root.exists():
        raise FileNotFoundError(f"Video dataset directory does not exist: {root}")

    ffpp_root = _resolve_ffpp_root(root)
    if ffpp_root is not None:
        return _load_ffpp_directory(ffpp_root)

    records: list[dict[str, Any]] = []
    for subdir in sorted(p for p in root.iterdir() if p.is_dir()):
        name_lower = subdir.name.lower()
        if name_lower in {"real", "original", "authentic"}:
            label = 0
        elif name_lower in {"fake", "deepfake", "manipulated"}:
            label = 1
        else:
            continue

        for video_file in sorted(subdir.rglob("*")):
            if (
                video_file.is_file()
                and video_file.suffix.lower() in SUPPORTED_VIDEO_EXTS
                and video_file.stat().st_size > 0
            ):
                vid_id = _make_video_id(video_file)
                records.append(
                    {
                        "video_id": vid_id,
                        "video_path": str(video_file.resolve()),
                        "label": label,
                        "label_name": "Fake" if label == 1 else "Real",
                        "source_category": subdir.name,
                        "source_group_id": vid_id,
                        "source_format": "directory",
                    }
                )

    return pd.DataFrame(
        records,
        columns=[
            "video_id",
            "video_path",
            "label",
            "label_name",
            "source_category",
            "source_group_id",
            "source_format",
        ],
    )


def load_from_csv(
    csv_path: Path | str,
    base_dir: Path | str | None = None,
    path_col: str = "video_path",
    label_col: str = "label",
    id_col: str = "video_id",
) -> pd.DataFrame:
    """
    Load video dataset manifest from a CSV annotation file.
    Relative video paths are resolved relative to `base_dir` or `csv_path.parent`.
    """
    csv_file = Path(csv_path)
    if not csv_file.exists():
        raise FileNotFoundError(f"Annotation CSV not found: {csv_file}")

    df = pd.read_csv(csv_file)
    if path_col not in df.columns or label_col not in df.columns:
        raise ValueError(
            f"CSV must contain columns '{path_col}' and '{label_col}'. Found: {df.columns.tolist()}"
        )

    anchor = Path(base_dir) if base_dir is not None else csv_file.parent
    records: list[dict[str, Any]] = []
    for _, row in df.iterrows():
        raw_p = Path(str(row[path_col]).strip())
        resolved = raw_p if raw_p.is_absolute() else (anchor / raw_p)
        label = _normalize_label(row[label_col])
        vid_id = (
            str(row[id_col]).strip()
            if id_col in df.columns and pd.notna(row[id_col])
            else _make_video_id(resolved)
        )
        grp_id = (
            str(row["source_group_id"]).strip()
            if "source_group_id" in df.columns and pd.notna(row["source_group_id"])
            else vid_id
        )
        cat = (
            str(row["source_category"]).strip()
            if "source_category" in df.columns and pd.notna(row["source_category"])
            else ("Fake" if label == 1 else "Real")
        )
        records.append(
            {
                "video_id": vid_id,
                "video_path": str(resolved.resolve()),
                "label": label,
                "label_name": "Fake" if label == 1 else "Real",
                "source_category": cat,
                "source_group_id": grp_id,
                "source_format": "csv",
            }
        )
    return pd.DataFrame(
        records,
        columns=[
            "video_id",
            "video_path",
            "label",
            "label_name",
            "source_category",
            "source_group_id",
            "source_format",
        ],
    )


def sample_balanced_manifest(
    df: pd.DataFrame,
    max_fake_per_real: float = 1.0,
    max_real_videos: int | None = None,
    seed: int = 42,
) -> pd.DataFrame:
    """
    Draw a stratified Real/Fake manifest across `source_category` so large
    multi-method datasets stay class-balanced and practical on local disk/CPU.
    """
    real_df = df[df["label"] == 0]
    fake_df = df[df["label"] == 1]
    if real_df.empty or fake_df.empty:
        return df.copy()

    if max_real_videos is not None and len(real_df) > max_real_videos:
        real_df = pd.concat(
            [
                grp.sample(
                    n=min(len(grp), max(1, int(round(max_real_videos * len(grp) / len(real_df))))),
                    random_state=seed,
                )
                for _, grp in real_df.groupby("source_category")
            ],
            ignore_index=True,
        )

    target_fake = int(round(len(real_df) * max_fake_per_real))
    if len(fake_df) <= target_fake:
        return pd.concat([real_df, fake_df], ignore_index=True).reset_index(drop=True)

    # Keep YouTube vs Actor fake ratio proportional to YouTube vs Actor real ratio,
    # distributing YouTube fakes evenly across manipulation methods.
    yt_real_count = int((real_df["source_category"] == "youtube").sum())
    act_real_count = int((real_df["source_category"] == "actors").sum())
    if yt_real_count > 0 and act_real_count > 0 and "DeepFakeDetection" in set(fake_df["source_category"]):
        yt_fake_target = int(round(yt_real_count * max_fake_per_real))
        act_fake_target = min(
            int((fake_df["source_category"] == "DeepFakeDetection").sum()),
            int(round(act_real_count * max_fake_per_real)),
        )
        yt_cats = sorted(c for c in fake_df["source_category"].unique() if c != "DeepFakeDetection")
        per_yt_cat = max(1, yt_fake_target // max(1, len(yt_cats)))

        parts = [real_df]
        for cat in yt_cats:
            sub = fake_df[fake_df["source_category"] == cat]
            n = min(len(sub), per_yt_cat)
            parts.append(sub.sample(n=n, random_state=seed))
        dfd_sub = fake_df[fake_df["source_category"] == "DeepFakeDetection"]
        parts.append(dfd_sub.sample(n=min(len(dfd_sub), act_fake_target), random_state=seed))
        return pd.concat(parts, ignore_index=True).sample(frac=1.0, random_state=seed).reset_index(drop=True)

    sampled_fake = pd.concat(
        [
            grp.sample(
                n=min(len(grp), max(1, int(round(target_fake * len(grp) / len(fake_df))))),
                random_state=seed,
            )
            for _, grp in fake_df.groupby("source_category")
        ],
        ignore_index=True,
    )
    return pd.concat([real_df, sampled_fake], ignore_index=True).reset_index(drop=True)


def build_video_manifest(
    dataset_dir: Path | str = DEFAULT_RAW_DIR,
    csv_path: Path | str | None = None,
    output_csv: Path | str | None = None,
    max_fake_per_real: float | None = None,
    max_real_videos: int | None = None,
    seed: int = 42,
) -> pd.DataFrame:
    """Build and persist a standardized video manifest from CSV or directory layout."""
    if csv_path is not None:
        df = load_from_csv(csv_path, base_dir=dataset_dir)
    else:
        df = load_from_directory(dataset_dir)

    if (max_fake_per_real is not None or max_real_videos is not None) and not df.empty:
        full_out = PROCESSED_DIR / "video_manifest_full.csv"
        full_out.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(full_out, index=False)
        df = sample_balanced_manifest(
            df,
            max_fake_per_real=max_fake_per_real if max_fake_per_real is not None else 1.0,
            max_real_videos=max_real_videos,
            seed=seed,
        )

    out = Path(output_csv) if output_csv is not None else (PROCESSED_DIR / "video_manifest.csv")
    out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out, index=False)
    return df
