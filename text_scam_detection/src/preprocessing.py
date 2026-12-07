"""
Phase 3: Data Cleaning, Feature Extraction, Language ID, and Label Standardization.

Processes the raw collected CSVs into:
- datasets/processed/pre_dedup_dataset.csv (all 7,602 records with duplicate flags)
- datasets/unified_text_dataset.csv (deduplicated unified dataset with required schema)
- datasets/processed/supervised_real_corpus.csv (verified real Class 0/1 modeling data)
- datasets/processed/smishing_probe_corpus.csv (real & synthetic indian_raw probe rows)
- datasets/processed/preprocessing_summary.json (missing values, duplicates, class counts)
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
UNIFIED_PATH = PROJECT_ROOT / "datasets" / "unified_text_dataset.csv"

# Only strip actual HTML markup tags, preserving SMS placeholders like <UKP>, <#>, <URL>.
HTML_TAG_RE = re.compile(
    r"</?(?:p|br|div|span|a|b|strong|i|em|u|ul|ol|li|table|tr|td|th|"
    r"html|body|head|meta|title|font|h[1-6]|img|hr|script|style)(?:\s+[^>]*)?>",
    flags=re.IGNORECASE,
)
CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
WHITESPACE_RE = re.compile(r"\s+")

# URL extractor capturing explicit schemes, www.*, and common domain/shortlink patterns.
URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"']+"
    r"|(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|surl\.li|rb\.gy|cutt\.ly|"
    r"is\.gd|short\.link)/[A-Za-z0-9_\-./]+"
    r"|\b[a-z0-9][a-z0-9\-]{1,62}\.(?:com|in|org|net|co\.in|xyz|top|one|info|biz|"
    r"click|link|online|site|club|live|me|io)(?:/[^\s<>\"']*)?",
    flags=re.IGNORECASE,
)

PHONE_RE = re.compile(
    r"(?:\+\d{1,3}[\s\-]?)?(?:\(?\d{3,5}\)?[\s\-])\d{3,5}[\s\-]?\d{3,5}\b"
    r"|\b(?:\+?\d{1,3}[\s\-]?)?\d{7,12}\b"
    r"|\b9X{5,}\b",
    flags=re.IGNORECASE,
)
CURRENCY_RE = re.compile(
    r"(?:₹|£|\$|€|\b(?:rs\.?|inr|usd|gbp|ukp|lakh|lakhs|crore|crores)\b)",
    flags=re.IGNORECASE,
)
OTP_RE = re.compile(
    r"\b(?:otp|0tp|pin|cvv|passcode|verification\s*code|one\s*time\s*password)\b",
    flags=re.IGNORECASE,
)

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
NON_LATIN_ALPHA_RE = re.compile(r"[^\x00-\x7F\u0900-\u097F]")

# High-signal Romanized Hindi / Hinglish vocabulary for deterministic language ID.
HINGLISH_MARKERS = frozenset(
    {
        "aaj", "aap", "aapka", "aapki", "abhi", "acha", "accha", "agar", "apna",
        "apne", "apni", "arre", "aur", "baat", "bada", "bahut", "bata", "batao",
        "bhai", "bhi", "bhool", "bohot", "bol", "bolo", "chahiye", "chal", "chalo",
        "chota", "dekho", "dekhiye", "dena", "dil", "dost", "dunia", "ek", "ghar",
        "hai", "hain", "ham", "hamara", "hamari", "hoga", "hogi", "honge", "hua",
        "hui", "hum", "humara", "humari", "hu", "hoon", "isliye", "itrao", "jaan",
        "jaana", "jab", "jaldi", "janne", "jindagi", "jo", "kab", "kabhi", "kahan",
        "kaise", "kal", "kam", "kar", "kare", "karenge", "karna", "karne", "karo",
        "karta", "karti", "ke", "khaas", "khass", "khata", "khuli", "khush", "ki",
        "kis", "kisi", "kitab", "ko", "koi", "kuch", "kyu", "kyun", "ladka",
        "ladke", "ladki", "lekin", "lie", "liye", "log", "maa", "mat", "mein",
        "meko", "mera", "mere", "meri", "mil", "milega", "milta", "mujhe", "na",
        "nahi", "naya", "naye", "paise", "paisa", "paiye", "par", "pe", "phir",
        "piche", "pyaar", "pyar", "raat", "raha", "rahe", "rahi", "rakho", "razz",
        "rupay", "sab", "sahi", "sake", "samajh", "sapna", "se", "shaam",
        "shukriya", "sirf", "subah", "sun", "suno", "tera", "tere", "teri",
        "tha", "the", "theek", "thi", "thik", "tum", "tumhara", "tumhari", "unka",
        "unke", "unki", "waala", "wala", "wali", "wahi", "woh", "yaar", "yahan",
        "yeh", "zindagi", "zyada",
    }
)

LABEL_NAMES = {
    0: "Legitimate",
    1: "Spam",
    2: "Scam/Fraud",
    3: "Phishing/Smishing",
}


def clean_text(text: Any) -> str:
    """
    Normalize message text while preserving fraud indicators (numbers, currency,
    OTP terms, phone numbers, and URLs).
    """
    if text is None or (isinstance(text, float) and pd.isna(text)):
        return ""
    value = str(text)
    value = html.unescape(value)
    value = unicodedata.normalize("NFKC", value)
    value = HTML_TAG_RE.sub(" ", value)
    value = CONTROL_CHARS_RE.sub(" ", value)
    value = value.replace("\xa0", " ")
    value = WHITESPACE_RE.sub(" ", value).strip().lower()
    return value


def extract_urls(text: str) -> list[str]:
    """Return deduplicated URLs/domain-links extracted from a text message."""
    if not text:
        return []
    matches = URL_RE.findall(html.unescape(text))
    seen: set[str] = set()
    ordered: list[str] = []
    for match in matches:
        cleaned = match.rstrip(".,;:!?)\"]'")
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            ordered.append(cleaned)
    return ordered


def detect_language(text: str) -> str:
    """
    Identify message language deterministically using Unicode script checks and
    Romanized Hindi (Hinglish) lexical markers.
    """
    if not text or not text.strip():
        return "unknown"

    has_devanagari = bool(DEVANAGARI_RE.search(text))
    latin_tokens = re.findall(r"[a-z]+", text.lower())

    if has_devanagari and latin_tokens:
        return "hindi_english"
    if has_devanagari:
        return "hindi_devanagari"

    if not latin_tokens:
        if NON_LATIN_ALPHA_RE.search(text):
            return "other_script"
        return "unknown"

    hinglish_hits = [tok for tok in latin_tokens if tok in HINGLISH_MARKERS]
    unique_hits = len(set(hinglish_hits))
    hit_ratio = len(hinglish_hits) / len(latin_tokens)

    if unique_hits >= 2 or (len(latin_tokens) <= 6 and unique_hits >= 1 and hit_ratio >= 0.25):
        return "hinglish"
    return "english"


def compute_dedup_key(cleaned: str) -> str:
    """Compute SHA-256 hash of normalized text for exact-duplicate removal."""
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()[:16]


def compute_group_id(cleaned: str) -> str:
    """
    Compute a template-aware group signature by masking URLs and multi-digit
    numbers so near-duplicate variants cannot split across train and test sets.
    """
    masked = URL_RE.sub(" <URL> ", cleaned)
    masked = re.sub(r"\b\d{3,}\b", " <NUM> ", masked)
    masked = WHITESPACE_RE.sub(" ", masked).strip()
    return hashlib.sha256(masked.encode("utf-8")).hexdigest()[:16]


def extract_text_features(original_text: str, cleaned: str | None = None) -> dict[str, Any]:
    """Extract URL and structural fraud-indicator metadata for a single message."""
    cleaned_val = cleaned if cleaned is not None else clean_text(original_text)
    urls = extract_urls(original_text)
    alpha_chars = [ch for ch in original_text if ch.isalpha()]
    upper_chars = [ch for ch in alpha_chars if ch.isupper()]
    uppercase_ratio = round(len(upper_chars) / len(alpha_chars), 4) if alpha_chars else 0.0

    return {
        "cleaned_text": cleaned_val,
        "char_length": len(original_text),
        "word_count": len(cleaned_val.split()),
        "extracted_urls": " | ".join(urls),
        "url_count": len(urls),
        "has_url": len(urls) > 0,
        "has_phone": bool(PHONE_RE.search(original_text)),
        "has_currency": bool(CURRENCY_RE.search(original_text)),
        "has_otp_term": bool(OTP_RE.search(original_text)),
        "digit_count": sum(ch.isdigit() for ch in original_text),
        "uppercase_ratio": uppercase_ratio,
        "language": detect_language(cleaned_val),
    }


def standardize_label(row: pd.Series) -> tuple[int, str]:
    """Map verified original labels strictly without inventing unsupported classes."""
    orig_label = str(row["original_label"]).strip().lower()
    orig_cat = str(row.get("original_category", orig_label)).strip().lower()
    source = str(row["source"]).strip().lower()

    if orig_label == "ham":
        return 0, "legitimate"
    if orig_label == "spam":
        if source.startswith("indian_raw"):
            return 1, orig_cat or "promotional"
        return 1, "unclassified_spam"
    if orig_label == "smishing":
        return 3, orig_cat or "smishing"
    raise ValueError(f"Unsupported original_label={orig_label!r} from source={source!r}")


def run_preprocessing() -> dict[str, Any]:
    """Execute full Phase 3 preprocessing and persist unified and modeling CSVs."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    raw_frames = [
        pd.read_csv(RAW_DIR / "uci_sms_spam.csv"),
        pd.read_csv(RAW_DIR / "iiitd_sms_spam.csv"),
        pd.read_csv(RAW_DIR / "indian_raw_curated.csv"),
    ]
    df_raw = pd.concat(raw_frames, ignore_index=True)

    missing_report = {
        col: int(df_raw[col].isna().sum()) for col in df_raw.columns
    }
    empty_text_count = int(
        df_raw["original_text"].fillna("").astype(str).str.strip().eq("").sum()
    )

    df_raw = df_raw.dropna(subset=["original_text"]).copy()
    df_raw["original_text"] = df_raw["original_text"].astype(str)
    df_raw = df_raw[df_raw["original_text"].str.strip().ne("")].reset_index(drop=True)

    features = [extract_text_features(txt) for txt in df_raw["original_text"]]
    df_feat = pd.DataFrame(features)
    df_all = pd.concat([df_raw, df_feat], axis=1)

    labels_and_types = df_all.apply(standardize_label, axis=1)
    df_all["label"] = [item[0] for item in labels_and_types]
    df_all["label_name"] = df_all["label"].map(LABEL_NAMES)
    df_all["scam_type"] = [item[1] for item in labels_and_types]

    df_all["text_hash"] = df_all["cleaned_text"].map(compute_dedup_key)
    df_all["dedup_group_id"] = df_all["cleaned_text"].map(compute_group_id)
    df_all["is_exact_duplicate"] = df_all.duplicated(subset=["original_text"], keep="first")
    df_all["is_normalized_duplicate"] = df_all.duplicated(subset=["text_hash"], keep="first")

    # Save pre-dedup audit dataset for complete EDA reporting on duplicates.
    df_all.to_csv(PROCESSED_DIR / "pre_dedup_dataset.csv", index=False)

    dup_conflicts = int(
        df_all.groupby("text_hash")["label"].nunique().gt(1).sum()
    )

    # Keep first occurrence preferring real records over synthetic if overlap occurred.
    df_sorted = df_all.sort_values(
        by=["is_real", "source_record_id"], ascending=[False, True]
    ).reset_index(drop=True)
    df_dedup = df_sorted.drop_duplicates(subset=["text_hash"], keep="first").copy()
    df_dedup = df_dedup.reset_index(drop=True)
    df_dedup["message_id"] = [f"MSG_{idx + 1:05d}" for idx in range(len(df_dedup))]

    ordered_cols = [
        "message_id",
        "original_text",
        "cleaned_text",
        "label",
        "scam_type",
        "language",
        "source",
        "is_real",
        "label_name",
        "original_label",
        "source_record_id",
        "char_length",
        "word_count",
        "extracted_urls",
        "url_count",
        "has_url",
        "has_phone",
        "has_currency",
        "has_otp_term",
        "digit_count",
        "uppercase_ratio",
        "text_hash",
        "dedup_group_id",
    ]
    df_unified = df_dedup[ordered_cols].copy()
    df_unified.to_csv(UNIFIED_PATH, index=False)

    # Supervised real-world corpus: real messages with verified Class 0 / Class 1 labels.
    df_supervised = df_unified[
        (df_unified["is_real"] == True) & (df_unified["label"].isin([0, 1]))
    ].reset_index(drop=True)
    df_supervised.to_csv(PROCESSED_DIR / "supervised_real_corpus.csv", index=False)

    # Out-of-distribution smishing probe corpus (real + isolated synthetic indian_raw rows).
    df_probe = df_unified[
        df_unified["source"].str.startswith("indian_raw")
    ].reset_index(drop=True)
    df_probe.to_csv(PROCESSED_DIR / "smishing_probe_corpus.csv", index=False)

    dup_by_source = (
        df_all.groupby("source")
        .agg(
            raw_count=("original_text", "count"),
            exact_duplicates=("is_exact_duplicate", "sum"),
            normalized_duplicates=("is_normalized_duplicate", "sum"),
        )
        .reset_index()
        .to_dict(orient="records")
    )

    summary = {
        "raw_total_records": int(len(df_all)),
        "missing_values_raw": missing_report,
        "empty_text_records": empty_text_count,
        "exact_duplicates_removed": int(df_all["is_exact_duplicate"].sum()),
        "normalized_duplicates_removed": int(df_all["is_normalized_duplicate"].sum()),
        "duplicate_label_conflicts": dup_conflicts,
        "unified_total_records": int(len(df_unified)),
        "supervised_real_records": int(len(df_supervised)),
        "supervised_label_counts": {
            int(k): int(v) for k, v in df_supervised["label"].value_counts().to_dict().items()
        },
        "smishing_probe_records": int(len(df_probe)),
        "unique_dedup_groups_in_supervised": int(df_supervised["dedup_group_id"].nunique()),
        "language_counts_unified": {
            str(k): int(v) for k, v in df_unified["language"].value_counts().to_dict().items()
        },
        "source_counts_unified": {
            str(k): int(v) for k, v in df_unified["source"].value_counts().to_dict().items()
        },
        "duplicates_by_source": dup_by_source,
    }
    with open(PROCESSED_DIR / "preprocessing_summary.json", "w", encoding="utf-8") as fp:
        json.dump(summary, fp, indent=2)

    return summary


if __name__ == "__main__":
    summary = run_preprocessing()
    print(json.dumps(summary, indent=2))
