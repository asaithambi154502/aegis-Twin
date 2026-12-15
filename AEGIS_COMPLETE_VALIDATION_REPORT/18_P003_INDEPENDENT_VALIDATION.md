# 18. P003 Independent Validation Report

**Model Artifact:** `engine/models/p003_diabetes_pipeline.joblib` (`Hybrid HGB (Balanced) + L2-LR (Balanced)`)  
**Metadata:** `engine/models/p003_metadata.json`

---

## 1. Independent Split & Leakage Verification (`VERIFIED`)
- **Original Dataset:** `101,766` encounters (`71,518` patients).
- **Exclusions:** Terminal/hospice discharges `[11, 19, 20, 21]` removed -> `100,114` encounters.
- **Cohort Sampling:** `20,000` unique patients (`seed=42`) -> `28,445` encounters (`3,130` `<30` readmissions, `11.00%`).
- **Patient-Grouped Split:** `GroupShuffleSplit(test_size=0.20, random_state=42)`:
  - Train: `22,703` encounters (`16,000` unique patients)
  - Holdout Test: `5,742` encounters (`4,000` unique patients, `632` positive / `5,110` negative)
  - **Verified Patient Overlap:** **`0` patients**.

## 2. Training-Only Resampling, Class Weighting & Threshold Tuning
- **Cross-Validation:** `3-fold StratifiedGroupKFold` strictly inside `X3_tr` (`N=22,703`).
- **Threshold `t* = 0.51`:** Selected strictly on **training out-of-fold (`oof_probs`) predictions** maximizing positive F1 subject to `specificity >= 0.60` (`train_hybrid_ensemble.py` L84–97, L347). **Zero test-set threshold tuning.**

## 3. Holdout Evaluation (`N = 5,742`) & Error Trade-off Analysis
- **Confusion Matrix (`t* = 0.51`):** `TN = 3,538`, `FP = 1,572`, `FN = 307`, `TP = 325`.
- **Metrics:** Accuracy `67.28%`, **Sensitivity `51.42%`** (`325/632`, vs `0.47%` pre-audit unweighted model), **Specificity `69.24%`** (`3538/5110`), Precision `17.13%`, Balanced Accuracy `60.33%`, ROC-AUC `0.6545`, PR-AUC `0.2055` (vs `0.1101` Dummy prior baseline), Brier `0.2300`.
- **Why 1,572 FP & 307 FN occur:** With `11.01%` positive prevalence and `ROC-AUC = 0.6545`, class-balanced weighting shifts predicted probabilities upward (`Brier = 0.2300` vs `0.0942` unweighted) so that over half of true readmissions (`325/632`) exceed `0.51`, at the expected cost of `1,572` false positives across `5,110` non-readmitted encounters.
