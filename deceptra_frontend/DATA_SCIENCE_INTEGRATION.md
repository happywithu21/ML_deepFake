# DECEPTRA AI — Capstone Data Science & Backend Integration Guide

Welcome! This guide explains how your **6-member capstone team** (Full-Stack + Data Science) connects real trained ML models (`PyTorch`, `TensorFlow`, `OpenCV`, `Librosa`, `Scikit-Learn`) to this React frontend cleanly with zero refactoring.

---

## 1. Architecture Overview

```
┌───────────────────────────┐       REST API (JSON / Multipart)      ┌────────────────────────────────┐
│   DECEPTRA AI Frontend    │  ───────────────────────────────────►  │  Python Backend (FastAPI)      │
│   React + Vite + Tailwind │  ◄───────────────────────────────────  │  Endpoints: /api/v1/*          │
└───────────────────────────┘                                        └──────────────┬─────────────────┘
                                                                                    │
                                                    ┌───────────────────────────────┼───────────────────────────────┐
                                                    ▼                               ▼                               ▼
                                         ┌────────────────────┐          ┌────────────────────┐          ┌────────────────────┐
                                         │ Image/Video Model  │          │ Voice/Audio Model  │          │ Scam / Phish NLP   │
                                         │ (CNN / FFT / PRNU) │          │ (MFCC / Spectrogram)│         │ (BERT / TF-IDF)    │
                                         └────────────────────┘          └────────────────────┘          └────────────────────┘
```

All frontend API calls already go through **`src/services/forensicApi.ts`**.
By default (`VITE_API_BASE_URL` unset), the frontend serves labeled demo telemetry so UI development never blocks. Once your backend runs, set one variable in `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

---

## 2. Exact API Endpoints & JSON Contracts for Your Data Scientists

Your Python FastAPI server just needs these 5 endpoints with CORS enabled for `http://localhost:5173`:

### A. Media Inference Endpoint — `POST /api/v1/analyze/media`
- **Request**: `multipart/form-data` with fields:
  - `file`: uploaded image/video/audio binary
  - `mediaType`: `"image" | "video" | "audio"`
  - `sha256`: client-computed SHA-256 string
- **Response JSON (`AnalysisResult`)**:
```json
{
  "id": "DEC-9042-IMG",
  "filename": "suspect_portrait.jpg",
  "fileSize": "2.4 MB",
  "timestamp": "2026-11-26 11:30:00 UTC",
  "mediaType": "image",
  "verdict": "SYNTHETIC_GENERATED",
  "authenticityScore": 14,
  "detectionConfidence": 96.8,
  "riskLevel": "critical",
  "primaryHypothesis": "Diffusion generation detected via FFT checkerboard artifacts.",
  "explainableSummary": "Human-readable explanation returned by your model post-processor...",
  "modalityFindings": [
    {
      "id": "f-1",
      "category": "2D-FFT Frequency",
      "status": "flagged",
      "finding": "High-frequency periodic grid peaks detected",
      "metric": "Spectral Anomaly: 91.2%",
      "score": 91,
      "detail": "Periodic artifacts typical of diffusion upsampling."
    }
  ],
  "artifacts": [
    { "label": "PRNU Correlation", "value": "0.03 (Low)", "anomaly": true, "type": "spatial" }
  ],
  "recommendedActions": [
    "Flag media as synthetic and require secondary liveness check."
  ]
}
```

### B. Scam / Phishing Inference Endpoint — `POST /api/v1/analyze/scam`
- **Request**: `application/json` `{ "channel": "sms" | "email" | "chat" | "url", "text": "..." }`
- **Response JSON (`ScamAnalysisResult`)**: includes `riskScore` (0–100), `riskLevel` (`"low" | "moderate" | "high" | "critical"`), `verdict`, `summary`, `detectedTriggers` array (`{ phrase, tactic, severity, explanation }`), `urgencyLevel`, `impersonationTarget`, and `safetyActions`.

### C. Dashboard Overview Metrics — `GET /api/v1/metrics`
- Returns `totalScans`, `deepfakesDetected`, `suspiciousMessages`, `authenticMedia`, `dailyIngestion` (`[{ "day": "01", "auth": 75, "flag": 18 }]`), and `riskDistribution`.

### D. Audit History & Reports — `GET /api/v1/history` & `GET /api/v1/reports`
- Returns arrays matching `HistoryItem[]` and `ForensicReport[]` from `src/types/index.ts`.

---

## 3. Minimal FastAPI Starter for Your Data Science Teammates

```python
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="DECEPTRA AI Inference API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/api/v1/analyze/media")
async def analyze_media(
    file: UploadFile = File(...),
    mediaType: str = Form(...),
    sha256: str = Form(...)
):
    raw_bytes = await file.read()
    # TODO: Pass `raw_bytes` to Data Science PyTorch/TensorFlow model!
    score = 15  # Replace with model output (0-100 authenticity)
    return {
        "id": f"DEC-{sha256[:4].upper()}",
        "filename": file.filename,
        "fileSize": f"{len(raw_bytes) / (1024*1024):.2f} MB",
        "timestamp": "2026-11-26 UTC",
        "mediaType": mediaType,
        "verdict": "SYNTHETIC_GENERATED" if score < 50 else "AUTHENTIC_VERIFIED",
        "authenticityScore": score,
        "detectionConfidence": 94.5,
        "riskLevel": "critical" if score < 30 else "low",
        "primaryHypothesis": "Model prediction summary from Python backend.",
        "explainableSummary": "Detailed feature attribution from Grad-CAM / SHAP / FFT.",
        "modalityFindings": [],
        "artifacts": [],
        "recommendedActions": ["Review in forensic audit queue."]
    }
```

---

## 4. Real Authentication Setup (Email + Google Sign-In)

1. Create a free Supabase project at [supabase.com](https://supabase.com).
2. Under **Authentication → Providers**, enable **Email** and **Google** (paste your Google Cloud OAuth Client ID & Secret).
3. Copy `.env.example` to `.env.local` and paste `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. `src/context/AuthContext.tsx` automatically switches from local auth mode to full cloud Supabase Auth!
