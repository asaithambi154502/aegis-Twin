# Software & System Architecture Evidence Report

**Audit Scope:** Technology stack, database schema, 3D visualization, ML bridge, API endpoints, playback/update mechanisms, and automated test suite.  
**Verification Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `NOT FOUND`.

---

## 1. Frontend & Backend Technologies (`package.json`, `vite.config.ts`)

| Layer | Technologies Verified | Source | Status |
| :--- | :--- | :--- | :--- |
| **Frontend** | React `19.2.1`, TypeScript `5.9.3`, Vite `7.1.7`, Tailwind CSS `4.1.14`, Wouter `3.3.5`, TanStack React Query `5.90.2`, Recharts `2.15.2`, Radix UI, Lucide React | `package.json` L18–83, L102–108 | **VERIFIED** |
| **3D Engine (Web)** | Three.js `0.185.1`, `@react-three/fiber` `9.7.0`, `@react-three/drei` `10.7.8` | `package.json` L45–46, L79 | **VERIFIED** |
| **Backend & RPC** | Node.js + Express `4.21.2`, tRPC `11.6.0` (`@trpc/server`, `superjson`), Zod `4.1.12`, Jose `6.1.0` (JWT), `esbuild` `0.25.0` | `package.json` L48–63, L82, L98 | **VERIFIED** |
| **Database & ORM** | MySQL (`mysql2` `3.15.0`) + Drizzle ORM `0.44.5` (`drizzle-kit` `0.31.4`) | `package.json` L58, L65, L97; `database/schema.ts` | **VERIFIED** |
| **Cross-Engine Projects** | Separate `AEGIS-Unity/` and `AEGIS-Unreal/` directories present in repository | Workspace listing (`AEGIS-Unity/`, `AEGIS-Unreal/`) | **VERIFIED (Presence)** |

---

## 2. Database Schema (`database/schema.ts` L1–201)

MySQL schema defined with Drizzle ORM (`mysqlTable`), containing **10 tables**:
1. `users` (`id`, `openId`, `name`, `email`, `loginMethod`, `role`, timestamps)
2. `patients` (`id`, `patientId`, `name`, `age`, `sex`, `weight`, `height`, `medicalHistory`, `diseases`, `currentMedications`, `avatarSeed`, `active`, timestamps)
3. `vital_records` (`vitalRecords`: `patientId`, `recordedAt`, `heartRate`, `systolic`, `diastolic`, `spo2`, `temperature`, `respRate`, `glucose`)
4. `digital_twin_state` (`digitalTwinState`: `patientId`, `lastSyncAt`, 7 vitals, `status`)
5. `organ_health` (`organHealth`: `patientId`, `updatedAt`, `heart`, `lungs`, `brain`, `liver`, `kidneys`)
6. `ai_predictions` (`aiPredictions`: `patientId`, `predictedAt`, `riskScore`, `riskLevel`, `factors`, `summary`)
7. `simulations` (`patientId`, `runAt`, `drugName`, `dose`, `doseUnit`, `beforeState`, `afterState`, `state30m`, `state60m`, `organRisks`, `organRisksBefore`, `alerts`, `classification`, `riskLevel`, `applied`)
8. `clinical_alerts` (`clinicalAlerts`: `patientId`, `createdAt`, `severity`, `title`, `detail`, `recommendation`, `source`, `resolved`)
9. `organ_damage` (`organDamage`: `patientId`, `heart`, `lungs`, `brain`, `liver`, `kidneys`, `vessels`, `updatedAt`)
10. `damage_history` (`damageHistory`: `patientId`, `recordedAt`, `heart`, `lungs`, `brain`, `liver`, `kidneys`, `vessels`)
11. `ml_predictions` (`mlPredictions`: `patientId`, `score`, `features`, `modelReady`, `updatedAt`) — *(11 tables total in `database/schema.ts`)*

---

## 3. 3D Visualization Implementation (`frontend/src/components/aegis/`)

- **GLB Anatomical Models on Disk (`frontend/public/models/`):**
  - `muscles.glb` (`5,624,592` bytes) — body/muscular shell (`VERIFIED`)
  - `skeleton.glb` (`5,221,116` bytes) — skeletal layer (`VERIFIED`)
  - `united-organs.glb` — **NOT FOUND** on disk; `AnatomicalGltfLoader.tsx` (`useGlbAvailability`) detects missing `.glb` via `HEAD` request and falls back to procedural Three.js organ meshes (`VERIFIED`).
