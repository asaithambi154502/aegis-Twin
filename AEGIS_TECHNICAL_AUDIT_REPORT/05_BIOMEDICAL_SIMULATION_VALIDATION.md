# 05. Biomedical Simulation Validation Report

## 1. Physiological & Hemodynamic Equations (`patientState.ts` & `cardiovascularSimulation.ts`)

| Quantity | Authoritative Implementation | Units | Notes & Corrections |
|---|---|---|---|
| **Mean Arterial Pressure (MAP)** | `MAP = (SBP + 2 * DBP) / 3` | `mmHg` | Standard diastolic-weighted approximation (`patientState.ts` L483, L815; `cardiovascularSimulation.ts` L115) |
| **Pulse Pressure (PP)** | `PP = max(20, SBP - DBP)` | `mmHg` | Lower-clamped at `20 mmHg` to prevent degenerate SV |
| **Stroke Volume (SV)** | `SV = clamp(PP * 1.5, 40, 110)` | `mL` | **CORRECTED:** Unified `patientState.ts` (`1.45` -> `1.5` clamped `[40, 110]`) with `cardiovascularSimulation.ts` L118. Application-specific heuristic, not an established physiological law |
| **Cardiac Output (CO)** | `CO = (HR * SV) / 1000` | `L/min` | Exact dimensional conversion (`bpm * mL / 1000 = L/min`) |
| **Systemic Vascular Resistance (SVR)** | `SVR = 80 * MAP / max(1.5, CO)` | `dyn·s/cm^5` | **No CVP subtraction** (`CVP = 4 mmHg` is NOT in the code) |
| **Cerebral Perfusion Pressure (CPP)** | `CPP = MAP - 10` | `mmHg` | Uses fixed assumed `ICP = 10 mmHg` (`patientState.ts` L563–564) |
| **Rate-Pressure Product (RPP)** | `RPP = (HR * SBP) / 100` | `mmHg·bpm/100` | Myocardial oxygen demand proxy (`patientState.ts` L488) |

---

## 2. Pharmacokinetic / Pharmacodynamic & Cardiovascular ODE (`cardiovascularSimulation.ts`)

- **Horizon & Step:** `240` minutes (4 hours), Euler integration step `dt = 2.0` min (`121` points), checkpoints `[0, 15, 30, 60, 120, 240]` min.
- **Bateman 1-Compartment PK (`L152`):**
  `Cp(t) = max(0, (dose * ka / (Vd * (ka - ke))) * (exp(-ke * t) - exp(-ka * t)))`
  with fixed prototype `Vd = 50.0 L` (`L132`), no bioavailability factor `F`, and prototype `(ka, ke)` constants (`Metoprolol: 0.04/0.0035`, `Lisinopril: 0.025/0.0018`, `Albuterol: 0.08/0.005`, `Furosemide: 0.05/0.004`, `Generic: 0.03/0.0025`).
- **Hill Emax PD (`L155–189`):** Hill exponent `n = 1`: `E = Emax * Cp / (EC50 + Cp)`.
- **Baroreflex & Windkessel Lumped Approximation (`L192–219`):**
  - `currentSVR = max(600, baseSVR * (1 - drugSVREffect))`
  - `baroreflexTargetHR = initialHR - 0.45 * (currentMAP - 95.0)`
  - `currentHR += (dt / 8.0) * (baroreflexTargetHR * (1 - drugHREffect) - currentHR)` (clamped `[45, 185]`)
  - `afterloadFactor = 1.0 - 0.15 * ((currentMAP - initialMAP) / max(50, initialMAP))`
  - Note: Does **not** solve an arterial compliance differential equation $C \frac{dP}{dt} + \frac{P}{R} = Q(t)$; it is a lumped-parameter algebraic resistance-flow update with first-order baroreflex Euler relaxation.

---

## 3. Rule-Based Drug Engine & Effect Blender (`drugs.ts`, `effect.ts`)

- **Drug Catalog (`drugs.ts` L38–168):** 8 drugs — 6 rule-enabled (`Metoprolol 25–100 mg`, `Lisinopril 5–40 mg`, `Furosemide 20–80 mg`, `Albuterol 1–5 mg`, `Insulin 2–20 U`, `Paracetamol 250–1000 mg`) and 2 blocked as `unvalidated` (`Budesonide 200–800 mcg`, `Metformin 500–2000 mg`).
- **Effect Blender (`effect.ts`):** Blends live vitals toward `afterState` over `EFFECT_DURATION_MS = 300,000 ms` (5 min: 0–15s onset `0.18 -> 1.0`, 15s–210s plateau `1.0`, 210s–300s linear washout `1.0 -> 0.0`), without mutating `ObservedState` baseline records.
- **Clinical Disclaimer:** All PK/PD constants and drug rules are **experimental research prototypes**, not clinically validated dosing guidance.
