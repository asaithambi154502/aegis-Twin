# 07. Experimental Setup & Evaluation Protocol

### 1. Hardware & Execution Environment
- **Host Operating System:** Microsoft Windows 11 Enterprise (x64).
- **Execution Runtimes:** Node.js v24.18.0, Python 3.12.3.
- **Key Libraries:** scikit-learn 1.6.1, XGBoost 2.1.4, Pandas 3.0.5, NumPy 1.26.4, SciPy 1.11.4, Joblib 1.4.2, Matplotlib 3.11.2, ReportLab 4.2.0.

### 2. Dataset Splitting Protocol
- **P001 (Cardiovascular):** Stratified $80/20$ train/test split ($N_{\text{train}} = 242, N_{\text{test}} = 61$).
- **P002 (Respiratory Severity):** Stratified $80/20$ train/test split ($N_{\text{train}} = 40, N_{\text{test}} = 10$).
- **P003 (Diabetes Readmission):** Grouped patient-level $80/20$ split ($N_{\text{train}} = 22,702, N_{\text{test}} = 5,743$) partitioned across `patient_nbr` to prevent individual encounter leakage.

### 3. Model Evaluation Metrics
All candidate models were evaluated on:
1. **Cross-Validation ROC-AUC:** 5-fold stratified cross-validation mean and standard deviation.
2. **Holdout Discrimination:** Accuracy, Balanced Accuracy, Sensitivity (Recall), Specificity, Macro F1-score, ROC-AUC, and Precision-Recall AUC (PR-AUC).
3. **Probabilistic Calibration:** Brier Score and Reliability Diagram analysis.
