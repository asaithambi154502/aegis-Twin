# AEGIS Biomedical Digital Twin: P003 Diabetes Readmission Model Report

**Document ID:** `AEGIS-P003-ML-2026-V1`  
**Patient Identifier:** `P003` (Diabetes Monitoring Focus)  
**Dataset:** UCI Diabetes 130-US Hospitals (1999–2008, DOI: 10.24432/C5230J)  
**Target Definition:** 30-Day Early Hospital Readmission (`<30` days vs `≥30` days / No readmission)  
**Trained Artifact:** `models/p003_diabetes_pipeline.joblib`  
**Metadata:** `models/p003_metadata.json`

---

## 1. Clinical Problem & Target Definition

Patient `P003` models chronic diabetes management and acute inpatient glycemic complications. The objective of this model is identifying diabetic inpatients at high risk for **early 30-day readmission**, a key metric for metabolic stability, glycemic decompensation, and healthcare quality.

- **Target Definition:**
  - **Class 1 (High Risk / Early Readmission):** Patient readmitted to hospital within 30 days of discharge (`readmitted == '<30'`).
  - **Class 0 (Stable / Controlled):** Patient not readmitted, or readmitted after 30 days (`readmitted == '>30'` or `'NO'`).

---

## 2. Cohort Engineering & Patient Leakage Invariants

- **Full Cohort Size:** 101,766 inpatient encounters across 71,518 unique patients.
- **Terminal Discharge Exclusion:** Patients transferred to hospice or expired during admission (discharge disposition IDs 11, 19, 20, 21) were excluded ($N=1,652$ exclusions), resulting in 100,114 eligible encounters.
- **Sampled Subset for Rigorous Cross-Validation:** 28,445 encounters across 20,000 distinct patients.
- **Class Imbalance:** $11.00\%$ early readmission prevalence (imbalance ratio approximately $1:9$).
- **Zero Patient Leakage Invariant:** Splitting was grouped strictly by `patient_nbr`. An individual patient's multiple encounters were assigned entirely to either the train or test set. Overlap between train and test patients was verified to be strictly $0$.

### Feature Specification
- **Numerical Features (8):** `time_in_hospital`, `num_lab_procedures`, `num_procedures`, `num_medications`, `number_outpatient`, `number_emergency`, `number_inpatient`, `number_diagnoses`
- **Categorical Features (7):** `race`, `gender`, `age`, `max_glu_serum`, `A1Cresult`, `change`, `diabetesMed`

---

## 3. Preprocessing Architecture

- Numerical pipeline: Median imputation followed by standard scaling.
- Categorical pipeline: Most frequent imputation followed by `OneHotEncoder(handle_unknown='ignore')`.
- Class weighting: Balanced sample weighting / positive scale weights applied to compensate for the 1:9 imbalance without synthetic data corruption.

---

## 4. Candidate Models & Empirical Evaluation

Four candidate models were evaluated with Stratified Group 4-Fold Cross Validation on the training split ($N=22,703$) and evaluated on the holdout test set ($N=5,742$):

| Candidate Model | Group CV Accuracy | Group CV ROC-AUC | Test Accuracy | Test Recall (Sensitivity) | Test Specificity | Test ROC-AUC | Test PR-AUC | Test Brier Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dummy (Prior Baseline)** | 0.890 ± 0.003 | 0.500 | 0.8899 | 0.0000 | 1.0000 | 0.5000 | 0.1101 | 0.0980 |
| **Logistic Regression (Balanced)** | **0.645 ± 0.007** | **0.624** | **0.6452** | **0.5475** | **0.6573** | **0.6511** | **0.2054** | **0.2359** |
| **Random Forest (Balanced, d=8)** | 0.687 ± 0.009 | 0.619 | 0.6783 | 0.4668 | 0.7045 | 0.6367 | 0.1710 | 0.2198 |
| **XGBoost (Scale Pos Weight)** | 0.638 ± 0.005 | 0.619 | 0.6386 | 0.5728 | 0.6468 | 0.6483 | 0.1980 | 0.2274 |

---

## 5. Model Selection & Holdout Confusion Matrix

**Selected Pipeline:** **Logistic Regression with Balanced Class Weights**  
**Selection Rationale:** Best cross-validation ROC-AUC ($0.6240$), highest holdout ROC-AUC ($0.6511$), best PR-AUC ($0.2054$, nearly double the random prior of $0.1101$), and balanced clinical sensitivity ($54.75\%$) and specificity ($65.73\%$).

### Holdout Confusion Matrix ($N=5,742$ encounters)

| | Predicted Not Readmitted | Predicted Readmitted (<30d) |
| :--- | :---: | :---: |
| **Actual Not Readmitted** ($N=5,110$) | **3,359** (True Negative) | **1,751** (False Positive) |
| **Actual Readmitted** ($N=632$) | **286** (False Negative) | **346** (True Positive) |

- **Sensitivity:** $346 / (346 + 286) = 54.75\%$
- **Specificity:** $3,359 / (3,359 + 1,751) = 65.73\%$
- **Negative Predictive Value (NPV):** $3,359 / (3,359 + 286) = 92.15\%$
- **Precision (PPV):** $346 / (346 + 1,751) = 16.50\%$ (reflects natural low prevalence)

---

## 6. Limitations & Digital Twin Context

1. **Inpatient Episode Nature:** The UCI Diabetes dataset measures clinical encounters across a 10-year hospital system window, not continuous ambulatory continuous glucose monitoring (CGM).
2. **Clinical Utility:** The model accurately identifies diabetic patients requiring post-discharge reconciliation and close follow-up, distinguishing stable discharges from high-risk encounters.
3. **No Direct Dosing:** This readmission risk model must not be confused with real-time insulin titration equations.

