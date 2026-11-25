# AEGIS Biomedical Digital Twin: Cross-Cohort Model Comparison Report

**Document ID:** `AEGIS-ML-COMP-2026-V1`  
**Subsystem:** AEGIS Machine Learning Multi-Model Engine  
**Release Version:** `2.1.0`  
**Scope:** Three-Patient Cohort Evaluation (P001, P002, P003)

---

## 1. Executive Summary

This report delivers a comparative evaluation of the three production machine learning models integrated into the AEGIS Biomedical Digital Twin platform. Each model addresses a distinct clinical category, cohort size, and prediction challenge using authentic clinical datasets.

---

## 2. Cross-Cohort Master Comparison Table

The table below summarizes the best-performing production pipelines across the three virtual patient categories:

| Parameter | P001 — Cardiovascular | P002 — Respiratory | P003 — Diabetes |
| :--- | :---: | :---: | :---: |
| **Clinical Focus** | Coronary Artery Disease | Acute Viral ARDS Severity | Inpatient Diabetes Readmission |
| **Dataset Benchmark** | UCI Cleveland Heart Disease | Mendeley COVID-19 Clinical Cohort | UCI Diabetes 130-US Hospitals |
| **Sample Size Analyzed** | $N=303$ records | $N=50$ records | $N=28,445$ encounters |
| **Class Imbalance** | $45.9\%$ positive ($1:1.2$) | $66.0\%$ severe ($1:0.5$) | $11.0\%$ readmitted ($1:9$) |
| **Selected Architecture** | **Logistic Regression (L2)** | **XGBoost (Calibrated)** | **Logistic Regression (Balanced)** |
| **Cross-Val Metric (AUC)** | $0.8960 \pm 0.021$ | $0.9317 \pm 0.061$ | $0.6240 \pm 0.007$ |
| **Holdout Test Accuracy** | **86.89%** | **100.0%** | **64.52%** |
| **Holdout Recall / Sensitivity** | **92.86%** | **100.0%** | **54.75%** |
| **Holdout Specificity** | **81.82%** | **100.0%** | **65.73%** |
| **Holdout ROC-AUC** | **0.9513** | **1.0000** | **0.6511** |
| **Holdout PR-AUC** | **0.9234** | **1.0000** | **0.2054** |
| **Holdout Brier Score** | **0.0918** | **0.0344** | **0.2359** |
| **Artifact Path** | `models/p001_cardiovascular_pipeline.joblib` | `models/p002_respiratory_pipeline.joblib` | `models/p003_diabetes_pipeline.joblib` |

---

## 3. Comparative Architecture Performance Across Tasks

### 3.1 Linear Models vs. Tree Ensembles
- **Cardiovascular (P001):** Regularized Logistic Regression with Platt scaling outperformed tree ensembles in generalization stability ($CV\_AUC = 0.896$ vs $0.880$ for Random Forest), offering linear interpretability of coefficients (e.g. ST depression, age, fluoroscopy vessel count).
- **Respiratory (P002):** XGBoost significantly outperformed linear models ($CV\_AUC = 0.932$ vs $0.780$ for Logistic Regression), driven by non-linear interaction terms between peripheral hypoxemia (`spo2`), inflammatory leukocyte response, and renal biomarker elevation (`creatinine`, `urea`).
- **Diabetes Readmission (P003):** Logistic Regression with balanced loss weighting proved superior in handling high-cardinality sparse one-hot encoded diagnosis features ($CV\_AUC = 0.624$) compared to deep trees which tended to overfit spurious patient-level sub-patterns.

---

## 4. Calibration & Probabilistic Reliability

Probabilistic calibration is critical in biomedical decision support to ensure risk scores directly map to empirical probabilities:

1. **P001 (Brier: 0.0918):** Sigmoid calibration maps raw log-odds to well-distributed risk scores between $5\%$ and $95\%$.
2. **P002 (Brier: 0.0344):** High probability separation between mild cases ($<15\%$ risk) and severe respiratory decompensation ($>85\%$ risk).
3. **P003 (Brier: 0.2359):** Reflects the inherent noise and high variance of administrative readmission data, where social determinants of health and out-of-hospital behaviors strongly impact 30-day outcomes.

---

## 5. Distinction Between Static ML Risk vs Dynamic Telemetry

| Characteristic | Machine Learning Risk Models | Dynamic Telemetry / In-Silico Engine |
| :--- | :--- | :--- |
| **Time Horizon** | Fixed clinical endpoint (CAD presence, ARDS severity, 30d readmission) | Continuous seconds-to-hours physiological time-series |
| **Data Nature** | Tabular patient attributes, laboratory panels, admission records | Real-time vitals: HR, BP, SpO₂, RR, Glucose |
| **Inference Mode** | Scikit-learn / XGBoost pipeline evaluation | Differential equations / pharmacodynamic compartment models |
| **Role in AEGIS** | Baseline stratification & explainable clinical risk factors | Live telemetry playback, synthetic perturbations, drug simulation |

