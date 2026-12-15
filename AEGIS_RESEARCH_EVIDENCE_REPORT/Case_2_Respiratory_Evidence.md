# Case 2 — Respiratory / COVID-19 Severity Prediction Evidence Report

**Audit Scope:** Complete read-only technical audit of the P002 Respiratory / COVID-19 Severity ML pipeline in `aegis-Twin`.  
**Verification Legend:** `VERIFIED` (directly observed in source/data/model execution) | `PARTIALLY VERIFIED` (observed with caveats or version mismatch) | `NOT FOUND` (absent from repository).

---

## 1. Original Dataset Name & Source

| Item | Finding | Source / Location | Status |
| :--- | :--- | :--- | :--- |
| **Dataset Name** | Mendeley COVID-19 Clinical Severity Dataset (`ECG COVID-19 severity dataset` / `COVID-19 Patients Inforamtion.xlsx`) | `engine/models/p002_metadata.json` (L2–4), `engine/ml/train_hybrid_ensemble.py` (L145–148) | **VERIFIED** |
| **DOI & URL** | `DOI: 10.17632/cy8b8kvfdf.2`, `https://data.mendeley.com/datasets/cy8b8kvfdf/2` | `engine/models/p002_metadata.json` (L3–4), `dataset/README.md` (L35) | **VERIFIED** |
| **Local Data File** | `dataset/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx` (also mirrored in `dataset/p002_respiratory_mendeley/ECG COVID-19 severity dataset/COVID-19 Database/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx`) | `engine/ml/train_hybrid_ensemble.py` (L148), `engine/ml/train_p002_respiratory.py` (L33–36) | **VERIFIED** |

---

## 2. Dataset Record Count, Target Definition & Actual Features

| Item | Finding | Source / Location | Status |
| :--- | :--- | :--- | :--- |
| **Raw Excel Shape** | `(51, 46)` with `header=1` (includes 1 trailing empty/note row) | `pd.read_excel(..., header=1)` on `COVID-19 Patients Inforamtion.xlsx` | **VERIFIED** |
| **Post-Filter Record Count** | **50** valid patient records after `dropna(subset=['COVID-19 Severity level'])` | `engine/ml/train_hybrid_ensemble.py` (L150), `engine/models/p002_metadata.json` (L5: `"sample_size": 50`) | **VERIFIED** |
| **Target Definition** | Binary: `1` if `COVID-19 Severity level >= 3.0` (Severe/ICU), `0` otherwise (Level 1.0/2.0). | `engine/ml/train_hybrid_ensemble.py` (L151), `engine/ml/train_p002_respiratory.py` (L49) | **VERIFIED** |
| **Class Distribution** | **33 positive** (66.0%) vs **17 negative** (34.0%) across N=50 | Executed on `COVID-19 Patients Inforamtion.xlsx` (`df2['target'].value_counts()`) | **VERIFIED** |
| **Documentation Discrepancy** | `dataset/README.md` (L39) claims "30 positive (60.0%), 20 negative (40.0%)"; actual Excel file has **33 positive / 17 negative**. | `dataset/README.md` (L39) vs Excel dataset | **VERIFIED (Discrepancy)** |
| **Actual Features (17)** | `age`, `gender`, `heart_rate`, `resp_rate`, `spo2`, `systolic`, `diastolic`, `bmi`, `red_cells`, `hemoglobin`, `hematocrit`, `neutrophil`, `leukocyte`, `lymphocyte`, `platelets`, `urea`, `creatinine` | `engine/models/p002_metadata.json` (L6–24), `engine/ml/train_hybrid_ensemble.py` (L153–186) | **VERIFIED** |
| **Leakage Prevention** | Post-admission treatments (mechanical ventilation, shock, prone positioning) excluded from `feature_mapping_p2`. | `engine/ml/train_hybrid_ensemble.py` (L153–171), `engine/ml/train_p002_respiratory.py` (L5, L51) | **VERIFIED** |

---

## 3. Data Preprocessing & Missing-Value Handling

- **Type Coercion:** All 17 feature columns are coerced via `pd.to_numeric(..., errors='coerce')` (`engine/ml/train_hybrid_ensemble.py` L189–190).
- **Missing Values Observed in N=50:** `bmi`: 25 missing, `hemoglobin`: 20 missing, `lymphocyte`: 11 missing, `red_cells`: 6 missing, `hematocrit`: 6 missing, `urea`: 6 missing, `creatinine`: 5 missing, `resp_rate`: 1 missing (`VERIFIED` via direct pandas inspection).
- **Pipeline Imputation & Scaling:** `ColumnTransformer` (`pre_p2`) applies `SimpleImputer(strategy='median')` followed by `StandardScaler()` inside the `Pipeline`, ensuring imputation statistics are fit only on training folds (`engine/ml/train_hybrid_ensemble.py` L194–199).

---

## 4. Training and Testing Split

- **Split Method:** `train_test_split(X2, y2, test_size=0.20, random_state=42, stratify=y2)` (`engine/ml/train_hybrid_ensemble.py` L192).
- **Train Set Size:** **40 records** (26 positive, 14 negative) — `VERIFIED`.
- **Holdout Test Set Size:** **10 records** (7 positive, 3 negative) — `VERIFIED`.

---

## 5. Machine Learning Algorithms & Actual Selected Model

