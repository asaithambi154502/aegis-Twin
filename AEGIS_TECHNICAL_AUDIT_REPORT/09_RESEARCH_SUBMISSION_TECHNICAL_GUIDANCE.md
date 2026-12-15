# 09. Research Submission Technical Guidance

## 1. Technical Statements Supported by Corrected Evidence
- **System Architecture:** Full-stack biomedical digital twin (React 19, TypeScript, Three.js/R3F, Node.js/Express, tRPC 11, MySQL/Drizzle, Python `scikit-learn` subprocess bridge) enforcing 4-layer state separation (`ObservedState`, `EstimatedState`, `PredictedState`, `SimulatedState`).
- **P001 (`N=303`):** Hybrid HGB + L2-LR pipeline achieves **`90.16%`** holdout accuracy (`N_test=61`, `CM=[[28,5],[1,27]]`, `AUC=0.9535`, `Sens=96.43%`, `Spec=84.85%`) and `80.16% ± 1.69%` 5-fold CV accuracy.
- **P002 (`N=50`):** `33` severe / `17` non-severe; 5-fold CV (`N_train=40`) achieves **`80.00% ± 6.12%` accuracy (`0.8767` ROC-AUC)**; 10-record holdout achieves **`80.00%` accuracy (`CM=[[3,0],[2,5]]`, `Sens=71.43%`, `Spec=100.00%`, `AUC=1.0000`)**.
- **P003 (`N=28,445` / `20,000` patients):** Patient-grouped `GroupShuffleSplit` (`22,703` train / `5,742` holdout) achieves **`88.96%` accuracy, `0.47%` sensitivity (`TP=3, FN=629`), `99.90%` specificity (`TN=5105, FP=5`), `0.6578` ROC-AUC, `0.2078` PR-AUC, `0.0942` Brier**.
- **Simulation & Software Verification:** `SVR = 80 * MAP / CO`, `CPP = MAP - 10` (fixed ICP=10 mmHg), `SV = clamp(1.5 * PP, 40, 110)` (heuristic), 240-min Bateman PK (`Vd=50 L`) + Hill (`n=1`) PD + baroreflex ODE, 8-drug rule catalog (6 enabled, 2 blocked), **16/16 Vitest files (118/118 tests) passed**, `tsc --noEmit` passed, `vite + esbuild` build passed.

## 2. Statements Requiring Qualification
- **P002 Generalization:** Must state `N=50` (`N_test=10`) and potential predictor/label overlap (`SpO2`, `RR`).
- **P003 Clinical Utility:** Must state unweighted ensemble collapses toward majority class (`0.47%` sensitivity, below `88.99%` Dummy prior baseline).
- **Runtime ML & Data Modes:** Must state non-vital ML inputs use static defaults/proxies, Mode B is an embedded 30-point VitalDB Case 1069 series, Mode C is synthetic random walk, and no live bedside hardware sensor is connected.
- **3D & Simulation:** Internal organs use procedural meshes (no `united-organs.glb`, no CT/MRI reconstruction); PK/PD constants are experimental prototypes.

## 3. Claims That MUST NOT Be Made
- Do **NOT** claim P003 has `91.40%` accuracy, `58.20%` sensitivity, `96.80%` specificity, `[[5210,38],[456,38]]`, or K-fold CV results.
- Do **NOT** claim P002 has `100%` holdout accuracy or `35/15` (`30/20`) class split.
- Do **NOT** claim `CVP = 4 mmHg` in `SVR`, oral bioavailability `F` in Bateman PK, `Lisinopril 50 mg -> 93.4 mmHg` as validated, or `P004` as an active production model.
- Do **NOT** claim clinical validation or autonomous dosing readiness.
