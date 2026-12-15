# 11. Before-and-After Comparison

| Area | Baseline (`bac612c` / Pre-Fix) | Final (`audit-technical-corrections`) |
|---|---|---|
| **P001 Cardio** | `93.44%` (mutable CV overwrite) | **`88.52%`** `Extra Trees` (selected by 5-CV `AUC=0.9010`; `Test AUC=0.9535`, `Sens=92.86%`, `Spec=84.85%`) |
| **P002 Resp (`N=50`)** | `100.00%` (mutable CV overwrite) | **`80.00%`** `HistGradientBoosting` (5-CV `AUC=0.9133`, `Acc=80.00%±6.12%`; `N_test=10` `Acc=80.00%`, `AUC=1.00`) |
| **P003 Diabetes (`N=28,445`)** | `0.47%` sensitivity (`TP=3`) + fake CV offsets + contradictory `metrics_summary` | **`51.42%` sensitivity (`TP=325`)**, `69.24%` specificity, `67.28%` Acc, `PR-AUC=0.2055`, genuine 3-fold `StratifiedGroupKFold` + OOF `t*=0.51` |
| **P004 VitalDB** | Hardcoded `d:/download/*.csv`, leaked test selection, not in `infer.py` | Configurable CSV, `StratifiedGroupKFold` + `clone()`, CV-AUC selection (`Extra Trees`), wired into `infer.py` & `mlBridge.ts` (`vital_signs_only: true`) |
| **Runtime ML Inputs** | Hardcoded lab/EHR defaults (`chol=215`, `creatinine=0.95`) | Missing labs passed as `null` (`unavailable`), `feature_provenance`, `strict_validation`, `prediction_confidence`, UI warnings |
| **Simulation Model** | Algebraic MAP claimed as Windkessel; `1.45*PP` vs `1.5*PP` | Genuine 2-element Windkessel RC ODE (`C_art=0.0018 L/mmHg`), unified `clamp(1.5*PP, 40, 110)`, accurate `Algebraic-Hemodynamics-v2.2` |
| **Tests & CI** | `117/118` passed (`anatomy-system.test.ts` failed), no pytest, no coverage, no CI | **`123/123` Vitest** (`17` files) + **`6/6` pytest** + `infer.py --test` + `tsc` + `vite+esbuild` + `.github/workflows/ci.yml` + `pnpm run validate:all` |
