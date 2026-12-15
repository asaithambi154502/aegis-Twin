# 10. Security & Performance Report

- **Dependency Security Audit (`pnpm audit --prod`):** **102 vulnerabilities** (`15 low | 56 moderate | 28 high | 3 critical`), including transitive `fast-xml-parser` (`@aws-sdk/client-s3`) and `proxy-addr` (`express`), plus `dompurify` (`mermaid`). Documented; upgrades deferred to avoid breaking lockfile/SDK compatibility during audit.
- **Authentication & Input Validation:** All cross-engine REST endpoints enforce `requireEngineAuth`; Zod validation protects tRPC inputs; `mlBridge.ts` enforces a `30,000 ms` subprocess timeout with `child.kill()`.
- **Performance Observations:**
  - Full `pnpm run validate:all` completes in **`1m 42s`** (`tsc` + `123` Vitest tests with V8 coverage in `26.89s` + `6` pytest tests in `6.93s` + `infer.py --test` + `vite build` in `33.56s`).
  - Individual cold Python `infer.py` invocations take ~`2.2s–5.4s` due to `scikit-learn`/`xgboost`/`joblib` cold imports per `spawn()` call.
  - Frontend bundle `index.js` is `2,257.29 KB` (`624.54 KB` gzipped, Vite chunk-size warning > 500 KB).
