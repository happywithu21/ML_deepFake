"""
Phase 5: Machine Learning Model Training (TF-IDF Baselines).

Implements leakage-free, group-aware stratified train/test splitting,
training-only TF-IDF fitting, 5-fold StratifiedGroupKFold cross-validation
for hyperparameter selection, and calibrated probability estimation for:
1. Multinomial Naive Bayes + TF-IDF
2. Logistic Regression + TF-IDF
3. Linear Support Vector Machine (Calibrated LinearSVC) + TF-IDF
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC


RANDOM_SEED = 42
PROJECT_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
MODELS_DIR = PROJECT_ROOT / "models"
REPORTS_DIR = PROJECT_ROOT / "outputs" / "reports"


def create_stratified_group_split(
    df: pd.DataFrame, n_splits: int = 5, seed: int = RANDOM_SEED
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Create an ~80/20 train/test split using StratifiedGroupKFold so duplicate or
    near-duplicate template messages never appear in both train and test.
    """
    sgkf = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=seed)
    splits = list(sgkf.split(df["cleaned_text"], df["label"], groups=df["dedup_group_id"]))
    train_idx, test_idx = splits[0]
    df_train = df.iloc[train_idx].reset_index(drop=True)
    df_test = df.iloc[test_idx].reset_index(drop=True)

    # Assert zero leakage across text_hash and dedup_group_id.
    overlap_hash = set(df_train["text_hash"]) & set(df_test["text_hash"])
    overlap_group = set(df_train["dedup_group_id"]) & set(df_test["dedup_group_id"])
    if overlap_hash or overlap_group:
        raise AssertionError(
            f"Data leakage detected! hash_overlap={len(overlap_hash)}, group_overlap={len(overlap_group)}"
        )

    return df_train, df_test


def _cross_validate_candidate(
    model_builder,
    texts: pd.Series,
    labels: pd.Series,
    groups: pd.Series,
    vectorizer_params: dict[str, Any],
    n_splits: int = 5,
) -> dict[str, float]:
    """Run group-aware CV where TF-IDF is fit strictly inside each training fold."""
    sgkf = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_SEED)
    fold_metrics: list[dict[str, float]] = []

    for tr_idx, val_idx in sgkf.split(texts, labels, groups=groups):
        vec = TfidfVectorizer(**vectorizer_params)
        X_tr = vec.fit_transform(texts.iloc[tr_idx])
        X_val = vec.transform(texts.iloc[val_idx])
        y_tr = labels.iloc[tr_idx].to_numpy()
        y_val = labels.iloc[val_idx].to_numpy()

        clf = model_builder()
        clf.fit(X_tr, y_tr)
        preds = clf.predict(X_val)

        fold_metrics.append(
            {
                "accuracy": accuracy_score(y_val, preds),
                "precision_macro": precision_score(y_val, preds, average="macro", zero_division=0),
                "recall_macro": recall_score(y_val, preds, average="macro", zero_division=0),
                "f1_macro": f1_score(y_val, preds, average="macro", zero_division=0),
                "f1_weighted": f1_score(y_val, preds, average="weighted", zero_division=0),
                "spam_precision": precision_score(y_val, preds, pos_label=1, zero_division=0),
                "spam_recall": recall_score(y_val, preds, pos_label=1, zero_division=0),
                "spam_f1": f1_score(y_val, preds, pos_label=1, zero_division=0),
            }
        )

    return {
        metric: round(float(np.mean([fm[metric] for fm in fold_metrics])), 4)
        for metric in fold_metrics[0]
    }


