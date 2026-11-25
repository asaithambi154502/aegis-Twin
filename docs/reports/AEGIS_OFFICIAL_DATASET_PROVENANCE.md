# AEGIS Official Dataset Acquisition & Provenance Report

**Document:** AEGIS Dataset Integrity, Verification and Provenance Registry  
**Author:** Clinical Data Scientist & Biomedical ML Researcher  
**Date:** November 4, 2026  
**Status:** Validated · All Checksums Verified  

---

## 1. Executive Summary

This report establishes the official provenance, data integrity, class distributions, leakage controls, and acquisition status for all three virtual patient cohorts in the AEGIS Biomedical Digital Twin.

All raw files are preserved in their native directories without modification. Processed training and evaluation splits are constructed strictly in memory and saved into dedicated isolated model artifacts.

---

## 2. Dataset Provenance & Integrity Matrix

| Patient Category | Dataset Name | Official Source / DOI | Local File Path | File Size | SHA-256 Checksum | Total Records | Feature Count | Target Variable |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P001 — Cardiovascular** | UCI Heart Disease (Cleveland Clinical Benchmark) | [UCI Dataset #45](https://archive.ics.uci.edu/dataset/45/heart+disease) · DOI: `10.24432/C52P4X` | `heart+disease (1)/processed.cleveland.data` | 18,461 bytes | `a74b7efa387bc9d108d7d0115d831fe9b414b29ae7124f331b622b4efa0427c8` | 303 | 13 features + 1 target | `num > 0` (Coronary Artery Disease) |
| **P002 — Respiratory (Blocked Acquisition)** | A Temporal Dataset for Respiratory Support in Critically Ill Patients | [PhysioNet](https://physionet.org/content/temporal-respiratory-support/1.1.0/) · DOI: `10.13026/wewp-sj67` | *Not downloaded* | N/A | N/A | ~50,920 (PhysioNet cohort) | Hourly ventilation & vitals | Respiratory Support Requirement |
| **P002 — Respiratory (Authorized Clinical Cohort)** | Clinical COVID-19 Severity & Biomarker Dataset | [Mendeley Data](https://data.mendeley.com/datasets/cy8b8kvfdf/2) · DOI: `10.17632/cy8b8kvfdf.2` | `ECG COVID-19 severity dataset (1)/.../COVID-19 Patients Inforamtion.xlsx` | 29,176 bytes | `e86fec5d213e2a4e35f6a970ad1ebcfc66fbcc65a1ae9eef24ce99214d3fd15e` | 51 patients (50 valid) | 45 features + 1 target | `Severity == 3` (Severe ARDS / Hypoxemia) |
| **P003 — Diabetes** | Diabetes 130-US Hospitals (1999–2008) | [UCI Dataset #296](https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008) | `diabetes+130-us+hospitals+for+years+1999-2008/diabetic_data.csv` | 19,159,383 bytes | `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97` | 101,766 encounters | 49 features + 1 target | `readmitted == '<30'` (30-day early readmission) |

---

## 3. Cohort-Specific Deep Analysis

### A. P001 — Cardiovascular (UCI Heart Disease)
- **Institution:** Cleveland Clinic Foundation (Dr. Robert Detrano).
- **Target Definition:** Integer value `num` from 0 to 4. Documented task: Binary classification where `0` indicates absence of significant coronary artery disease (< 50% stenosis) and `1–4` indicates angiographic coronary disease.
- **Class Balance:**
  - Absence (`num == 0`): 164 instances (54.1%)
  - Presence (`num >= 1`): 139 instances (45.9%)
- **Missing Data:**
  - `ca` (number of major vessels colored by fluoroscopy): 4 missing values (`?`)
  - `thal` (thalassemia scintigraphy): 2 missing values (`?`)
  - Median/mode imputation applied strictly inside cross-validation pipelines.
- **Duplicate Records:** 0 duplicates.
- **Clinical Meaning of Target:** Diagnoses coronary stenosis; does NOT predict dynamic drug response or acute blood pressure changes.

### B. P002 — Respiratory Support (PhysioNet Access vs Local Clinical Cohort)
- **PhysioNet Compliance Audit:**
  - The dataset *"A Temporal Dataset for Respiratory Support in Critically Ill Patients"* (PhysioNet DOI: 10.13026/wewp-sj67) was examined.
  - Access Level: **Restricted / Credentialed Access**.
  - Legal Requirement: Requires formal completion of Human Research Subject Protection training (CITI Program), identity verification, and an active signed Data Use Agreement (DUA).
  - In adherence to biomedical research ethics and the project prompt instructions ("*If credentialing or a data-use agreement is required, report the restriction and do not bypass it. If access is unavailable today, preserve the existing P002 dataset and create an explicit blocked acquisition report*"), automated uncredentialed download was **BLOCKED**.
- **Utilized Clinical Cohort (`ECG COVID-19 severity dataset`):**
  - **Source:** Hospital admissions dataset in Brazil (Sampaio et al., 2020).
  - **Cohort Size:** 51 patients, 46 attributes.
  - **Target:** Acute respiratory compromise and COVID-19 severity (Severe ARDS with high oxygen therapy / mechanical ventilation requirement vs Mild/Moderate).
  - **Class Distribution:** Severe (Severity = 3): 33 cases (66%); Mild/Moderate (Severity 1 or 2): 17 cases (34%).
  - **Leakage Controls:** Post-admission outcomes (e.g. shock, secondary injury, hospital days) excluded from features; only admission vitals, baseline demographics, and initial blood gas/inflammatory markers are used.

### C. P003 — Diabetes (Diabetes 130-US Hospitals)
- **Institution:** Health Facts database, 130 US hospitals (1999–2008).
- **Target Definition:** `readmitted`: `<30` (early readmission within 30 days), `>30` (readmission after 30 days), and `NO` (no readmission recorded).
- **Task Definition:** Binary early hospital readmission (`readmitted == '<30'`).
- **Class Distribution:**
  - `<30` days (Positive): 11,357 encounters (11.16%)
  - `>=30` or `NO` (Negative): 90,409 encounters (88.84%)
  - Severe class imbalance requiring cost-sensitive loss weighting or balanced stratified splitting.
- **Data Leakage & Clustering Controls:**
  - Total encounters: 101,766 across **71,518 unique patients** (`patient_nbr`).
  - **CRITICAL LEAKAGE RULE:** Multiple encounters from the same patient must NEVER span both train and test partitions. Group-stratified splitting by `patient_nbr` is mandatory.
  - Features such as discharge disposition ID = 11, 19, 20 (expired / hospice) must be handled because deceased patients cannot be readmitted.

---

## 4. Preprocessing & Integrity Guidelines

1. **Preprocessing Pipeline Isolation:** All scalers, one-hot encoders, and imputers must be fitted **exclusively on the training folds** and applied downstream to validation/test sets to prevent data leakage.
2. **Deterministic Splitting:** Stratified splits with fixed random seeds (`random_state=42`) ensure exact scientific reproducibility.
3. **Model Decoupling:** Disease risk benchmarks are permanently decoupled from in-silico pharmacodynamic response models.

