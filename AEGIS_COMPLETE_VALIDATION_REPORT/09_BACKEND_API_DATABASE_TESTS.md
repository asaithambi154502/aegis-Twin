# 09. Backend API & Database Tests

- **REST & tRPC Contract Tests (`vitest`):**
  - `backend/cross-engine-contract.test.ts` (**4/4 PASS** — tests auth enforcement on `/api/patients/:id/digital-twin`, `/api/patients/:id/organs`, `/api/drugs`, `/api/simulations`, `/api/simulations/:id/timeline`, `/api/simulations/:id/organ-impacts`, and baseline immutability).
  - `backend/routers.drugs.test.ts` (**4/4 PASS**), `backend/patient-state.test.ts` (**4/4 PASS**), `backend/digital-twin.test.ts` (**16/16 PASS**), `backend/audit-validation.test.ts` (**5/5 PASS**).
  - `backend/restApi.ts` V8 coverage: **`79.11%`** statements; `backend/routers.ts`: **`70.32%`** statements.
- **Live MySQL Database CRUD / Migration Tests:** **BLOCKED** (`mysql`, `mysqld`, and `docker` are not installed in this environment; `database/schema.ts` and `backend/db.ts` Drizzle schema compile cleanly under `tsc --noEmit`).
