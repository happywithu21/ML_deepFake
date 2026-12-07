# AI-Based Multimodal Deepfake & Cyber Scam Detection System
## Image Deepfake & AI-Generated Image Detection Module

An independent image analysis module (`image_detection/`) that detects both **AI-generated images** and **face-swap deepfake images** via the **Sightengine API** (`models=genai,deepfake`), while reserving a separate slot for a future custom-trained local ML model.

> **Scope Note:** This deliverable builds **only the independent `image_detection/` module**. Existing `text_scam_detection/`, `url_detection/`, and `video_deepfake_detection/` modules are untouched, and `web_dashboard/` integration is deferred.

---

## 1. AI-Generated vs. Deepfake Detection

Although both fall under synthetic media, they evaluate **separate, non-interchangeable signals**:

| Detection Model | Sightengine Field | What It Detects |
|---|---|---|
| **`genai`** (AI-Generated Image Detection) | `type.ai_generated` (plus `type.ai_generators` when returned) | Whether an image was generated or heavily edited by generative AI (e.g., diffusion or GAN generators), even if no human face swap is present. |
| **`deepfake`** (Deepfake Detection) | `type.deepfake` | Whether a face inside an otherwise real photographic image has been swapped or manipulated. |

- Both models are queried in a **single request** (`POST https://api.sightengine.com/1.0/check.json`, `models=genai,deepfake`).
- Their scores (`0.0` to `1.0`) are **reported separately** and never combined into a single mathematical probability.
- Thresholds (`ai_low_threshold=0.30`, `ai_high_threshold=0.70`, `deepfake_low_threshold=0.30`, `deepfake_high_threshold=0.70`) are **configurable via `ImageRiskConfig`** and represent triage confidence levels, **not** guaranteed proof of authenticity or forgery.

---

## 2. Folder Structure

```text
image_detection/
├── datasets/
│   ├── raw/                        # Local authorized test images (user-provided)
│   └── processed/                  # Future preprocessed image artifacts
├── notebooks/
│   └── 01_image_api_testing.ipynb  # Credential check, validation, API & error-handling tests
├── models/                         # Reserved for future custom-trained image ML models
├── outputs/
│   └── reports/                    # Reserved for evaluation / test reports
├── src/
│   ├── __init__.py                 # Exports predict_image, ImageRiskConfig
│   ├── preprocessing.py            # Format/size/corruption validation & temp-file cleanup
│   ├── predict_image.py            # predict_image(image_path) & predict_image_bytes(...)
│   └── api_clients/
│       ├── __init__.py
│       └── sightengine.py          # Sightengine check.json client (genai,deepfake)
├── .env.example                    # Safe credential template (no real secrets)
├── .gitignore                      # Ignores .env, temp files, Python caches
├── requirements.txt
└── README.md
```

---

## 3. Setup & Credential Configuration

### Install Dependencies
From `image_detection/`:

```bash
pip install -r requirements.txt
```

### Configure Sightengine Credentials
1. Create a Sightengine account and obtain your **API User ID** and **API Secret** ([Sightengine Docs](https://sightengine.com/docs/reference)).
2. Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```
3. Edit `image_detection/.env` (never commit `.env` or put real keys in `.env.example`):
   ```dotenv
   SIGHTENGINE_API_USER=your_actual_api_user
   SIGHTENGINE_API_SECRET=your_actual_api_secret
   IMAGE_MAX_UPLOAD_MB=10.0
   IMAGE_API_TIMEOUT_SECONDS=15.0
   ```

---

## 4. Usage

### Python API (`predict_image`)
From the `capstone/` project root:

```python
from image_detection.src.predict_image import ImageRiskConfig, predict_image

result = predict_image("path/to/image.jpg")
print(result["overall_status"])   # "Analysis Complete" / "Needs Further Review" / error status
print(result["ai_generated"])     # {"available": ..., "score": ..., "risk_level": ..., "label": ...}
print(result["deepfake"])         # {"available": ..., "score": ..., "risk_level": ..., "label": ...}
print(result["generator_scores"]) # Generator breakdown when returned by Sightengine
```

### CLI Quick Check
From `image_detection/`:

```bash
python src/predict_image.py path/to/image.jpg
```

### Run the Testing Notebook
From `image_detection/`:

```bash
jupyter notebook notebooks/01_image_api_testing.ipynb
```

---

## 5. Image Validation & Temporary File Policy

[`src/preprocessing.py`](src/preprocessing.py) verifies every image before sending it to Sightengine:
- Supported extensions: `.jpg`, `.jpeg`, `.png`, `.webp`, and `.avif` (enabled automatically when Pillow supports AVIF decoding).
- Rejects missing files, unsupported extensions, zero-byte uploads, files exceeding `IMAGE_MAX_UPLOAD_MB` (default `10.0` MB), decompression bombs, and corrupted/mismatched headers via Pillow `verify()`.
- [`predict_image_bytes(data, filename)`](src/predict_image.py) uses `temporary_image_file(...)` to create a short-lived temp file and deletes it immediately in a `finally` block after Sightengine finishes. Uploaded images are never permanently stored by default.

---

## 6. Error Handling & Troubleshooting

| Status / Error | Cause | How `image_detection` Responds |
|---|---|---|
| `unavailable` | `SIGHTENGINE_API_USER` / `SIGHTENGINE_API_SECRET` missing or still placeholder values | Returns `success: false`, `needs_review: true`, and `Unavailable` scores (never marks image safe). |
| `auth_error` | HTTP `401`/`403` or invalid Sightengine credentials | Prompts to verify `.env` credentials without printing secrets. |
| `rate_limited` | HTTP `429` or Sightengine quota exhausted | Returns `success: false`, `needs_review: true`. |
| `invalid_image` | Corrupted image, empty file, or format rejected by Sightengine | Caught locally in `preprocessing.py` or reported cleanly from Sightengine error payload. |
| `timeout` / `network_error` | Connection issue or request exceeded `IMAGE_API_TIMEOUT_SECONDS` | Returns `success: false`, `needs_review: true`, never falls back to Low risk. |
| `partial` | Sightengine returned only one of `ai_generated` or `deepfake` | Marks missing signal `Unavailable` and sets `overall_status: "Needs Further Review"`, `needs_review: true`. |

---

## 7. Future Custom ML & Dashboard Integration

- **Custom ML Slot (`custom_ml_prediction`):** `predict_image()` already returns a separate `custom_ml_prediction` block (`available: false`, reserved in `image_detection/models/`) so a future PyTorch/CNN/ViT deepfake classifier can run alongside Sightengine without altering API payloads or merging external vs. local scores prematurely.
- **FastAPI Integration Ready:** When adding `POST /api/analyze/image` to a future `web_dashboard/` backend, read the `UploadFile` bytes, pass them to `predict_image_bytes(raw_bytes, file.filename)`, and keep `SIGHTENGINE_API_USER`/`SIGHTENGINE_API_SECRET` strictly on the server.
