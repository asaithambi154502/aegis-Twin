# AEGIS Biomedical Digital Twin — Engine Migration & Integration Audit

**Repository:** `https://github.com/asaithambi154502/aegis-Twin`  
**Audit Date:** 2026-11-25  
**Scope:** Full source-code verification of the existing AEGIS platform and migration/integration strategy for coordinated **React Web Dashboard + Unity 6 + Unreal Engine 5** execution.

---

## 1. Local Toolchain & Environment Verification

| Component | Status on Host | Notes |
|---|---|---|
| Node.js / pnpm / TypeScript / Vite | Installed & Verified | `tsc --noEmit`, `vitest run` (14 suites, 110 tests), and `vite build` pass. |
| Python 3 + scikit-learn / joblib | Installed & Verified | Executes `engine/ml/infer.py` against `.joblib` models in `engine/models/`. |
| Unity Editor (Unity 6) | Not Installed Locally | `C:\Program Files\Unity` not present; `AEGIS-Unity/` will be delivered as a complete modular Unity project (`Assets/`, `Packages/`, `ProjectSettings/`). |
| Unreal Engine 5 | Not Installed Locally | `C:\Program Files\Epic Games` not present; `AEGIS-Unreal/` will be delivered as a complete modular UE5 C++ / Blueprint project (`.uproject`, `Source/`, `Content/`). |

---

## 2. Verified Existing Repository Inventory

### A. Backend & Database (`backend/`, `database/`, `shared/`)
- **Server Entrypoint (`backend/_core/index.ts`):** Express HTTP server with JSON body parsing, OAuth routes, storage proxy, and tRPC middleware mounted at `/api/trpc`. Currently **no dedicated REST endpoints** exist for external 3D engines (`/api/patients/...`, `/api/simulations/...`), which will be added in Phase 2.
- **tRPC Router (`backend/routers.ts`):** Exposes `system`, `auth`, `patients`, `twin`, `ml`, `agent`, `risk`, `drugs`, and `alerts`.
- **Database (`database/schema.ts`, Drizzle ORM + MySQL):** Tables `users`, `patients`, `vital_records`, `digital_twin_state`, `organ_health`, `ai_predictions`, `simulations`, `alerts`, `organ_damage_history`.
- **Sync Loop (`backend/twinSync.ts`):** Continuous background synchronization loop updating simulated IoT telemetry without overwriting baseline clinical intake.

### B. Physiological, PK/PD & ML Engines (`engine/` and `backend/engine/`)
- **Patient State Engine (`engine/patientState.ts`):** Implements 4-layer state separation:
  1. `observed`: Immutable sensor/intake/playback vitals.
  2. `estimated`: Kalman hemodynamics (`MAP`, `CO`, `SV`, `SVR`, `RPP`) and documented `OrganClinicalIndicator` records for 8 organs (`heart`, `left_lung`, `right_lung`, `brain`, `liver`, `left_kidney`, `right_kidney`, `vessels`), returning `insufficient_data` when labs (e.g. LFTs for P001/P003) are absent.
  3. `predicted`: ML risk outputs (`P001_Cardiovascular`, `P002_RespiratorySeverity`, `P003_DiabetesReadmission`) + clinical rule alerts.
  4. `simulated`: Hypothetical scenarios (`isHypothetical: true`), strictly isolated from `observed`.
- **Cardiovascular Simulation (`engine/cardiovascularSimulation.ts`):** 2-compartment Windkessel hemodynamic model with autonomic baroreflex feedback ($\tau = 8.0\text{ min}$) and 1-compartment Bateman oral/IV pharmacokinetics over a 240-minute horizon (`0, 15, 30, 60, 120, 240` min checkpoints).
- **Drug Catalog (`engine/drugs.ts`):** Validated pharmacological entries (`Metoprolol`, `Lisinopril`, `Furosemide`, `Albuterol`, `Insulin Regular`, etc.) with therapeutic bounds and dose validation.
- **ML Inference (`engine/mlBridge.ts`, `engine/ml/infer.py`, `engine/models/registry.json`):** Hybrid HistGradientBoosting + L2-Logistic Regression ensemble artifacts for P001 (UCI Heart Disease), P002 (Respiratory Severity), and P003 (Diabetes Readmission).

