# AEGIS Biomedical Digital Twin — Upgrade Audit Report

**Repository:** `https://github.com/asaithambi154502/aegis-Twin`  
**Audit Date:** 2026-11-25  
**Scope:** Full source-code verification of existing AEGIS web application prior to incremental upgrades.

---

## 1. Existing Architecture
- **Frontend (`frontend/src/`):** React 19 + TypeScript + Vite + Tailwind CSS + Wouter routing + Recharts + React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`).
- **Backend (`backend/`):** Express + tRPC (`/api/trpc`) + authenticated REST API (`/api/*` in `backend/restApi.ts`).
- **Database (`database/schema.ts`):** MySQL via Drizzle ORM (`users`, `patients`, `vital_records`, `digital_twin_state`, `organ_health`, `ai_predictions`, `simulations`, `alerts`, `organ_damage_history`).
- **Physiological & Simulation Engine (`engine/`, `backend/engine/`):**
  - `patientState.ts`: 4-layer state separation (`observed`, `estimated`, `predicted`, `simulated`) + `computeOrganIndicators()`.
  - `cardiovascularSimulation.ts`: 2-compartment Windkessel hemodynamic model with baroreflex feedback ($\tau = 8.0\text{ min}$) and 1-compartment Bateman PK over 240 minutes.
  - `drugs.ts`: Drug catalog (`Metoprolol`, `Lisinopril`, `Furosemide`, `Albuterol`, `Insulin Regular`, etc.) with therapeutic bounds.
  - `mlBridge.ts` + `engine/ml/infer.py`: Hybrid HistGradientBoosting + L2-Logistic Regression models for P001 (Cardiovascular), P002 (Respiratory Severity), and P003 (Diabetes Readmission).

---

## 2. Existing Working Features & 3D Capabilities
- **3D Viewer (`VirtualPatient3D.tsx`):** Procedural sculpted `LatheGeometry` human body shell, skeletal framework, vascular network, and 8 interactive structures (`heart`, `left_lung`, `right_lung`, `brain`, `liver`, `left_kidney`, `right_kidney`, `vessels`), with HR-driven heart pulsation and RR-driven lung expansion.
- **State Separation:** Observed vitals are never overwritten by hypothetical simulations; missing hepatic labs (`P001`, `P003`) honestly report `insufficient_data` (`#64748b`).
- **Verification Baseline:** `tsc --noEmit` (0 errors), `vitest run` (15 files, 114 tests passing), and `vite build` all pass.

---

## 3. Missing Capabilities & Technical Limitations Identified
1. **Missing Digestive/Endocrine Organs in 3D & State Engine:** `Stomach`, `Pancreas`, and `Intestines` are not yet modeled in `VirtualPatient3D.tsx` or `computeOrganIndicators()`.
2. **Organ Isolation & Anatomical Labels:** Clicking an organ focuses the camera, but does not provide an **Isolated Organ Mode** (hiding/dimming surrounding organs) or toggleable **3D Anatomical Labels**.
3. **Multi-Mode Organ Heatmap:** Only a single status-color mode is active; selectable modes (**Organ Health**, **Disease Risk**, **Physiological Deviation**, **Drug Impact**, **Baseline vs Simulated**) with a unified 6-state legend are missing.
4. **PK/PD & Uncertainty Visualization in Twin Workspace:** `TwinPage.tsx` shows a tabular comparison at checkpoints, but lacks interactive **PK Concentration-Time (`Cp(t)`)** and **PD Response (`MAP(t)`, `HR(t)`)** charts with deterministic sensitivity envelopes and drug mechanism/provenance panels.
5. **Research Dashboard Organization:** `TwinPage.tsx` uses floating HUD overlays on the 3D canvas rather than a clean, non-overlapping 3-column research layout (Left: Patient Profile & Navigation, Center: Primary 3D Canvas, Right: Organ Research Panel, Bottom: Tabbed PK/PD, Telemetry, Comparison, History & Validation).

---

## 4. Incremental Upgrade Plan & Target Files
- **Phase 2 (`VirtualPatient3D.tsx`, `engine/patientState.ts`, `backend/engine/patientState.ts`):** Add `stomach`, `pancreas`, `intestines` 3D meshes, coordinates, and honest clinical indicators (using Glucose for Pancreas and `Data unavailable` when GI/gastric labs are absent); add organ isolation mode and 3D anatomical labels.
- **Phase 3 (`VirtualPatient3D.tsx`, `TwinPage.tsx`):** Add 5-mode Heatmap Visualization selector + 6-state legend + clear `OBSERVED / ESTIMATED / PREDICTED / SIMULATED` state badges.
- **Phase 4–6 (`TwinPage.tsx`, `engine/drugs.ts`, `backend/restApi.ts`):** Add PK/PD Recharts graphs with sensitivity envelopes, drug mechanism/PK/PD parameter metadata, and reproducible simulation IDs.
- **Phase 7 (`TwinPage.tsx`):** Refactor into a clean dark research-grade 3-column + bottom-tabbed layout where the 3D human digital twin is the central focus without overlapping floating boxes.
- **Phase 8 (`backend/*.test.ts`, `docs/`):** Add unit/integration tests and publish `docs/AEGIS_DIGITAL_TWIN_ARCHITECTURE.md` and `docs/AEGIS_RESEARCH_VALIDATION.md`.
