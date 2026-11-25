# AEGIS Biomedical Digital Twin
## Report 03: Dataset & Data Quality Validation

**Date:** November 5, 2026  
**Scope:** Dataset Provenance, Feature Definitions, Missingness Audit & Leakage Investigation  
**Reference Visuals:**  
- `reports/visuals/02_dataset_overview.png`  
- `reports/visuals/03_class_distribution.png`  
- `reports/visuals/04_missing_values.png`  
- `reports/visuals/05_feature_correlation.png`  
**Validation Status:** Passed with Documented Clinical Limitations  

---

### 1. Cohort Dataset Provenance & Characteristics

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      AEGIS CLINICAL BENCHMARK COHORTS                       │
├────────────────────┬────────────────────┬───────────────────────────────────┤
│ Cohort             │ Source Benchmark   │ Formal Citation / DOI             │
├────────────────────┼────────────────────┼───────────────────────────────────┤
│ P001: Cardiovasc.  │ UCI Heart Disease  │ Detrano et al. (1989), Am J Card. │
│                    │ (Cleveland Clinic) │ DOI: 10.24432/C52P4X              │
├────────────────────┼────────────────────┼───────────────────────────────────┤
│ P002: Respiratory  │ Mendeley COVID-19  │ Sampaio et al. (2020), Mendeley   │
│                    │ Clinical Severity  │ DOI: 10.17632/cy8b8kvfdf.2        │
├────────────────────┼────────────────────┼───────────────────────────────────┤
│ P003: Diabetes     │ UCI Diabetes 130-US│ Strack et al. (2014), BioMed Res. │
│                    │ (10-Year Inpatient)│ DOI: 10.1155/2014/781670          │
├────────────────────┼────────────────────┼───────────────────────────────────┤
│ Mode B Playback    │ VitalDB Open Anesth│ Lee et al. (2022), Sci Data       │
│                    │ (Case 1069 Telemet)│ DOI: 10.1038/s41597-022-01411-5   │
└────────────────────┴────────────────────┴───────────────────────────────────┘
```

---

### 2. Deep Dive: Patient Cohort Specifications

#### 2.1 P001 — Cardiovascular (UCI Cleveland Clinic Benchmark)
- **Sample Size:** $N = 303$ patient examinations.
- **Features (13 clinical predictors):**
  1. `age`: Age in years.
  2. `sex`: Biological sex ($1 = 	ext{male}, 0 = 	ext{female}$).
  3. `cp`: Chest pain type (typical angina, atypical angina, non-anginal pain, asymptomatic).
  4. `trestbps`: Resting blood pressure on admission (mmHg).
  5. `chol`: Serum cholesterol in mg/dL.
  6. `fbs`: Fasting blood sugar $> 120	ext{ mg/dL}$ ($1 = 	ext{true}, 0 = 	ext{false}$).
  7. `restecg`: Resting ECG results (normal, ST-T wave abnormality, ventricular hypertrophy).
  8. `thalach`: Maximum heart rate achieved during exercise stress.
  9. `exang`: Exercise-induced angina ($1 = 	ext{yes}, 0 = 	ext{no}$).
  10. `oldpeak`: ST depression induced by exercise relative to rest.
  11. `slope`: Slope of peak exercise ST segment.
  12. `ca`: Number of major vessels ($0-3$) colored by fluoroscopy.
  13. `thal`: Thallium scintigraphy ($3 = 	ext{normal}, 6 = 	ext{fixed defect}, 7 = 	ext{reversible defect}$).
- **Target Definition:** Binary coronary artery disease: `num > 0` ($0 = 	ext{absence } [< 50\%	ext{ diameter narrowing}], 1 = 	ext{presence } [\ge 50\%	ext{ narrowing}]$).
- **Class Balance:** 164 negative ($54.1\%$), 139 positive ($45.9\%$) — well balanced.
- **Missing Values:** Only 4 instances in `ca` ($1.3\%$) and 2 instances in `thal` ($0.7\%$), cleanly imputed via median/mode.
- **Scientific Limitation:** Historical 1988 exercise test benchmark; does not represent continuous bedside telemetry. Pulse oximetry and temperature were unmeasured in the 1988 protocol and are honestly marked `"Not available"`.

#### 2.2 P002 — Respiratory (Mendeley COVID-19 ARDS Severity Dataset)
- **Sample Size:** $N = 50$ adult admissions with complete clinical records.
- **Features (17 baseline markers):** Age, gender, admission heart rate, respiratory rate, room-air SpO₂, systolic BP, diastolic BP, BMI, red blood cells, hemoglobin, hematocrit, neutrophils, leukocytes, lymphocytes, platelets, serum urea, serum creatinine.
- **Target Definition:** Acute clinical severity / ICU requirement: `severe = 1` vs. `moderate = 0`.
- **Class Balance:** 15 moderate ($30.0\%$), 35 severe ($70.0\%$).
- **Target Leakage Prevention:** Post-admission interventions (mechanical ventilation, prone positioning, vasopressor administration) were strictly excluded from the feature matrix to eliminate retrospective leakage.
- **Scientific Limitation:** Small sample cohort ($N=50$) yielding wide confidence intervals in holdout validation. Findings reflect acute viral pneumonitis and must not be extrapolated to non-viral respiratory conditions without external recalibration.

#### 2.3 P003 — Diabetes (UCI Diabetes 130-US Hospitals Cohort)
- **Sample Size:** $N = 28,445$ patient encounters (filtered from 101,766 total hospitalizations).
- **Features (15 clinical & administrative predictors):** Time in hospital, number of lab procedures, number of procedures, number of medications, outpatient visits, emergency encounters, inpatient visits, number of diagnoses, race, gender, age category, maximum serum glucose, HbA1c result, medication change, diabetes medication prescribed.
- **Target Definition:** Early 30-day hospital readmission: `<30` days ($1 = 	ext{early readmission}$) vs. `>30` or `NO` ($0 = 	ext{no early readmit}$).
- **Class Balance:** 25,299 negative ($88.9\%$), 3,146 positive ($11.1\%$) — heavily imbalanced.
- **Leakage Prevention:** Grouped patient-level splitting applied across `patient_nbr` so multiple hospitalizations from the same individual never spanned train and test splits.
- **Scientific Limitation:** Administrative retrospective dataset; predicts 30-day readmission risk, not continuous real-time glucose drift.

---

### 3. Data Quality & Preprocessing Assessment

1. **Correlation Analysis:** Pearson correlation matrix (`reports/visuals/05_feature_correlation.png`) confirms that fluoroscopy vessel count ($r = 0.46$), ST depression ($r = 0.42$), and maximum heart rate ($r = -0.42$) provide strong linear signals for cardiovascular stenosis.
2. **Missingness Audit:** No hidden default values or fabricated imputations exist in the production runtime. Mode A serves authenticated record values directly.
