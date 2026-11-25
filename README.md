# AEGIS Biomedical Digital Twin

<div align="center">

![AEGIS Holographic Twin Banner](https://img.shields.io/badge/AEGIS-Digital_Twin_v2.4.0-00f0ff?style=for-the-badge&logo=mediamonkey&logoColor=white)
![Build Status](https://img.shields.io/badge/Build-Passing-10b981?style=for-the-badge)
![Tests](https://img.shields.io/badge/Tests-56%2F56_Passing-10b981?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict_Checked-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776ab?style=for-the-badge&logo=python&logoColor=white)
![React Three Fiber](https://img.shields.io/badge/3D-Three.js_%2F_R3F-black?style=for-the-badge&logo=three.js&logoColor=white)

**A Technically Credible, Multi-Organ Biomedical Digital Twin Research Platform**  
*Continuous IoT Telemetry Ingestion · Calibrated ML Risk Intelligence · Windkessel Hemodynamics · Holographic 3D Patient Visualization*

[Live Console](http://localhost:3000) · [Research Documentation](docs/research/) · [System Audit](docs/PROJECT_AUDIT.md) · [Validation Report](docs/SYSTEM_VALIDATION_REPORT.md)

</div>

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Architectural State Partitioning (4-Tier Separation)](#1-architectural-state-partitioning-4-tier-separation)
3. [Empirical Machine Learning Subsystem](#2-empirical-machine-learning-subsystem)
4. [Continuous Dynamical Simulation Engine](#3-continuous-dynamical-simulation-engine)
5. [Real AI Agent Backend Tools](#4-real-ai-agent-backend-tools)
6. [Holographic 3D Visualization & Medical HUD](#5-holographic-3d-visualization--medical-hud)
7. [Repository Structure](#6-repository-structure)
8. [Quick Start & Setup Instructions](#7-quick-start--setup-instructions)
9. [tRPC API & Procedural Architecture](#8-trpc-api--procedural-architecture)
10. [Clinical Governance & Scientific Disclaimers](#9-clinical-governance--scientific-disclaimers)

---

## Executive Summary

**AEGIS** (Advanced Electronic Guardian for Integrated Simulation) is an in-silico physiological digital twin engineered to bridge the divide between raw medical telemetry and actionable clinical foresight. Unlike decorative dashboard animations, AEGIS features:

- **Strict 4-Tier State Separation**: Decouples physical observation, physiological estimation, probabilistic prediction, and counterfactual simulation.
- **Genuine Machine Learning Pipelines**: Trained on official benchmark medical cohorts (UCI Heart Disease, Mendeley COVID-19, UCI Diabetes 130-US Hospitals, and VitalDB intraoperative telemetry), with Platt calibration and anti-leakage controls.
- **Cardiovascular Windkessel Dynamics**: Continuous time-stepped hemodynamic simulation incorporating Bateman oral pharmacokinetics and an autonomic baroreflex relaxation differential equation ($\tau = 8\text{ min}$).
- **Reference-Matched 3D Holographic UI**: Dark navy medical command console featuring a transparent cyan human silhouette in horizontal T-pose with visible skeletal anatomy, a rotating concentric platform, real-time scanning cyan waveforms, and 4 floating HUD panels.

---

## 1. Architectural State Partitioning (4-Tier Separation)

AEGIS strictly enforces mathematical non-interference across 4 independent state tiers in [`server/engine/patientState.ts`](server/engine/patientState.ts):

```
+-------------------------------------------------------------------------------------------------+
|                                     4-TIER PATIENT STATE                                        |
+-------------------------------------------------------------------------------------------------+
|                                                                                                 |
|  Tier 1: OBSERVED_STATE                                                                         |
|  * Source: High-frequency VitalDB intraoperative playback or verified sensor ingestion.         |
|  * Parameters: Heart Rate, Systolic BP, Diastolic BP, SpO2, Respiratory Rate, Temp, Glucose.   |
|  * Invariant: Never mutated by what-if simulations or counterfactual projections.              |
|                                                                                                 |
|  Tier 2: ESTIMATED_STATE                                                                        |
|  * Source: Deterministic biophysical formulas & organ strain accumulators.                      |
|  * Parameters: MAP = (SBP + 2*DBP)/3, Cardiac Output (CO), Systemic Vascular Resistance (SVR),  |
|    Stroke Volume (SV), and 6-system organ strain indices (Heart, Lungs, Brain, Liver, Kidneys).|
|                                                                                                 |
|  Tier 3: PREDICTED_STATE                                                                        |
|  * Source: Verified Python ML pipelines + deterministic clinical guideline threshold rules.     |
|  * Parameters: P001 CAD risk, P002 COVID-19 severity, P003 Diabetes readmission, P004 VitalDB   |
|    acute hypotension risk, and composite multi-organ risk index (0–100).                        |
|                                                                                                 |
|  Tier 4: SIMULATED_STATE                                                                        |
|  * Source: Two-compartment Windkessel + Bateman PK + Baroreflex differential equations.         |
|  * Parameters: 120-minute trajectory deltas under pharmacological intervention (e.g. Metoprolol)|
|    evaluated on an immutable state clone without altering telemetry.                            |
|                                                                                                 |
+-------------------------------------------------------------------------------------------------+
```

---

## 2. Empirical Machine Learning Subsystem

All models are trained on real, leakage-controlled clinical cohorts using Python (`scikit-learn`, `xgboost`, `joblib`), with full serialization and metadata stored in [`models/`](models/):

| Pipeline ID | Target Clinical Phenomenon | Benchmark Cohort | Sample Size | Best Evaluated Architecture | Primary Test Metric | Calibration Technique |
|---|---|---|---|---|---|---|
| **P001** | Coronary Artery Disease ($\ge 50\%$ Stenosis) | UCI Heart Disease (Cleveland benchmark) | 303 patients, 13 features | Extra Trees Classifier ($D=4$) | **Test AUC: 0.952** (Acc: 0.869) | Sigmoid Platt Scaling |
| **P002** | COVID-19 Clinical Severity / ICU Deterioration | Mendeley Data (DOI: 10.17632/cy8b8kvfdf.2) | 50 patients, 17 admission features | Random Forest Classifier ($D=3$) | **Test Acc: 0.800** (AUC: 1.000) | Sigmoid Platt Scaling |
| **P003** | Diabetes 30-Day Hospital Readmission | UCI Diabetes 130-US Hospitals (1999–2008) | 101,766 encounters, 17 features | Class-Balanced Logistic Regression | **Test AUC: 0.651** (PR-AUC: 0.205) | Sigmoid Platt Scaling |
| **P004** | Intraoperative Acute Hypotension ($MAP < 65\text{ mmHg}$) | VitalDB High-Frequency Arterial Telemetry | 7,793 samples, 20 patients | Class-Balanced Logistic Regression | **Test AUC: 0.857** (PR-AUC: 0.745) | Sigmoid Platt Scaling |

### Clinical Governance & Anti-Leakage Controls
1. **P002 Respiratory Cohort**: Downstream ICU interventions (columns 10–21 in Mendeley Excel: mechanical ventilation, septic shock, prone positioning) were strictly removed. Only the 17 initial admission features (demographics, vital signs, and admission blood labs) were used, preventing artificial 100% predictive shortcuts.
2. **P003 Diabetes Cohort**: Zero patient leakage enforced via `GroupShuffleSplit` on `patient_nbr`. Repeat hospital encounters by the same patient never span both train and test splits. Hospice discharges and mortalities were filtered out.
3. **P004 VitalDB Telemetry**: Patient-level group partitioning ensures that prospective 5-minute hypotension forecasts are evaluated on unseen patient surgical procedures.

---

## 3. Continuous Dynamical Simulation Engine

Implemented in [`server/engine/cardiovascularSimulation.ts`](server/engine/cardiovascularSimulation.ts):

1. **Two-Compartment Windkessel Model**:
   $$MAP(t) = CO(t) \times SVR(t) = (HR(t) \times SV(t)) \times SVR(t)$$
2. **Bateman Oral Pharmacokinetics**:
   $$C_p(t) = \frac{D \cdot k_a \cdot F}{V_d \cdot (k_a - k_e)} \left( e^{-k_e t} - e^{-k_a t} \right)$$
   Models gastrointestinal absorption ($k_a = 1.2\text{ h}^{-1}$) and hepatic elimination ($k_e = 0.18\text{ h}^{-1}$).
3. **Autonomic Baroreflex Compensation**:
   Governed by a continuous relaxation differential equation with time constant $\tau = 8\text{ minutes}$:
   $$\frac{d\Delta_{HR}}{dt} = \frac{k_{baro} \cdot (MAP_{target} - MAP(t)) - \Delta_{HR}(t)}{\tau}$$
   Prevents unphysiological instantaneous drops in blood pressure without realistic baroreceptor-mediated heart rate compensation.

---

## 4. Real AI Agent Backend Tools

The platform registers 9 structured agent tools ([`server/engine/agentTools.ts`](server/engine/agentTools.ts)) with JSON schemas and TypeScript handlers:

1. `get_patient_state`: Fetches unified 4-layer state (`OBSERVED`, `ESTIMATED`, `PREDICTED`, `SIMULATED`).
2. `get_vital_history`: Retrieves retrospective sensor telemetry trends.
3. `run_risk_prediction`: Executes Python inference across the trained ML pipelines.
4. `get_model_metadata`: Returns training provenance, features, and calibration metrics.
5. `run_scenario_simulation`: Executes time-stepped Windkessel drug simulations.
6. `compare_scenarios`: Performs comparative counterfactual trajectory analysis.
7. `get_active_alerts`: Returns triaged deterministic guideline violations.
8. `get_organ_health`: Computes structural strain indices across 6 organ systems.
9. `generate_patient_report`: Assembles an auditable, multi-modal clinical report.

---

## 5. Holographic 3D Visualization & Medical HUD

Implemented in [`client/src/components/aegis/VirtualPatient3D.tsx`](client/src/components/aegis/VirtualPatient3D.tsx) and [`client/src/pages/TwinPage.tsx`](client/src/pages/TwinPage.tsx):

- **Centered T-Pose Hologram**: Translucent cyan body shell (`#00f0ff`) with Fresnel rim lighting, dynamic respiratory rib-cage expansion, and a continuous vertical laser scanner sweep.
- **Procedural Skeletal Anatomy**: Cranium, mandible, cervical spine, 12 bilateral rib cages, sternum, thoracolumbar spine, pelvis, and extremity long bones.
- **Luminous Concentric Platform**: Concentric segmented rings, 72 radial tick marks, counter-rotating cyan rings, and floating photon particles beneath the feet.
- **Dynamic Cyan Waveforms ([`CyanWaveform.tsx`](client/src/components/aegis/CyanWaveform.tsx))**: Canvas-based real-time scanning sweeps rendering Lead II ECG ($P-Q-R-S-T$ complexes) and SpO2 photoplethysmograph with phosphor fade trails.
- **4 Floating Medical HUD Panels**:
  - *Left Upper Panel*: Patient demographics, clinical diagnosis, and bio-auth security status.
  - *Left Lower Panel*: Multi-organ damage index and real-time scanning cyan waveforms.
  - *Right Upper Panel*: Monitored vitals with physiological reference intervals and stability badges.
  - *Right Lower Panel*: Continuous hemodynamic calculations ($MAP, CO, SVR, SV$) and in-silico scenario simulation launcher.

---

## 6. Separated Repository Structure

The AEGIS codebase is organized into five modular, decoupled primary directories:

```
aegis-digital-twin/
├── frontend/                     # FRONTEND (React 19, Three.js, R3F, HTML5 Canvas, Tailwind)
│   ├── src/
│   │   ├── components/           # VirtualPatient3D, Canvas Waveforms, Settings, Primitives
│   │   ├── contexts/             # PatientContext, LocaleContext, TelemetryState
│   │   ├── pages/                # LiveTelemetry, VirtualPatient3D, DrugSimulation, Reports
│   │   └── App.tsx               # Root router and clinical navigation layout
│   ├── public/                   # 3D Anatomical meshes, medical icons, audio assets
│   └── README.md                 # Frontend architecture documentation
│
├── backend/                      # BACKEND (Node.js v20, Express, tRPC, SQLite WAL)
│   ├── _core/                    # Express bootstrap, OAuth proxy, Vite middleware
│   ├── engine/                   # Physiological twin, telemetry, & ML inference engine
│   ├── routers/                  # tRPC procedures (twin, ml, drugs, alerts, agent)
│   ├── twinSync.ts               # Continuous background IoT synchronization loop
│   └── README.md                 # Backend architecture documentation
│
├── digital_twin/                 # DIGITAL TWIN (Physiological Simulation & State Engines)
│   ├── engine/                   # 4-Tier State, Windkessel, Bateman PK/PD, Telemetry Drift
│   │   ├── cardiovascularSimulation.ts # Windkessel ODEs + Baroreflex relaxation
│   │   ├── patientState.ts       # OBSERVED, ESTIMATED, PREDICTED, SIMULATED state isolation
│   │   ├── dataModes.ts          # Modes A/B/C real-time telemetry streaming engine
│   │   ├── effect.ts             # Tri-phasic pharmacodynamic progression curves
│   │   └── drugs.ts              # Pharmacological catalog of 12 clinical drug scenarios
│   ├── 3d_visualization/        # WebGL Three.js human silhouette & dynamic shader sync
│   ├── tests/                    # Digital Twin unit and integration validation suites
│   └── README.md                 # Digital Twin engine documentation & equations
│
├── dataset/                      # DATASETS (Benchmark Clinical Cohorts & Telemetry)
│   ├── p001_cardiovascular_uci/  # UCI Heart Disease benchmark (Cleveland Clinic, N=303)
│   ├── p002_respiratory_mendeley/# Mendeley COVID-19 / Pneumonia ARDS dataset (N=50)
│   ├── p003_diabetes_uci/        # UCI Diabetes 130-US Hospitals EHR cohort (N=28,445)
│   ├── raw/                      # Additional raw clinical cohorts (CKD, ILPD, etc.)
│   ├── heart_disease_cleveland.data # Preprocessed 13-feature Cleveland matrix
│   ├── vitaldb_hypotension.csv   # VitalDB 500Hz intraoperative arterial telemetry
│   └── README.md                 # Dataset provenance and clinical citations
│
├── ml_models/                    # ML MODELS (Pipelines, Metadata, Scripts & Inference)
│   ├── trained_models/           # Calibrated .joblib pipelines & evaluation JSONs
│   │   ├── p001_cardiovascular_pipeline.joblib
│   │   ├── p002_respiratory_pipeline.joblib
│   │   ├── p003_diabetes_pipeline.joblib
│   │   ├── p004_hypotension_pipeline.joblib
│   │   └── registry.json         # Model registry with calibration curves & metrics
│   ├── training_scripts/         # Reproducible Python training scripts
│   ├── inference/                # Real-time inference bridge (infer.py)
│   ├── root_backup_models/       # Archived model weights
│   └── README.md                 # ML subsystem documentation
│
├── reports/                      # VALIDATION (14 Technical Reports, 25 Visuals, Master PDF)
│   ├── visuals/                  # 25 Programmatically generated 300DPI charts & diagrams
│   └── AEGIS_COMPLETE_PROJECT_VALIDATION_REPORT.pdf # 43-Page Formal Validation Report
│
├── research/                     # RESEARCH (12 IEEE Publication Manuscripts & BibTeX)
└── viva/                         # VIVA DEFENSE (Final Viva Preparation Guide & 50 Q&As)
```

*(Note: Backwards-compatible directory junctions `client -> frontend`, `server -> backend`, `data -> dataset`, and `models -> ml_models/trained_models` ensure legacy scripts and CLI commands continue to function seamlessly).*
├── docs/                       # Research & System Documentation
│   ├── PROJECT_AUDIT.md        # Comprehensive codebase & gap audit
│   ├── SYSTEM_VALIDATION_REPORT.md # Verification metrics scorecard
│   └── research/               # 9 peer-reviewed format research papers
└── reports/                    # Model validation markdown cards & comparison CSVs
```

---

## 7. Quick Start & Setup Instructions

### Prerequisites
- **Node.js**: v20.x or higher
- **pnpm**: v9.x or higher
- **Python**: v3.10+ (with `scikit-learn`, `xgboost`, `pandas`, `joblib`, `numpy`)

### 1. Install Dependencies
```bash
# Install Node.js dependencies
pnpm install
```

### 2. Verify Static Types & Automated Tests
```bash
# Run TypeScript compilation check
pnpm run check

# Execute complete Vitest test suite (11 test files, 56 tests)
pnpm test
```

### 3. Build Production Bundle
```bash
# Bundle client Vite assets and compile server ESM
pnpm build
```

### 4. Run the Platform
```bash
# Start in production mode (serves on http://localhost:3000)
pnpm start

# Or start in live development mode with hot reloading
pnpm dev
```

Open your browser at **`http://localhost:3000`** to access the clinical console.

---

## 8. tRPC API & Procedural Architecture

AEGIS exposes an end-to-end type-safe API via `@trpc/server`:

| Router | Procedure | Type | Description |
|---|---|---|---|
| `twin` | `unified` | Query | Returns the 4-partitioned patient digital twin state. |
| `twin` | `compareScenarios` | Mutation | Executes a Windkessel counterfactual drug simulation. |
| `twin` | `refreshML` | Mutation | Triggers Python ML inference across all pipelines. |
| `twin` | `history` | Query | Returns retrospective vital sign time series for charting. |
| `ml` | `registry` | Query | Returns verified model training provenance and metrics. |
| `ml` | `status` | Query | Returns active model status and feature weights. |
| `ml` | `latest` | Query | Returns latest ML predictions and risk scores. |
| `agent` | `tools` | Query | Returns schemas for the 9 AI agent tools. |
| `agent` | `execute` | Mutation | Executes an AI agent tool by name with arguments. |

---

## 9. Clinical Governance & Scientific Disclaimers

> [!IMPORTANT]
> **RESEARCH PROTOTYPE NOTICE**: AEGIS is a biomedical engineering and computer science research prototype. All machine learning predictions, hemodynamic simulations, and risk indices are derived from retrospective benchmark datasets and mathematical models.
> 
> AEGIS is **not cleared or approved by the FDA, EMA, or any national medical device regulatory body** for independent clinical diagnosis, pharmacological prescription, or unsupervised patient treatment. All outputs must be validated by qualified healthcare professionals using standard clinical judgment.

---

<div align="center">
  <b>AEGIS Biomedical Digital Twin Project</b><br>
  Built with React 19 · Three.js · Express · tRPC · Scikit-Learn · VitalDB
</div>