def train_all_models() -> dict[str, Any]:
    """Train and save the three TF-IDF baseline models using CV on train split only."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df_sup = pd.read_csv(PROCESSED_DIR / "supervised_real_corpus.csv")
    df_train, df_test = create_stratified_group_split(df_sup, n_splits=5, seed=RANDOM_SEED)

    df_train.to_csv(PROCESSED_DIR / "train_split.csv", index=False)
    df_test.to_csv(PROCESSED_DIR / "test_split.csv", index=False)

    vectorizer_params: dict[str, Any] = {
        "ngram_range": (1, 2),
        "min_df": 2,
        "max_df": 0.95,
        "max_features": 25000,
        "sublinear_tf": True,
        "lowercase": True,
        "token_pattern": r"(?u)\b\w+\b|[₹£$€]",
    }

    texts_tr = df_train["cleaned_text"].astype(str)
    y_tr = df_train["label"].astype(int)
    groups_tr = df_train["dedup_group_id"].astype(str)

    candidate_specs = {
        "Multinomial Naive Bayes": [
            {"alpha": alpha} for alpha in (0.05, 0.1, 0.25, 0.5, 1.0)
        ],
        "Logistic Regression": [
            {"C": c, "class_weight": cw}
            for c in (0.5, 1.0, 2.0, 5.0)
            for cw in (None, "balanced")
        ],
        "Linear SVM (Calibrated)": [
            {"C": c, "class_weight": cw}
            for c in (0.25, 0.5, 1.0, 2.0)
            for cw in (None, "balanced")
        ],
    }

    def build_estimator(name: str, params: dict[str, Any]):
        if name == "Multinomial Naive Bayes":
            return MultinomialNB(alpha=params["alpha"])
        if name == "Logistic Regression":
            return LogisticRegression(
                C=params["C"],
                class_weight=params["class_weight"],
                max_iter=1000,
                random_state=RANDOM_SEED,
            )
        if name == "Linear SVM (Calibrated)":
            base_svc = LinearSVC(
                C=params["C"],
                class_weight=params["class_weight"],
                dual="auto",
                max_iter=3000,
                random_state=RANDOM_SEED,
            )
            return CalibratedClassifierCV(estimator=base_svc, method="sigmoid", cv=5)
        raise ValueError(f"Unknown model name: {name}")

    cv_summary: dict[str, Any] = {}
    best_params_by_model: dict[str, dict[str, Any]] = {}

    for model_name, grid in candidate_specs.items():
        best_score = -1.0
        best_cfg: dict[str, Any] = {}
        best_metrics: dict[str, float] = {}
        all_trials: list[dict[str, Any]] = []

        for cfg in grid:
            metrics = _cross_validate_candidate(
                model_builder=lambda m=model_name, p=cfg: build_estimator(m, p),
                texts=texts_tr,
                labels=y_tr,
                groups=groups_tr,
                vectorizer_params=vectorizer_params,
                n_splits=5,
            )
            all_trials.append({"params": cfg, "cv_metrics": metrics})
            # Optimize for macro F1 with spam_recall tie-breaker.
            composite = (metrics["f1_macro"], metrics["spam_recall"])
            best_composite = (best_metrics.get("f1_macro", -1.0), best_metrics.get("spam_recall", -1.0))
            if composite > best_composite:
                best_score = metrics["f1_macro"]
                best_cfg = cfg
                best_metrics = metrics

        cv_summary[model_name] = {
            "best_params": best_cfg,
            "best_cv_metrics": best_metrics,
            "best_cv_f1_macro": best_score,
            "trials": all_trials,
        }
        best_params_by_model[model_name] = best_cfg

    # Fit final TF-IDF vectorizer and final models ONLY on the full training split.
    vectorizer = TfidfVectorizer(**vectorizer_params)
    X_train = vectorizer.fit_transform(texts_tr)
    y_train_arr = y_tr.to_numpy()
    joblib.dump(vectorizer, MODELS_DIR / "tfidf_vectorizer.pkl")

    model_filenames = {
        "Multinomial Naive Bayes": "multinomial_nb_model.pkl",
        "Logistic Regression": "logistic_regression_model.pkl",
        "Linear SVM (Calibrated)": "linear_svm_calibrated_model.pkl",
    }

    for model_name, filename in model_filenames.items():
        final_model = build_estimator(model_name, best_params_by_model[model_name])
        final_model.fit(X_train, y_train_arr)
        joblib.dump(final_model, MODELS_DIR / filename)

    training_manifest = {
        "random_seed": RANDOM_SEED,
        "train_records": int(len(df_train)),
        "test_records": int(len(df_test)),
        "train_label_counts": {int(k): int(v) for k, v in df_train["label"].value_counts().to_dict().items()},
        "test_label_counts": {int(k): int(v) for k, v in df_test["label"].value_counts().to_dict().items()},
        "tfidf_vocab_size": int(len(vectorizer.vocabulary_)),
        "vectorizer_params": vectorizer_params,
        "cv_results": cv_summary,
        "model_files": model_filenames,
    }
    with open(REPORTS_DIR / "cv_results.json", "w", encoding="utf-8") as fp:
        json.dump(training_manifest, fp, indent=2)

    return training_manifest


if __name__ == "__main__":
    manifest = train_all_models()
    print(f"Train rows: {manifest['train_records']}, Test rows: {manifest['test_records']}")
    print(f"TF-IDF vocab size: {manifest['tfidf_vocab_size']}")
    for name, info in manifest["cv_results"].items():
        print(f"CV Best {name}: params={info['best_params']} -> {info['best_cv_metrics']}")
