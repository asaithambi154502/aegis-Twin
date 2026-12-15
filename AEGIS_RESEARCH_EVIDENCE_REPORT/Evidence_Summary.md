# AEGIS Research Evidence Summary

**Audit Date:** 2026-12-13 | **Mode:** Strictly Read-Only Code, Data, Model & Test Audit  
**Deliverables Created:** `AEGIS_RESEARCH_EVIDENCE_REPORT/` (8 Markdown reports; zero modifications to existing code, data, or models).

---

## 1. What You Can Safely Claim in Your Research Paper (`VERIFIED`)

1. **System Architecture & State Separation:** AEGIS is a full-stack biomedical digital twin built with React 19, TypeScript, Three.js / React Three Fiber, Node.js/Express, tRPC 11, MySQL (Drizzle ORM, 11 tables), and a Python `scikit-learn` inference bridge (`engine/ml/infer.py`), enforcing strict separation between `ObservedState`, `EstimatedState`, `PredictedState`, and `SimulatedState` (`engine/patientState.ts`).
2. **Three-Mode Data Provenance:** Supports benchmark snapshots (`Mode A`: UCI Cleveland, Mendeley COVID-19, UCI Diabetes), sequential VitalDB Case 1069 playback (`Mode B`: 30 points at 5s intervals), and synthetic bounded random-walk telemetry (`Mode C`), explicitly marking missing vitals as `"unavailable"` (`engine/dataModes.ts`).
3. **3D Anatomical Digital Twin:** Renders `muscles.glb` (5.62 MB) and `skeleton.glb` (5.22 MB) via `DRACOLoader` + `MeshoptDecoder` with a custom GLSL Fresnel X-ray skin shader (`FresnelSkinMaterial.ts`), 11-organ diagnostic severity mapping (`organDiagnostics.ts`), and procedural internal organ meshes.
4. **Case 1 (`P001` Cardiovascular, N=303):** Hybrid HGB + L2-LR pipeline achieves `93.44%` holdout accuracy (`N_test=61`), `0.9545` ROC-AUC, `96.43%` sensitivity, `CM = [[30, 3], [1, 27]]`, and `80.16% ± 1.69%` 5-fold CV accuracy (`p001_metadata.json`).
5. **Case 2 (`P002` Respiratory, N=50):** Hybrid HGB + L2-LR pipeline achieves **`80.00% ± 6.12%` 5-fold CV accuracy** (`0.8767` CV ROC-AUC) on `N_train=40` and `100.00%` on the **10-record holdout split** (`CM = [[3, 0], [0, 7]]`, Brier `0.0177`), with post-admission interventions excluded to prevent leakage.
6. **Case 3 (`P003` Diabetes, N=28,445 / 20,000 patients):** Patient-grouped `GroupShuffleSplit` (`22,703` train / `5,742` holdout test, zero patient overlap) yields **`88.96%` accuracy, `0.47%` sensitivity (`TP=3, FN=629`), `99.90%` specificity (`TN=5105, FP=5`), `0.6578` ROC-AUC, `0.2078` PR-AUC** (`p003_diabetes_pipeline.joblib`), demonstrating majority-class collapse under unweighted training on an 89:11 imbalanced cohort.
7. **In-Silico Drug Simulation:** Provides 8 catalog drugs (`6` rule-enabled, `2` explicitly blocked as `unvalidated`: Budesonide, Metformin) in `engine/drugs.ts`, plus a 240-minute 1-compartment Bateman PK + Hill Emax PD + Windkessel/baroreflex ODE simulator in `engine/cardiovascularSimulation.ts`, without mutating observed baseline data.
8. **Automated Verification:** `pnpm test` (`vitest run`) passed **15/16 test files (117/118 tests)**, including live Python `infer.py` execution for `P001`, `P002`, and `P003` (`ml-bridge.test.ts`).

---

## 2. What Requires Correction or Further Verification Before Submission

1. **CRITICAL — Replace Case 3 Numbers:** Remove `91.40%` accuracy, `58.20%` sensitivity, `96.80%` specificity, and `[[5210, 38], [456, 38]]` from the paper (contradicted by `p003_diabetes_pipeline.joblib` and mathematically inconsistent).
2. **Caveat Case 2 100% Accuracy:** Always pair `100%` holdout accuracy with `N_test = 10` and lead with 5-fold CV (`80.00% ± 6.12%`, ROC-AUC `0.8767`).
3. **Disclose Prototype/Fallback Assumptions:** Note hardcoded non-vital features during live `infer.py` calls (`patientState.ts`), prototype `Vd=50 L` PK constants (`cardiovascularSimulation.ts`), procedural internal organ fallback (missing `united-organs.glb`), and the single `anatomy-system.test.ts` string-match test failure (`depthWrite: options?.depthWrite ?? false`).
4. **Unverified Artifacts:** `AEGIS-Unity/` and `AEGIS-Unreal/` project compilation/runtime execution and live MySQL database persistence were not executed in this read-only audit.
