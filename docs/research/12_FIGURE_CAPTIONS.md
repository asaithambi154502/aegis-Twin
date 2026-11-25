# 12. Figure Captions

The following 25 figures correspond to the visual evidence generated in `reports/visuals/`:

- **Figure 1:** `01_system_architecture.png` — *Multi-Tier System Architecture.* Decoupled layout showing Clinical Data Ingestion, DataModes Telemetry Engine, Ingestion & Quality Gate, Persistence Tier, AI/ML Inference Gateway, In-Silico Pharmacology Engine, and Interactive 3D Digital Twin UI.
- **Figure 2:** `02_dataset_overview.png` — *Dataset Cohort Scale Comparison.* Comparative log-scale record volume across UCI Cleveland ($N=303$), Mendeley COVID-19 ($N=50$), UCI Diabetes 130-US ($N=28,445$), and VitalDB ($N=120$).
- **Figure 3:** `03_class_distribution.png` — *Cohort Target Imbalance Profiles.* Binary distribution across P001 ($54\%:46\%$), P002 ($30\%:70\%$), and P003 early readmission ($89\%:11\%$).
- **Figure 4:** `04_missing_values.png` — *Missingness Attribution Matrix.* Honest documentation of absent variables across benchmark protocols (e.g. SpO₂ and Temperature in 1988 Cleveland benchmark).
- **Figure 5:** `05_feature_correlation.png` — *P001 Correlation Heatmap.* Pearson correlation matrix demonstrating strong linear associations between fluoroscopy vessels, ST depression, max heart rate, and CAD presence.
- **Figure 6:** `06_model_comparison.png` — *Machine Learning Candidate Architecture Evaluation.* Comparative ROC-AUC and Brier scores across Dummy, Logistic Regression, Random Forest, Extra Trees, and XGBoost.
- **Figure 7:** `07_confusion_matrices.png` — *Empirical Holdout Confusion Matrices.* Contingency tables for P001 ($86.89\%$), P002 ($100.0\%$), and P003 ($64.52\%$).
- **Figure 8:** `08_roc_curves.png` — *Receiver Operating Characteristic (ROC) Validation Curves.* Empirical curves demonstrating holdout discrimination against random chance.
- **Figure 9:** `09_precision_recall_curves.png` — *Precision-Recall (PR) Curves.* PR curves highlighting model sensitivity and positive predictive value against cohort prevalence baselines.
- **Figure 10:** `10_calibration_curves.png` — *Reliability & Probability Calibration Curves.* Observed fraction of positive outcomes plotted against predicted probabilities with annotated Brier scores.
- **Figure 11:** `11_feature_importance.png` — *Feature Attribution Analysis.* Logistic regression odds ratios for P001 and relative gain importance for P002.
- **Figure 12:** `12_research_methodology_flowchart.png` — *Scientific Research Methodology Flowchart.* End-to-end experimental workflow from data acquisition to automated clinical verification.
- **Figure 13:** `13_data_preprocessing_pipeline.png` — *Data Preprocessing & Validation Flow.* Sequential pipeline illustrating imputation, categorical encoding, Z-score standardization, and leakage gates.
- **Figure 14:** `14_live_telemetry_flow.png` — *Three-Mode Telemetry Stream Architecture.* Ingestion separation across Mode A (Benchmark), Mode B (VitalDB Playback), and Mode C (Simulated In-Silico Drift).
- **Figure 15:** `15_ecg_waveform.png` — *Synthesized Lead II Electrocardiogram.* Time-series waveform modeling P wave, QRS complex, and T wave synchronized at $\text{HR} = 75\text{ bpm}$.
- **Figure 16:** `16_ppg_waveform.png` — *Photoplethysmogram (PPG) Pulse Waveform.* Arterial pulse contour showing systolic peak, dicrotic notch, and diastolic runoff.
- **Figure 17:** `17_respiratory_waveform.png` — *Transthoracic Respiratory Impedance Waveform.* Eupneic breathing dynamics synchronized at $16\text{ breaths/min}$.
- **Figure 18:** `18_digital_twin_architecture.png` — *Four-Layer Digital Twin Framework.* Partitioned state architecture (Observed, Estimated, Predicted, Simulated).
- **Figure 19:** `19_patient_to_organ_mapping.png` — *Organ Health Matrix Sensor Mapping.* Bipartite dependency matrix linking vital telemetry to 8 anatomical organ stress models.
- **Figure 20:** `20_hemodynamic_calculation_flow.png` — *Hemodynamic Derivation Flowchart.* Mathematical workflow for Mean Arterial Pressure ($MAP$), Pulse Pressure ($PP$), and Systemic Vascular Resistance ($SVR$).
- **Figure 21:** `21_drug_simulation_pipeline.png` — *In-Silico Pharmacology Pipeline.* Workflow from cohort filtering and safety screening to live telemetry blending.
- **Figure 22:** `22_simulation_comparison.png` — *Pharmacodynamic Progression Dynamics.* Trajectory comparison illustrating onset, peak plateau, and washout under Lisinopril 50mg.
- **Figure 23:** `23_test_coverage.png` — *Automated Software Verification Suite.* Passing status across all 14 Vitest suites ($110/110$ tests passed, $100\%$).
- **Figure 24:** `24_integration_test_results.png` — *Subsystem Integration Response Latency.* Response benchmarks across tRPC endpoints, database queries, and ML subprocess IPC.
- **Figure 25:** `25_final_validation_dashboard.png` — *Final Master Validation Dashboard.* Multi-domain clinical, ML, software, and regulatory readiness scorecard.
