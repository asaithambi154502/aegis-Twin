# AEGIS Biomedical Digital Twin: P001 Cardiovascular Model Report

**Document ID:** `AEGIS-P001-ML-2026-V1`  
**Patient Identifier:** `P001` (Cardiovascular Focus)  
**Dataset:** UCI Heart Disease (Cleveland Benchmark, DOI: 10.24432/C52P4X)  
**Task Definition:** Binary coronary artery disease classification (`num > 0` vs `num = 0`)  
**Trained Artifact:** `models/p001_cardiovascular_pipeline.joblib`  
**Metadata:** `models/p001_metadata.json`

---

## 1. Clinical & Analytical Problem Definition

Patient `P001` represents the cardiovascular monitoring cohort in AEGIS. The objective of this predictive module is to estimate coronary artery disease risk given clinical history, resting physiological measurements, and stress test parameters.

The target variable is binary:
- **Class 0 (No significant CAD):** Angiographic disease status `num = 0` (< 50% diameter narrowing in any major vessel).
- **Class 1 (Significant CAD):** Angiographic disease status `num > 0` (≥ 50% diameter narrowing in at least one vessel).

---

## 2. Dataset Cohort & Features

- **Total Sample Size:** 303 complete patient records
- **Class Distribution:** 164 negative cases (54.1%), 139 positive cases (45.9%)
- **Data Split:** 80% Training ($N=242$), 20% Holdout Test ($N=61$), stratified by class.
- **Input Features (13 features):**
  1. `age`: Age in years
  2. `sex`: Sex (1: Male, 0: Female)
  3. `cp`: Chest pain type (1: typical angina, 2: atypical angina, 3: non-anginal pain, 4: asymptomatic)
  4. `trestbps`: Resting blood pressure (mmHg on admission)
  5. `chol`: Serum cholesterol (mg/dL)
  6. `fbs`: Fasting blood sugar > 120 mg/dL (1: true, 0: false)
  7. `restecg`: Resting ECG results (0: normal, 1: ST-T wave abnormality, 2: left ventricular hypertrophy)
  8. `thalach`: Maximum heart rate achieved (bpm)
  9. `exang`: Exercise induced angina (1: yes, 0: no)
  10. `oldpeak`: ST depression induced by exercise relative to rest
  11. `slope`: Slope of the peak exercise ST segment (1: upsloping, 2: flat, 3: downsloping)
  12. `ca`: Number of major vessels (0-3) colored by fluoroscopy
  13. `thal`: Thallium scintigraphy (3: normal, 6: fixed defect, 7: reversible defect)

---

## 3. Preprocessing Pipeline

- **Numerical Imputation:** Median strategy for missing clinical values (ca, thal).
- **Feature Normalization:** Standard z-score scaling (`StandardScaler`) fitted strictly on training data to prevent data leakage.
- **Calibration:** Platt scaling (`CalibratedClassifierCV` via Sigmoid) on top of the candidate estimator.

---

## 4. Candidate Models & Empirical Evaluation

Six candidate algorithms were evaluated under 5-fold Stratified Cross-Validation on the training partition and validated against the isolated 20% holdout test partition ($N=61$):

| Candidate Model | 5-Fold CV Accuracy | 5-Fold CV ROC-AUC | Test Accuracy | Test Recall (Sensitivity) | Test Specificity | Test ROC-AUC | Test PR-AUC | Test Brier Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dummy (Most Frequent)** | 0.541 ± 0.007 | 0.500 | 0.541 | 0.000 | 1.000 | 0.500 | 0.459 | 0.4590 |
| **Logistic Regression (L2)** | **0.826 ± 0.017** | **0.896** | **0.869** | **0.929** | **0.818** | **0.951** | **0.923** | **0.0918** |
| **Support Vector (RBF)** | 0.822 ± 0.021 | 0.883 | 0.852 | 0.893 | 0.818 | 0.944 | 0.915 | 0.1023 |
| **Random Forest (n=80)** | 0.818 ± 0.025 | 0.880 | 0.885 | 0.929 | 0.849 | 0.959 | 0.938 | 0.0962 |
| **Extra Trees (n=80)** | 0.818 ± 0.031 | 0.902 | 0.836 | 0.857 | 0.818 | 0.952 | 0.943 | 0.1091 |
| **XGBoost (n=50)** | 0.794 ± 0.038 | 0.865 | 0.869 | 0.893 | 0.849 | 0.946 | 0.928 | 0.0951 |

---

## 5. Model Selection & Confusion Matrix

**Selected Pipeline:** **Logistic Regression with L2 Regularization ($C=1.0$) and Platt Calibration**  
**Selection Rationale:** Highest cross-validation accuracy ($82.64\%$), high balanced accuracy, and excellent clinical sensitivity ($92.86\%$) on holdout data with minimal overfitting risk and low Brier score ($0.0918$).

### Holdout Confusion Matrix ($N=61$)

| | Predicted Negative (`num=0`) | Predicted Positive (`num>0`) |
| :--- | :---: | :---: |
| **Actual Negative** ($N=33$) | **27** (True Negative) | **6** (False Positive) |
| **Actual Positive** ($N=28$) | **2** (False Negative) | **26** (True Positive) |

- **Sensitivity / Recall:** $26 / (26 + 2) = 92.86\%$
- **Specificity:** $27 / (27 + 6) = 81.82\%$
- **Positive Predictive Value (Precision):** $26 / (26 + 6) = 81.25\%$
- **Balanced Accuracy:** $(92.86\% + 81.82\%) / 2 = 87.34\%$

---

## 6. Limitations & Clinical Research Governance

1. **Retrospective Benchmark:** The Cleveland dataset represents an inpatient/specialty clinical cohort from 1988, not continuous ambulatory IoT telemetry.
2. **Missing Longitudinal Dynamics:** Resting ECG and fluoroscopy vessels (`ca`) are static admission features; real-time fluctuations in heart rate do not alter coronary stenosis anatomy.
3. **Regulatory Notice:** This model is designed for research prototype risk stratification and educational digital twin demonstration; it does not replace diagnostic coronary angiography.

