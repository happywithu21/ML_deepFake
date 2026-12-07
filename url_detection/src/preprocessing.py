"""
URL Dataset Preprocessing & Exploratory Data Analysis (EDA).

Loads the verified UCI PhiUSIIL Phishing URL Dataset, standardizes labels
(0 = Legitimate, 1 = Phishing/Malicious), deduplicates URLs, extracts a
reproducible stratified sample (20,000 URLs) for prototype ML training,
extracts lexical URL features, and generates EDA visualizations.
"""

from __future__ import annotations

import json
import zipfile
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

try:
    from .feature_extraction import FEATURE_COLUMNS, extract_features_dataframe
except ImportError:
    from feature_extraction import FEATURE_COLUMNS, extract_features_dataframe


RANDOM_SEED = 42
SAMPLE_SIZE = 20000
MODULE_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = MODULE_ROOT / "datasets" / "raw"
PROCESSED_DIR = MODULE_ROOT / "datasets" / "processed"
GRAPHS_DIR = MODULE_ROOT / "outputs" / "graphs"
REPORTS_DIR = MODULE_ROOT / "outputs" / "reports"

sns.set_theme(style="whitegrid", context="notebook")


def _save_fig(fig: plt.Figure, filename: str) -> Path:
    path = GRAPHS_DIR / filename
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    return path


