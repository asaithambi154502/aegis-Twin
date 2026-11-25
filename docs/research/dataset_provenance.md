# AEGIS Dataset Provenance & Data Acquisition

## 1. Verified Clinical Datasets
AEGIS incorporates four authentic biomedical datasets acquired from official repositories for model training, validation, and telemetry playback.

### 1.1 P001 — Cardiovascular Disease Benchmark (UCI Heart Disease)
- **Official Repository:** UCI Machine Learning Repository (Dataset ID: 45)
- **URL:** [https://archive.ics.uci.edu/dataset/45/heart+disease](https://archive.ics.uci.edu/dataset/45/heart+disease)
- **Creators:** Robert Detrano, M.D., Ph.D. (VA Medical Center, Long Beach & Cleveland Clinic Foundation).
- **Files Acquired & Verified:** `processed.cleveland.data`, `processed.hungarian.data`, `processed.switzerland.data`, `processed.va.data`, `heart-disease.names`.
- **Primary Evaluation Benchmark:** Cleveland cohort (303 patients, 14 clinical features).
- **Target:** Angiographic coronary artery disease diagnosis (0: <50% stenosis, 1: >=50% stenosis).

### 1.2 P002 — Respiratory / COVID-19 Clinical Severity Dataset (Mendeley Data)
- **Official Repository:** Mendeley Data
- **DOI:** 10.17632/cy8b8kvfdf.2
- **URL:** [https://data.mendeley.com/datasets/cy8b8kvfdf/2](https://data.mendeley.com/datasets/cy8b8kvfdf/2)
- **Creators:** Pedro Ribeiro, João Alexandre Lobo Marques, Daniel Pordeus, Pedro Miguel Rodrigues et al.
- **Files Acquired & Verified:** `COVID-19 Patients Inforamtion.xlsx` (50 clinical cases).
- **Target:** Clinical Severity Level (High Severity Level 3 vs Mild/Moderate Levels 1 & 2).
- **Leakage Controls:** Invasive Mechanical Ventilation, Shock, and ARDS outcomes are strictly omitted from input features as post-admission treatments.

### 1.3 P003 — Diabetes 130-US Hospitals 30-Day Readmission Dataset (UCI)
- **Official Repository:** UCI Machine Learning Repository (Dataset ID: 296)
- **URL:** [https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008](https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008)
- **Creators:** John Clore, Krzysztof Cios, Jon DeShazo, Beata Strack.
- **Files Acquired & Verified:** `diabetic_data.csv` (101,766 inpatient encounters across 130 US hospitals), `IDs_mapping.csv`.
- **Target:** Early unplanned hospital readmission within 30 days (`<30` days vs `>30` or `NO`).
- **Grouping Strategy:** Grouped by `patient_nbr` to ensure zero patient leakage between train and test folds. Terminal discharges (expired / hospice) are excluded.

### 1.4 High-Resolution Telemetry Dataset (VitalDB)
- **Official Repository:** VitalDB (Open-Access Clinical & Biosignal Database)
- **Files:** `d:\download\260906_002154.csv` (case demographic & surgical outcomes) and high-frequency waveforms (`180.csv`, `1069.csv`).
- **Channels:** Solar8000 non-invasive arterial pressures (NIBP_SBP, NIBP_DBP), Heart Rate (HR), Plethysmograph oxygen saturation (PLETH_SPO2), Respiratory Rate (RR).

