# AI-Based Multimodal Deepfake & Cyber Scam Detection System
## Phase 1: Text Scam Detection Module

A reproducible, leakage-free machine learning pipeline for analyzing text messages (SMS, chat, and alerts) to detect spam, phishing/smishing indicators, and fraudulent communication while preserving strict dataset provenance and honest evaluation boundaries.

> **Scope Note:** This deliverable implements **only Phase 1 (Text Scam Detection Module)**. URL, image, video, audio, and multimodal fusion components are intentionally excluded from this phase, while exposing a clean, independent `predict_message(text)` interface ready for future FastAPI integration.

---

## 1. Verified Dataset Sources & Provenance

| Dataset | Source / Link | Raw Records | Original Labels | Language | Provenance & License | Usage in Pipeline |
|---|---|---:|---|---|---|---|
| **UCI SMS Spam Collection v.1** | [UCI Archive](https://archive.ics.uci.edu/dataset/228/sms+spam+collection) | 5,574 | `ham` (4,827), `spam` (747) | English | Real-world collected (Almeida & Hidalgo, 2011) · **CC BY 4.0** | **Included** in supervised training/test (`0=Legitimate`, `1=Spam`) |
| **IIIT-Delhi SMS Spam Dataset** | [IIIT-D Precog](http://precog.iiitd.edu.in/usable-security.html#smsassassin) / [IIIT Portal](https://indianadatalp.iiit.ac.in/) | 2,000 | `ham` (1,000), `spam` (1,000) | English & Hinglish | Real-world Indian crowdsourced & inbox exports · **IIIT-D DUA (Academic)** | **Included** in supervised training/test (`0=Legitimate`, `1=Spam`) |
| **Indian Raw Curated (`indian_raw.csv`)** | Local curated news/PIB FactCheck + published examples | 28 | `smishing` (22), `ham` (4), `spam` (2) | English | 3 real (`is_real=True`) + 25 synthetic (`is_real=False`) | **Isolated** as out-of-distribution smishing probe (excluded from training) |
| **`scam_hum_india.csv`** | [Hugging Face](https://huggingface.co/datasets/anmolshrivastav/scam-ham-india) | 2,272 | `ham` (1,377), `spam` (895) | English & Hinglish | Mixed real + synthetic without row flags · Apache-2.0 | **Quarantined & excluded** (mislabeled legitimate OTPs & CERT-In alerts as `spam`, 176 mojibake rows, 1 null) |

### Investigated External Sources (Documented for Future Multi-Class Expansion)
- **Mendeley SMS Phishing Dataset** (`10.17632/f45bkkt8pr.1`, CC BY 4.0): 5,971 records (`ham`: 4,844, `spam`: 489, `Smishing`: 638).
- **GitHub `reportsmishing/Smishing-Dataset-IMC25`** (CC BY 4.0): Real user-reported smishing messages with scam types and languages.
- **`data.gov.in` (NCRB / I4C Cybercrime Statistics)**: Statistical complaint/loss aggregates only (not message-text records).

---

## 2. Unified Dataset & Preprocessing Summary

- **Raw verified records loaded:** `7,602` (`0` missing text/label values, `0` empty strings)
- **Duplicates removed:** `405` exact text duplicates (`445` normalized duplicates, `0` label conflicts)
- **Unified deduplicated dataset (`datasets/unified_text_dataset.csv`):** `7,157` records
  - **English:** `6,846` | **Hinglish:** `308` | **Unknown (symbols/digits):** `3`
- **Supervised real-world corpus (`datasets/processed/supervised_real_corpus.csv`):** `7,129` records
  - `0 = Legitimate`: `5,499` (`77.14%`)
  - `1 = Spam`: `1,630` (`22.86%`)
  - `7,094` unique template-aware `dedup_group_id` clusters
- **Text normalization preserves fraud cues:** HTML entities are unescaped (`&amp;` → `&`), only real HTML tags are stripped (preserving `<#>`, `<UKP>`, `<URL>`), and numbers, currency symbols (`Rs`, `₹`, `£`, `$`), OTP terms, phone numbers, and URLs are retained.

---

## 3. Experimental Setup & Leakage Prevention

- **Split Strategy:** 5-fold `StratifiedGroupKFold` (`random_state=42`) grouped by `dedup_group_id` (URL- and digit-masked text hash), assigning Fold 0 as the held-out test set (`n=1,421`) and Folds 1–4 as the training split (`n=5,708`).
- **Leakage Checks:** Verified `0` overlapping `text_hash` and `0` overlapping `dedup_group_id` values between `train_split.csv` and `test_split.csv`.
- **Vectorizer & Tuning Discipline:** `TfidfVectorizer` (`ngram_range=(1, 2)`, `min_df=2`, `max_df=0.95`, `max_features=25000`, `sublinear_tf=True`) and all hyperparameter grids were fit and cross-validated strictly inside `train_split.csv`. No oversampling was applied before splitting.
- **Probability Calibration:** `LinearSVC` is wrapped in `CalibratedClassifierCV(method="sigmoid", cv=5)` rather than interpreting raw decision margins as probabilities.

---

## 4. Model Evaluation Results (Held-Out Test Set, `n = 1,421`)

| Model | Best CV Params | CV Macro F1 | Test Accuracy | Test Macro F1 | Test Weighted F1 | Test Spam Precision | Test Spam Recall | Test Spam F1 | Test ROC-AUC |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Linear SVM (Calibrated)** | `C=0.5, class_weight="balanced"` | **0.9693** | **0.9838** | **0.9772** | **0.9839** | 0.9548 | **0.9754** | **0.9650** | **0.9965** |
| **Logistic Regression** | `C=5.0, class_weight="balanced"` | 0.9675 | 0.9824 | 0.9753 | 0.9825 | 0.9518 | 0.9723 | 0.9619 | 0.9965 |
| **Multinomial Naive Bayes** | `alpha=0.05` | 0.9668 | 0.9803 | 0.9715 | 0.9801 | **0.9837** | 0.9292 | 0.9557 | 0.9959 |

### Selected Best Model
**`Linear SVM (Calibrated)`** (`models/text_scam_model.pkl`) achieved the highest held-out **Macro F1-score (`0.9772`)**, highest **Spam Recall (`0.9754`)**, and highest **CV Macro F1-score (`0.9693`)**, while providing calibrated probability estimates via Platt scaling.

### Out-of-Distribution Smishing Probe (`indian_raw.csv`, reported separately)
- **Real smishing alerts (`n=3`, Tribune India / PIB FactCheck / India.com):** `3/3 (100%)` flagged by all three models.
- **Synthetic smishing examples (`n=19`):** `17/19 (89.47%)` flagged by Linear SVM and Logistic Regression (`16/19` by Multinomial NB).
- **Synthetic modern Indian transactional ham (`n=4`):** `1/4` classified correctly by Linear SVM and Logistic Regression (`0/4` by Multinomial NB).

---

## 5. Limitations & Honest Risk Mitigation

1. **Binary Supervised Label Scope:** Verified local real-world datasets (`UCI` and `IIIT-D`) only provide `ham` and `spam` ground-truth labels. Class `2 (Scam/Fraud)` has `0` real records and Class `3 (Phishing/Smishing)` has only `3` real records locally, so supervised training is restricted to Class `0` vs Class `1` without inventing unsupported multi-class labels.
2. **Historical Domain Shift (2011–2012 vs Modern India):** Because 2011–2012 ham SMS consisted mainly of personal chats, modern legitimate transactional SMS containing `Rs`, `OTP`, or bank names can trigger false positives in the ML classifier alone.
3. **Mitigation in `src/predict.py`:** `predict_message(text)` combines calibrated ML probabilities and authentic TF-IDF token attributions with a configurable `RiskConfig` and transparent scam/transactional-indicator checks, flagging uncertain, short, OOD, or conflicting cases as `"Unknown/Needs Review"` (`needs_review: true`).

---

## 6. Project Structure

```text
text_scam_detection/
├── datasets/
│   ├── raw/                        # Raw extracted CSVs & quarantined scam_hum_india.csv
│   ├── processed/                  # Pre-dedup audit, splits, OOD probe, summary JSON
│   ├── dataset_registry.json       # Provenance, URLs, licenses, methodology
│   └── unified_text_dataset.csv    # Standardized deduplicated dataset (7,157 rows)
├── notebooks/
│   ├── 01_dataset_collection.ipynb
│   ├── 02_data_preprocessing.ipynb
│   ├── 03_exploratory_data_analysis.ipynb
│   ├── 04_model_training.ipynb
│   └── 05_model_evaluation.ipynb
├── models/
│   ├── text_scam_model.pkl         # Selected calibrated Linear SVM
│   ├── tfidf_vectorizer.pkl        # Training-only TF-IDF vectorizer (18,502 terms)
│   ├── label_mapping.json          # Documented label taxonomy & source mapping
│   └── model_metadata.json         # Winning model metrics & limitations
├── outputs/
│   ├── graphs/                     # 10 EDA plots + 3 evaluation plots
│   ├── reports/                    # CV results, classification reports, EDA/eval JSON
│   └── model_comparison.csv        # Full model comparison table
├── src/
│   ├── data_collection.py
│   ├── preprocessing.py
│   ├── eda.py
│   ├── train.py
│   ├── evaluate.py
│   └── predict.py                  # Reusable predict_message(text) + RiskConfig
├── requirements.txt
└── README.md
```

---

## 7. Quickstart: Run Locally

From `text_scam_detection/`:

```bash
pip install -r requirements.txt

python src/data_collection.py
python src/preprocessing.py
python src/eda.py
python src/train.py
python src/evaluate.py
python src/predict.py
```

### Reusable Inference API (for Future FastAPI Integration)

```python
from src.predict import RiskConfig, predict_message

result = predict_message("Your bank account will be blocked. Verify immediately at http://sbi-kyc.xyz")
print(result["predicted_label"], result["confidence"], result["risk_level"], result["needs_review"])
```
