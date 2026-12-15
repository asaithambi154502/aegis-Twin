# 08. Unresolved Issues & Missing Evidence

1. **Runtime Fixed Fallback Defaults for Non-Vital ML Features (`patientState.ts` L281–335):**
   - **Why Unresolved:** The 7-vital stream (`HR, SBP, DBP, SpO2, RR, Temp, Glucose`) does not measure 12-lead ECG (`cp, restecg, oldpeak, slope, ca, thal`), blood panels (`chol, red_cells, hemoglobin, hematocrit, neutrophil, leukocyte, lymphocyte, platelets, urea, creatinine`), or EHR utilization (`time_in_hospital, num_lab_procedures, ...`).
   - **Impact:** Live `infer.py` calls combine live vitals with static defaults/threshold proxies. Fixing this requires real laboratory/EHR data feeds.
2. **P003 Extreme Class Imbalance Sensitivity (`0.47%`):**
   - **Why Unresolved:** Unweighted `VotingClassifier` with `0.5` threshold predicts almost exclusively the majority class (`88.96%` Acc vs `88.99%` Dummy). Improving sensitivity without leaking test data requires training-only resampling/class-weighting/threshold tuning in a future experiment.
3. **P004 (`VitalDB`) Production Disconnect:**
   - **Why Unresolved:** `p004_hypotension_pipeline.joblib` is not wired into `engine/ml/infer.py` or `engine/models/registry.json`, and `train_p004_hypotension.py` references `d:/download/*.csv`.
4. **Missing `united-organs.glb` 3D Asset:**
   - **Why Unresolved:** `frontend/public/models/` contains `muscles.glb` and `skeleton.glb`, but `united-organs.glb` is absent; internal organs rely on procedural Three.js geometry.
5. **Untested External Systems in This Audit:**
   - Live MySQL database instance, browser WebGL rendering, and `AEGIS-Unity/` / `AEGIS-Unreal/` native builds were not executed in this Node/Python audit.
6. **P002 Clinical Severity Criteria Documentation:**
   - Original clinical criteria used by the Mendeley dataset authors to assign Severity Levels 1–3 are not documented inside the Excel workbook.
