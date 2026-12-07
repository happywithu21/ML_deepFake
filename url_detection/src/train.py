"""
Sample URL Machine Learning Model Training & Evaluation.

Trains and compares Logistic Regression, Random Forest, and XGBoost on the
lexical URL feature matrix using a domain-grouped StratifiedGroupKFold split
(zero domain overlap between train and test), saving evaluation reports, plots,
and the winning model artifact.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

try:
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

try:
    from .feature_extraction import FEATURE_COLUMNS
except ImportError:
    from feature_extraction import FEATURE_COLUMNS


RANDOM_SEED = 42
MODULE_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = MODULE_ROOT / "datasets" / "processed"
MODELS_DIR = MODULE_ROOT / "models"
GRAPHS_DIR = MODULE_ROOT / "outputs" / "graphs"
REPORTS_DIR = MODULE_ROOT / "outputs" / "reports"

sns.set_theme(style="whitegrid", context="notebook")


def _save_fig(fig: plt.Figure, filename: str) -> Path:
    path = GRAPHS_DIR / filename
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    return path


def train_and_evaluate_url_models() -> dict[str, Any]:
    """Train Logistic Regression, Random Forest, and XGBoost with domain-grouped splitting."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(PROCESSED_DIR / "url_sample_dataset.csv")
    X = df[FEATURE_COLUMNS].astype(float)
    y = df["target"].astype(int)
    groups = df["domain"].astype(str)

    sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=RANDOM_SEED)
    train_idx, test_idx = next(sgkf.split(X, y, groups=groups))

    df_train = df.iloc[train_idx].reset_index(drop=True)
    df_test = df.iloc[test_idx].reset_index(drop=True)

    overlap_domains = set(df_train["domain"]) & set(df_test["domain"])
    if overlap_domains:
        raise AssertionError(f"Domain leakage detected across train/test: {len(overlap_domains)}")

    df_train.to_csv(PROCESSED_DIR / "url_train_split.csv", index=False)
    df_test.to_csv(PROCESSED_DIR / "url_test_split.csv", index=False)

    X_train = df_train[FEATURE_COLUMNS].astype(float)
    y_train = df_train["target"].to_numpy()
    X_test = df_test[FEATURE_COLUMNS].astype(float)
    y_test = df_test["target"].to_numpy()

    candidates: dict[str, Any] = {
        "Logistic Regression": Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "clf",
                    LogisticRegression(
                        C=1.0,
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=RANDOM_SEED,
                    ),
                ),
            ]
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=250,
            max_depth=16,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=RANDOM_SEED,
            n_jobs=-1,
        ),
    }
    if HAS_XGBOOST:
        neg_count = int((y_train == 0).sum())
        pos_count = max(1, int((y_train == 1).sum()))
        candidates["XGBoost"] = XGBClassifier(
            n_estimators=250,
            max_depth=6,
            learning_rate=0.08,
            subsample=0.9,
            colsample_bytree=0.9,
            scale_pos_weight=neg_count / pos_count,
            eval_metric="logloss",
            random_state=RANDOM_SEED,
            n_jobs=-1,
        )

    comparison_rows: list[dict[str, Any]] = []
    confusion_matrices: dict[str, list[list[int]]] = {}
    reports_txt: list[str] = []
    reports_json: dict[str, Any] = {}
    trained_models: dict[str, Any] = {}

    target_names = ["Legitimate (0)", "Phishing/Malicious (1)"]

    for name, model in candidates.items():
        model.fit(X_train, y_train)
        trained_models[name] = model

        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)[:, 1]

        acc = accuracy_score(y_test, y_pred)
        prec = precision_score(y_test, y_pred, pos_label=1, zero_division=0)
        rec = recall_score(y_test, y_pred, pos_label=1, zero_division=0)
        f1 = f1_score(y_test, y_pred, pos_label=1, zero_division=0)
        f1_macro = f1_score(y_test, y_pred, average="macro", zero_division=0)
        roc_auc = roc_auc_score(y_test, y_prob)

        comparison_rows.append(
            {
                "model": name,
                "accuracy": round(float(acc), 4),
                "precision": round(float(prec), 4),
                "recall": round(float(rec), 4),
                "f1_score": round(float(f1), 4),
                "f1_macro": round(float(f1_macro), 4),
                "roc_auc": round(float(roc_auc), 4),
            }
        )

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        confusion_matrices[name] = cm.tolist()

        rep_txt = classification_report(y_test, y_pred, target_names=target_names, digits=4)
        reports_txt.append(f"=== {name} ===\n{rep_txt}\n")
        reports_json[name] = classification_report(
            y_test, y_pred, target_names=target_names, output_dict=True
        )

    df_comp = pd.DataFrame(comparison_rows).sort_values(
        by=["f1_macro", "recall", "roc_auc"], ascending=[False, False, False]
    ).reset_index(drop=True)
    df_comp.to_csv(REPORTS_DIR / "url_model_comparison.csv", index=False)

    with open(REPORTS_DIR / "url_classification_reports.txt", "w", encoding="utf-8") as fp:
        fp.write("\n".join(reports_txt))

    # Plot 5: Confusion matrices
    n_models = len(candidates)
    fig, axes = plt.subplots(1, n_models, figsize=(5 * n_models, 4.3))
    if n_models == 1:
        axes = [axes]
    for ax, name in zip(axes, candidates.keys()):
        cm = np.array(confusion_matrices[name])
        cm_pct = cm / cm.sum(axis=1, keepdims=True) * 100
        annot = np.array([[f"{cm[i, j]}\n({cm_pct[i, j]:.1f}%)" for j in range(2)] for i in range(2)])
        sns.heatmap(
            cm,
            annot=annot,
            fmt="",
            cmap="Blues",
            cbar=False,
            xticklabels=["Legit (0)", "Phish (1)"],
            yticklabels=["Legit (0)", "Phish (1)"],
            ax=ax,
        )
        row_m = df_comp.loc[df_comp["model"] == name].iloc[0]
        ax.set_title(f"{name}\nF1={row_m['f1_score']:.4f} | Rec={row_m['recall']:.4f}", fontweight="bold")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    fig.suptitle(f"URL Sample Classifier Confusion Matrices (Test n={len(df_test):,})", fontweight="bold", y=1.03)
    _save_fig(fig, "05_url_confusion_matrices.png")

    # Plot 6: Model comparison
    metric_cols = ["accuracy", "precision", "recall", "f1_score", "roc_auc"]
    x = np.arange(len(df_comp))
    width = 0.15
    fig, ax = plt.subplots(figsize=(10, 4.8))
    palette = ["#2E86AB", "#F18F01", "#C73E1D", "#28965A", "#6B2D5C"]
    for idx, (col, clr) in enumerate(zip(metric_cols, palette)):
        bars = ax.bar(x + (idx - 2) * width, df_comp[col], width, label=col.replace("_", " ").title(), color=clr, edgecolor="black", linewidth=0.4)
        for bar in bars:
            val = bar.get_height()
            ax.text(bar.get_x() + bar.get_width() / 2, val + 0.008, f"{val:.3f}", ha="center", va="bottom", fontsize=7.5, rotation=90)
    ax.set_xticks(x)
    ax.set_xticklabels(df_comp["model"], fontweight="bold")
    ax.set_ylim(0.75, 1.07)
    ax.set_ylabel("Score")
    ax.set_title("Sample URL Classifier Comparison (Domain-Grouped Test Split)", fontweight="bold")
    ax.legend(ncol=5, loc="lower center", bbox_to_anchor=(0.5, -0.22))
    _save_fig(fig, "06_url_model_comparison.png")

    winner_name = str(df_comp.iloc[0]["model"])
    winner_model = trained_models[winner_name]

    # Plot 7: Feature importance for winning model
    if hasattr(winner_model, "feature_importances_"):
        importances = winner_model.feature_importances_
    elif hasattr(winner_model, "named_steps"):
        importances = np.abs(winner_model.named_steps["clf"].coef_.ravel())
    else:
        importances = np.zeros(len(FEATURE_COLUMNS))

    imp_series = pd.Series(importances, index=FEATURE_COLUMNS).sort_values()
    fig, ax = plt.subplots(figsize=(8, 5.5))
    ax.barh(imp_series.index, imp_series.values, color="#3D5A80", edgecolor="black", linewidth=0.4)
    ax.set_title(f"Top Lexical Features — {winner_name}", fontweight="bold")
    ax.set_xlabel("Importance / Magnitude")
    _save_fig(fig, "07_url_feature_importance.png")

    joblib.dump(winner_model, MODELS_DIR / "url_classifier.pkl")
    with open(MODELS_DIR / "url_feature_columns.json", "w", encoding="utf-8") as fp:
        json.dump(FEATURE_COLUMNS, fp, indent=2)

    metadata = {
        "selected_model_name": winner_name,
        "is_prototype_sample_model": True,
        "dataset_source": "PhiUSIIL Phishing URL Dataset (UCI, CC BY 4.0) - 20,000 stratified sample",
        "train_records": int(len(df_train)),
        "test_records": int(len(df_test)),
        "unique_train_domains": int(df_train["domain"].nunique()),
        "unique_test_domains": int(df_test["domain"].nunique()),
        "test_metrics": df_comp.iloc[0].to_dict(),
        "top_features": imp_series.sort_values(ascending=False).head(8).round(4).to_dict(),
        "limitations": [
            "PhiUSIIL legitimate URLs are 100% HTTPS bare root domains (0% with URL paths or queries), whereas phishing entries include HTTP and URL paths.",
            "Offline test metrics reflect PhiUSIIL distribution; real-world legitimate URLs with paths or HTTP schemes should be cross-checked with threat-intelligence APIs.",
            "HTTPS alone is never treated as proof of safety.",
        ],
    }
    with open(MODELS_DIR / "url_model_metadata.json", "w", encoding="utf-8") as fp:
        json.dump(metadata, fp, indent=2)

    eval_summary = {
        "selected_model": winner_name,
        "model_comparison": comparison_rows,
        "confusion_matrices": confusion_matrices,
        "classification_reports": reports_json,
        "metadata": metadata,
    }
    with open(REPORTS_DIR / "url_evaluation_summary.json", "w", encoding="utf-8") as fp:
        json.dump(eval_summary, fp, indent=2)

    return eval_summary


if __name__ == "__main__":
    summary = train_and_evaluate_url_models()
    print("Selected Sample URL Model:", summary["selected_model"])
    print(pd.read_csv(REPORTS_DIR / "url_model_comparison.csv").to_string(index=False))
