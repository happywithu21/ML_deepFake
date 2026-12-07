# URL Scam & Phishing Detection Module

Independent URL threat detection module combining **external cybersecurity threat-intelligence APIs** (primary verdict) with a **sample lexical machine learning classifier** (secondary prototype signal).

> **Scope:** Independent from `text_scam_detection/` and `video_deepfake_detection/`. Exposes `predict_url(url)` for future FastAPI integration.

---

## 1. Threat-Intelligence API Integrations

Separate API clients under `src/api_clients/`:
1. **Google Safe Browsing API v4** (`src/api_clients/google_safe_browsing.py`, `GOOGLE_SAFE_BROWSING_API_KEY`)
2. **VirusTotal API v3** (`src/api_clients/virustotal.py`, `VIRUSTOTAL_API_KEY`)
3. **URLhaus API (abuse.ch)** (`src/api_clients/urlhaus.py`, optional `URLHAUS_AUTH_KEY`)
4. **PhishTank API** (`src/api_clients/phishtank.py`, optional `PHISHTANK_APP_KEY`, `PHISHTANK_USER_AGENT`)

### Security & Reliability Guarantees
- API keys loaded strictly from environment variables / `.env` (`.env` is gitignored; see `.env.example`).
- Configurable HTTP timeouts (`URL_API_TIMEOUT_SECONDS`) and TTL caching (`datasets/raw/api_cache.json`) keyed by SHA-256 hash so sensitive query parameters are never stored in cache keys or logs.
- Graceful handling of missing keys, HTTP 429/509 rate limits, and network/timeout errors.
- **Honest semantics:** API failures or non-detections (`not_detected`) **never** guarantee that a URL is safe, and `HTTPS` alone is never treated as proof of safety.

---

## 2. Sample URL Machine Learning Model

- **Dataset:** [PhiUSIIL Phishing URL Dataset](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset) (UCI Machine Learning Repository, **CC BY 4.0**, 235,795 raw URLs). A reproducible stratified 20,000-URL sample (`0 = Legitimate`, `1 = Phishing/Malicious`) is used with **domain-grouped splitting (`StratifiedGroupKFold`)** to prevent domain leakage.
- **Lexical Features (`src/feature_extraction.py`):** 18 features extracted without opening external sites (`url_length`, `domain_length`, `path_length`, `query_length`, `num_dots`, `num_hyphens`, `num_digits`, `num_special_chars`, `has_ip_address`, `is_https`, `num_subdomains`, `is_shortener`, `suspicious_keyword_count`, `suspicious_tld`, `has_at_symbol`, `has_double_slash_redirect`, `digit_ratio`, `domain_entropy`).
- **Models Compared (`src/train.py`):** Logistic Regression (`StandardScaler` pipeline), Random Forest Classifier, and XGBoost (`XGBClassifier`).
- **Dataset Limitation:** In PhiUSIIL, 100% of legitimate rows are bare `https://` root domains (`0%` non-empty paths), whereas phishing rows include `http://` and paths. Offline PhiUSIIL accuracy therefore reflects this distribution; live threat-intelligence APIs remain essential in production.

---

## 3. Setup & Execution

```bash
cd url_detection
pip install -r requirements.txt
copy .env.example .env   # Add your API keys

python src/preprocessing.py
python src/train.py
python src/predict_url.py
```

### Reusable Inference API

```python
from src.predict_url import predict_url

result = predict_url("http://192.168.1.10/sbi-kyc-update/login.php", check_apis=True)
```
