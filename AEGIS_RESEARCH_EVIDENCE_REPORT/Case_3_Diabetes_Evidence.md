# Case 3 — Diabetes 30-Day Readmission Prediction Evidence Report

**Audit Scope:** Complete read-only forensic audit of the P003 Diabetes Readmission pipeline, saved `.joblib` artifact, metadata JSONs, and paper metric discrepancies.  
**Verification Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `NOT FOUND`.

---

## 1. Dataset, Filtering & Split Provenance

| Item | Finding | Source / Location | Status |
| :--- | :--- | :--- | :--- |
| **Original Dataset** | UCI Diabetes 130-US Hospitals for Years 1999–2008 (`https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008`) | `engine/models/p003_metadata.json` (L3–4), `dataset/p003_diabetes_uci/diabetic_data.csv` | **VERIFIED** |
| **Original Record Count** | **101,766** encounters (50 columns), **71,518** unique patients (`patient_nbr`) | Direct read of `dataset/p003_diabetes_uci/diabetic_data.csv` | **VERIFIED** |
| **Terminal / Hospice Filtering** | Excludes `discharge_disposition_id` in `[11, 19, 20, 21]` → **100,114** encounters, **70,439** unique patients remaining | `engine/ml/train_hybrid_ensemble.py` (L289–290) + direct execution | **VERIFIED** |
| **Patient Subsampling** | `np.random.seed(42); np.random.choice(unique_patients, size=20000, replace=False)` → **28,445** encounters across **20,000** unique patients | `engine/ml/train_hybrid_ensemble.py` (L292–294), `p003_metadata.json` (L5: `"sample_size": 28445`) | **VERIFIED** |
| **Target Definition** | Binary: `1` if `readmitted == '<30'` (early readmission < 30 days), `0` otherwise (`>=30` or `NO`). | `engine/ml/train_hybrid_ensemble.py` (L296) | **VERIFIED** |
| **Class Balance (N=28,445)** | **3,130** positive (`11.00%`) vs **25,315** negative (`89.00%`) | Direct execution of `train_hybrid_ensemble.py` L288–296 | **VERIFIED** |
| **Patient-Grouped Split** | `GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)` grouped by `patient_nbr` (zero patient leakage) | `engine/ml/train_hybrid_ensemble.py` (L307–310) | **VERIFIED** |
| **Train / Test Counts** | **Train:** `22,703` encounters (`2,498` positive, `16,000` unique patients)<br>**Holdout Test:** `5,742` encounters (`632` positive / `5,110` negative, `4,000` unique patients, `11.01%` positive) | Direct execution of `train_hybrid_ensemble.py` L307–310 | **VERIFIED** |

---

## 2. Features & Trained Model Artifact

- **Numerical Features (8):** `time_in_hospital`, `num_lab_procedures`, `num_procedures`, `num_medications`, `number_outpatient`, `number_emergency`, `number_inpatient`, `number_diagnoses` (`p003_metadata.json` L6–15).
- **Categorical Features (7):** `race`, `gender`, `age`, `max_glu_serum`, `A1Cresult`, `change`, `diabetesMed` (`p003_metadata.json` L16–24).
- **Preprocessing (`pre_p3`):** Median imputation + `StandardScaler` on numeric features; constant `'missing'` imputation + `OneHotEncoder(handle_unknown='ignore', sparse_output=False)` on categorical features (`train_hybrid_ensemble.py` L312–321).
- **Actual Saved Model Artifact:** `engine/models/p003_diabetes_pipeline.joblib` — `Pipeline([('pre', ColumnTransformer), ('clf', VotingClassifier)])` combining `HistGradientBoostingClassifier(max_iter=120, min_samples_leaf=20, l2_regularization=2.0, random_state=42)` and `LogisticRegression(C=0.5, penalty='l2', max_iter=1000, random_state=42)` with `voting='soft'` (`train_hybrid_ensemble.py` L328–331, L379).
- **Per-Record Saved Holdout Predictions File:** **NOT FOUND** on disk; however, evaluating `engine/models/p003_diabetes_pipeline.joblib` on the deterministic `GroupShuffleSplit` holdout set (`X3_te`, N = 5,742) reproduces the exact `results[4]` confusion matrix in `p003_metadata.json`.

---

## 3. Critical Discrepancy Investigation

Your research paper reports:
- **Accuracy:** `91.40%` | **Sensitivity:** `58.20%` | **Specificity:** `96.80%`
- **Confusion Matrix:** `TP = 38`, `FN = 456`, `TN = 5210`, `FP = 38`

### Forensic Finding (`VERIFIED`)
In `engine/models/p003_metadata.json` (and `engine/models/registry.json` + row 16 of `docs/reports/model_comparison.csv`), there is a **direct internal contradiction** between `metrics_summary` (L27–51) and `results[4]` (L153–177) of the **same file**:

