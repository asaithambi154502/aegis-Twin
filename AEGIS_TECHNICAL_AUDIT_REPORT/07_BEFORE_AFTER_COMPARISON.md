# 07. Before-and-After Technical Comparison

| Metric / Component | Pre-Audit State | Post-Audit State (Verified) | Explanation |
|---|---|---|---|
| **P001 Holdout Accuracy (`N=61`)** | `93.44%` (`CM=[[30,3],[1,27]]`, `AUC=0.9545`) | **`90.16%`** (`CM=[[28,5],[1,27]]`, `AUC=0.9535`, `Sens=96.43%`, `Spec=84.85%`) | Fixed mutable CV estimator overwrite; final model now fit cleanly on full `X1_tr` |
| **P002 Holdout Accuracy (`N=10`)** | `100.00%` (`CM=[[3,0],[0,7]]`, `Brier=0.0177`) | **`80.00%`** (`CM=[[3,0],[2,5]]`, `Sens=71.43%`, `Spec=100.00%`, `AUC=1.0000`, `Brier=0.1013`) | Fixed mutable CV estimator overwrite; `80.00%` holdout now aligns with `80.00% ± 6.12%` 5-fold CV |
| **P003 `metrics_summary` & CSV** | Contradictory `91.40% / 58.20% / [[5210,38],[456,38]]` + fake CV offsets | **`88.96%` Acc, `0.47%` Sens, `99.90%` Spec, `CM=[[5105,5],[629,3]]`, `AUC=0.6578`, `PR-AUC=0.2078`**, `cv_* = null` | Removed fake CV arithmetic offsets and reconciled metadata with actual `GroupShuffleSplit` holdout |
| **Stroke Volume Heuristic** | `1.45 * PP` (unclamped) in `patientState.ts` vs `clamp(1.5 * PP, 40, 110)` in `cardiovascularSimulation.ts` | **Unified `clamp(1.5 * PP, 40, 110)`** across both modules | Eliminated cross-module hemodynamic divergence |
| **ML Subprocess Bridge (`mlBridge.ts`)** | No timeout on `child_process.spawn` | **`15,000 ms` timeout** with `child.kill()` | Prevents indefinite Node hang if Python subprocess stalls |
| **Vitest Suite (`pnpm test`)** | `15/16` files, `117/118` passed (`anatomy-system.test.ts` failed) | **`16/16` files, `118/118` passed** | Updated stale string-match assertion to `depthWrite: options?.depthWrite ?? false` |
| **Git Branch & Backups** | Uncommitted edits on `main`; no model backups | Dedicated `audit-technical-corrections` branch + `engine/models/_backup_pre_audit/` | Full recoverability preserved |
