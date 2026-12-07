"""
Phase 2: Dataset Collection and Provenance Preservation Module.

Loads verified local datasets from dataset/text_data_capstone/ into structured
raw CSV snapshots under text_scam_detection/datasets/raw/ while preserving
original labels, source provenance, and real-vs-synthetic flags.
"""

from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path
from typing import Any

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
WORKSPACE_ROOT = PROJECT_ROOT.parent
DEFAULT_SOURCE_DIR = WORKSPACE_ROOT / "dataset" / "text_data_capstone"
RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
MODELS_DIR = PROJECT_ROOT / "models"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"
GRAPHS_DIR = OUTPUTS_DIR / "graphs"
REPORTS_DIR = OUTPUTS_DIR / "reports"
NOTEBOOKS_DIR = PROJECT_ROOT / "notebooks"


def ensure_project_directories() -> None:
    """Create the required project folder hierarchy if missing."""
    for directory in (
        RAW_DIR,
        PROCESSED_DIR,
        MODELS_DIR,
        GRAPHS_DIR,
        REPORTS_DIR,
        NOTEBOOKS_DIR,
    ):
        directory.mkdir(parents=True, exist_ok=True)


def _decode_text_safe(raw_bytes: bytes) -> str:
    """Decode UTF-8 first, falling back to Windows-1252 for legacy SMS dumps."""
    try:
        return raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return raw_bytes.decode("cp1252", errors="replace")


def load_uci_sms_collection(source_dir: Path = DEFAULT_SOURCE_DIR) -> pd.DataFrame:
    """Load all 5,574 records from the UCI SMS Spam Collection zip archive."""
    zip_path = source_dir / "sms+spam+collection.zip"
    if not zip_path.exists():
        raise FileNotFoundError(f"Missing UCI archive: {zip_path}")

    records: list[dict[str, Any]] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        raw_lines = zf.read("SMSSpamCollection").decode("utf-8", errors="replace").splitlines()

    for idx, line in enumerate(raw_lines, start=1):
        if not line.strip():
            continue
        parts = line.split("\t", 1)
        if len(parts) != 2:
            raise ValueError(f"Malformed UCI line {idx}: {line!r}")
        orig_label, text = parts[0].strip().lower(), parts[1]
        records.append(
            {
                "source_record_id": f"uci_{idx:05d}",
                "original_text": text,
                "original_label": orig_label,
                "original_category": orig_label,
                "source": "uci_sms_spam_collection",
                "is_real": True,
            }
        )
    return pd.DataFrame(records)


def load_iiitd_sms_collection(source_dir: Path = DEFAULT_SOURCE_DIR) -> pd.DataFrame:
    """Load all 2,000 SMS text files from the IIIT-D SMS Spam Dataset archive."""
    zip_path = source_dir / "IIIT-D_SMS_Dataset.zip"
    if not zip_path.exists():
        raise FileNotFoundError(f"Missing IIIT-D archive: {zip_path}")

    records: list[dict[str, Any]] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        txt_files = sorted(
            name
            for name in zf.namelist()
            if not name.startswith("__MACOSX") and name.endswith(".txt")
            and ("/Ham SMSes/" in name or "/Spam SMSes/" in name)
        )
        for name in txt_files:
            orig_label = "ham" if "/Ham SMSes/" in name else "spam"
            file_stem = Path(name).stem
            text = _decode_text_safe(zf.read(name)).strip("\r\n")
            records.append(
                {
                    "source_record_id": f"iiitd_{file_stem}",
                    "original_text": text,
                    "original_label": orig_label,
                    "original_category": orig_label,
                    "source": "iiitd_sms_spam_dataset",
                    "is_real": True,
                }
            )
    return pd.DataFrame(records)


def load_indian_raw_curated(source_dir: Path = DEFAULT_SOURCE_DIR) -> pd.DataFrame:
    """Load indian_raw.csv while keeping real and synthetic rows strictly separated."""
    csv_path = source_dir / "indian_raw.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"Missing indian_raw.csv: {csv_path}")

    df = pd.read_csv(csv_path)
    records: list[dict[str, Any]] = []
    for idx, row in df.iterrows():
        is_real = int(row["is_synthetic"]) == 0
        sub_source = str(row["source"]).strip()
        records.append(
            {
                "source_record_id": f"indian_raw_{idx + 1:03d}",
                "original_text": str(row["text"]),
                "original_label": str(row["label"]).strip().lower(),
                "original_category": str(row["category"]).strip().lower(),
                "source": f"indian_raw:{sub_source}",
                "is_real": is_real,
            }
        )
    return pd.DataFrame(records)