def run_url_preprocessing(sample_size: int = SAMPLE_SIZE) -> dict[str, Any]:
    """Load PhiUSIIL raw zip, standardize, deduplicate, sample, extract features, and plot EDA."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    zip_path = RAW_DIR / "phiusiil_phishing_url_dataset.zip"
    if not zip_path.exists():
        raise FileNotFoundError(
            f"Missing raw URL dataset at {zip_path}. Download PhiUSIIL from UCI first."
        )

    with zipfile.ZipFile(zip_path, "r") as zf:
        csv_name = [n for n in zf.namelist() if n.endswith(".csv")][0]
        df_raw = pd.read_csv(zf.open(csv_name), usecols=["URL", "Domain", "label"])

    raw_rows = int(len(df_raw))
    null_urls = int(df_raw["URL"].isna().sum())
    df_raw = df_raw.dropna(subset=["URL"]).copy()
    df_raw["URL"] = df_raw["URL"].astype(str).str.strip()
    df_raw["norm_url"] = df_raw["URL"].str.lower()
    dup_count = int(df_raw.duplicated(subset=["norm_url"]).sum())
    df_dedup = df_raw.drop_duplicates(subset=["norm_url"], keep="first").reset_index(drop=True)

    # PhiUSIIL original label: 1 = Legitimate, 0 = Phishing -> standardize to 0 = Legitimate, 1 = Phishing
    df_dedup["target"] = (df_dedup["label"] == 0).astype(int)
    df_dedup["label_name"] = df_dedup["target"].map({0: "Legitimate", 1: "Phishing/Malicious"})

    # Stratified sample preserving natural class proportions.
    if sample_size < len(df_dedup):
        frac = sample_size / len(df_dedup)
        df_sample = pd.concat(
            [
                g.sample(n=max(1, int(round(len(g) * frac))), random_state=RANDOM_SEED)
                for _, g in df_dedup.groupby("target")
            ],
            ignore_index=True,
        )
    else:
        df_sample = df_dedup.copy()

    feat_df = extract_features_dataframe(df_sample["URL"])
    df_processed = pd.concat(
        [
            df_sample[["URL", "Domain", "label", "target", "label_name"]].rename(
                columns={"URL": "url", "Domain": "raw_domain", "label": "original_phiusiil_label"}
            ),
            feat_df,
        ],
        axis=1,
    )
    df_processed.to_csv(PROCESSED_DIR / "url_sample_dataset.csv", index=False)

    # EDA Plot 1: Class distribution
    cls_counts = df_processed["label_name"].value_counts()
    fig, ax = plt.subplots(figsize=(7, 4.5))
    bars = ax.bar(cls_counts.index, cls_counts.values, color=["#2E86AB", "#C73E1D"], edgecolor="black", linewidth=0.6)
    for bar, val in zip(bars, cls_counts.values):
        pct = val / len(df_processed) * 100
        ax.text(bar.get_x() + bar.get_width() / 2, val + len(df_processed) * 0.015, f"{val:,} ({pct:.1f}%)", ha="center", va="bottom", fontweight="bold")
    ax.set_title("1. Stratified URL Sample Class Distribution (PhiUSIIL)", fontweight="bold")
    ax.set_ylabel("URLs")
    ax.set_ylim(0, max(cls_counts.values) * 1.15)
    _save_fig(fig, "01_url_class_distribution.png")

    # EDA Plot 2: URL length distribution
    fig, ax = plt.subplots(figsize=(8, 4.5))
    for lbl, clr in [("Legitimate", "#2E86AB"), ("Phishing/Malicious", "#C73E1D")]:
        sub = df_processed[df_processed["label_name"] == lbl]["url_length"].clip(upper=160)
        ax.hist(sub, bins=32, alpha=0.55, density=True, label=f"{lbl} (med={sub.median():.0f})", color=clr)
    ax.set_title("2. URL Length Distribution by Class (capped at 160 chars)", fontweight="bold")
    ax.set_xlabel("URL Length (characters)")
    ax.set_ylabel("Density")
    ax.legend()
    _save_fig(fig, "02_url_length_distribution.png")

    # EDA Plot 3: HTTPS and path bias audit in PhiUSIIL
    bias_df = (
        df_processed.assign(has_path=(df_processed["path_length"] > 1).astype(int))
        .groupby("label_name")[["is_https", "has_path", "has_ip_address", "suspicious_tld"]]
        .mean()
        * 100
    )
    fig, ax = plt.subplots(figsize=(9, 4.8))
    bias_df.T.plot(kind="bar", ax=ax, color=["#2E86AB", "#C73E1D"], edgecolor="black", linewidth=0.5)
    ax.set_title("3. Structural Feature Rates & Dataset Bias Audit (PhiUSIIL)", fontweight="bold")
    ax.set_ylabel("Percentage of URLs (%)")
    ax.set_xticklabels(["HTTPS Scheme", "Non-Empty Path", "IP Host", "Suspicious TLD"], rotation=15)
    ax.legend(title="Class")
    _save_fig(fig, "03_url_https_and_path_bias.png")

    # EDA Plot 4: Correlation with target
    corr_series = df_processed[FEATURE_COLUMNS + ["target"]].corr(numeric_only=True)["target"].drop("target").sort_values()
    fig, ax = plt.subplots(figsize=(8, 5.5))
    colors = ["#2E86AB" if v < 0 else "#C73E1D" for v in corr_series.values]
    ax.barh(corr_series.index, corr_series.values, color=colors, edgecolor="black", linewidth=0.4)
    ax.axvline(0, color="black", linewidth=0.8)
    ax.set_title("4. Lexical Feature Correlation with Phishing Target (target=1)", fontweight="bold")
    ax.set_xlabel("Pearson Correlation")
    _save_fig(fig, "04_url_feature_correlations.png")

    summary = {
        "raw_total_records": raw_rows,
        "null_urls": null_urls,
        "duplicates_removed": dup_count,
        "dedup_total_records": int(len(df_dedup)),
        "sample_records": int(len(df_processed)),
        "unique_domains_in_sample": int(df_processed["domain"].nunique()),
        "class_counts_sample": {str(k): int(v) for k, v in cls_counts.to_dict().items()},
        "dataset_bias_percentages": bias_df.round(2).to_dict(),
        "feature_columns": FEATURE_COLUMNS,
    }
    with open(REPORTS_DIR / "url_eda_summary.json", "w", encoding="utf-8") as fp:
        json.dump(summary, fp, indent=2)

    return summary


if __name__ == "__main__":
    res = run_url_preprocessing()
    print(json.dumps(res, indent=2))
