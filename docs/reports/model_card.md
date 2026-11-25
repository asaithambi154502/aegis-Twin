# AEGIS Model Cards

## 1. P001 — Cardiovascular Risk Classifier
- **Model Architecture:** Extra Trees / Random Forest Ensemble with Sigmoid Calibration (`CalibratedClassifierCV`).
- **Pipeline Structure:**
  1. `ColumnTransformer` with `SimpleImputer(strategy='median')` and `StandardScaler()`.
  2. Calibrated ensemble estimator.
- **Input Features (13):** `age`, `sex`, `cp` (chest pain type 1-4), `trestbps` (resting systolic blood pressure), `chol` (cholesterol), `fbs` (fasting blood sugar > 120), `restecg` (resting ECG abnormality), `thalach` (max heart rate), `exang` (exercise angina), `oldpeak` (ST depression), `slope` (ST slope), `ca` (major vessels), `thal` (thallium scan defect).
- **Target Output:** Calibrated probability $[0.0, 1.0]$ of significant coronary stenosis ($\ge 50\%$).
- **Intended Use:** Research-grade cardiovascular risk stratification for the virtual patient state engine.
- **Out-of-Scope Use:** Direct real-world clinical decision-making, acute coronary syndrome triage without physician assessment, prescribing statins or antiplatelets.

---

## 2. P002 — Respiratory Severity Classifier
- **Model Architecture:** Regularized Random Forest Classifier (`max_depth=3`, `n_estimators=60`).
- **Pipeline Structure:**
  1. `ColumnTransformer` with `SimpleImputer(strategy='median')` and `StandardScaler()`.
  2. Regularized Random Forest Classifier.
- **Input Features (17 Admission Features):** `age`, `gender`, `bmi`, `heart_rate`, `resp_rate`, `spo2`, `systolic`, `diastolic`, `red_cells`, `hemoglobin`, `hematocrit`, `neutrophil`, `leukocyte`, `lymphocyte`, `platelets`, `urea`, `creatinine`.
- **Target Output:** Probability of progression to High Severity (COVID Severity Level 3 / ICU / ARDS).
- **Leakage Controls:** Invasive Mechanical Ventilation, Shock, and ARDS outcomes are omitted from model input.
- **Limitations:** Derived from a 50-patient cohort; validation metrics show wide confidence intervals. Demonstrates model-driven risk estimation rather than static heuristics.

---

## 3. P003 — Diabetes 30-Day Hospital Readmission Predictor
- **Model Architecture:** Class-Balanced Random Forest Classifier & XGBoost Classifier.
- **Pipeline Structure:**
  1. `ColumnTransformer`: Numerical features scaled with `StandardScaler()`; Categorical features one-hot encoded with `OneHotEncoder(handle_unknown='ignore')`.
  2. Classifier with inverse class frequency weights (`class_weight='balanced'` / `scale_pos_weight`).
- **Input Features:**
  - *Numerical:* `time_in_hospital`, `num_lab_procedures`, `num_procedures`, `num_medications`, `number_outpatient`, `number_emergency`, `number_inpatient`, `number_diagnoses`.
  - *Categorical:* `race`, `gender`, `age`, `max_glu_serum`, `A1Cresult`, `change`, `diabetesMed`.
- **Target Output:** Probability of early readmission within 30 days of discharge.
- **Ethical & Fairness Considerations:** Race and age are included in the historical benchmark dataset; model outputs must never be used to withhold post-discharge care or allocate fewer transitional resources to protected groups.

---

## 4. Scientific Disclaimer
All AEGIS ML models are trained on retrospective research cohorts for digital twin exploratory simulation and decision support research. Under no circumstances should these predictions replace licensed clinical judgment or be used to autonomously administer medications or dictate patient care.

