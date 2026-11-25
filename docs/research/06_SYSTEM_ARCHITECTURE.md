# 06. System Architecture & Component Design

The AEGIS system architecture is partitioned into six decoupled, interoperable tiers:

### 1. Data Ingestion & Mode-Aware Telemetry Tier (`server/engine/dataModes.ts`)
- **Mode A (Original Benchmark):** Serves authenticated historical records directly from research benchmarks. Unmeasured features are strictly tagged as `null` with `"Not available"` provenance.
- **Mode B (VitalDB Playback):** Sequential chronological stepping of high-frequency intraoperative records with adjustable playback speed ($1\times, 2\times, 5\times, 10\times$).
- **Mode C (Simulated In-Silico Live Telemetry):** Deterministic sine-harmonic physiological drift model generating realistic respiratory sinus arrhythmia ($\pm 1.5\text{ bpm}$) and blood pressure variations ($\pm 2.0\text{ mmHg}$).

### 2. Synchronization & Core State Engine (`server/twinSync.ts`, `sync.ts`)
- Standing $3000\text{ ms}$ interval orchestrator.
- Evaluates physiological bounds gate, clamping sensor streams to plausible human limits.
- Evaluates 8-organ stress indices and dispatches clinical alerts.

### 3. Machine Learning Subsystem (`ml/infer.py`, `models/`)
- Production inference bridge executing pre-trained scikit-learn and XGBoost pipelines via isolated subprocess IPC.
- Returns class probabilities, risk levels, and clinical limitations.

### 4. In-Silico Pharmacology Engine (`server/engine/drugs.ts`, `effect.ts`)
- Applies safety screening against baseline bradycardia, hypotension, and hypoglycemia.
- Computes $30\text{m} / 60\text{m}$ response horizons and executes live telemetry blending.

### 5. Data Persistence Tier (`server/db.ts`)
- Drizzle ORM backed by relational storage and an in-memory cache buffer of $1,000$ historical vital records per patient.

### 6. Interactive User Interface Tier (`client/src/`)
- React 19 SPA featuring a WebGL 3D anatomical viewer (React Three Fiber) and responsive HUD panels with Recharts.
