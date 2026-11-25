# AEGIS Before-Training Repository & System Audit Report

**Document:** AEGIS Digital Twin Pre-Training Forensic Audit  
**Author:** Senior Biomedical AI Researcher & Clinical Data Scientist  
**Date:** November 4, 2026  
**Status:** Audit Completed · Baseline Established  

---

## 1. Executive Summary

This audit establishes the baseline for the machine learning subsystems, official datasets, pharmacological simulation engines, patient context state, and backend inference bridges within the AEGIS Biomedical Digital Twin repository prior to upgrading the ML models and drug simulation modules.

---

## 2. Current Machine Learning Assets & Artifacts

| Task Identifier | Model Type | Serialization | Training Script | Source Dataset | Sample Size | Primary Target |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P001_Cardiovascular` | Extra Trees | `models/p001_cardiovascular_pipeline.joblib` | `ml/train_p001_cardiovascular.py` | UCI Heart Disease (Cleveland) | 303 rows | Binary CAD presence (`num > 0`) |
| `P002_RespiratorySeverity` | Random Forest | `models/p002_respiratory_pipeline.joblib` | `ml/train_p002_respiratory.py` | Mendeley COVID-19 Clinical Severity | 50 rows | Severe vs Mild/Moderate ARDS |
| `P003_DiabetesReadmission` | Logistic Regression (Balanced) | `models/p003_diabetes_pipeline.joblib` | `ml/train_p003_diabetes.py` | UCI Diabetes 130-US Hospitals | 28,445 subset | Early 30-day readmission (`<30`) |
| `P004_Hypotension` | Random Forest | `models/p004_hypotension_pipeline.joblib` | `ml/train_p004_hypotension.py` | VitalDB surgical telemetry | 2,400 points | Acute hypotension (MAP < 65) |
| `P005_Renal` | Gradient Boosting | `models/p005_renal_pipeline.joblib` | `ml/train_p005_renal.py` | UCI Chronic Kidney Disease | 400 rows | CKD classification |

### Model Inference Bridge
- **Script:** `ml/infer.py`
- **Execution:** Node.js child process (`server/engine/mlBridge.ts`) invoking `python ml/infer.py` with JSON standard input/output.
- **Features schema:** Documented in `models/registry.json` and respective `models/p00*_metadata.json` files.

---

## 3. Existing Datasets in Workspace

1. **`heart+disease (1)/` & `data/raw/processed.cleveland.data`:**
   - **Source:** UCI Machine Learning Repository (DOI: 10.24432/C52P4X).
   - **Size:** 303 instances, 14 attributes (13 clinical features + target `num`).
   - **Target:** 0 = absence of disease (164 cases), 1–4 = severity of CAD (139 cases).
2. **`ECG COVID-19 severity dataset (1)/` & `data/raw/covid_mendeley/`:**
   - **Source:** Mendeley Data / Clinical COVID-19 Severity Dataset (DOI: 10.17632/cy8b8kvfdf.2).
   - **Size:** 52 patient rows, 46 clinical columns (demographics, vital signs, blood gases, inflammatory markers, ECG signals).
   - **Target:** COVID-19 Severity Level (1: Mild, 2: Moderate, 3: Severe).
   - **Restricted PhysioNet Dataset Status:** The PhysioNet dataset *"A Temporal Dataset for Respiratory Support in Critically Ill Patients"* (DOI: 10.13026/wewp-sj67) requires credentialed access and a signed Data Use Agreement (DUA). In compliance with ethical data governance rules, acquisition of that restricted cohort is documented as BLOCKED; the attached COVID-19 clinical severity dataset is utilized for respiratory model training.
3. **`diabetes+130-us+hospitals+for+years+1999-2008/` & `data/raw/diabetes_130_us/`:**
   - **Source:** UCI Machine Learning Repository (Dataset #296).
   - **Size:** 101,766 hospital encounters, 50 attributes across 71,518 unique patients.
   - **Target:** `readmitted` (`NO`: 54,864, `>30`: 35,545, `<30`: 11,357).

---

## 4. Patient Context & Database Architecture

- **Canonical Identifiers:**
  - `P001`: Arthur Pendelton, 58y Male, Cardiovascular Focus (UCI Heart Disease / VitalDB).
  - `P002`: Elena Rostova, 64y Female, Respiratory Focus (Mendeley COVID-19 / MIMIC-IV).
  - `P003`: Rajesh Patel, 52y Male, Diabetes-Related Focus (UCI Diabetes / MIMIC-IV).
- **Database Tables:** `patients`, `vital_records`, `predictions`, `simulations`, `organ_health`, `organ_damage`, `clinical_alerts`, `clinical_reports` managed via SQLite and Drizzle ORM.
- **Patient Context Integration:** `client/src/contexts/PatientContext.tsx` maintains the active patient ID, observed telemetry baseline, and isolated `hypotheticalState`.

---

## 5. Drug Simulation Subsystem Audit & Identified Deficiencies

1. **Unfiltered Catalogue:**
   - Currently, `client/src/pages/SimulationPage.tsx` and `server/engine/drugs.ts` expose all 8 catalogued medications to all patients indiscriminately.
   - For example, Albuterol and Insulin are selectable for P001 (Cardiovascular), while Metoprolol is selectable for P002 (Severe Respiratory).
2. **Dosage & Unit Inconsistency:**
   - `server/engine/drugs.ts` defined Insulin with unit `"mL"` and `minDose: 2, maxDose: 10`.
   - When switching from Metoprolol (default dose 50 mg), the UI maintained `50` as the dose input while displaying `Insulin (mL)` with `Max: 10 mL`, creating an invalid "50 mL while showing a maximum of 10" presentation.
   - Insulin in clinical practice is measured in **Units (U)** (e.g. 2–20 U), never in mL.
   - Inhaled corticosteroids like Budesonide are measured in **micrograms (mcg)**.
3. **Conflation of Disease Prediction with Drug Response:**
   - Disease risk models (e.g. readmission risk or CAD diagnosis) do NOT model physiological pharmacodynamics.
   - The pharmacological simulation engine must remain strictly separated: empirical two-compartment differential equations model physiological response, whereas ML classifiers evaluate baseline risk benchmarks.
4. **Unvalidated Drug Handling:**
   - Medications without validated two-compartment differential response models (e.g. Metformin, Budesonide) must clearly state:
     *"Drug-response simulation unavailable — model/data not validated."*

---

## 6. Software & Environment Dependencies

- **Python Runtime:** Python 3.12.10 (AMD64).
- **Core ML Packages:**
  - `scikit-learn`: 1.6.1
  - `pandas`: 3.0.5
  - `xgboost`: 2.1.4
  - `openpyxl`: Installed (supports Excel dataset ingestion)
  - `scipy`: Installed
  - `joblib`: Installed
- **Node.js Environment:** Node.js v20.x, TypeScript v5.x, Vitest v2.1.9, Vite v7.1.9, Three.js, React Three Fiber.

---
*Audit baseline recorded. Proceeding to Phase 2 through Phase 13 execution.*

