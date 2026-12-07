# AI-Based Multimodal Deepfake & Cyber Scam Detection System

An academic multimodal cyber safety project organized into **independent, modular detection pipelines** that expose standardized Python prediction functions for future FastAPI backend and frontend integration.

---

## Independent Modules

| Module | Directory | Status | Reusable Entry Point | Key Technologies |
|---|---|---|---|---|
| **1. Text Scam Detection** | [`text_scam_detection/`](file:///c:/Users/gourh/OneDrive/Desktop/capstone/text_scam_detection/README.md) | **Trained & Verified** (`Linear SVM (Calibrated)`, Test Macro F1 = `0.9772`) | `predict_message(text)` | Scikit-learn, TF-IDF, Platt Calibration, Pandas |
| **2. URL Scam & Phishing Detection** | [`url_detection/`](file:///c:/Users/gourh/OneDrive/Desktop/capstone/url_detection/README.md) | **Trained & API-Integrated** (4 threat API clients + sample `XGBoost` model) | `predict_url(url)` | Google Safe Browsing, VirusTotal, URLhaus, PhishTank, XGBoost, Random Forest, Logistic Regression |
| **3. Video Deepfake Detection** | [`video_deepfake_detection/`](file:///c:/Users/gourh/OneDrive/Desktop/capstone/video_deepfake_detection/README.md) | **Pipeline Ready** (awaiting user video dataset & PyTorch install) | `predict_video(video_path)` | OpenCV, Haar Cascade Face Detection, PyTorch (`MobileNetV2` / `EfficientNet-B0`), Video-ID Grouped Splitting |

---

## Design Principles

1. **Strict Module Isolation:** Each module owns its own `datasets/`, `notebooks/`, `models/`, `outputs/`, `src/`, `requirements.txt`, and `README.md`.
2. **Leakage-Free Evaluation:**
   - Text module splits by template-aware `dedup_group_id` (`StratifiedGroupKFold`).
   - URL module splits by `domain` (`StratifiedGroupKFold`).
   - Video module splits strictly by `video_id` (`StratifiedGroupKFold`) so frames from the same video never appear across train/val/test.
3. **Honest Risk & Uncertainty Handling:**
   - Every prediction function returns a structured dictionary with `risk_level`, `needs_review`, and explicit safety disclaimers.
   - Missing threat-database hits, API failures, HTTPS schemes, or frame-level scores are never misrepresented as guarantees of safety or authenticity.

---

## Future Integration Interface

When building the unified FastAPI backend in a subsequent phase, each module can be imported independently:

```python
from text_scam_detection.src.predict import predict_message
from url_detection.src.predict_url import predict_url
from video_deepfake_detection.src.predict_video import predict_video
```
