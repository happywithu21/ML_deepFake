# Video Deepfake Detection Module

Independent prototype architecture for **video deepfake detection** built around configurable OpenCV frame sampling, face detection/cropping, **video-identity-grouped** dataset splitting (zero frame leakage), PyTorch transfer learning (`MobileNetV2` / `EfficientNet-B0`), and reusable `predict_video(video_path)` inference.

> **Current Status:** The preprocessing, frame extraction, training, evaluation, and prediction pipeline is implemented and ready. **No video model weights are trained yet** because PyTorch installation and placement of your external video dataset were deferred.

---

## 1. Researched Public Benchmark Datasets (`datasets/dataset_registry.json`)

| Dataset | Source | Size | Classes | License / Access |
|---|---|---|---|---|
| **FaceForensics++ (FF++)** | [github.com/ondyari/FaceForensics](https://github.com/ondyari/FaceForensics) | ~18 GB (c23/c40) to 40+ GB (raw) | Real + Deepfakes, Face2Face, FaceSwap, NeuralTextures, FaceShifter | Non-commercial academic research; requires submitting the official TUM Google access form |
| **Celeb-DF (v2)** | [github.com/yuezunli/celeb-deepfakeforensics](https://github.com/yuezunli/celeb-deepfakeforensics) | ~15 GB (590 real + 300 extra real + 5,639 fake) | Real, Fake | Non-commercial academic research; requires official request form |
| **DFDC (DeepFake Detection Challenge)** | [ai.meta.com/datasets/dfdc](https://ai.meta.com/datasets/dfdc/) | ~470+ GB full (~5 GB preview, ~5,000 clips) | REAL, FAKE (`metadata.json`) | Kaggle Competition Rules / Meta Custom Research License |
| **Small Public Sample Option (`belkhir-nacim/deepfake-videos`)** | [huggingface.co/datasets/belkhir-nacim/deepfake-videos](https://huggingface.co/datasets/belkhir-nacim/deepfake-videos) | Manageable `.mp4` sample clips (UADFV / DeepfakeTIMIT / DFD) | `real`, `fake` | CC BY 4.0 |

---

## 2. How to Add Your Video Dataset from Another Laptop

You do **not** need to rewrite any training, preprocessing, or prediction code when bringing your dataset. Two standard formats are supported out of the box via `src/dataset_loader.py`:

### Option A: Standard Folder Layout (Recommended)
Copy your videos into:
```text
video_deepfake_detection/datasets/raw/
├── real/
│   ├── real_001.mp4
│   └── ...
└── fake/
    ├── fake_001.mp4
    └── ...
```
*(Supported extensions: `.mp4`, `.avi`, `.mov`, `.mkv`, `.webm`, `.m4v`.)*

### Option B: CSV Annotation File
Create a CSV anywhere (e.g., `datasets/raw/annotations.csv`) with columns:
```csv
video_path,label,video_id
real_clips/clip1.mp4,real,vid_001
fake_clips/clip2.mp4,fake,vid_002
```
(`label` accepts `0`/`1`, `real`/`fake`, `authentic`/`deepfake`.)

---

## 3. Step-by-Step Local Execution Guide

### Step 1: Install Dependencies (including PyTorch)
```bash
cd video_deepfake_detection
pip install -r requirements.txt
# CPU-only PyTorch option:
# pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
```

### Step 2: Build Manifest, Extract Faces/Frames & Split by Video ID
```python
from src.dataset_loader import build_video_manifest
from src.frame_extraction import ExtractionConfig, extract_dataset_frames
from src.preprocessing import split_frames_by_video_id

# 1. Load from directory (or pass csv_path="datasets/raw/annotations.csv")
manifest = build_video_manifest(dataset_dir="datasets/raw")

# 2. Sample up to 20 frames per video (every 15 frames) & crop faces via OpenCV
cfg = ExtractionConfig(frame_interval=15, max_frames_per_video=20, target_size=(224, 224))
extract_dataset_frames(manifest, config=cfg)

# 3. Leakage-free split strictly by video_id (train ~64% / val ~16% / test ~20%)
split_frames_by_video_id()
```

### Step 3: Train & Evaluate Transfer-Learning Model
```python
from src.train import TrainConfig, train_and_evaluate_video_model

report = train_and_evaluate_video_model(
    TrainConfig(backbone="mobilenet_v2", epochs=8, batch_size=16, video_threshold=0.50)
)
print(report["video_level_mean_prob_metrics"])
```
- Evaluates **both** frame-level and video-level metrics (Accuracy, Precision, Recall, F1-score, Confusion Matrix, ROC-AUC) comparing average frame probability vs majority voting.
- Saves weights to `models/video_deepfake_model.pt` and plots/reports under `outputs/`.

### Step 4: Run Video Inference
```python
from src.predict_video import predict_video

result = predict_video("path/to/sample_video.mp4", aggregation="mean_prob")
print(result)
```
- Handles missing files, unreadable videos, missing weights/PyTorch, and videos with zero detected faces (`needs_review: true`), and never treats frame-level scores as definitive proof of authenticity.
