"""
Reusable Transfer-Learning Training & Evaluation Pipeline for Video Deepfake Detection.

Supports MobileNetV2 and EfficientNet-B0 (PyTorch + torchvision), runs on CUDA GPU
(with automatic AMP mixed precision) or CPU, uses class-balanced BCEWithLogitsLoss,
evaluates BOTH frame-level and video-level metrics on a group-isolated test set,
and saves weights + evaluation artifacts.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from PIL import Image
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)

try:
    from .preprocessing import IMAGENET_MEAN, IMAGENET_STD, preprocess_rgb_frame
except ImportError:
    from preprocessing import IMAGENET_MEAN, IMAGENET_STD, preprocess_rgb_frame


RANDOM_SEED = 42
MODULE_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = MODULE_ROOT / "datasets" / "processed"
MODELS_DIR = MODULE_ROOT / "models"
GRAPHS_DIR = MODULE_ROOT / "outputs" / "graphs"
REPORTS_DIR = MODULE_ROOT / "outputs" / "reports"


@dataclass
class TrainConfig:
    backbone: str = "mobilenet_v2"  # "mobilenet_v2" or "efficientnet_b0"
    epochs: int = 6
    batch_size: int = 32
    learning_rate: float = 3e-4
    weight_decay: float = 1e-4
    target_size: tuple[int, int] = (224, 224)
    video_threshold: float = 0.50
    freeze_backbone: bool = False
    unfreeze_last_blocks: int | None = 4
    num_workers: int = 2
    use_amp: bool = True


def _require_torch():
    try:
        import torch
        import torch.nn as nn
        from torch.utils.data import DataLoader, Dataset
        from torchvision import models
        return torch, nn, DataLoader, Dataset, models
    except ImportError as exc:
        raise ImportError(
            "PyTorch and torchvision are required to train the video deepfake model. "
            "Install them using video_deepfake_detection/requirements.txt "
            "(e.g., `pip install torch torchvision`)."
        ) from exc


class FrameDataset:
    """Top-level Dataset class (Windows DataLoader worker-safe) for extracted frames."""

    def __init__(
        self,
        df: pd.DataFrame,
        target_size: tuple[int, int] = (224, 224),
        augment: bool = False,
        seed: int = RANDOM_SEED,
    ) -> None:
        self.paths = df["frame_path"].astype(str).tolist()
        self.labels = df["label"].astype(np.float32).tolist()
        self.target_size = target_size
        self.augment = augment
        self.rng = np.random.default_rng(seed)

    def __len__(self) -> int:
        return len(self.paths)

    def __getitem__(self, idx: int):
        import torch

        with Image.open(self.paths[idx]) as pil_img:
            img = pil_img.convert("RGB")
            if img.size != self.target_size:
                img = img.resize(self.target_size, Image.Resampling.BILINEAR)
            arr = np.asarray(img, dtype=np.float32) / 255.0

        if self.augment:
            if self.rng.random() < 0.5:
                arr = np.ascontiguousarray(arr[:, ::-1, :])
            # Mild brightness/contrast jitter (+/-10%) to reduce compression memorization
            alpha = float(self.rng.uniform(0.90, 1.10))
            beta = float(self.rng.uniform(-0.04, 0.04))
            arr = np.clip(arr * alpha + beta, 0.0, 1.0)

        arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
        chw = np.transpose(arr, (2, 0, 1)).astype(np.float32)
        return torch.from_numpy(chw), torch.tensor(self.labels[idx], dtype=torch.float32)


def build_backbone_model(backbone: str, pretrained: bool = True):
    """Instantiate a binary (Real=0 vs Fake=1) transfer-learning CNN."""
    _, nn, _, _, models = _require_torch()
    name = backbone.lower().strip()
    if name == "mobilenet_v2":
        weights = models.MobileNet_V2_Weights.DEFAULT if pretrained else None
        net = models.mobilenet_v2(weights=weights)
        in_features = net.classifier[1].in_features
        net.classifier[1] = nn.Linear(in_features, 1)
        return net
    if name == "efficientnet_b0":
        weights = models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
        net = models.efficientnet_b0(weights=weights)
        in_features = net.classifier[1].in_features
        net.classifier[1] = nn.Linear(in_features, 1)
        return net
    raise ValueError(f"Unsupported backbone '{backbone}'. Choose 'mobilenet_v2' or 'efficientnet_b0'.")


def _compute_classification_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> dict[str, Any]:
    y_pred = (y_prob >= threshold).astype(int)
    metrics: dict[str, Any] = {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist(),
    }
    if len(np.unique(y_true)) == 2:
        metrics["roc_auc"] = round(float(roc_auc_score(y_true, y_prob)), 4)
        metrics["pr_auc"] = round(float(average_precision_score(y_true, y_prob)), 4)
    else:
        metrics["roc_auc"] = None
        metrics["pr_auc"] = None
    return metrics


def _evaluate_and_save_artifacts(
    model: Any,
    test_loader: Any,
    df_test: pd.DataFrame,
    device: Any,
    amp_enabled: bool,
    cfg: TrainConfig,
    best_epoch: int | None,
) -> dict[str, Any]:
    """Run frame-level and video-level evaluation on test data and save report/graphs."""
    import torch

    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    model.eval()
    probs_list: list[float] = []
    labels_list: list[float] = []
    with torch.no_grad():
        for xb, yb in test_loader:
            xb = xb.to(device, non_blocking=device.type == "cuda")
            with torch.amp.autocast("cuda", enabled=amp_enabled):
                logits = model(xb).squeeze(1)
            probs_list.extend(torch.sigmoid(logits).float().cpu().numpy().tolist())
            labels_list.extend(yb.cpu().numpy().tolist())

    y_test_true = np.asarray(labels_list, dtype=int)
    y_test_prob = np.asarray(probs_list, dtype=float)

    frame_metrics = _compute_classification_metrics(y_test_true, y_test_prob, threshold=cfg.video_threshold)

    df_test_eval = df_test.copy()
    df_test_eval["pred_prob"] = y_test_prob
    df_test_eval["pred_frame"] = (y_test_prob >= cfg.video_threshold).astype(int)

    agg_spec: dict[str, Any] = {
        "true_label": ("label", "first"),
        "mean_prob": ("pred_prob", "mean"),
        "majority_vote_ratio": ("pred_frame", "mean"),
    }
    if "source_category" in df_test_eval.columns:
        agg_spec["source_category"] = ("source_category", "first")

    video_agg = df_test_eval.groupby("video_id").agg(**agg_spec).reset_index()
    y_vid_true = video_agg["true_label"].to_numpy(dtype=int)
    video_mean_metrics = _compute_classification_metrics(
        y_vid_true, video_agg["mean_prob"].to_numpy(), threshold=cfg.video_threshold
    )
    video_majority_metrics = _compute_classification_metrics(
        y_vid_true, video_agg["majority_vote_ratio"].to_numpy(), threshold=0.50
    )

    category_breakdown: dict[str, Any] = {}
    if "source_category" in video_agg.columns:
        for cat, grp in video_agg.groupby("source_category"):
            yt = grp["true_label"].to_numpy(dtype=int)
            yp = (grp["mean_prob"].to_numpy() >= cfg.video_threshold).astype(int)
            category_breakdown[str(cat)] = {
                "videos": int(len(grp)),
                "true_label": int(yt[0]),
                "correct": int((yt == yp).sum()),
                "accuracy": round(float((yt == yp).mean()), 4),
            }

    fig, axes = plt.subplots(1, 2, figsize=(10, 4.2))
    for ax, (title, m) in zip(
        axes,
        [("Frame-Level Test CM", frame_metrics), ("Video-Level (Mean Prob) CM", video_mean_metrics)],
    ):
        cm = np.array(m["confusion_matrix"])
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", cbar=False, xticklabels=["Real", "Fake"], yticklabels=["Real", "Fake"], ax=ax)
        ax.set_title(f"{title}\nF1={m['f1_score']:.4f} | Acc={m['accuracy']:.4f}")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    fig.tight_layout()
    fig.savefig(GRAPHS_DIR / "video_confusion_matrices.png", dpi=200, bbox_inches="tight")
    plt.close(fig)

    if len(np.unique(y_vid_true)) == 2:
        fpr, tpr, _ = roc_curve(y_vid_true, video_agg["mean_prob"].to_numpy())
        fig, ax = plt.subplots(figsize=(6, 4.5))
        ax.plot(fpr, tpr, label=f"Video Mean Prob (AUC={video_mean_metrics['roc_auc']:.4f})", linewidth=2)
        ax.plot([0, 1], [0, 1], "k--", alpha=0.5)
        ax.set_title("Video-Level ROC Curve")
        ax.set_xlabel("False Positive Rate")
        ax.set_ylabel("True Positive Rate")
        ax.legend()
        fig.tight_layout()
        fig.savefig(GRAPHS_DIR / "video_roc_curve.png", dpi=200, bbox_inches="tight")
        plt.close(fig)

    eval_report = {
        "backbone": cfg.backbone,
        "best_epoch": best_epoch,
        "test_frames": int(len(df_test_eval)),
        "test_videos": int(len(video_agg)),
        "frame_level_metrics": frame_metrics,
        "video_level_mean_prob_metrics": video_mean_metrics,
        "video_level_majority_vote_metrics": video_majority_metrics,
        "video_category_breakdown": category_breakdown,
        "frame_classification_report": classification_report(
            y_test_true, (y_test_prob >= cfg.video_threshold).astype(int), target_names=["Real (0)", "Fake (1)"], output_dict=True
        ),
        "video_classification_report": classification_report(
            y_vid_true, (video_agg["mean_prob"].to_numpy() >= cfg.video_threshold).astype(int), target_names=["Real (0)", "Fake (1)"], output_dict=True
        ),
    }
    with open(REPORTS_DIR / "video_evaluation_report.json", "w", encoding="utf-8") as fp:
        json.dump(eval_report, fp, indent=2)

    return eval_report


def evaluate_saved_video_model(
    model_path: Path | str | None = None,
    config: TrainConfig | None = None,
) -> dict[str, Any]:
    """Evaluate an existing saved checkpoint on datasets/processed/test_frames.csv."""
    cfg = config or TrainConfig()
    torch, _, DataLoader, _, _ = _require_torch()

    weights_path = Path(model_path) if model_path else (MODELS_DIR / "video_deepfake_model.pt")
    if not weights_path.exists():
        raise FileNotFoundError(f"Saved model weights not found at {weights_path}.")

    test_csv = PROCESSED_DIR / "test_frames.csv"
    if not test_csv.exists():
        raise FileNotFoundError(f"Missing split file {test_csv}.")

    df_test = pd.read_csv(test_csv)
    use_cuda = torch.cuda.is_available()
    device = torch.device("cuda" if use_cuda else "cpu")
    amp_enabled = bool(cfg.use_amp and use_cuda)
    workers = cfg.num_workers if use_cuda else 0

    test_loader = DataLoader(
        FrameDataset(df_test, target_size=cfg.target_size, augment=False),
        batch_size=cfg.batch_size,
        shuffle=False,
        num_workers=workers,
        pin_memory=use_cuda,
        persistent_workers=workers > 0,
    )

    model = build_backbone_model(cfg.backbone, pretrained=False).to(device)
    model.load_state_dict(torch.load(weights_path, map_location=device, weights_only=True))

    eval_report = _evaluate_and_save_artifacts(
        model=model,
        test_loader=test_loader,
        df_test=df_test,
        device=device,
        amp_enabled=amp_enabled,
        cfg=cfg,
        best_epoch=None,
    )

    config_path = MODELS_DIR / "video_model_config.json"
    if not config_path.exists():
        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        with open(config_path, "w", encoding="utf-8") as fp:
            json.dump(
                {
                    "backbone": cfg.backbone,
                    "target_size": list(cfg.target_size),
                    "video_threshold": cfg.video_threshold,
                    "best_epoch": None,
                    "checkpoint_source": str(weights_path.name),
                    "note": "Evaluated from existing saved checkpoint; epoch history unavailable.",
                },
                fp,
                indent=2,
            )

    return eval_report


def train_and_evaluate_video_model(config: TrainConfig | None = None) -> dict[str, Any]:
    """Train transfer-learning deepfake model and evaluate frame-level and video-level."""
    cfg = config or TrainConfig()
    torch, nn, DataLoader, _, _ = _require_torch()

    torch.manual_seed(RANDOM_SEED)
    np.random.seed(RANDOM_SEED)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(RANDOM_SEED)

    train_csv = PROCESSED_DIR / "train_frames.csv"
    val_csv = PROCESSED_DIR / "val_frames.csv"
    test_csv = PROCESSED_DIR / "test_frames.csv"
    for p in (train_csv, val_csv, test_csv):
        if not p.exists():
            raise FileNotFoundError(
                f"Missing split file {p}. Run dataset_loader.py, frame_extraction.py, and preprocessing.py first."
            )

    df_train = pd.read_csv(train_csv)
    df_val = pd.read_csv(val_csv)
    df_test = pd.read_csv(test_csv)

    use_cuda = torch.cuda.is_available()
    device = torch.device("cuda" if use_cuda else "cpu")
    amp_enabled = bool(cfg.use_amp and use_cuda)
    workers = cfg.num_workers if use_cuda else 0

    train_loader = DataLoader(
        FrameDataset(df_train, target_size=cfg.target_size, augment=True, seed=RANDOM_SEED),
        batch_size=cfg.batch_size,
        shuffle=True,
        num_workers=workers,
        pin_memory=use_cuda,
        persistent_workers=workers > 0,
    )
    val_loader = DataLoader(
        FrameDataset(df_val, target_size=cfg.target_size, augment=False),
        batch_size=cfg.batch_size,
        shuffle=False,
        num_workers=workers,
        pin_memory=use_cuda,
        persistent_workers=workers > 0,
    )
    test_loader = DataLoader(
        FrameDataset(df_test, target_size=cfg.target_size, augment=False),
        batch_size=cfg.batch_size,
        shuffle=False,
        num_workers=workers,
        pin_memory=use_cuda,
        persistent_workers=workers > 0,
    )

    model = build_backbone_model(cfg.backbone, pretrained=True).to(device)
    if cfg.freeze_backbone:
        for name, param in model.named_parameters():
            if not name.startswith("classifier"):
                param.requires_grad = False
    elif cfg.unfreeze_last_blocks is not None and hasattr(model, "features"):
        n_feats = len(model.features)
        cutoff = max(0, n_feats - int(cfg.unfreeze_last_blocks))
        for idx, block in enumerate(model.features):
            if idx < cutoff:
                for param in block.parameters():
                    param.requires_grad = False

    num_real = int((df_train["label"] == 0).sum())
    num_fake = max(1, int((df_train["label"] == 1).sum()))
    pos_weight_val = float(num_real) / float(num_fake)
    criterion = nn.BCEWithLogitsLoss(pos_weight=torch.tensor([pos_weight_val], device=device))
    optimizer = torch.optim.AdamW(
        filter(lambda p: p.requires_grad, model.parameters()),
        lr=cfg.learning_rate,
        weight_decay=cfg.weight_decay,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, cfg.epochs))
    scaler = torch.amp.GradScaler("cuda", enabled=amp_enabled)

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    best_val_loss = float("inf")
    best_epoch = 0
    best_weights_path = MODELS_DIR / "video_deepfake_model.pt"

    def _predict_loader(loader):
        model.eval()
        probs_list, labels_list, losses = [], [], []
        with torch.no_grad():
            for xb, yb in loader:
                xb = xb.to(device, non_blocking=use_cuda)
                yb = yb.to(device, non_blocking=use_cuda)
                with torch.amp.autocast("cuda", enabled=amp_enabled):
                    logits = model(xb).squeeze(1)
                    loss = criterion(logits, yb)
                losses.append(float(loss.item()))
                probs_list.extend(torch.sigmoid(logits).float().cpu().numpy().tolist())
                labels_list.extend(yb.cpu().numpy().tolist())
        return np.asarray(labels_list, dtype=int), np.asarray(probs_list, dtype=float), float(np.mean(losses))

    history = []
    for epoch in range(1, cfg.epochs + 1):
        model.train()
        train_losses = []
        for xb, yb in train_loader:
            xb = xb.to(device, non_blocking=use_cuda)
            yb = yb.to(device, non_blocking=use_cuda)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast("cuda", enabled=amp_enabled):
                logits = model(xb).squeeze(1)
                loss = criterion(logits, yb)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            train_losses.append(float(loss.item()))

        scheduler.step()
        y_val_true, y_val_prob, val_loss = _predict_loader(val_loader)
        val_acc = float(accuracy_score(y_val_true, (y_val_prob >= cfg.video_threshold).astype(int)))
        val_auc = float(roc_auc_score(y_val_true, y_val_prob)) if len(np.unique(y_val_true)) == 2 else 0.0
        row_hist = {
            "epoch": epoch,
            "train_loss": round(float(np.mean(train_losses)), 4),
            "val_loss": round(val_loss, 4),
            "val_acc": round(val_acc, 4),
            "val_roc_auc": round(val_auc, 4),
        }
        history.append(row_hist)
        print(f"Epoch {epoch}/{cfg.epochs} -> {row_hist}", flush=True)

        if val_loss < best_val_loss:
            best_val_loss = val_loss
            best_epoch = epoch
            torch.save(model.state_dict(), best_weights_path)

    model.load_state_dict(torch.load(best_weights_path, map_location=device, weights_only=True))

    model_config_out = {
        "backbone": cfg.backbone,
        "target_size": list(cfg.target_size),
        "video_threshold": cfg.video_threshold,
        "best_epoch": best_epoch,
        "best_val_loss": round(float(best_val_loss), 4),
        "pos_weight_used": round(pos_weight_val, 4),
        "device_trained_on": str(device),
        "history": history,
    }
    with open(MODELS_DIR / "video_model_config.json", "w", encoding="utf-8") as fp:
        json.dump(model_config_out, fp, indent=2)

    return _evaluate_and_save_artifacts(
        model=model,
        test_loader=test_loader,
        df_test=df_test,
        device=device,
        amp_enabled=amp_enabled,
        cfg=cfg,
        best_epoch=best_epoch,
    )
