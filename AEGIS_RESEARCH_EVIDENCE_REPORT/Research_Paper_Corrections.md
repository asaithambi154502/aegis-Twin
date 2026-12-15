# Research Paper Corrections & Discrepancy Resolution

This document lists every discrepancy between claims commonly drafted for the AEGIS conference paper (and earlier `docs/` markdown) versus the **verified** behavior in the current repository.

---

## 1. Case 3 (Diabetes 30-Day Readmission) — Critical Correction

| Metric / Field | Paper Claim | Paper CM (`[[5210,38],[456,38]]`) Recalculated | Actual Verified Model (`p003_diabetes_pipeline.joblib` on `X3_te`) | Action Required in Paper |
| :--- | :---: | :---: | :---: | :--- |
| **Confusion Matrix (`[[TN, FP], [FN, TP]]`)** | `TN=5210, FP=38, FN=456, TP=38` | `TN=5210, FP=38, FN=456, TP=38` (494 pos / 5248 neg) | **`TN=5105, FP=5, FN=629, TP=3`** (632 pos / 5110 neg) | **REPLACE** with `[[5105, 5], [629, 3]]` |
| **Accuracy** | `91.40%` | `91.40%` | **`88.96%`** | **REPLACE** with `88.96%` (and note Dummy prior baseline is `88.99%`) |
| **Sensitivity (Recall)** | `58.20%` | `7.69%` (`38/494`) | **`0.47%`** (`3/632`) | **REMOVE `58.20%`** (mathematically impossible for both matrices); report **`0.47%`** and explain majority-class collapse on 89:11 imbalance |
| **Specificity** | `96.80%` | `99.28%` (`5210/5248`) | **`99.90%`** (`5105/5110`) | **REPLACE** with `99.90%` |
| **ROC-AUC / PR-AUC** | `0.6720 / 0.2450` (in `metrics_summary`) | — | **`0.6578 / 0.2078`** | **REPLACE** with `0.6578` ROC-AUC / `0.2078` PR-AUC |
| **CV Metrics** | `89.50%` Acc, `0.6720` AUC | — | Heuristic placeholder (`acc - 0.005`, `auc - 0.01`, `std = 0.0035`) in `train_hybrid_ensemble.py` L359–361 | **DO NOT** report as true K-fold CV; note `GroupShuffleSplit` single holdout was used |

---

## 2. Case 2 (Respiratory / COVID-19) — Mandatory Caveats

- **100% Holdout Accuracy (`VERIFIED`):** Must explicitly state that `100.00%` accuracy, sensitivity, specificity, and `1.00` ROC-AUC were measured on a **10-record holdout test set** (`7` severe, `3` non-severe) from a **`N = 50` cohort** (`train_hybrid_ensemble.py` L192).
- **Primary Generalization Metric:** Report **5-fold Stratified CV** on the 40 training patients: **Accuracy = `80.00% ± 6.12%`**, **ROC-AUC = `0.8767`** (`p002_metadata.json` L30–32).
- **Class Balance Correction:** Actual dataset has **33 positive / 17 negative** (not 30 / 20 as written in `dataset/README.md` L39).

---

## 3. Model & Architecture Alignment

- **Active ML Architecture:** All three production models (`P001`, `P002`, `P003`) are **Hybrid `HistGradientBoostingClassifier` + `L2-LogisticRegression` soft `VotingClassifier` pipelines** (`train_hybrid_ensemble.py`), NOT standalone XGBoost (`P002`) or Balanced Logistic Regression (`P003`) as described in `dataset/README.md` and `docs/research/08_RESULTS_AND_DISCUSSION.md`.
- **Runtime ML Feature Inputs (`engine/patientState.ts` L281–335):** Do **not** claim all 13/17/15 features are measured live from sensors; state clearly that non-vital laboratory/EHR fields use fixed fallback defaults when inferred from the 7-vital stream, and `temperature` is not consumed by `P001`/`P002`/`P003`.
- **Drug Simulation:** State explicitly that `engine/drugs.ts` uses **rule-based algebraic modifiers** and `engine/cardiovascularSimulation.ts` uses **one-compartment Bateman PK + Hill Emax PD + Windkessel/baroreflex ODEs with prototype constants** (`Vd = 50 L`), not clinically validated patient-specific PK parameters.
- **3D Assets:** `muscles.glb` and `skeleton.glb` are real `.glb` meshes; internal organs currently render via procedural Three.js geometry because `united-organs.glb` is not present on disk (`AnatomicalGltfLoader.tsx`).