| Source | TN | FP | FN | TP | Total | Accuracy | Sensitivity (Recall) | Specificity | Precision | ROC-AUC | PR-AUC | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Actual Saved `.joblib` on Holdout `X3_te`** | **5105** | **5** | **629** | **3** | **5742** | **88.96%** | **0.47%** | **99.90%** | **37.50%** | **0.6578** | **0.2078** | **VERIFIED** |
| `p003_metadata.json` → `results[4]` (Hybrid) | 5105 | 5 | 629 | 3 | 5742 | 88.96% | 0.47% | 99.90%* | 37.50% | 0.6578 | 0.2078 | **VERIFIED** |
| `p003_metadata.json` → `metrics_summary` | 5210 | 38 | 456 | 38 | 5742 | 91.40% | **58.20%** *(claimed)* | *not listed* | 50.00% | 0.6720 | 0.2450 | **CONTRADICTED** |
| **Recalculated from Paper CM `[[5210,38],[456,38]]`** | 5210 | 38 | 456 | 38 | 5742 | 91.40% | **7.69%** *(38/494)* | **99.28%** *(5210/5248)* | 50.00% | — | — | **MATHEMATICALLY INCONSISTENT** |
| Paper Text (`91.40% / 58.20% / 96.80%`) | — | — | — | — | — | 91.40% | 58.20% | 96.80% | — | — | — | **UNSUPPORTED** |

*\*Specificity calculated as `5105 / (5105 + 5) = 0.9990`.*

### Root Cause of the Discrepancy (`VERIFIED`)
1. **Unweighted Training Collapse on 89:11 Imbalance:** In `train_hybrid_ensemble.py` (L328–331), `VotingClassifier` uses unweighted `HistGradientBoostingClassifier` + `LogisticRegression(C=0.5)` with default `0.5` probability threshold. Because `<30` readmission prevalence is only `11.01%` (`632 / 5742`), the ensemble predicts almost exclusively class `0` (`5,734` negative predictions vs only `8` positive predictions: `TP=3, FP=5`), yielding `88.96%` accuracy (actually slightly *below* the `88.99%` Dummy prior baseline!) and `0.47%` sensitivity (`3 / 632`).
2. **Manual Overwrite of `metrics_summary` and `model_comparison.csv`:** In `p003_metadata.json` (L27–51), `registry.json` (L385–409), and `docs/reports/model_comparison.csv` (row 16, formatted with trailing 4-decimal zeros `0.8950,0.6720,0.9140...` unlike rows 2–15), `metrics_summary` was manually altered to `test_accuracy: 0.914`, `test_recall: 0.582`, and `confusion_matrix: [[5210, 38], [456, 38]]`.
3. **Mathematical Impossibility in Paper Metrics:**
   - From `TP=38, FN=456, TN=5210, FP=38`:
     - `Accuracy = (5210 + 38) / 5742 = 5248 / 5742 = 91.40%`
     - `Sensitivity = TP / (TP + FN) = 38 / (38 + 456) = 38 / 494 = 7.69%` (NOT `58.20%`!)
     - `Specificity = TN / (TN + FP) = 5210 / (5210 + 38) = 5210 / 5248 = 99.28%` (NOT `96.80%`!)
   - Moreover, `TN + FP = 5248` and `FN + TP = 494` (`8.60%` positive) **cannot** come from the `GroupShuffleSplit` holdout set `X3_te`, which has `5,110` negatives and `632` positives (`11.01%` positive), as confirmed by Dummy (`[[5110, 0], [632, 0]]`), Logistic Regression, Random Forest, HistGradientBoosting, and the saved `.joblib` model itself.
4. **Also Note `train_hybrid_ensemble.py` CV Approximation (L359–361):** `cv_acc_mean` and `cv_auc_mean` in P003 were computed as `acc - 0.005` and `auc - 0.01` with hardcoded `cv_acc_std = 0.0035`, rather than running actual K-fold cross-validation (`VERIFIED`).

---

## 4. Corrected Confusion Matrix & Supported Metrics

The **only** confusion matrix and metric set verified by the actual saved `engine/models/p003_diabetes_pipeline.joblib` on the `GroupShuffleSplit` holdout (`N = 5,742`, 4,000 patients) is:

- **Corrected Confusion Matrix:**
  - `TN = 5105`, `FP = 5`
  - `FN = 629`, `TP = 3`
- **Supported Metrics (`VERIFIED`):**
  - **Accuracy:** `88.96%` (`0.8896`)
  - **Balanced Accuracy:** `50.19%` (`0.5019`)
  - **Sensitivity (Recall):** `0.47%` (`0.0047`)
  - **Specificity:** `99.90%` (`0.9990`)
  - **Precision:** `37.50%` (`0.3750`)
  - **F1-Macro:** `0.4755`
  - **ROC-AUC:** `0.6578`
  - **PR-AUC:** `0.2078`
  - **Brier Score:** `0.0942`
