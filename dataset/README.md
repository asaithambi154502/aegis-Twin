# AEGIS Clinical Datasets & Data Provenance

This directory houses the benchmark clinical research datasets utilized by the **AEGIS Biomedical Digital Twin** for machine learning prognostic model training, calibration, and validation.

---

## Directory Organization

```
dataset/
├── p001_cardiovascular_uci/          # UCI Heart Disease Benchmark (Cleveland Clinic)
├── p002_respiratory_mendeley/        # Mendeley Clinical COVID-19 / Pneumonia ARDS Dataset
├── p003_diabetes_uci/                # UCI Diabetes 130-US Hospitals (1999-2008) EHR Cohort
├── raw/                              # Additional raw clinical cohorts (CKD, ILPD, etc.)
├── heart_disease_cleveland.data      # Preprocessed Cleveland 13-feature matrix (N=303)
├── vitaldb_hypotension.csv           # VitalDB high-frequency arterial telemetry (500Hz)
└── README.md                         # Dataset documentation and provenance manifest
```

---

## 1. Patient 1: Cardiovascular Benchmark (`p001_cardiovascular_uci/`)
- **Benchmark:** UCI Machine Learning Repository — Heart Disease Dataset (Cleveland Clinic Foundation).
- **Principal Investigators:** Robert Detrano, M.D., Ph.D., et al. (1989).
- **Cohort Size:** $N = 303$ clinical records.
- **Features (13):** `age`, `sex`, `cp` (chest pain type), `trestbps` (resting blood pressure), `chol` (serum cholesterol), `fbs` (fasting blood sugar), `restecg`, `thalach` (maximum heart rate), `exang` (exercise angina), `oldpeak` (ST depression), `slope`, `ca` (major fluoroscopy vessels), `thal` (thallium defect).
- **Target Variable:** Binary presence of coronary artery disease ($> 50\%$ vessel diameter stenosis).
- **Class Balance:** 139 positive ($45.9\%$), 164 negative ($54.1\%$).
- **Model Trained:** L2-Regularized Logistic Regression (ROC-AUC $0.9513$, Brier $0.0918$).

---

## 2. Patient 2: Respiratory Severity & ARDS Benchmark (`p002_respiratory_mendeley/`)
- **Benchmark:** Mendeley Data — Clinical, Laboratory and Imaging Dataset of COVID-19 Hospital Admissions.
- **Reference:** Sampaio, V. et al., *Mendeley Data*, DOI: [10.17632/cy8b8kvfdf.2](https://doi.org/10.17632/cy8b8kvfdf.2).
- **Cohort Size:** $N = 50$ adult ICU admissions with acute respiratory distress syndrome (ARDS).
- **Key Biomarkers:** CRP, D-Dimer, Ferritin, LDH, Procalcitonin, PaO2/FiO2 ratio, Platelets, Urea, Creatinine.
- **Target Variable:** Critical respiratory decompensation requiring invasive mechanical ventilation.
- **Class Balance:** 30 positive ($60.0\%$), 20 negative ($40.0\%$).
- **Model Trained:** Calibrated XGBoost with Platt Sigmoid Scaling (5-Fold CV ROC-AUC $0.9317 \pm 0.0612$, Brier $0.0344$).

---

## 3. Patient 3: Diabetic Metabolic Instability Benchmark (`p003_diabetes_uci/`)
- **Benchmark:** UCI Machine Learning Repository — Diabetes 130-US Hospitals for Years 1999–2008.
- **Reference:** Strack, B. et al., "Impact of HbA1c Measurement on Hospital Readmission Rates," *BioMed Research International*, 2014.
- **Cohort Size:** $N = 28,445$ high-validity patient encounters across 10 years of hospital records.
- **Features (14):** `time_in_hospital`, `num_lab_procedures`, `num_procedures`, `num_medications`, `number_outpatient`, `number_emergency`, `number_inpatient`, `number_diagnoses`, `max_glu_serum`, `A1Cresult`, `metformin`, `insulin`, `change`, `diabetesMed`.
- **Target Variable:** Unplanned 30-day all-cause hospital readmission.
- **Class Balance:** 3,184 positive ($11.2\%$), 25,261 negative ($88.8\%$) — extreme 89:11 class imbalance.
- **Model Trained:** Balanced Class-Weighted Logistic Regression (ROC-AUC $0.6511$, PR-AUC $0.1834$ vs. $0.1119$ random baseline, Brier $0.2359$).

---

## 4. High-Frequency Telemetry: VitalDB Intraoperative Dataset
- **Benchmark:** Seoul National University Hospital Open Biosignal Repository (VitalDB).
- **Reference:** Lee, H.C. et al., *Scientific Data*, 2022.
- **Use in AEGIS:** High-frequency (500Hz) arterial pressure waveform playback (Mode B) and continuous hemodynamic validation.
