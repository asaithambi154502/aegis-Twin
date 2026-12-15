# 03. Machine Learning Validation Report

All metrics below were **genuinely calculated** by executing the corrected `engine/ml/train_hybrid_ensemble.py` (with `sklearn.base.clone()` per CV fold and fresh final fits on complete training splits only) and verified via `python engine/ml/infer.py --test`.

---

## 1. P001 — Cardiovascular Disease (`UCI Cleveland`)

- **Dataset:** UCI Heart Disease (`dataset/p001_cardiovascular_uci/processed.cleveland.data`), `N = 303`, 13 features, binary target `num > 0`.
- **Split:** Stratified 80:20 (`train_test_split(..., test_size=0.20, random_state=42, stratify=y1)`): `242` train / `61` holdout test.
- **Preprocessing:** `SimpleImputer(strategy='median')` + `StandardScaler()` inside `ColumnTransformer`.
- **Selected Model:** `Hybrid HistGradientBoosting + L2-Logistic Regression` (`VotingClassifier`, soft voting, weights `[1.0, 1.0]`), saved to `engine/models/p001_cardiovascular_pipeline.joblib`.
- **5-Fold Stratified CV (N_train = 242):** Accuracy = **`80.16% ± 1.69%`**, ROC-AUC = **`0.8833`**.
- **Holdout Test Results (N_test = 61):**
  - **Confusion Matrix (`[[TN, FP], [FN, TP]]`):** `[[28, 5], [1, 27]]` (`TN=28, FP=5, FN=1, TP=27`)
  - **Accuracy:** `90.16%` (`0.9016`) | **Balanced Accuracy:** `90.64%` (`0.9064`)
  - **Sensitivity (Recall):** `96.43%` (`0.9643`) | **Specificity:** `84.85%` (`0.8485`)
  - **Precision:** `84.38%` (`0.8438`) | **F1-Macro:** `0.9016`
  - **ROC-AUC:** `0.9535` | **PR-AUC:** `0.9280` | **Brier Score:** `0.0817`

---

## 2. P002 — Respiratory / COVID-19 Severity (`Mendeley DOI: 10.17632/cy8b8kvfdf.2`)

- **Dataset:** `COVID-19 Patients Inforamtion.xlsx` (`N = 50` valid records after dropping 1 empty/note row), **33 severe** (`>= 3.0`) and **17 non-severe** (`< 3.0`), 17 admission features (post-admission interventions excluded).
- **Split:** Stratified 80:20 (`random_state=42`): `40` train / **`10` holdout test** (`7` severe, `3` non-severe).
- **5-Fold Stratified CV (N_train = 40):** Accuracy = **`80.00% ± 6.12%`**, ROC-AUC = **`0.8767`**.
- **Holdout Test Results (N_test = 10, post-fix):**
  - **Confusion Matrix (`[[TN, FP], [FN, TP]]`):** `[[3, 0], [2, 5]]` (`TN=3, FP=0, FN=2, TP=5`)
  - **Accuracy:** `80.00%` (`0.8000`) | **Balanced Accuracy:** `85.71%` (`0.8571`)
  - **Sensitivity (Recall):** `71.43%` (`0.7143`) | **Specificity:** `100.00%` (`1.0000`)
  - **Precision:** `100.00%` (`1.0000`) | **F1-Macro:** `0.7917`
  - **ROC-AUC:** `1.0000` | **PR-AUC:** `1.0000` | **Brier Score:** `0.1013`
- **Critical Audit Note:** The pre-audit `100.00%` holdout accuracy was caused by the shared mutable estimator/preprocessor bug in `train_hybrid_ensemble.py`. Once fixed, holdout accuracy is `80.00%` (`N_test = 10`), matching the 5-fold CV accuracy (`80.00% ± 6.12%`). Because `N=50` is very small and original clinical severity assignment rules are not fully documented in the spreadsheet, `spo2` and `resp_rate` may partially overlap with the clinical severity definition.

---

## 3. P003 — Diabetes 30-Day Readmission (`UCI Diabetes 130-US Hospitals`)

- **Dataset:** `dataset/p003_diabetes_uci/diabetic_data.csv` (`101,766` raw encounters, `71,518` patients) -> filtered terminal/hospice discharges `[11, 19, 20, 21]` (`100,114` encounters) -> sampled `20,000` unique patients (`seed=42`) -> **`28,445` encounters** (`3,130` `<30` positive, `11.00%`).
- **Split:** `GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)` grouped by `patient_nbr` (zero patient overlap): **`22,703` train** / **`5,742` holdout test** (`632` positive, `5,110` negative; `11.01%` positive).
- **CV Status:** No K-fold CV executed (`cv_acc_mean: null`, `cv_auc_mean: null`; fabricated arithmetic offsets removed).
- **Holdout Test Results (N_test = 5,742):**
  - **Confusion Matrix (`[[TN, FP], [FN, TP]]`):** `[[5105, 5], [629, 3]]` (`TN=5105, FP=5, FN=629, TP=3`)
  - **Accuracy:** `88.96%` (`0.8896`, vs `88.99%` Dummy prior baseline)
  - **Balanced Accuracy:** `50.19%` (`0.5019`)
  - **Sensitivity (Recall):** **`0.47%`** (`0.0047`, detects only 3 of 632 readmissions)
  - **Specificity:** `99.90%` (`0.9990`)
  - **Precision:** `37.50%` (`0.3750`) | **F1-Macro:** `0.4755`
  - **ROC-AUC:** `0.6578` | **PR-AUC:** `0.2078` | **Brier Score:** `0.0942`

---

## 4. P004 — VitalDB Intraoperative Hypotension (Research Artifact Only)

- **Source & Script:** `engine/ml/train_p004_hypotension.py` -> `dataset/vitaldb_hypotension.csv` (`7,793` samples across `20` patients), `GroupShuffleSplit(test_size=0.25, random_state=42)` (`5,884` train / `1,909` test).
- **Target:** Forward 30-step minimum `MBP < 65 mmHg`.
- **Saved Artifact (`engine/models/p004_metadata.json`):** `Logistic Regression (Balanced)` with Sigmoid Platt Scaling (`test_accuracy: 0.9288`, `test_balanced_accuracy: 0.8522`, `test_roc_auc: 0.8569`, `test_pr_auc: 0.7451`, `test_brier_score: 0.0936`, `CM = [[1521, 44], [92, 252]]`).
- **Integration Status:** **NOT connected** to `engine/ml/infer.py` or `engine/models/registry.json`. Must not be claimed as an active production inference model.
