# 03. Full Test Results

**Master Gate Command:** `pnpm run validate:all`  
**Execution Date:** 2026-12-15 | **Environment:** Windows (`win32`), Python `3.12.10`, Node/Vitest `2.1.9`, TypeScript `5.9.3`  
**Exit Code:** `0` (`1m42s`)

| Gate | Command | Passed | Failed | Skipped | Duration | Status |
|---|---|---|---|---|---|---|
| TypeScript Check | `pnpm run check` (`tsc --noEmit`) | 0 errors | 0 | 0 | — | **PASS** |
| Vitest Suite + Coverage | `pnpm run test:coverage` (`vitest run --coverage`) | **17 files / 123 tests** | **0** | **0** | `26.89s` | **PASS** |
| Python Bytecode Check | `python -m compileall engine/ml` | All `.py` | 0 | 0 | — | **PASS** |
| Python ML Unit Tests | `pytest engine/ml/test_ml_pipeline.py -v` | **6 tests** | **0** | **0** | `6.93s` | **PASS** |
| Python CLI Inference | `python engine/ml/infer.py --test` | **4 models (P001–P004)** | **0** | **0** | — | **PASS** |
| Production Build | `pnpm run build` (`vite build && esbuild`) | `2,974` modules + `dist/index.js` | **0** | **0** | `33.61s` | **PASS** |
| Security Audit | `pnpm audit --prod` | — | 102 advisories | — | `23s` | **REPORTED** |
| Browser E2E | `playwright` | — | — | — | — | **BLOCKED** (`playwright` not installed) |
| Live MySQL DB Tests | `mysql` / `docker` | — | — | — | — | **BLOCKED** (`mysql`/`docker` not installed) |

Full raw execution log saved to [consolidated_test_log.txt](file:///c:/Users/msasa/OneDrive/Desktop/aegis-digital-twin%20(2)/AEGIS_COMPLETE_VALIDATION_REPORT/consolidated_test_log.txt).
