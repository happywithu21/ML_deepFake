<div align="center">

<h1>Deceptra AI</h1>

<p><strong>Seeing Is No Longer Believing — Multimodal Deepfake, Voice Clone &amp; Phishing Forensics Platform</strong></p>

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-141513?style=flat-square&logo=react&logoColor=D4FA37" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Strict-141513?style=flat-square&logo=typescript&logoColor=D4FA37" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-141513?style=flat-square&logo=vite&logoColor=D4FA37" />
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D%20Draco-141513?style=flat-square&logo=threedotjs&logoColor=D4FA37" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-141513?style=flat-square&logo=supabase&logoColor=D4FA37" />
  <img alt="Tests" src="https://img.shields.io/badge/Unit%20Tests-9%20Passing-16A34A?style=flat-square" />
</p>

</div>

---

## Official Launch Film (LinkedIn `16:9` Production Cut)

> Click the cover below to watch the updated **24-second `1920×1080` studio launch video** (H.264 + AAC stereo, built with HyperFrames modular GSAP compositions & real 3D OrangeBot WebGL renders).

<div align="center">

[![Watch the DECEPTRA AI Official Launch Video](launch-video/linkedin/poster-linkedin.png)](https://github.com/DiwakerPandey21/Deceptra-AI/blob/main/launch-video/linkedin/deceptra-ai-launch-linkedin.mp4)

<p>
  <a href="https://github.com/DiwakerPandey21/Deceptra-AI/blob/main/launch-video/linkedin/deceptra-ai-launch-linkedin.mp4">
    <strong>▶ Watch Launch Video (MP4 · 1920×1080 · 24s)</strong>
  </a>
  &nbsp;·&nbsp;
  <a href="launch-video/LAUNCH_PACKAGE.md">Launch Brief &amp; Copy</a>
  &nbsp;·&nbsp;
  <a href="launch-video/linkedin/index.html">HyperFrames Video Source</a>
</p>

</div>

---

## Overview

**Deceptra AI** is a full-stack multimodal digital forensics platform engineered to turn skepticism into verifiable evidence across images, videos, cloned audio, and phishing/BEC messages.

Instead of returning opaque confidence scores, Deceptra AI combines magic-byte & C2PA metadata inspection, PRNU/2D-FFT/optical-flow/vocoder anomaly analysis, a server-side Gemini AI forensic pipeline, an interactive **3D OrangeBot** WebGL guide, frosted-glass telemetry dashboards, and 1-click **A4 PDF forensic dossiers**.

---

## Core Capabilities

| Modality / Module | What It Does | Implementation |
|---|---|---|
| **Image & Video Forensics** | Detects missing camera sensor PRNU, 2D-FFT spectral checkerboards, C2PA/EXIF spoofing, and temporal facial optical-flow lag | [`analyze-media`](supabase/functions/analyze-media/index.ts), [`MediaAnalysisView`](src/components/dashboard/MediaAnalysisView.tsx) |
| **Voice & Audio Intelligence** | Evaluates neural vocoder pitch micro-jitter and container headers across WAV/MP3/OGG/MP4 audio tracks | [`analyze-media`](supabase/functions/analyze-media/index.ts) |
| **Scam, BEC & Phishing AI** | Flags urgent payment coercion, typosquatted/homoglyph URLs, and deceptive social-engineering lures | [`analyze-scam`](supabase/functions/analyze-scam/index.ts), [`ScamDetectionView`](src/components/dashboard/ScamDetectionView.tsx) |
| **Interactive 3D OrangeBot Copilot** | Draco-compressed Three.js 3D hero (`OrbitControls` + 9 OLED visor emotes & bone animations) paired with natural-language screenshot triage & site navigation | [`OrangeBotFBXViewer`](src/components/landing/OrangeBotFBXViewer.tsx), [`orangebot-guide`](supabase/functions/orangebot-guide/index.ts) |
| **Glassmorphic Telemetry Vault** | Adaptive monotonic spline ingestion graphs, Risk Severity breakdown rings, and per-user PostgreSQL RLS case persistence | [`ForensicTelemetryChart`](src/components/common/ForensicTelemetryChart.tsx), [`forensicPersistence`](src/services/forensicPersistence.ts) |
| **1-Click A4 PDF Forensic Dossiers** | Generates isolated print-ready A4 reports with SHA-256 hashes, findings, and artifact logs without extraneous web UI chrome | [`pdfReport.ts`](src/utils/pdfReport.ts) |

---

## Interface Previews

| Interactive 3D Hero (`OrangeBot`) | Glassmorphism Telemetry Dashboard | OrangeBot Guide Copilot |
| :---: | :---: | :---: |
| ![3D OrangeBot Hero](launch-video/linkedin/assets/site-hero.png) | ![Glassmorphism Telemetry Dashboard](launch-video/linkedin/assets/site-preview-graphs.png) | ![OrangeBot Copilot Drawer](launch-video/linkedin/assets/site-chatbot.png) |

---

## System Architecture

```text
┌────────────────────────────────────┐        HTTPS / JWT (PKCE)        ┌─────────────────────────────────────┐
│   React 19 + TypeScript Frontend   │ ───────────────────────────────► │  Supabase Edge Functions (Deno)     │
│   Vite 8 · Tailwind v4 · Three.js  │ ◄─────────────────────────────── │  • analyze-media  • analyze-scam    │
└─────────────────┬──────────────────┘                                  │  • forensic-metrics • orangebot     │
                  │                                                     └──────────────────┬──────────────────┘
                  │  Auth + Per-User RLS Vault                                             │  Server-Side Secrets
                  ▼                                                                        ▼
┌────────────────────────────────────┐                                  ┌─────────────────────────────────────┐
│   Supabase PostgreSQL + Storage    │                                  │  Gemini AI Multimodal Inference     │
│   forensic_cases · user_settings   │                                  │  Optional FastAPI ML Backend (/v1)  │
└────────────────────────────────────┘                                  └─────────────────────────────────────┘
```

- **Zero Client-Side Secrets:** Gemini API credentials reside strictly inside Supabase Edge Function Secrets (`GEMINI_API_KEY`).
- **Per-User Data Isolation:** All saved scans and private media storage objects enforce Row-Level Security (`(select auth.uid()) = user_id`) via SQL migrations in [`supabase/migrations/`](supabase/migrations).
- **CSP & XSS Hardening:** Security headers in [`public/_headers`](public/_headers), HTML escaping & DOM URL sanitization in [`src/utils/security.ts`](src/utils/security.ts), and strict MIME allowlists for media & chat uploads.
- **Custom ML Backend Ready:** Connect a PyTorch/TensorFlow FastAPI server using the contract in [`DATA_SCIENCE_INTEGRATION.md`](DATA_SCIENCE_INTEGRATION.md).

---

## Repository Structure

```text
.
├── public/
│   ├── _headers                     # Strict CSP & security response headers
│   ├── draco/                       # Draco WASM decoder for 3D GLB assets
│   └── models/orangebot/            # OrangeBot.draco.glb + PBR textures
├── src/
│   ├── components/
│   │   ├── common/                  # Telemetry charts, Risk ring, OrangeBot chatbot, Logo
│   │   ├── dashboard/               # Overview, Media Scanner, Scam Checker, History, Reports, Settings
│   │   └── landing/                 # Editorial landing showcase & Three.js OrangeBot viewer
│   ├── context/                     # Supabase Auth (Email + Google OAuth) & Toast contexts
│   ├── services/                    # Forensic API client, persistence, OrangeBot Guide service
│   └── utils/                       # Chart math, SHA/HTML A4 PDF generator, security sanitizers
├── supabase/
│   ├── functions/                   # Deno Edge Functions (analyze-media, analyze-scam, metrics, guide)
│   └── migrations/                  # PostgreSQL schema, RLS policies & hardened storage rules
├── tests/                           # Node unit tests covering tags, charts, security & PDF HTML
└── launch-video/                    # LinkedIn 16:9 & Instagram 9:16 HyperFrames video projects
    ├── LAUNCH_PACKAGE.md            # Strategic angle, storyboard & social copy
    └── linkedin/                    # Updated 24s LinkedIn MP4, poster & modular compositions
```

---

## Getting Started

### Prerequisites
- Node.js `20+` and npm
- Optional: A Supabase project (for live Auth, Edge Functions, and RLS database storage — the UI also supports clean demo mode when env variables are left empty)

### 1. Install & Run Locally

```bash
git clone https://github.com/DiwakerPandey21/Deceptra-AI.git
cd Deceptra-AI
npm install
cp .env.example .env.local
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### 2. Configure Environment (`.env.local`)

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase public anon key |
| `VITE_API_BASE_URL` | *(Optional)* Custom Python FastAPI backend base URL (see [`DATA_SCIENCE_INTEGRATION.md`](DATA_SCIENCE_INTEGRATION.md)) |

To enable live Edge Functions on Supabase:
1. Run the SQL migrations in [`supabase/migrations/`](supabase/migrations) inside the Supabase SQL Editor.
2. Add `GEMINI_API_KEY` under **Edge Functions → Secrets** in the Supabase Dashboard.
3. Deploy the four functions inside [`supabase/functions/`](supabase/functions).

### 3. Verify Build, Lint & Tests

```bash
npm run lint    # oxlint across src/
npm run build   # tsc type-check + Vite production bundle
npm test        # Node test runner across tests/*.test.ts
```

### 4. Preview or Re-Render the LinkedIn Launch Video

```bash
cd launch-video/linkedin
npx hyperframes preview
```

---

<div align="center">
  <sub>Built by <strong>Diwaker Pandey</strong> · Powered by React, Three.js, Supabase &amp; HyperFrames</sub>
</div>