Two training scripts exist in `engine/ml/`:
1. **Active Production Pipeline (`engine/ml/train_hybrid_ensemble.py`, L201–281):** Evaluated 5 candidates:
   - `Dummy (Most Frequent)`
   - `Logistic Regression (L2)` (`C=1.0, penalty='l2', max_iter=1000, random_state=42`)
   - `Random Forest` (`n_estimators=80, max_depth=4, random_state=42`)
   - `HistGradientBoosting` (`max_iter=60, min_samples_leaf=3, random_state=42`)
   - `Hybrid HistGradientBoosting + L2-Logistic Regression` (`VotingClassifier([('hgb', ...), ('lr', ...)], voting='soft', weights=[1.0, 1.0])`)
2. **Legacy Script (`engine/ml/train_p002_respiratory.py`):** Evaluated 6 candidates (Dummy, LR, SVC, RF, ExtraTrees, Calibrated XGBoost). Its outputs are **overwritten** by `train_hybrid_ensemble.py`.

- **Actual Selected Model & Artifact:** `Hybrid HistGradientBoosting + L2-Logistic Regression` (`VotingClassifier` inside `Pipeline([('pre', ColumnTransformer), ('clf', VotingClassifier)])`), saved to `engine/models/p002_respiratory_pipeline.joblib` (`VERIFIED` by loading `.joblib` with `joblib.load`).
- **Note on Fit Scope:** In `train_hybrid_ensemble.py` (L217, L266–268), `best_p2_pipe` was fit on the **40-sample training split `X2_tr`** (unlike `train_p002_respiratory.py` L190 which refit on full `X`), which is why running `p002_respiratory_pipeline.joblib` on `X2_te` reproduces the exact holdout Brier score `0.0177` (`VERIFIED`).

---

## 6. Saved Predictions, Probabilities & Confusion Matrix

- **Per-Record Saved Prediction Files on Disk:** **NOT FOUND**. No CSV/JSON file storing row-by-row holdout predictions exists in `engine/models/` or `docs/reports/`. Only aggregate metrics and confusion matrices are stored in `engine/models/p002_metadata.json`, `engine/models/registry.json`, and `docs/reports/model_comparison.csv`.
- **Reproduced Holdout Predictions (N = 10)** from `engine/models/p002_respiratory_pipeline.joblib` on `X2_te` (`VERIFIED`):
  - `y_true`: `[0, 1, 0, 1, 1, 1, 1, 1, 0, 1]`
  - `y_pred`: `[0, 1, 0, 1, 1, 1, 1, 1, 0, 1]`
  - `y_prob` (class 1): `[0.1516, 0.9995, 0.2038, 0.8273, 0.9835, 0.9689, 0.9875, 0.9973, 0.0239, 0.7157]`
- **Confusion Matrix (`[[TN, FP], [FN, TP]]`)** (`engine/models/p002_metadata.json` L41–50, `VERIFIED`):
  - `TN = 3`, `FP = 0`, `FN = 0`, `TP = 7` (Total = **10**).

---

## 7. Holdout & Cross-Validation Metrics

### Holdout Test Set Metrics (N_test = 10) — `VERIFIED` (`p002_metadata.json` L27–51 & L153–177)
- **Accuracy:** `1.0` (100.00%)
- **Balanced Accuracy:** `1.0` (100.00%)
- **Sensitivity (Recall):** `1.0` (100.00%) (`7 / 7`)
- **Specificity:** `1.0` (100.00%) (`3 / 3`) — derived from `TN / (TN + FP) = 3 / 3`
- **Precision:** `1.0` (100.00%) (`7 / 7`)
- **F1-Macro:** `1.0`
- **ROC-AUC:** `1.0`
- **PR-AUC:** `1.0`
- **Brier Score:** `0.0177`

### 5-Fold Stratified Cross-Validation Results (N_train = 40) — `VERIFIED`
Configured via `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)` on `X2_tr` (`train_hybrid_ensemble.py` L219–230):

| Model | CV Accuracy (Mean ± Std) | CV ROC-AUC (Mean) | Holdout Acc (N=10) | Source |
| :--- | :--- | :--- | :--- | :--- |
| Dummy (Most Frequent) | `0.6500 ± 0.0500` | `0.5000` | `0.7000` | `p002_metadata.json` L54–76 |
| Logistic Regression (L2) | `0.7250 ± 0.1458` | `0.7800` | `1.0000` | `p002_metadata.json` L79–101 |
| Random Forest | `0.8000 ± 0.1000` | `0.8800` | `0.9000` | `p002_metadata.json` L104–126 |
| HistGradientBoosting | `0.8000 ± 0.0612` | `0.9133` | `1.0000` | `p002_metadata.json` L129–151 |
| **Hybrid HGB + L2-LR (Selected)** | **`0.8000 ± 0.0612`** | **`0.8767`** | **`1.0000`** | `p002_metadata.json` L154–176 |

---

## 8. Does Reported 100% Accuracy Come from a 10-Record Holdout Test Set?

**YES — VERIFIED.**  
The `1.0` (100%) accuracy, sensitivity, specificity, precision, F1-macro, ROC-AUC, and PR-AUC come **directly from the 10-record holdout split (`X2_te`: 7 positive, 3 negative)** (`train_hybrid_ensemble.py` L192, L232–243). On 5-fold stratified cross-validation over the 40 training records, the selected Hybrid model achieved **`80.00% ± 6.12%` accuracy** and **`0.8767` ROC-AUC** (`p002_metadata.json` L30–32), which is the more realistic generalization estimate for `N = 50`.