def build_dataset_registry() -> dict[str, Any]:
    """Document verified dataset provenance, licenses, and usage decisions."""
    return {
        "verified_datasets": [
            {
                "name": "UCI SMS Spam Collection v.1",
                "source_key": "uci_sms_spam_collection",
                "url": "https://archive.ics.uci.edu/dataset/228/sms+spam+collection",
                "local_file": "dataset/text_data_capstone/sms+spam+collection.zip",
                "record_count": 5574,
                "original_labels": {"ham": 4827, "spam": 747},
                "language": "English",
                "collection_methodology": (
                    "Real-world public SMS corpus compiled by Almeida & Hidalgo (2011) "
                    "from Grumbletext UK user reports, Caroline Tag PhD thesis, NUS SMS Corpus, "
                    "and SMS Spam Corpus v.0.1 Big."
                ),
                "provenance_type": "real_world_collected",
                "license": "CC BY 4.0",
                "included_in_supervised_training": True,
                "notes": (
                    "Baseline binary corpus (ham -> 0, spam -> 1). Contains 403 exact text "
                    "duplicates which are analyzed and deduplicated prior to splitting."
                ),
            },
            {
                "name": "IIIT-Delhi SMS Spam Dataset (SMSAssassin)",
                "source_key": "iiitd_sms_spam_dataset",
                "url": "http://precog.iiitd.edu.in/usable-security.html#smsassassin",
                "portal_url": "https://indianadatalp.iiit.ac.in/",
                "local_file": "dataset/text_data_capstone/IIIT-D_SMS_Dataset.zip",
                "record_count": 2000,
                "original_labels": {"ham": 1000, "spam": 1000},
                "language": "English and Romanized Hindi (Hinglish)",
                "collection_methodology": (
                    "Real-world Indian SMS messages (2011-2012) collected by Precog @ IIIT-Delhi "
                    "via incentivized crowdsourcing and full Nokia PC Suite inbox exports."
                ),
                "provenance_type": "real_world_collected",
                "license": "IIIT-D / India Data Portal Data User Agreement (Academic/Research)",
                "included_in_supervised_training": True,
                "notes": (
                    "Provides genuine Indian promotional/real-estate spam and Hinglish personal ham. "
                    "40 files use Windows-1252 punctuation and are decoded safely."
                ),
            },
            {
                "name": "Indian Raw Curated Examples (indian_raw.csv)",
                "source_key": "indian_raw",
                "url": "Local workspace curated file (news/PIB FactCheck + published/synthetic examples)",
                "local_file": "dataset/text_data_capstone/indian_raw.csv",
                "record_count": 28,
                "original_labels": {"smishing": 22, "ham": 4, "spam": 2},
                "language": "English",
                "collection_methodology": (
                    "Contains 3 real-world Indian smishing alerts (news:tribuneindia, "
                    "news:india.com, pib_factcheck) and 25 synthetic/published placeholder examples."
                ),
                "provenance_type": "mixed_explicitly_flagged (3 real, 25 synthetic)",
                "license": "User-provided workspace collection",
                "included_in_supervised_training": False,
                "notes": (
                    "Synthetic rows (is_real=False, 25 rows) are strictly isolated from real-world "
                    "training and test metrics. The 3 real smishing rows are preserved in "
                    "unified_text_dataset.csv and evaluated only as a separate out-of-distribution "
                    "smishing recall probe."
                ),
            },
        ],
        "quarantined_datasets": [
            {
                "name": "scam_hum_india.csv (anmolshrivastav/scam-ham-india)",
                "url": "https://huggingface.co/datasets/anmolshrivastav/scam-ham-india",
                "local_file": "dataset/text_data_capstone/scam_hum_india.csv",
                "record_count": 2272,
                "original_labels": {"ham": 1377, "spam": 895},
                "license": "Apache-2.0",
                "provenance_type": "mixed_unflagged_real_and_synthetic",
                "included_in_supervised_training": False,
                "quarantine_reason": (
                    "Excluded by verification audit and user confirmation: (1) mixes real and "
                    "augmented synthetic messages without a per-row is_real indicator, "
                    "(2) mislabels legitimate OTPs (Digi Yatri, Airtel, Fi) and official "
                    "CERT-In/UIDAI advisories as 'spam', (3) conflates telecom ads with "
                    "financial scams under a single 'spam' label, and (4) contains 176 mojibake "
                    "rows and 1 null text."
                ),
            }
        ],
        "investigated_external_sources": [
            {
                "name": "Mendeley SMS Phishing Dataset (Mishra & Soni, 2022)",
                "url": "https://data.mendeley.com/datasets/f45bkkt8pr/1",
                "record_count": 5971,
                "original_labels": {"ham": 4844, "spam": 489, "Smishing": 638},
                "license": "CC BY 4.0",
                "status": "Discovered and verified; deferred per Phase 1 scope decision (local datasets only).",
            },
            {
                "name": "GitHub reportsmishing/Smishing-Dataset-IMC25 (Agarwal et al., 2025)",
                "url": "https://github.com/reportsmishing/Smishing-Dataset-IMC25",
                "license": "CC BY 4.0",
                "status": "Discovered and verified; deferred per Phase 1 scope decision (local datasets only).",
            },
            {
                "name": "data.gov.in / NCRB / I4C Cybercrime Statistics",
                "url": "https://data.gov.in/",
                "status": "Statistical aggregates only; excluded as message-text training data.",
            },
        ],
    }


def collect_all_datasets(source_dir: Path = DEFAULT_SOURCE_DIR) -> dict[str, pd.DataFrame]:
    """Extract raw datasets, quarantine noisy files, and write dataset_registry.json."""
    ensure_project_directories()

    df_uci = load_uci_sms_collection(source_dir)
    df_iiitd = load_iiitd_sms_collection(source_dir)
    df_indian = load_indian_raw_curated(source_dir)

    df_uci.to_csv(RAW_DIR / "uci_sms_spam.csv", index=False)
    df_iiitd.to_csv(RAW_DIR / "iiitd_sms_spam.csv", index=False)
    df_indian.to_csv(RAW_DIR / "indian_raw_curated.csv", index=False)

    quarantine_src = source_dir / "scam_hum_india.csv"
    if quarantine_src.exists():
        shutil.copy2(quarantine_src, RAW_DIR / "quarantined_scam_hum_india.csv")

    registry_path = PROJECT_ROOT / "datasets" / "dataset_registry.json"
    with open(registry_path, "w", encoding="utf-8") as fp:
        json.dump(build_dataset_registry(), fp, indent=2)

    return {
        "uci": df_uci,
        "iiitd": df_iiitd,
        "indian_raw": df_indian,
    }


if __name__ == "__main__":
    datasets = collect_all_datasets()
    for name, df in datasets.items():
        print(
            f"{name}: {len(df)} rows | real={int(df['is_real'].sum())} | "
            f"labels={df['original_label'].value_counts().to_dict()}"
        )
