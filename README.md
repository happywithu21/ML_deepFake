# AI-Based Multimodal Deepfake & Cyber Scam Detection System

An academic multimodal cyber safety project organized into **independent, modular detection pipelines** wired together through a unified **FastAPI** backend and dual frontends (`Model_frontend.html` and `deceptra_frontend`).

---

## Independent Modules

| Module | Directory | Status | Reusable Entry Point | Key Technologies |
|---|---|---|---|---|
| **1. Text Scam Detection** | [`text_scam_detection/`](text_scam_detection/README.md) | **Trained & Verified** (`Linear SVM (Calibrated)`, Test Macro F1 = `0.9772`) | `predict_message(text)` | Scikit-learn, TF-IDF, Platt Calibration, Pandas |
| **2. URL Scam & Phishing Detection** | [`url_detection/`](url_detection/README.md) | **Trained & API-Integrated** (VirusTotal, URLhaus + `XGBoost` prototype) | `predict_url(url)` | VirusTotal, URLhaus, Google Safe Browsing, PhishTank, XGBoost |
| **3. Image Deepfake & AI Detection** | [`image_detection/`](image_detection/README.md) | **API-Integrated** (Sightengine `genai,deepfake`) | `predict_image(image_path)` | Sightengine REST API, Pillow, Python-dotenv |
| **4. Video Deepfake Detection** | [`video_deepfake_detection/`](video_deepfake_detection/README.md) | **Baseline Trained & Evaluated** (`MobileNetV2`, Video ROC-AUC = `0.7454`) | `predict_video(video_path)` | OpenCV, Haar Cascade Face Detection, PyTorch (`MobileNetV2`), `StratifiedGroupKFold` |
| **Backend API** | [`backend/`](backend/main.py) | **Live** | `backend.main:app` | FastAPI, Uvicorn, `python-multipart`, CORS |
| **Model Tester Dashboard** | [`Model_frontend.html`](Model_frontend.html) | **Live** | `/model-frontend` | Direct HTML/JS dashboard (unmocked JSON output) |
| **Deceptra React UI** | [`deceptra_frontend/`](deceptra_frontend/README.md) | **Live** | `npm run dev` | React 19, TypeScript, Vite, Tailwind CSS |

---

## Team Setup (After `git clone`)

> **Note:** API keys (`.env`) and large raw datasets (`datasets/`, `*.mp4`) are excluded from Git for security and size reasons. Small trained inference weights (`~11.4 MB` total) are included so all models run immediately after setup.

### 1. Clone & Create Environment Files
```bash
git clone https://github.com/happywithu21/ML_deepFake.git
cd ML_deepFake
```

Create your local `.env` files from the templates (do **not** commit `.env` files):
- `url_detection/.env` (from `url_detection/.env.example`) — add `VIRUSTOTAL_API_KEY` and `URLHAUS_AUTH_KEY`
- `image_detection/.env` (from `image_detection/.env.example`) — add `SIGHTENGINE_API_USER` and `SIGHTENGINE_API_SECRET`
- `deceptra_frontend/.env.local` (from `deceptra_frontend/.env.example`) — set `VITE_API_BASE_URL=http://127.0.0.1:8000`

### 2. Install Python Dependencies (Python 3.11 recommended)
```bash
pip install -r backend/requirements.txt
pip install -r video_deepfake_detection/requirements.txt
```

### 3. Run the Backend & Simple 4-Model Dashboard
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Open: **http://127.0.0.1:8000/model-frontend**

### 4. (Optional) Run the Full Deceptra React Frontend
```bash
cd deceptra_frontend
npm install
npm run dev
```
Open: **http://localhost:5173**

---

## Design Principles

1. **Strict Module Isolation:** Each module owns its own `datasets/`, `notebooks/`, `models/`, `outputs/`, `src/`, `requirements.txt`, and `README.md`.
2. **Leakage-Free Evaluation:**
   - Text module splits by template-aware `dedup_group_id` (`StratifiedGroupKFold`).
   - URL module splits by `domain` (`StratifiedGroupKFold`).
   - Video module splits strictly by `source_group_id` (`StratifiedGroupKFold`) so source identities never leak across train/val/test.
3. **Honest Risk & Uncertainty Handling:**
   - Every prediction function returns a structured dictionary with `risk_level`, `needs_review`, and explicit safety disclaimers.
   - Missing threat-database hits, API failures, HTTPS schemes, or frame-level scores are never misrepresented as guarantees of safety or authenticity.
