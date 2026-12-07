"""
Phase 4: Exploratory Data Analysis (EDA) and Visualization Generation.

Generates all 10 required EDA plots into outputs/graphs/ and writes
descriptive statistics to outputs/reports/eda_summary.json.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
UNIFIED_PATH = PROJECT_ROOT / "datasets" / "unified_text_dataset.csv"
GRAPHS_DIR = PROJECT_ROOT / "outputs" / "graphs"
REPORTS_DIR = PROJECT_ROOT / "outputs" / "reports"

sns.set_theme(style="whitegrid", context="notebook")
PALETTE = {
    "Legitimate": "#2E86AB",
    "Spam": "#F18F01",
    "Scam/Fraud": "#C73E1D",
    "Phishing/Smishing": "#6B2D5C",
}


def _save_fig(fig: plt.Figure, filename: str) -> Path:
    path = GRAPHS_DIR / filename
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    return path


def _top_tokens(texts: pd.Series, top_n: int = 15) -> list[tuple[str, int]]:
    stopwords = set(ENGLISH_STOP_WORDS) | {"ur", "u", "ok", "lt", "gt", "amp"}
    counter: Counter[str] = Counter()
    for txt in texts.dropna().astype(str):
        tokens = re.findall(r"[a-z]{2,}", txt.lower())
        counter.update(tok for tok in tokens if tok not in stopwords)
    return counter.most_common(top_n)


def generate_eda_outputs() -> dict[str, Any]:
    """Run full Phase 4 EDA and save all 10 figures to outputs/graphs/."""
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df_pre = pd.read_csv(PROCESSED_DIR / "pre_dedup_dataset.csv")
    df_uni = pd.read_csv(UNIFIED_PATH)
    df_sup = pd.read_csv(PROCESSED_DIR / "supervised_real_corpus.csv")
    with open(PROCESSED_DIR / "preprocessing_summary.json", "r", encoding="utf-8") as fp:
        prep_summary = json.load(fp)

    quarantine_path = RAW_DIR / "quarantined_scam_hum_india.csv"
    df_quar = pd.read_csv(quarantine_path) if quarantine_path.exists() else pd.DataFrame()

    saved_plots: list[str] = []

    # 1. Total number of messages collected
    stages = [
        "Raw Verified\nRecords",
        "After Deduplication\n(Unified)",
        "Supervised Real\nCorpus (0/1)",
        "Smishing Probe\n(Real + Synth)",
        "Quarantined\n(scam_hum_india)",
    ]
    counts = [
        len(df_pre),
        len(df_uni),
        len(df_sup),
        int((df_uni["source"].str.startswith("indian_raw")).sum()),
        len(df_quar),
    ]
    colors = ["#4A6FA5", "#2E86AB", "#28965A", "#6B2D5C", "#999999"]
    fig, ax = plt.subplots(figsize=(9, 5))
    bars = ax.bar(stages, counts, color=colors, edgecolor="black", linewidth=0.6)
    for bar, val in zip(bars, counts):
        ax.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height() + max(counts) * 0.015,
            f"{val:,}",
            ha="center",
            va="bottom",
            fontweight="bold",
        )
    ax.set_title("1. Total Number of Messages Across Collection & Filtering Stages", fontweight="bold")
    ax.set_ylabel("Number of Messages")
    ax.set_ylim(0, max(counts) * 1.15)
    saved_plots.append(str(_save_fig(fig, "01_total_messages_collected.png")))

    # 2. Messages collected from each dataset
    source_counts = df_pre["source"].value_counts()
    fig, ax = plt.subplots(figsize=(9, 5))
    y_pos = np.arange(len(source_counts))
    bars = ax.barh(y_pos, source_counts.values, color="#2E86AB", edgecolor="black", linewidth=0.6)
    ax.set_yticks(y_pos)
    ax.set_yticklabels(source_counts.index)
    ax.invert_yaxis()
    for bar, val in zip(bars, source_counts.values):
        ax.text(
            val + max(source_counts.values) * 0.01,
            bar.get_y() + bar.get_height() / 2,
            f"{val:,}",
            va="center",
            fontweight="bold",
        )
    ax.set_title("2. Raw Message Counts Collected per Source", fontweight="bold")
    ax.set_xlabel("Number of Messages")
    ax.set_xlim(0, max(source_counts.values) * 1.15)
    saved_plots.append(str(_save_fig(fig, "02_messages_by_dataset.png")))

    # 3. Legitimate vs Spam vs Scam/Fraud vs Phishing/Smishing distribution (4-class schema)
    class_order = ["Legitimate", "Spam", "Scam/Fraud", "Phishing/Smishing"]
    real_counts = [
        int(((df_uni["label_name"] == cls) & (df_uni["is_real"] == True)).sum())
        for cls in class_order
    ]
    synth_counts = [
        int(((df_uni["label_name"] == cls) & (df_uni["is_real"] == False)).sum())
        for cls in class_order
    ]
    x = np.arange(len(class_order))
    fig, ax = plt.subplots(figsize=(9, 5))
    b1 = ax.bar(x, real_counts, label="Real-World (is_real=True)", color="#2E86AB", edgecolor="black", linewidth=0.6)
    b2 = ax.bar(x, synth_counts, bottom=real_counts, label="Synthetic/Published (is_real=False)", color="#F18F01", edgecolor="black", linewidth=0.6)
    for idx, (r, s) in enumerate(zip(real_counts, synth_counts)):
        total = r + s
        ax.text(idx, total + max(real_counts) * 0.015, f"{total:,}\n(real:{r})", ha="center", va="bottom", fontsize=9, fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels(class_order)
    ax.set_ylabel("Number of Deduplicated Messages")
    ax.set_title("3. Standardized 4-Class Distribution (Real vs Synthetic Provenance)", fontweight="bold")
    ax.set_ylim(0, max(r + s for r, s in zip(real_counts, synth_counts)) * 1.18)
    ax.legend()
    saved_plots.append(str(_save_fig(fig, "03_class_distribution_4class.png")))

    # 4. Class imbalance in supervised real corpus
    sup_counts = df_sup["label_name"].value_counts()
    sup_pct = (sup_counts / len(df_sup) * 100).round(2)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4.5))
    bars = ax1.bar(
        sup_counts.index,
        sup_counts.values,
        color=[PALETTE.get(k, "#555555") for k in sup_counts.index],
        edgecolor="black",
        linewidth=0.6,
    )
    for bar, val, pct in zip(bars, sup_counts.values, sup_pct.values):
        ax1.text(
            bar.get_x() + bar.get_width() / 2,
            val + len(df_sup) * 0.015,
            f"{val:,} ({pct:.1f}%)",
            ha="center",
            va="bottom",
            fontweight="bold",
        )
    ax1.set_title("Supervised Real Corpus Counts", fontweight="bold")
    ax1.set_ylabel("Messages")
    ax1.set_ylim(0, max(sup_counts.values) * 1.18)

    ax2.pie(
        sup_counts.values,
        labels=[f"{k}\n({pct:.1f}%)" for k, pct in zip(sup_counts.index, sup_pct.values)],
        colors=[PALETTE.get(k, "#555555") for k in sup_counts.index],
        startangle=90,
        wedgeprops={"edgecolor": "white", "linewidth": 1.5},
    )
    ax2.set_title("4. Class Imbalance Ratio (~3.37:1 Ham:Spam)", fontweight="bold")
    saved_plots.append(str(_save_fig(fig, "04_supervised_class_imbalance.png")))

    # 5. Message length distribution
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5))
    for cls in ["Legitimate", "Spam", "Phishing/Smishing"]:
        subset = df_uni[df_uni["label_name"] == cls]
        if not subset.empty:
            ax1.hist(
                subset["char_length"].clip(upper=500),
                bins=35,
                alpha=0.55,
                label=f"{cls} (med={subset['char_length'].median():.0f})",
                color=PALETTE.get(cls, "#555555"),
                density=True,
            )
            ax2.hist(
                subset["word_count"].clip(upper=90),
                bins=30,
                alpha=0.55,
                label=f"{cls} (med={subset['word_count'].median():.0f})",
                color=PALETTE.get(cls, "#555555"),
                density=True,
            )
    ax1.set_title("Character Length Density (capped at 500)", fontweight="bold")
    ax1.set_xlabel("Characters")
    ax1.set_ylabel("Density")
    ax1.legend()
    ax2.set_title("Word Count Density (capped at 90)", fontweight="bold")
    ax2.set_xlabel("Words")
    ax2.set_ylabel("Density")
    ax2.legend()
    fig.suptitle("5. Message Length Distribution by Class", fontweight="bold", y=1.02)
    saved_plots.append(str(_save_fig(fig, "05_message_length_distribution.png")))

    # 6. Most frequent words by class
    plot_classes = [c for c in ["Legitimate", "Spam", "Phishing/Smishing"] if (df_uni["label_name"] == c).any()]
    fig, axes = plt.subplots(1, len(plot_classes), figsize=(5 * len(plot_classes), 5.5))
    if len(plot_classes) == 1:
        axes = [axes]
    top_words_summary: dict[str, list[tuple[str, int]]] = {}
    for ax, cls in zip(axes, plot_classes):
        top_pairs = _top_tokens(df_uni.loc[df_uni["label_name"] == cls, "cleaned_text"], top_n=12)
        top_words_summary[cls] = top_pairs
        words = [w for w, _ in top_pairs][::-1]
        freqs = [f for _, f in top_pairs][::-1]
        ax.barh(words, freqs, color=PALETTE.get(cls, "#2E86AB"), edgecolor="black", linewidth=0.5)
        ax.set_title(f"{cls}\n(n={(df_uni['label_name'] == cls).sum():,})", fontweight="bold")
        ax.set_xlabel("Frequency")
    fig.suptitle("6. Most Frequent Non-Stopword Terms by Class", fontweight="bold", y=1.02)
    saved_plots.append(str(_save_fig(fig, "06_top_words_by_class.png")))

    # 7. Scam category distribution
    scam_cat_counts = df_uni["scam_type"].value_counts()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.8))
    bars1 = ax1.barh(scam_cat_counts.index[::-1], scam_cat_counts.values[::-1], color="#3D5A80", edgecolor="black", linewidth=0.5)
    for bar, val in zip(bars1, scam_cat_counts.values[::-1]):
        ax1.text(val + max(scam_cat_counts.values) * 0.01, bar.get_y() + bar.get_height() / 2, f"{val:,}", va="center", fontsize=8)
    ax1.set_title("All Unified Records (scam_type)", fontweight="bold")
    ax1.set_xlabel("Messages")
    ax1.set_xlim(0, max(scam_cat_counts.values) * 1.15)

    probe_cats = df_uni[df_uni["label"] == 3]["scam_type"].value_counts()
    bars2 = ax2.barh(probe_cats.index[::-1], probe_cats.values[::-1], color="#6B2D5C", edgecolor="black", linewidth=0.5)
    for bar, val in zip(bars2, probe_cats.values[::-1]):
        ax2.text(val + 0.1, bar.get_y() + bar.get_height() / 2, f"{val}", va="center", fontsize=9, fontweight="bold")
    ax2.set_title("Smishing Sub-Categories (indian_raw probe)", fontweight="bold")
    ax2.set_xlabel("Messages")
    ax2.set_xlim(0, max(probe_cats.values) * 1.25)
    fig.suptitle("7. Scam Category Distribution (Preserved Original Categories)", fontweight="bold", y=1.02)
    saved_plots.append(str(_save_fig(fig, "07_scam_category_distribution.png")))

    # 8. Language distribution
    lang_counts = df_uni["language"].value_counts()
    fig, ax = plt.subplots(figsize=(8, 4.8))
    bars = ax.bar(lang_counts.index, lang_counts.values, color=["#2E86AB", "#F18F01", "#8D99AE"][: len(lang_counts)], edgecolor="black", linewidth=0.6)
    for bar, val in zip(bars, lang_counts.values):
        pct = val / len(df_uni) * 100
        ax.text(bar.get_x() + bar.get_width() / 2, val + len(df_uni) * 0.015, f"{val:,} ({pct:.1f}%)", ha="center", va="bottom", fontweight="bold")
    ax.set_title("8. Detected Language Distribution (Unified Dataset)", fontweight="bold")
    ax.set_ylabel("Number of Messages")
    ax.set_ylim(0, max(lang_counts.values) * 1.15)
    saved_plots.append(str(_save_fig(fig, "08_language_distribution.png")))

    # 9. Missing values analysis (verified raw vs quarantined file)
    missing_items = {
        "Verified Raw:\noriginal_text": prep_summary["missing_values_raw"].get("original_text", 0),
        "Verified Raw:\noriginal_label": prep_summary["missing_values_raw"].get("original_label", 0),
        "Verified Raw:\nempty strings": prep_summary["empty_text_records"],
        "Quarantined:\nscam_hum_india text": int(df_quar["text"].isna().sum()) if not df_quar.empty else 0,
        "Quarantined:\nmojibake rows": int(df_quar["text"].fillna("").str.contains(r"Ã|Â", regex=True).sum()) if not df_quar.empty else 0,
    }
    fig, ax = plt.subplots(figsize=(9, 4.8))
    keys = list(missing_items.keys())
    vals = list(missing_items.values())
    bar_colors = ["#28965A", "#28965A", "#28965A", "#C73E1D", "#F18F01"]
    bars = ax.bar(keys, vals, color=bar_colors, edgecolor="black", linewidth=0.6)
    for bar, val in zip(bars, vals):
        ax.text(bar.get_x() + bar.get_width() / 2, val + max(vals + [1]) * 0.02, f"{val}", ha="center", va="bottom", fontweight="bold")
    ax.set_title("9. Missing Values & Text Integrity Audit (Verified vs Quarantined)", fontweight="bold")
    ax.set_ylabel("Affected Records")
    ax.set_ylim(0, max(vals + [10]) * 1.18)
    saved_plots.append(str(_save_fig(fig, "09_missing_values_analysis.png")))

    # 10. Duplicate messages analysis
    dup_df = pd.DataFrame(prep_summary["duplicates_by_source"])
    dup_main = dup_df[dup_df["raw_count"] >= 10].copy()
    x = np.arange(len(dup_main))
    width = 0.28
    fig, ax = plt.subplots(figsize=(9, 5))
    b1 = ax.bar(x - width, dup_main["raw_count"], width, label="Raw Messages", color="#4A6FA5", edgecolor="black", linewidth=0.5)
    b2 = ax.bar(x, dup_main["exact_duplicates"], width, label="Exact Duplicates", color="#F18F01", edgecolor="black", linewidth=0.5)
    b3 = ax.bar(x + width, dup_main["normalized_duplicates"], width, label="Normalized Duplicates", color="#C73E1D", edgecolor="black", linewidth=0.5)
    for bars_grp in (b1, b2, b3):
        for bar in bars_grp:
            h = bar.get_height()
            ax.text(bar.get_x() + bar.get_width() / 2, h + 40, f"{int(h):,}", ha="center", va="bottom", fontsize=8, fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels(dup_main["source"])
    ax.set_ylabel("Message Count")
    ax.set_title("10. Duplicate Message Audit by Major Dataset Source", fontweight="bold")
    ax.set_ylim(0, dup_main["raw_count"].max() * 1.15)
    ax.legend()
    saved_plots.append(str(_save_fig(fig, "10_duplicate_messages.png")))

    eda_summary = {
        "saved_plots": saved_plots,
        "unified_rows": int(len(df_uni)),
        "supervised_real_rows": int(len(df_sup)),
        "class_imbalance_ratio_ham_to_spam": round(
            float((df_sup["label"] == 0).sum() / (df_sup["label"] == 1).sum()), 3
        ),
        "length_stats_by_class": {
            f"{col}_{stat}": {
                str(cls): float(val)
                for cls, val in df_uni.groupby("label_name")[col].agg(stat).round(2).items()
            }
            for col in ("char_length", "word_count")
            for stat in ("mean", "median", "max")
        },
        "url_prevalence_by_class": df_uni.groupby("label_name")["has_url"].mean().round(4).to_dict(),
        "phone_prevalence_by_class": df_uni.groupby("label_name")["has_phone"].mean().round(4).to_dict(),
        "currency_prevalence_by_class": df_uni.groupby("label_name")["has_currency"].mean().round(4).to_dict(),
        "top_words_by_class": top_words_summary,
    }
    with open(REPORTS_DIR / "eda_summary.json", "w", encoding="utf-8") as fp:
        json.dump(eda_summary, fp, indent=2)

    return eda_summary


if __name__ == "__main__":
    summary = generate_eda_outputs()
    print(f"Generated {len(summary['saved_plots'])} EDA plots.")
    print("URL prevalence by class:", summary["url_prevalence_by_class"])
    print("Phone prevalence by class:", summary["phone_prevalence_by_class"])
    print("Currency prevalence by class:", summary["currency_prevalence_by_class"])
