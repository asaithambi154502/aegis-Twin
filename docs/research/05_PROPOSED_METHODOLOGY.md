# 05. Proposed Methodology

The AEGIS research and engineering methodology comprises six systematic phases:

```
[Phase I: Data Acquisition & Provenance Governance]
  • UCI Cleveland Clinic Heart Disease Benchmark (N=303)
  • Mendeley COVID-19 Clinical Severity Dataset (N=50)
  • UCI Diabetes 130-US Hospitals Inpatient Cohort (N=28,445)
  • VitalDB Open Anesthesia Telemetry Case 1069 (N=120)
                         │
                         ▼
[Phase II: Data Preprocessing & Leakage Elimination]
  • Missing-value imputation (median/mode) on P001/P002
  • Post-admission treatment exclusion to prevent target leakage in P002
  • Grouped patient-level splitting (patient_nbr) on P003
                         │
                         ▼
[Phase III: Multi-Task Machine Learning Development]
  • Candidate benchmarking (Dummy, LogReg, RF, ExtraTrees, XGBoost)
  • Stratified 5-Fold Cross-Validation & Holdout Testing
  • Evaluation: Accuracy, Sensitivity, Specificity, ROC-AUC, PR-AUC, Brier
                         │
                         ▼
[Phase IV: In-Silico Pharmacology & Pharmacodynamics]
  • Category-filtered research scenario catalogue (P001/P002/P003)
  • Tri-phasic mathematical progression model f(t)
  • Medication contraindication and dosage safety gate
                         │
                         ▼
[Phase V: Digital Twin & Telemetry Synchronization]
  • 4-Layer Digital Twin State Partitioning (Observed, Estimated, Predicted, Simulated)
  • 8-Organ physiological stress matrix mapping
  • 3-Mode Telemetry Stream Engine (Mode A, B, C) with 3000ms heartbeat
                         │
                         ▼
[Phase VI: Automated Software Verification & Clinical Audit]
  • 14 Vitest Automated Test Suites (110 Tests, 100% Pass Rate)
  • Real-time server stream probing & latency benchmarking
```
