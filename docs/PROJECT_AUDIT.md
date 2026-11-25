# AEGIS Project Audit Report

**Date:** November 2026  
**Auditor:** Senior AI/ML Engineer, Biomedical Digital Twin Researcher, and Backend/Frontend Architect  
**Repository:** AEGIS — Healthcare Digital Twin Research Platform  
**Baseline Test Status:** 8/8 test suites passing (45/45 vitest tests)  

---

## 1. Executive Summary

AEGIS was created as an interactive demonstration of a Healthcare Digital Twin dashboard featuring 3D anatomical visualization, real-time simulated telemetry, organ risk modeling, and pharmacodynamic drug simulation. 

This audit assesses the codebase against the stringent scientific and engineering criteria outlined in **Master Prompt 1 (Digital Twin Engine, Machine Learning, Datasets, and Backend)** and **Master Prompt 2 (3D Human Hologram, Medical UI/UX, and Interaction)**. 

While the full-stack foundation (Express, tRPC, React 19, Three.js / React Three Fiber, Drizzle ORM) is functional and verified with existing unit tests, the core clinical, ML, and digital twin state mechanics require substantial upgrading from toy/synthetic heuristics to scientifically credible, model-driven, and state-separated components.

---

## 2. Component-by-Component Audit

### 2.1 Backend Architecture & Database Schema
- **Existing Stack:** Node.js / Express, tRPC v11, Drizzle ORM, MySQL2.
- **Database Schema (`drizzle/schema.ts`):**
  - Defines `users`, `patients`, `vital_records`, `digital_twin_state`, `organ_health`, `ai_predictions`, `simulations`, `clinical_alerts`, `organ_damage`, `damage_history`, `ml_predictions`.
  - In-memory fallbacks exist when `DATABASE_URL` is omitted, allowing smooth local prototyping.
  - **Incomplete / Issues:**
    - Lacks explicit database representations for **State Separation** (`OBSERVED_STATE`, `ESTIMATED_STATE`, `PREDICTED_STATE`, `SIMULATED_STATE`).
    - Lacks scenario simulation trajectory persistence (storing step-by-step comparative trajectories between baseline and intervention).
    - AI agent tools are not wired to concrete tRPC / REST endpoints.

### 2.2 Datasets & Machine Learning
- **Status Prior to Audit:**
  - `server/engine/dataset.ts` was generating synthetic vitals with hardcoded random ranges and calling `predictRisk()` to generate risk scores as labels.
  - `server/engine/ml.ts` was training a toy decision stump booster in TypeScript on those circular synthetic labels.
  - No real model artifacts or verified clinical datasets were present in the repository.
- **Datasets Acquired During Audit (Verified from Official Sources):**
  - **P001 (Cardiovascular Classification):** UCI Heart Disease benchmark (`processed.cleveland.data`, `processed.hungarian.data`, `processed.switzerland.data`, `processed.va.data` — 920 total instances, 14 clinical attributes).
  - **P002 (Respiratory Severity):** Mendeley COVID-19 Clinical Severity Dataset (DOI: 10.17632/cy8b8kvfdf.2, `COVID-19 Patients Information.xlsx` with demographics, symptoms, laboratory blood exams, and severity levels).
  - **P003 (Diabetes-Associated Readmission):** UCI Diabetes 130-US Hospitals (101,766 patient encounters, 50 clinical features, 10-year hospital encounter records).
  - **Physiological Telemetry:** VitalDB intraoperative telemetry dataset (`260906_002154.csv` cases and high-frequency wave files `180.csv`, `1069.csv`).
- **Required Implementation:**
  - Build scikit-learn & XGBoost pipelines with stratified k-fold cross-validation, proper imputation, scaling, baseline models (Dummy, Logistic Regression), and comparative models (Random Forest, Extra Trees, XGBoost).
  - Save versioned pipeline artifacts (`.joblib`) with metadata, confusion matrices, ROC/PR curves, and calibration plots.
  - Create `reports/model_validation.md`, `reports/model_comparison.csv`, `reports/dataset_card.md`, and `reports/model_card.md`.
  - Expose Python ML inference via a lightweight micro-service / bridge to tRPC.

### 2.3 Patient State Engine & State Separation
- **Current Behavior:**
  - `server/engine/sync.ts` runs a periodic ticker that simulates vitals and blends them directly with drug simulation effects (`blendVitals`).
  - Observed data, estimated states, and simulated drug interventions are blended together into a single state.
- **Defects Against Prompt Criteria:**
  - Violates the core Digital Twin requirement: *Never overwrite observed values with predictions or simulation outputs.*
- **Required Implementation:**
  - Create a dedicated Patient State Engine distinguishing:
    1. `OBSERVED_STATE`: Raw sensor telemetry or dataset playback with timestamp, quality flag, and provenance.
    2. `ESTIMATED_STATE`: Real-time state estimation (e.g. filtered hemodynamics, estimated vascular resistance).
    3. `PREDICTED_STATE`: Outputs from real ML models with versioning, confidence intervals, and task context.
    4. `SIMULATED_STATE`: Forward-looking hypothetical trajectories from the physiological engine under baseline and intervention scenarios.

### 2.4 Physiological Simulation & Scenario Comparison
- **Current Behavior:**
  - `server/engine/drugs.ts` uses static multipliers (e.g. `heartRate: (v, f) => v * (1 - 0.14 * f)`).
- **Defects:**
  - Static percentage scaling is not a physiological time-stepped dynamical simulation.
  - Does not model physiological differential equations, cardiac output, systemic vascular resistance, or baroreflex feedback.
  - Does not provide baseline vs. intervention scenario trajectory comparison.