### C. Frontend & 3D Visualization (`frontend/src/`)
- **Router (`frontend/src/App.tsx`):** Wouter routes for `/`, `/login`, `/vitals`, `/twin`, `/risk`, `/simulation`, `/report`, `/alerts`, `/patients`, `/settings`, `/about`.
- **State Context (`frontend/src/contexts/PatientContext.tsx`):** Synchronizes `patientId` (`P001`, `P002`, `P003`), `activeDataMode`, `viewingMode` (`observed` vs `hypothetical`), and `hypotheticalState`.
- **3D WebGL Viewer (`frontend/src/components/aegis/VirtualPatient3D.tsx`):** React Three Fiber + Three.js procedural 3D human body with 8 interactive organs, `Heart` pulsation tied to `heartRate`, `Lungs` expansion tied to `respRate`, 4-tier color mapping (Green/Amber/Red/Grey), and `TwinPage.tsx` 6-checkpoint timeline scrubber.

---

## 3. Migration & Architectural Allocation Strategy

| Capability | Keep in React + Node.js | Implement in Unity 6 (`AEGIS-Unity/`) | Implement in Unreal Engine 5 (`AEGIS-Unreal/`) |
|---|---|---|---|
| **Source of Truth & Persistence** | MySQL + Drizzle ORM, Auth/Sessions, Patient Registry | Consumes REST JSON only (Read-only on observed data) | Consumes REST JSON only (Read-only on observed data) |
| **PK/PD, Hemodynamics & ML** | Node.js `engine/` + Python `ml/infer.py` (Single Scientific Engine) | **Never duplicated** — visualizes backend trajectories | **Never duplicated** — visualizes backend trajectories |
| **3D Anatomy & Interaction** | Retained as WebGL fallback (`VirtualPatient3D.tsx`) | Interactive 3D human body, organ click/isolation, heatmaps, VR/AR-ready rig | High-fidelity anatomical rendering, Lumen/Nanite-ready materials, Niagara perfusion VFX, Cinematic presentation |
| **Simulation Playback** | 6-checkpoint scrubber & Before/After delta table | Time-dependent C# playback controller driven by `/api/simulations/:id/timeline` | Time-dependent C++/Blueprint playback controller driven by `/api/simulations/:id/timeline` |
| **Research Dashboard** | Central hub (`TwinPage`, `SimulationPage`, `RiskPage`, `ReportPage`) + Engine Launcher / WebGL fallback | Launches via `aegis-unity://` / local executable or WebGL build instructions | Launches via `aegis-unreal://` / local executable or Pixel Streaming docs |

---

## 4. Communication & Security Strategy

1. **Shared Data Contracts (`shared/digitalTwinContract.ts`):** Canonical TypeScript interfaces (`PatientDigitalTwin`, `OrganState`, `SimulationResult`, `OrganImpact`) mirrored in Unity C# (`[Serializable]` DTOs) and UE5 C++ (`USTRUCT(BlueprintType)`).
2. **Authenticated REST API (`backend/restApi.ts`):** Mounted on Express at `/api/*`:
   - `GET /api/patients/:id/digital-twin`
   - `GET /api/patients/:id/organs`
   - `GET /api/drugs`
   - `POST /api/simulations`
   - `GET /api/simulations/:id`
   - `GET /api/simulations/:id/timeline`
   - `GET /api/simulations/:id/organ-impacts`
   - Protected by session cookie or `Authorization: Bearer <AEGIS_ENGINE_API_KEY>` / `x-aegis-api-key` header so unauthenticated requests cannot access patient data.
3. **State Isolation Invariant:** Neither Unity nor Unreal can mutate `observedState`. All simulation requests go through `POST /api/simulations`, generating a `simulationId` and storing results under `simulatedState`.
