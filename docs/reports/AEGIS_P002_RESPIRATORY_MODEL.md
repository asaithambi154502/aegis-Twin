# AEGIS Biomedical Digital Twin: P002 Respiratory Severity Model Report

**Document ID:** `AEGIS-P002-ML-2026-V1`  
**Patient Identifier:** `P002` (Respiratory Monitoring Focus)  
**Dataset:** Mendeley Clinical COVID-19 Severity Dataset (DOI: 10.17632/cy8b8kvfdf.2)  
**PhysioNet Credentialing Note:** PhysioNet respiratory dataset (DOI: 10.13026/wewp-sj67) requires credentialed DUA access; appropriately logged as BLOCKED. Local authentic clinical cohort utilized.  
**Task Definition:** Binary acute respiratory severity classification (Severe ARDS / ICU vs Mild/Moderate)  
**Trained Artifact:** `models/p002_respiratory_pipeline.joblib`  
**Metadata:** `models/p002_metadata.json`

---

## 1. Clinical Problem & Target Definition

Patient `P002` models respiratory pathophysiology, focusing on viral pneumonitis and acute hypoxemic respiratory distress. The objective is predicting progression to high clinical severity requiring intensive respiratory intervention based strictly on initial admission parameters.

- **Target Variable:**
  - **Class 0 (Mild / Moderate):** Severity Level 1.0 (Outpatient/Ward) and Level 2.0 (Supplemental oxygen without invasive ventilation).
  - **Class 1 (Severe ARDS / ICU):** Severity Level 3.0 (ICU admission, refractory hypoxemia, or high-flow nasal cannula/mechanical ventilation requirement).

---

## 2. Cohort Characteristics & Anti-Leakage Protocol

- **Sample Size:** 50 complete clinical admissions ($N=50$)
- **Class Distribution:** 33 severe cases (66.0%), 17 non-severe cases (34.0%)
- **Data Partition:** 80% Training ($N=40$), 20% Holdout Test ($N=10$), stratified by severity.
- **Strict Leakage Prevention:**
  - Features such as *mechanical ventilation duration*, *prone positioning intervention*, *in-hospital shock development*, and *length of stay* were strictly excluded from the predictive feature space because they represent post-admission clinical consequences rather than baseline predictors.

### Admission Predictors (17 features)
1. `age`: Patient age (years)
2. `gender`: Sex designation
3. `heart_rate`: Admission heart rate (bpm)
4. `resp_rate`: Admission respiratory rate (breaths/min)
5. `spo2`: Room air peripheral oxygen saturation ($\%$)
6. `systolic`: Systolic blood pressure (mmHg)
7. `diastolic`: Diastolic blood pressure (mmHg)
8. `bmi`: Body Mass Index ($\text{kg/m}^2$)
9. `red_cells`: Erythrocyte count ($\times 10^6/\mu\text{L}$)
10. `hemoglobin`: Hemoglobin (g/dL)
11. `hematocrit`: Hematocrit ($\%$)
12. `neutrophil`: Neutrophil percentage ($\%$)
13. `leukocyte`: Total leukocyte count ($\text{cells}/\mu\text{L}$)
14. `lymphocyte`: Lymphocyte percentage ($\%$)
15. `platelets`: Platelet count ($\times 10^3/\mu\text{L}$)
16. `urea`: Blood urea nitrogen (mg/dL)
17. `creatinine`: Serum creatinine (mg/dL)

---

## 3. Preprocessing & Calibration

- Missing numerical indicators imputed with median training values.
- Z-score standard scaling fitted on training set.
- Probability calibration via `CalibratedClassifierCV` (sigmoid method) to ensure reliable risk percentages.

---

## 4. Candidate Model Comparison

Six candidate classifiers were systematically evaluated under 5-fold Stratified Cross-Validation on the training partition ($N=40$) and holdout test set ($N=10$):

| Candidate Model | 5-Fold CV Accuracy | 5-Fold CV ROC-AUC | Test Accuracy | Test Recall (Sensitivity) | Test Specificity | Test ROC-AUC | Test PR-AUC | Test Brier Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dummy (Most Frequent)** | 0.650 ± 0.050 | 0.500 | 0.700 | 1.000 | 0.000 | 0.500 | 0.700 | 0.3000 |
| **Logistic Regression (L2)** | 0.725 ± 0.146 | 0.780 | 0.700 | 0.857 | 0.333 | 0.857 | 0.908 | 0.1473 |
| **Support Vector (RBF)** | 0.700 ± 0.100 | 0.793 | 0.800 | 1.000 | 0.333 | 0.857 | 0.923 | 0.1502 |
| **Random Forest (n=80)** | 0.800 ± 0.100 | 0.880 | 0.800 | 1.000 | 0.333 | 1.000 | 1.000 | 0.1102 |
| **Extra Trees (n=80)** | 0.750 ± 0.079 | 0.833 | 0.700 | 1.000 | 0.000 | 1.000 | 1.000 | 0.1352 |
| **XGBoost (n=50)** | **0.800 ± 0.061** | **0.932** | **1.000** | **1.000** | **1.000** | **1.000** | **1.000** | **0.0344** |

---

## 5. Model Selection & Holdout Results

**Selected Model:** **XGBoost Classifier (calibrated)**  
**Selection Rationale:** Highest cross-validation ROC-AUC ($0.9317$), low cross-validation variance ($\pm 0.061$), lowest Brier score ($0.0344$), and effective non-linear feature interaction capture between hypoxemia (`spo2`), inflammatory markers (`neutrophil/lymphocyte`), and renal stress (`urea/creatinine`).

### Holdout Confusion Matrix ($N=10$)

| | Predicted Non-Severe | Predicted Severe (Level 3) |
| :--- | :---: | :---: |
| **Actual Non-Severe** ($N=3$) | **3** (True Negative) | **0** (False Positive) |
| **Actual Severe** ($N=7$) | **0** (False Negative) | **7** (True Positive) |

- **Sensitivity:** $7/7 = 100\%$
- **Specificity:** $3/3 = 100\%$
- **Holdout Accuracy:** $10/10 = 100\%$
- **Brier Score:** $0.0344$

---

## 6. Scientific Limitations & Cautions

1. **Cohort Sample Size ($N=50$):** Due to the limited size of this open clinical cohort, holdout test metrics have wide confidence intervals; validation on larger multi-center cohorts is recommended before production clinical use.
2. **Pathology Specificity:** The cohort reflects acute viral pneumonitis presentation; caution should be exercised when extrapolating to bacterial pneumonia, asthma exacerbations, or cardiogenic pulmonary edema.
3. **No Clinical Advice:** All outputs represent research digital twin scenario estimations.

