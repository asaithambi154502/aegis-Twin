# 06. Software Test & Build Verification Report

**Execution Environment:** Windows (`win32`), Node.js / `pnpm` 10.4.1, Python 3.12, Vitest 2.1.9, TypeScript 5.9.3, Vite 7.1.9, esbuild 0.25.0.  
**Audit Branch:** `audit-technical-corrections`

---

## 1. Command Execution Summary

| Check | Command | Pre-Audit Result | Post-Audit Result | Duration |
|---|---|---|---|---|
| **Python ML Retraining** | `python engine/ml/train_hybrid_ensemble.py` | Mutable CV bug; fake P003 CV offsets | **PASS** (0 errors; all `.joblib`, JSON, CSV regenerated) | `21s` |
| **Python Inference Bridge** | `python engine/ml/infer.py --test` | Ran against contaminated P001/P002 models | **PASS** (`P001`, `P002`, `P003` all valid JSON) | `< 3s` |
| **TypeScript Type Check** | `pnpm run check` (`tsc --noEmit`) | PASS (exit `0`) | **PASS** (exit `0`, 0 errors) | `< 5s` |
| **Automated Test Suite** | `pnpm test` (`vitest run`) | **15/16 files, 117/118 tests passed** (`anatomy-system.test.ts` failed) | **16/16 files, 118/118 tests passed** (0 failed, 0 skipped) | `14.23s` |
| **Production Build** | `pnpm run build` (`vite build && esbuild`) | PASS (exit `0`) | **PASS** (`2,974` modules, `dist/index.js 208.1kb`, exit `0`) | `21s` |

---

## 2. Vitest Suite Breakdown (16 Files, 118 Tests — Post-Audit)

1. `backend/ui-flow.contract.test.ts`: **5/5 passed** (`9ms`)
2. `backend/engine.test.ts`: **19/19 passed** (`19ms`)
3. `backend/routers.drugs.test.ts`: **4/4 passed** (`21ms`)
4. `backend/effect.test.ts`: **6/6 passed** (`12ms`)
5. `backend/auth-settings-localization.contract.test.ts`: **9/9 passed** (`22ms`)
6. `backend/anatomy-system.test.ts`: **4/4 passed** (`20ms`) — *fixed assertion on `FresnelSkinMaterial.ts`*
7. `backend/live-vitals.test.ts`: **15/15 passed** (`46ms`)
8. `backend/clinical-report.test.ts`: **2/2 passed** (`4ms`)
9. `backend/patient-state.test.ts`: **4/4 passed** (`120ms`)
10. `backend/agent-tools.test.ts`: **5/5 passed** (`24ms`)
11. `backend/clinical-flow.test.ts`: **1/1 passed** (`4ms`)
12. `backend/digital-twin.test.ts`: **16/16 passed** (`24ms`)
13. `backend/cross-engine-contract.test.ts`: **4/4 passed** (`243ms`)
14. `backend/auth.logout.test.ts`: **1/1 passed** (`8ms`)
15. `backend/enterprise-transformation.test.ts`: **20/20 passed** (`6115ms`, includes live Python `infer.py`)
16. `backend/ml-bridge.test.ts`: **3/3 passed** (`9958ms`, live Python `infer.py` for P001, P002, P003)

**Note on Test Coverage Scope:** `pnpm test` runs in Node (`environment: "node"`) and verifies backend logic, contracts, state isolation, drug simulation, and live Python ML inference. Live MySQL DB connectivity, headless browser UI rendering, and Unity/Unreal native builds were not executed in this test run.