- **Required Implementation:**
  - Implement a documented 2-compartment / Windkessel-inspired cardiovascular dynamical simulation:
    - State variables: Mean Arterial Pressure ($MAP$), Heart Rate ($HR$), Stroke Volume ($SV$), Cardiac Output ($CO = HR \times SV / 1000$), Systemic Vascular Resistance ($SVR = 80 \times MAP / CO$).
    - Time-stepped differential/difference equations with documented parameter values, units, and physiological constraints.
    - Run side-by-side: Scenario A (Baseline / No-Intervention) vs Scenario B (Pharmacological Intervention, e.g. Metoprolol $\beta_1$-blockade or Lisinopril ACE inhibition).
    - Provide trajectory comparison endpoints returning timestamped deltas over 60–120 minute horizons.

### 2.5 Clinical Decision Support
- **Current Behavior:**
  - `server/engine/risk.ts` produces alerts from simple thresholds.
- **Required Implementation:**
  - Explicit separation between rule-based guideline alerts (e.g., AHA/ACC hypertension stage 2, severe hypoxemia $SpO_2 < 90\%$) and ML risk predictions.
  - Every alert must document its exact trigger condition, source (`rule` vs `ml`), threshold, and disclaimer ("Research prototype only — not for clinical diagnosis or prescription").

### 2.6 3D Holographic Patient Visualization (Master Prompt 2)
- **Current Behavior (`VirtualPatient3D.tsx`):**
  - Renders simple geometric meshes (spheres, capsules) in a casual wireframe look.
  - Dark navy/cyan theme is partially implemented, but lacks the high-fidelity holographic aesthetic, visible skeletal anatomy, circular platform with concentric segmented rings and tick marks, and floating technical HUD panels.
- **Required Implementation:**
  - Full-body centered transparent cyan human in a T-pose with visible skeletal structure and anatomical landmarks.
  - Multi-tier holographic materials: translucent cyan/blue shading, Fresnel rim lighting, subtle scanlines, emissive organ accents.
  - Procedural luminous platform beneath the feet with rotating concentric rings, segmented radial arcs, and tech ticks.
  - Floating medical HUD panels:
    - **Left Upper:** Patient identity, anatomical region, compact state metadata.
    - **Left Lower:** Physiological telemetry, historical trend mini-charts, units.
    - **Right Upper:** Dynamic cyan waveforms (HR, $SpO_2$, RR, Temp) with explicit data-source tags ("Dataset Playback" vs "Simulated").
    - **Right Lower:** Organ status details, model-derived estimated health, and scenario projection.
  - Full camera controls: OrbitControls, camera viewpoints (Front, Side, Rear, Reset), organ hover and click inspection with smooth transitions.

### 2.7 AI Agent Tools
- **Current Behavior:**
  - `AIChatBox.tsx` performs general LLM chat without structured tool calls to the backend twin state.
- **Required Implementation:**
  - Implement 9 verified backend tool functions:
    1. `get_patient_state(patientId)`
    2. `get_vital_history(patientId, limit)`
    3. `run_risk_prediction(patientId, modelTask)`
    4. `get_model_metadata()`
    5. `run_scenario_simulation(patientId, drugName, dose, horizonMinutes)`
    6. `compare_scenarios(baselineId, interventionId)`
    7. `get_active_alerts(patientId)`
    8. `get_organ_health(patientId)`
    9. `generate_patient_report(patientId)`
  - Tool execution must return genuine data from the Patient State Engine and simulation engine, identifying whether each data point is observed, estimated, predicted, or simulated.

---

## 3. Risks & Mitigations

| Risk | Description | Mitigation Strategy |
| :--- | :--- | :--- |
| **Model Credibility** | Retrospective benchmarks do not equal prospective clinical trials. | Explicitly document validation splits, metrics, limitations, and dataset provenance in `reports/model_validation.md` and `reports/model_card.md`. |
| **State Bleed** | Simulations polluting actual patient records. | Strict architectural separation with immutable `OBSERVED_STATE` and separate `SIMULATED_STATE` tables/records. |
| **WebGL Performance** | Complex 3D shaders or unoptimized meshes causing lag on standard laptops. | Efficient Three.js procedural geometries with shared materials, low draw calls, and automatic fallbacks if WebGL is unavailable. |
| **Data Leakage** | Feature leakage in tabular ML pipelines (e.g. post-treatment labs). | Exclude post-admission / target-leaking variables from training sets; adhere strictly to scikit-learn Pipelines. |

---

## 4. Phased Implementation Roadmap

- **Phase 1: Project Audit & Baseline Tests** *(Completed — documented herein)*
- **Phase 2: Dataset Verification & Real ML Model Training** (P001 Heart Disease, P002 COVID Severity, P003 Diabetes Readmission pipelines, evaluations, artifact generation).
- **Phase 3: Real Inference Integration & ML Service Bridge** (Python microservice / runner + tRPC endpoints).
- **Phase 4: Digital Twin State Separation Engine** (`OBSERVED`, `ESTIMATED`, `PREDICTED`, `SIMULATED`).
- **Phase 5: Time-stepped Cardiovascular Dynamical Simulation & Scenario Comparison** (Windkessel hemodynamics, baseline vs. drug intervention).
- **Phase 6: Reference-Matched Holographic 3D Human & Medical HUD** (T-pose, visible skeleton, concentric ring platform, floating cyan panels, camera controls).
- **Phase 7: Real AI Agent Tool Integration** (9 backend-connected tools).
- **Phase 8: Comprehensive Testing, Research Documentation & Final Verification** (Vitest test suite expansion, docs in `docs/research/`, end-to-end verification).

