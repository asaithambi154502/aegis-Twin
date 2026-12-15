# Dataset Provenance & Model Artifact Inventory

**Audit Scope:** All datasets, training scripts, and serialized model artifacts present in `dataset/`, `engine/ml/`, and `engine/models/`.  
**Verification Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `NOT FOUND`.

---

## 1. Benchmark Datasets in Repository

| Task / Role | Dataset Name & Source URL / DOI | Local File Path(s) | Raw Size | Processed / Used Size | Target Variable | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P001: Cardiovascular** | UCI Heart Disease (Cleveland Clinic Foundation, Detrano et al., 1989) — `https://archive.ics.uci.edu/dataset/45/heart+disease` | `dataset/p001_cardiovascular_uci/processed.cleveland.data` (also `dataset/heart_disease_cleveland.data`) | 303 records, 14 cols | `N = 303` (`242` train / `61` test, 13 features) | `num > 0` (CAD >50% stenosis) | **VERIFIED** |
| **P002: Respiratory / COVID-19** | Mendeley COVID-19 Clinical Severity Dataset (Sampaio et al., 2020) — `DOI: 10.17632/cy8b8kvfdf.2` | `dataset/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx` & `dataset/p002_respiratory_mendeley/...` | 51 rows × 46 cols (1 note row) | `N = 50` (`40` train / `10` test, 17 features, 33 pos / 17 neg) | `COVID-19 Severity level >= 3.0` | **VERIFIED** |
| **P003: Diabetes Readmission** | UCI Diabetes 130-US Hospitals (1999–2008, Strack et al., 2014) — `https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008` | `dataset/p003_diabetes_uci/diabetic_data.csv`, `IDS_mapping.csv` | 101,766 encounters, 71,518 patients, 50 cols | `100,114` after terminal/hospice filter → **`28,445`** encounters across `20,000` sampled patients (`22,703` train / `5,742` test, 15 features) | `readmitted == '<30'` | **VERIFIED** |
| **P004 / Mode B: Telemetry** | VitalDB Intraoperative Telemetry (Seoul National University Hospital, Lee et al., 2022) — `https://vitaldb.net` | `dataset/vitaldb_hypotension.csv`; 30-point Case 1069 series embedded in `engine/dataModes.ts` (L252–283) | `7,793` samples (`p004_metadata.json` L5, 20 patients) | `5,884` train / `1,909` test (`p004_metadata.json` L7–8) | Intraoperative hypotension (`P004`) & sequential Mode B playback | **VERIFIED** |
| **Unused Raw Archives** | Chronic Kidney Disease (`ckd`), Indian Liver Patient Dataset (`ilpd`) | `dataset/raw/chronic_kidney_disease.*`, `dataset/raw/ilpd.*` | Present on disk | Not wired to `infer.py` or `registry.json` | — | **VERIFIED** |

---

## 2. Trained Model Artifacts & Registry Mapping

| Artifact File | Training Script | Model Architecture | Metadata File | Wired into `infer.py`? | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `engine/models/p001_cardiovascular_pipeline.joblib` | `engine/ml/train_hybrid_ensemble.py` (L41–141) | `VotingClassifier` (HistGradientBoosting + L2-LogisticRegression) | `engine/models/p001_metadata.json` | **YES** (`infer.py` L32) | **VERIFIED** |
| `engine/models/p002_respiratory_pipeline.joblib` | `engine/ml/train_hybrid_ensemble.py` (L147–281) | `VotingClassifier` (HistGradientBoosting + L2-LogisticRegression) | `engine/models/p002_metadata.json` | **YES** (`infer.py` L33) | **VERIFIED** |
| `engine/models/p003_diabetes_pipeline.joblib` | `engine/ml/train_hybrid_ensemble.py` (L287–393) | `VotingClassifier` (HistGradientBoosting + L2-LogisticRegression) | `engine/models/p003_metadata.json` | **YES** (`infer.py` L34) | **VERIFIED** |
| `engine/models/p004_hypotension_pipeline.joblib` | `engine/ml/train_p004_hypotension.py` | Logistic Regression (Balanced) + Sigmoid Platt Scaling | `engine/models/p004_metadata.json` | **NO** (not in `infer.py` L31–35 or `registry.json`) | **VERIFIED** |
| `engine/ml/train_p005_renal.py` | `engine/ml/train_p005_renal.py` | — | **NOT FOUND** | **NO** (no `.joblib` or metadata in `engine/models/`) | **NOT FOUND** |

---

## 3. Documentation vs. Code Provenance Mismatches

- `dataset/README.md` (L29, L39–40, L50–51) and `docs/research/08_RESULTS_AND_DISCUSSION.md` (L6–15) describe **older single-model runs** (L2 Logistic Regression for P001, Calibrated XGBoost for P002 with `30 pos / 20 neg`, Balanced Logistic Regression for P003 with `3,184 pos / 25,261 neg`), whereas the actual `.joblib` artifacts and `registry.json` (`version: "2.2.0-HYBRID-ENSEMBLE"`) are all **Hybrid HistGradientBoosting + L2-Logistic Regression** `VotingClassifier` pipelines from `train_hybrid_ensemble.py` (`VERIFIED`).
