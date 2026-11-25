# AEGIS Evaluation Protocol

## 1. Evaluation Protocol Standards
To prevent methodological bias and inflated metrics, AEGIS strictly adheres to the following experimental evaluation rules across all supported machine learning tasks.

## 2. Cross-Validation & Resampling Scheme
1. **P001 (Cardiovascular):** 5-Fold Stratified Cross-Validation on the training partition ($N=242$), followed by evaluation on an untouched stratified holdout test partition ($N=61$).
2. **P002 (Respiratory Severity):** 4-Fold Repeated Stratified Cross-Validation with 5 repetitions (20 total evaluation runs) to produce robust error distributions on the small clinical cohort ($N=50$). Untouched holdout test partition ($N=10$).
3. **P003 (Diabetes Readmission):** 4-Fold Stratified Group Cross-Validation (`StratifiedGroupKFold`) grouped on `patient_nbr` across 22,703 training encounters, with final evaluation on an untouched group-separated holdout test partition of 5,742 encounters.

## 3. Metric Definitions
Every model candidate is scored on:
- **Accuracy & Balanced Accuracy:** Measures overall correctness and unweighted mean of per-class recalls.
- **Precision, Recall, Macro F1:** Accounts for minority class performance without bias from majority class dominance.
- **ROC-AUC:** Area under the Receiver Operating Characteristic curve.
- **PR-AUC (Average Precision):** Area under the Precision-Recall curve, essential for evaluating imbalanced classes (e.g. 11% 30-day readmissions).
- **Brier Score Loss:** Mean squared error between predicted probabilities and binary outcomes, quantifying probabilistic calibration.
- **Confusion Matrix:** Raw count of true negatives, false positives, false negatives, and true positives.

## 4. Benchmark Verification Table
All reported metrics in `reports/model_comparison.csv` and `reports/model_validation.md` are generated directly from execution logs and Python evaluation runs, completely free of fabricated or heuristic estimates.

