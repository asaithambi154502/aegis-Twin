# AEGIS Dataset Cards

## 1. P001 — Cardiovascular Disease Dataset
- **Official Name:** UCI Heart Disease Dataset (Cleveland Clinic Foundation)
- **Repository URL:** [https://archive.ics.uci.edu/dataset/45/heart+disease](https://archive.ics.uci.edu/dataset/45/heart+disease)
- **Creators:** Robert Detrano, M.D., Ph.D. (V.A. Medical Center, Long Beach and Cleveland Clinic Foundation)
- **Year:** 1988
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0)
- **Dataset Composition:**
  - 303 patient records in Cleveland benchmark (920 across all 4 clinical centers).
  - 14 clinical attributes: age, sex, chest pain type (cp), resting blood pressure (trestbps), serum cholesterol (chol), fasting blood sugar (fbs), resting ECG (restecg), max heart rate (thalach), exercise angina (exang), ST depression (oldpeak), ST slope (slope), fluoroscopy vessels (ca), thallium scan (thal).
- **Target Definition:** Angiographic coronary artery disease diagnosis (0: <50% diameter narrowing, 1: >=50% diameter narrowing).
- **Intended Task:** Classification of coronary artery disease presence from non-invasive clinical attributes.
- **Explicit Limitations & Research Notice:**
  - This dataset supports a limited retrospective cross-sectional classification task.
  - It does NOT constitute a full dynamic cardiac Digital Twin.
  - It does NOT validate drug response or longitudinal hemodynamic time-series.

---

## 2. P002 — Respiratory / COVID-19 Clinical Severity Dataset
- **Official Name:** ECG COVID-19 Severity Dataset (Clinical & Laboratory Exams Cohort)
- **Repository URL:** [https://data.mendeley.com/datasets/cy8b8kvfdf/2](https://data.mendeley.com/datasets/cy8b8kvfdf/2)
- **DOI:** 10.17632/cy8b8kvfdf.2
- **Creators:** Pedro Ribeiro, João Alexandre Lobo Marques, Daniel Pordeus, Pedro Miguel Rodrigues et al.
- **Published:** 2024
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0)
- **Dataset Composition:**
  - 50 patient records with complete clinical, vital sign, and laboratory records.
  - Features utilized: Age, Gender, BMI, Admission Heart Rate, Respiration Rate, SatO2, Systolic BP, Diastolic BP, Red Blood Cells, Hemoglobin, Hematocrit, Neutrophils, Leukocytes, Lymphocytes, Platelets, Urea, Creatinine.
- **Target Definition:** COVID-19 Clinical Severity Level: Binary classification of High Severity (Level 3.0: severe/critical with respiratory failure/ICU) vs Mild/Moderate (Levels 1.0 & 2.0).
- **Target Leakage Prevention:**
  - Post-admission treatment procedures recorded in the raw dataset (Invasive Mechanical Ventilation, Non-Invasive Ventilation, Prone Positioning, Septic Shock, ARDS development) are strictly excluded from predictive model inputs because they are consequences/treatments occurring after admission.
- **Explicit Limitations:**
  - Single-center hospital sample with small cohort size (N=50). Confidence intervals are correspondingly wide.
  - Findings demonstrate feasibility for research prototypes, not generalizable diagnostic truth.

---

## 3. P003 — Diabetes 130-US Hospitals 30-Day Readmission Dataset
- **Official Name:** Diabetes 130-US Hospitals for years 1999-2008
- **Repository URL:** [https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008](https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008)
- **Creators:** John Clore, Krzysztof Cios, Jon DeShazo, Beata Strack
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0)
- **Dataset Composition:**
  - 101,766 inpatient encounters across 130 United States hospitals.
  - Features: Demographics, admission type, discharge disposition, admission source, time in hospital, number of lab procedures, procedures, medications, number of outpatient/emergency/inpatient visits, diagnoses count, glycemic testing (HbA1c, glucose serum), diabetic medications.
- **Target Definition:** Unplanned 30-day hospital readmission (`<30` days vs `>30` or `NO`).
- **Leakage Prevention & Group Separation:**
  - Encounters resulting in patient expiration or hospice transfer (`discharge_disposition_id` in 11, 19, 20, 21) are removed since readmission is impossible.
  - Models are trained using `GroupShuffleSplit` and `StratifiedGroupKFold` on `patient_nbr` so multiple visits by the same individual never span train and test sets.
- **Explicit Limitations:**
  - Administrative claims and EHR records from 1999–2008. Practice patterns and diabetic therapies have evolved.
  - Strong class imbalance (~11% 30-day readmissions).

---

## 4. High-Frequency Telemetry Dataset
- **Source:** VitalDB High-Resolution Surgical & ICU Biosignal Database
- **Files Utilized:** `d:\download\260906_002154.csv` (case metadata) and continuous waveform streams (`180.csv`, `1069.csv`).
- **Parameters:** Solar8000 arterial pressure (NIBP_SBP, NIBP_DBP), Heart Rate (HR), Plethysmograph oxygen saturation (PLETH_SPO2), Respiratory Rate (RR), End-Tidal CO2.
- **Provenance Tagging:** When streaming or replaying real patient traces, the AEGIS UI explicitly tags waveforms with `[Dataset Playback: VitalDB]`. When synthetically generated, it tags waveforms as `[Simulated]`.

