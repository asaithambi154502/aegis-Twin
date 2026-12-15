# 15. Security Remediation Report

**Audit Scope:** Production Node.js dependencies (`pnpm audit --prod`) and global Python environment (`pip-audit`).

---

## 1. Node.js Production Dependencies (`pnpm audit --prod`)

- **Pre-Remediation Baseline (`npm_audit_pre.json`):** **102 vulnerabilities** (`15 low | 56 moderate | 28 high | 3 critical`).
  - Critical: `fast-xml-parser` (`<5.3.5`, via `@aws-sdk/client-s3`), `proxy-addr` (`<2.0.8`, via `express`), `cross-spawn` (`<7.1.0`, dev/transitive).
  - High: `@trpc/server`, `axios`, `body-parser`, `dompurify`, `drizzle-orm`, `form-data`, `lodash`, `lodash-es`, `mysql2`, `nanoid`, `path-to-regexp`, `zod`.
- **Remediation Applied:**
  1. Upgraded direct production dependencies in `package.json` & `pnpm-lock.yaml`:
     - `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner`: `3.907.0` -> `3.1190.0`
     - `@trpc/client`, `@trpc/react-query`, `@trpc/server`: `11.6.0` -> `11.36.15`
     - `axios`: `1.12.2` -> `1.22.0`
     - `drizzle-orm`: `0.44.6` -> `0.45.4`
     - `express`: `4.21.2` -> `4.22.3`
     - `mysql2`: `3.15.1` -> `3.26.7`
     - `nanoid`: `5.1.6` -> `5.1.16`
     - `zod`: `4.1.12` -> `4.6.7`
  2. Added targeted `pnpm.overrides` in `package.json` for transitive dependencies lacking upstream bumps (`proxy-addr: ^2.0.8`, `cross-spawn: ^7.1.1`, `lodash: ^4.18.0`, `lodash-es: ^4.18.0`, `dompurify: ^3.5.0`, `mermaid: ^11.16.1`, `katex: ^0.18.2`, `mdast-util-to-hast: ^13.2.1`, `uuid: ^11.1.1`).
- **Post-Remediation Result (`pnpm audit --prod`):** **`No known vulnerabilities found`** (Exit Code `0`, **0** advisories).

---

## 2. Python Environment (`pip-audit`)

- **Scanned:** `122` Python packages in global Python `3.12.10` (`pip_audit_pre.json`).
- **Findings:** `104` advisories across `13` global packages (`anyio 3.7.1`, `certifi 2026.7.22`, `cryptography 49.0.0`, `ecdsa 0.19.2`, `pillow 12.3.0`, `pip 25.0.1`, `pyasn1 0.6.4`, `pycryptodome 3.17`, `python-dotenv 1.0.0`, `python-jose 3.3.0`, `python-multipart 0.0.9`, `starlette 0.38.6`, `werkzeug 3.1.8`).
- **Reachability in AEGIS:** AEGIS ML scripts (`engine/ml/*.py`) import only `numpy`, `pandas`, `scipy`, `scikit-learn`, `xgboost`, `lightgbm`, `imbalanced-learn`, `joblib`, and `openpyxl` — **zero** vulnerabilities reported in AEGIS's core ML stack (`ecdsa` and `python-jose` have no upstream fix for some advisories and are unused by AEGIS).