- **Loaders & Materials:** `useGLTF` with `DRACOLoader` (1.5.7) and `MeshoptDecoder` (`AnatomicalGltfLoader.tsx` L16–28); custom GLSL Fresnel X-ray shader (`FresnelSkinMaterial.ts`) supporting `normal_skin`, `semi_transparent`, and `internal_anatomy` modes (`VirtualPatient3D.tsx` L44).
- **Organ Diagnostics & Heatmaps:** 11 organs mapped via `organMeshMap.ts` and `organDiagnostics.ts` (`getSeverityTier`, `getSeverityColor`, `computeAllOrganDiagnostics` computing 0–100% `affectedPercent`, provenance badges, and cascade links).

---

## 4. ML Integration & Communication (`engine/mlBridge.ts`, `engine/ml/infer.py`)

- **Bridge Mechanism (`VERIFIED`):** Node.js backend spawns a Python subprocess (`python engine/ml/infer.py`) via `child_process.spawn` (`mlBridge.ts` L41–48), writes `{ task, features }` JSON to `stdin`, and parses structured JSON from `stdout` (`status`, `task`, `model_version`, `prediction`, `risk_level`, `score`, `probabilities`, `dataset_reference`, `limitations`).
- **Note:** `engine/ml.ts` also contains an in-memory TypeScript Gradient Boosting decision-stump fallback (`trainModel`, `mlPredict`) trained on 2,500 synthetic samples (`VERIFIED`).

---

## 5. API Endpoints (`backend/routers.ts` & `backend/restApi.ts`)

### tRPC Routers (`backend/routers.ts`) — `VERIFIED`
- `auth` (L26), `patients` (L36), `twin` (L85), `ml` (L197), `agent` (L220), `risk` (L228), `drugs` (L237), `alerts` (L392).

### Authenticated Cross-Engine REST API (`backend/restApi.ts`) — `VERIFIED`
- `GET /api/health` (L388, unauthenticated)
- `GET /api/patients/:id/digital-twin` (L393, `requireEngineAuth`)
- `GET /api/patients/:id/organs` (L402, `requireEngineAuth`)
- `GET /api/drugs` (L415, `requireEngineAuth`)
- `POST /api/simulations` (L433, `requireEngineAuth`)
- `GET /api/simulations/:id` (L451, `requireEngineAuth`)
- `GET /api/simulations/:id/timeline` (L459, `requireEngineAuth`)
- `GET /api/simulations/:id/organ-impacts` (L478, `requireEngineAuth`)

---

## 6. Data Update & Playback Mechanisms (`engine/dataModes.ts`, `engine/vitals.ts`, `engine/effect.ts`)

- **Mode A (`original`):** Static benchmark snapshots (`ORIGINAL_PATIENTS`, `dataModes.ts` L163–221) with explicit `null` / `"unavailable"` handling for unmeasured vitals.
- **Mode B (`playback`):** Sequential index playback over `VITALDB_PLAYBACK_SERIES` (30 points, 5s intervals, `t=0..145s`, `dataModes.ts` L252–283) with per-patient `playbackIndices`, `playbackSpeeds`, and `playbackPlaying` state.
- **Mode C (`simulated`):** Bounded random-walk drift (`simulateVitals`, `vitals.ts` L38–57), optionally modulated by `blendVitals()` (`effect.ts` L90–116) over `EFFECT_DURATION_MS = 300,000 ms` (5 min).

---

## 7. Automated Test Suite Results (`pnpm test` / `vitest run`)

Executed directly during this audit (`VERIFIED`):
- **Command:** `pnpm test` (`vitest run v2.1.9`)
- **Result:** **15 passed, 1 failed** (16 test files total) | **117 passed, 1 failed** (118 tests total), Duration: `11.39s`
- **Passing Suites (15/15):** `ui-flow.contract.test.ts` (5), `engine.test.ts` (19), `routers.drugs.test.ts` (4), `effect.test.ts` (6), `auth-settings-localization.contract.test.ts` (9), `live-vitals.test.ts` (15), `clinical-report.test.ts` (2), `cross-engine-contract.test.ts` (4), `patient-state.test.ts` (4), `agent-tools.test.ts` (5), `digital-twin.test.ts` (16), `clinical-flow.test.ts` (1), `auth.logout.test.ts` (1), `enterprise-transformation.test.ts` (20), `ml-bridge.test.ts` (3 — including live Python `infer.py` calls for P001, P002, P003).
- **Single Failure (`1/118`):** `backend/anatomy-system.test.ts` L113 expected literal substring `"depthWrite: false"` in `FresnelSkinMaterial.ts`, whereas the file uses `depthWrite: options?.depthWrite ?? false`.
