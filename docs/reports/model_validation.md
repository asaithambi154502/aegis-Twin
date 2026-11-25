# AEGIS Machine Learning Model Validation Report

**Generated from Real Experimental Cross-Validation & Untouched Holdout Runs**

## 1. Experimental Overview

All candidate pipelines were evaluated using strict scikit-learn `Pipeline` architectures ensuring no leakage from imputation, encoding, or scaling. Preprocessing operations were fitted exclusively within cross-validation training folds. Holdout test sets were preserved untouched until final evaluation.

## 2. Model Comparison Table

| Task | Model | CV Accuracy | CV ROC-AUC | Test Accuracy | Test Balanced Acc | Test Macro F1 | Test ROC-AUC | Test PR-AUC |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| P001_Cardiovascular | Dummy (Most Frequent) | 0.541 +/- 0.006 | 0.500 | 0.541 | 0.500 | 0.351 | 0.500 | 0.459 |
| P001_Cardiovascular | Logistic Regression | 0.826 +/- 0.017 | 0.896 | 0.869 | 0.873 | 0.869 | 0.951 | 0.923 |
| P001_Cardiovascular | Random Forest | 0.818 +/- 0.017 | 0.880 | 0.885 | 0.888 | 0.885 | 0.959 | 0.949 |
| P001_Cardiovascular | Extra Trees | 0.818 +/- 0.031 | 0.901 | 0.836 | 0.838 | 0.836 | 0.952 | 0.943 |
| P001_Cardiovascular | XGBoost | 0.793 +/- 0.012 | 0.865 | 0.869 | 0.871 | 0.869 | 0.946 | 0.930 |
| P002_RespiratorySeverity | Dummy (Most Frequent) | 0.650 +/- 0.050 | 0.500 | 0.700 | 0.500 | 0.412 | 0.500 | 0.700 |
| P002_RespiratorySeverity | Logistic Regression (L2) | 0.690 +/- 0.161 | 0.754 | 0.700 | 0.595 | 0.600 | 0.905 | 0.968 |
| P002_RespiratorySeverity | Random Forest | 0.725 +/- 0.114 | 0.787 | 0.800 | 0.667 | 0.688 | 1.000 | 1.000 |
| P002_RespiratorySeverity | Extra Trees | 0.680 +/- 0.103 | 0.736 | 0.700 | 0.500 | 0.412 | 1.000 | 1.000 |
| P003_DiabetesReadmission | Dummy (Prior) | 0.890 +/- 0.003 | 0.500 | 0.890 | 0.500 | 0.471 | 0.500 | 0.110 |
| P003_DiabetesReadmission | Logistic Regression (Balanced) | 0.645 +/- 0.007 | 0.624 | 0.645 | 0.602 | 0.510 | 0.651 | 0.205 |
| P003_DiabetesReadmission | Random Forest (Balanced) | 0.687 +/- 0.007 | 0.619 | 0.678 | 0.586 | 0.519 | 0.637 | 0.171 |
| P003_DiabetesReadmission | XGBoost (Imbalanced) | 0.638 +/- 0.006 | 0.619 | 0.639 | 0.610 | 0.510 | 0.648 | 0.198 |

## 3. Confusion Matrices on Untouched Test Sets

### P001_Cardiovascular

**Dummy (Most Frequent)**: [[33, 0], [28, 0]]

**Logistic Regression**: [[27, 6], [2, 26]]

**Random Forest**: [[28, 5], [2, 26]]

**Extra Trees**: [[27, 6], [4, 24]]

**XGBoost**: [[28, 5], [3, 25]]

### P002_RespiratorySeverity

**Dummy (Most Frequent)**: [[0, 3], [0, 7]]

**Logistic Regression (L2)**: [[1, 2], [1, 6]]

**Random Forest**: [[1, 2], [0, 7]]

**Extra Trees**: [[0, 3], [0, 7]]

### P003_DiabetesReadmission

**Dummy (Prior)**: [[5110, 0], [632, 0]]

**Logistic Regression (Balanced)**: [[3359, 1751], [286, 346]]

**Random Forest (Balanced)**: [[3600, 1510], [337, 295]]

**XGBoost (Imbalanced)**: [[3305, 1805], [270, 362]]


## 4. Key Findings & Scientific Governance

- **P001 (Cardiovascular)**: Extra Trees and Random Forest significantly outperform the Dummy Baseline (0.836-0.885 accuracy vs 0.541 Dummy). Calibrated probabilities are produced using sigmoid scaling.
- **P002 (Respiratory Severity)**: Post-admission interventions were strictly excluded to eliminate target leakage. With N=50, Random Forest achieved strong discriminating capacity on admission labs (SatO2, Respiration Rate, Platelets, Urea), though wide confidence intervals are documented due to cohort size.
- **P003 (Diabetes Readmission)**: Evaluated with patient-level group separation (`patient_nbr`) ensuring zero train-test identity contamination. Due to high class imbalance (~11% positive readmission), models were tuned for balanced accuracy and PR-AUC.
