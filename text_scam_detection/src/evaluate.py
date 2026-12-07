"""
Phase 6: Model Evaluation, Comparison, and Best Model Selection.

Evaluates all trained models on the held-out group-stratified test split,
computes per-class classification reports and confusion matrices, saves
model_comparison.csv and evaluation visualizations, tests out-of-distribution
recall on the separate smishing probe corpus (real vs synthetic reported
separately), and promotes the winning model to models/text_scam_model.pkl.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
MODELS_DIR = PROJECT_ROOT / "models"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"
GRAPHS_DIR = OUTPUTS_DIR / "graphs"
REPORTS_DIR = OUTPUTS_DIR / "reports"

MODEL_FILES = {
    "Multinomial Naive Bayes": "multinomial_nb_model.pkl",
    "Logistic Regression": "logistic_regression_model.pkl",
    "Linear SVM (Calibrated)": "linear_svm_calibrated_model.pkl",
}

sns.set_theme(style="whitegrid", context="notebook")


def _save_fig(fig: plt.Figure, filename: str) -> Path:
    path = GRAPHS_DIR / filename
    fig.tight_layout()
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    return path


def evaluate_all_models() -> dict[str, Any]:
    """Evaluate all trained models on test_split and smishing_probe_corpus."""
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df_test = pd.read_csv(PROCESSED_DIR / "test_split.csv")
    df_probe = pd.read_csv(PROCESSED_DIR / "smishing_probe_corpus.csv")
    vectorizer = joblib.load(MODELS_DIR / "tfidf_vectorizer.pkl")

    with open(REPORTS_DIR / "cv_results.json", "r", encoding="utf-8") as fp:
        cv_manifest = json.load(fp)

    X_test = vectorizer.transform(df_test["cleaned_text"].astype(str))
    y_test = df_test["label"].astype(int).to_numpy()

    X_probe = vectorizer.transform(df_probe["cleaned_text"].astype(str))

    comparison_rows: list[dict[str, Any]] = []
    confusion_matrices: dict[str, list[list[int]]] = {}
    classification_reports_txt: list[str] = []
    classification_reports_json: dict[str, Any] = {}
    probe_results: dict[str, Any] = {}
    roc_data: dict[str, tuple[np.ndarray, np.ndarray, float]] = {}
    pr_data: dict[str, tuple[np.ndarray, np.ndarray, float]] = {}

    target_names = ["Legitimate (0)", "Spam (1)"]

    for model_name, filename in MODEL_FILES.items():
        model = joblib.load(MODELS_DIR / filename)
        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)[:, 1]

        acc = accuracy_score(y_test, y_pred)
        prec_macro = precision_score(y_test, y_pred, average="macro", zero_division=0)
        rec_macro = recall_score(y_test, y_pred, average="macro", zero_division=0)
        f1_macro = f1_score(y_test, y_pred, average="macro", zero_division=0)
        f1_weighted = f1_score(y_test, y_pred, average="weighted", zero_division=0)
        spam_prec = precision_score(y_test, y_pred, pos_label=1, zero_division=0)
        spam_rec = recall_score(y_test, y_pred, pos_label=1, zero_division=0)
        spam_f1 = f1_score(y_test, y_pred, pos_label=1, zero_division=0)
        ham_rec = recall_score(y_test, y_pred, pos_label=0, zero_division=0)
        roc_auc = roc_auc_score(y_test, y_prob)
        pr_auc = average_precision_score(y_test, y_prob)

        cv_metrics = cv_manifest["cv_results"][model_name]["best_cv_metrics"]
        comparison_rows.append(
            {
                "model": model_name,
                "cv_f1_macro": cv_metrics["f1_macro"],
                "cv_spam_recall": cv_metrics["spam_recall"],
                "test_accuracy": round(float(acc), 4),
                "test_precision_macro": round(float(prec_macro), 4),
                "test_recall_macro": round(float(rec_macro), 4),
                "test_f1_macro": round(float(f1_macro), 4),
                "test_f1_weighted": round(float(f1_weighted), 4),
                "test_spam_precision": round(float(spam_prec), 4),
                "test_spam_recall": round(float(spam_rec), 4),
                "test_spam_f1": round(float(spam_f1), 4),
                "test_ham_recall": round(float(ham_rec), 4),
                "test_roc_auc": round(float(roc_auc), 4),
                "test_pr_auc": round(float(pr_auc), 4),
                "best_params": json.dumps(cv_manifest["cv_results"][model_name]["best_params"]),
            }
        )

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        confusion_matrices[model_name] = cm.tolist()

        rep_txt = classification_report(y_test, y_pred, target_names=target_names, digits=4)
        classification_reports_txt.append(f"=== {model_name} ===\n{rep_txt}\n")
        classification_reports_json[model_name] = classification_report(
            y_test, y_pred, target_names=target_names, output_dict=True
        )

        fpr, tpr, _ = roc_curve(y_test, y_prob)
        roc_data[model_name] = (fpr, tpr, float(roc_auc))
        prec_curve, rec_curve, _ = precision_recall_curve(y_test, y_prob)
        pr_data[model_name] = (rec_curve, prec_curve, float(pr_auc))

        # Out-of-distribution smishing probe (real vs synthetic reported strictly separately)
        probe_preds = model.predict(X_probe)
        probe_probs = model.predict_proba(X_probe)[:, 1]
        probe_df_eval = df_probe.copy()
        probe_df_eval["pred_suspicious"] = probe_preds
        probe_df_eval["prob_suspicious"] = np.round(probe_probs, 4)

        real_smish = probe_df_eval[(probe_df_eval["is_real"] == True) & (probe_df_eval["label"] == 3)]
        synth_smish = probe_df_eval[(probe_df_eval["is_real"] == False) & (probe_df_eval["label"] == 3)]
        synth_ham = probe_df_eval[(probe_df_eval["is_real"] == False) & (probe_df_eval["label"] == 0)]

        probe_results[model_name] = {
            "real_smishing_flagged_count": int((real_smish["pred_suspicious"] == 1).sum()),
            "real_smishing_total": int(len(real_smish)),
            "real_smishing_recall": round(float((real_smish["pred_suspicious"] == 1).mean()), 4) if len(real_smish) else 0.0,
            "synthetic_smishing_flagged_count": int((synth_smish["pred_suspicious"] == 1).sum()),
            "synthetic_smishing_total": int(len(synth_smish)),
            "synthetic_smishing_recall": round(float((synth_smish["pred_suspicious"] == 1).mean()), 4) if len(synth_smish) else 0.0,
            "synthetic_ham_correct_count": int((synth_ham["pred_suspicious"] == 0).sum()),
            "synthetic_ham_total": int(len(synth_ham)),
        }

    df_comp = pd.DataFrame(comparison_rows).sort_values(
        by=["test_f1_macro", "test_spam_recall", "test_roc_auc"],
        ascending=[False, False, False],
    ).reset_index(drop=True)
    df_comp.to_csv(OUTPUTS_DIR / "model_comparison.csv", index=False)

    with open(REPORTS_DIR / "classification_reports.txt", "w", encoding="utf-8") as fp:
        fp.write("\n".join(classification_reports_txt))

    # Plot 11: Confusion matrices
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.5))
    for ax, model_name in zip(axes, MODEL_FILES.keys()):
        cm = np.array(confusion_matrices[model_name])
        cm_pct = cm / cm.sum(axis=1, keepdims=True) * 100
        annot = np.array(
            [[f"{cm[i, j]}\n({cm_pct[i, j]:.1f}%)" for j in range(2)] for i in range(2)]
        )
        sns.heatmap(
            cm,
            annot=annot,
            fmt="",
            cmap="Blues",
            cbar=False,
            xticklabels=["Legit (0)", "Spam (1)"],
            yticklabels=["Legit (0)", "Spam (1)"],
            ax=ax,
        )
        row_metric = df_comp.loc[df_comp["model"] == model_name].iloc[0]
        ax.set_title(
            f"{model_name}\nMacro F1={row_metric['test_f1_macro']:.4f} | Spam Rec={row_metric['test_spam_recall']:.4f}",
            fontweight="bold",
            fontsize=10,
        )
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    fig.suptitle("Held-Out Test Set Confusion Matrices (Stratified Group Split)", fontweight="bold", y=1.03)
    _save_fig(fig, "11_confusion_matrices.png")

    # Plot 12: Model comparison chart
    metrics_to_plot = ["test_accuracy", "test_f1_macro", "test_f1_weighted", "test_spam_recall", "test_spam_precision"]
    metric_labels = ["Accuracy", "Macro F1", "Weighted F1", "Spam Recall", "Spam Precision"]
    x = np.arange(len(df_comp))
    width = 0.15
    fig, ax = plt.subplots(figsize=(11, 5.2))
    palette = ["#2E86AB", "#28965A", "#4A6FA5", "#C73E1D", "#F18F01"]
    for idx, (col, lbl, clr) in enumerate(zip(metrics_to_plot, metric_labels, palette)):
        offset = (idx - 2) * width
        bars = ax.bar(x + offset, df_comp[col], width, label=lbl, color=clr, edgecolor="black", linewidth=0.4)
        for bar in bars:
            val = bar.get_height()
            ax.text(bar.get_x() + bar.get_width() / 2, val + 0.008, f"{val:.3f}", ha="center", va="bottom", fontsize=7.5, rotation=90)
    ax.set_xticks(x)
    ax.set_xticklabels(df_comp["model"], fontweight="bold")
    ax.set_ylim(0.75, 1.07)
    ax.set_ylabel("Score")
    ax.set_title(f"Model Comparison on Held-Out Test Split (n={len(df_test):,})", fontweight="bold")
    ax.legend(ncol=5, loc="lower center", bbox_to_anchor=(0.5, -0.22))
    _save_fig(fig, "12_model_comparison.png")

    # Plot 13: ROC and Precision-Recall Curves
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5))
    curve_colors = {"Multinomial Naive Bayes": "#F18F01", "Logistic Regression": "#2E86AB", "Linear SVM (Calibrated)": "#C73E1D"}
    for model_name, (fpr, tpr, auc_val) in roc_data.items():
        ax1.plot(fpr, tpr, label=f"{model_name} (AUC={auc_val:.4f})", color=curve_colors[model_name], linewidth=2)
    ax1.plot([0, 1], [0, 1], "k--", alpha=0.5)
    ax1.set_title("ROC Curve (Test Set)", fontweight="bold")
    ax1.set_xlabel("False Positive Rate")
    ax1.set_ylabel("True Positive Rate")
    ax1.legend(loc="lower right")

    for model_name, (rec_c, prec_c, pr_auc_val) in pr_data.items():
        ax2.plot(rec_c, prec_c, label=f"{model_name} (AP={pr_auc_val:.4f})", color=curve_colors[model_name], linewidth=2)
    ax2.set_title("Precision-Recall Curve (Test Set)", fontweight="bold")
    ax2.set_xlabel("Recall (Spam / Suspicious)")
    ax2.set_ylabel("Precision (Spam / Suspicious)")
    ax2.legend(loc="lower left")
    fig.suptitle("Calibrated Probability Discrimination Curves", fontweight="bold", y=1.02)
    _save_fig(fig, "13_roc_pr_curves.png")

    # Select winning model (highest test macro F1, tie-break by spam recall and ROC AUC).
    winner_row = df_comp.iloc[0]
    winner_name = str(winner_row["model"])
    winner_file = MODEL_FILES[winner_name]
    shutil.copy2(MODELS_DIR / winner_file, MODELS_DIR / "text_scam_model.pkl")

    model_metadata = {
        "selected_model_name": winner_name,
        "source_model_file": winner_file,
        "selection_criteria": "Highest Test Macro F1-score with Spam Recall and ROC-AUC tie-breakers",
        "test_metrics": winner_row.to_dict(),
        "test_records": int(len(df_test)),
        "out_of_distribution_smishing_probe": probe_results[winner_name],
        "dataset_limitations": [
            "Supervised training data contains verified real Class 0 (Legitimate) and Class 1 (Spam) messages from UCI and IIIT-D.",
            "Class 2 (Scam/Fraud) has 0 real records and Class 3 (Phishing/Smishing) has only 3 real records in the local dataset collection.",
            "Modern Indian UPI/KYC/digital-arrest scams are mostly absent from the 2011-2012 UCI/IIIT-D training corpora, creating domain shift.",
            "Prediction module pairs calibrated ML spam probabilities with transparent, rule-based scam-indicator pattern analysis and flags uncertain/out-of-distribution inputs for human review.",
        ],
    }
    with open(MODELS_DIR / "model_metadata.json", "w", encoding="utf-8") as fp:
        json.dump(model_metadata, fp, indent=2)

    evaluation_summary = {
        "selected_model": winner_name,
        "model_comparison": comparison_rows,
        "confusion_matrices": confusion_matrices,
        "classification_reports": classification_reports_json,
        "out_of_distribution_probe": probe_results,
    }
    with open(REPORTS_DIR / "evaluation_summary.json", "w", encoding="utf-8") as fp:
        json.dump(evaluation_summary, fp, indent=2)

    return evaluation_summary


if __name__ == "__main__":
    summary = evaluate_all_models()
    print("Selected Best Model:", summary["selected_model"])
    print("\nModel Comparison:")
    print(pd.read_csv(OUTPUTS_DIR / "model_comparison.csv").to_string(index=False))
    print("\nOOD Smishing Probe Results:")
    print(json.dumps(summary["out_of_distribution_probe"], indent=2))
