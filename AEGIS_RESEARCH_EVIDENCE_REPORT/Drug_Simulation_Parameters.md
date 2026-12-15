# Drug Simulation — Pharmacokinetic & Pharmacodynamic Parameters Evidence

**Audit Scope:** `engine/drugs.ts`, `engine/cardiovascularSimulation.ts`, `engine/effect.ts`, `engine/patientState.ts`.  
**Verification Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `NOT FOUND`.

AEGIS implements **three distinct simulation layers** in the backend:
1. **In-Silico Drug/Dose Response Engine (`engine/drugs.ts`)** — discrete `beforeState`, `state30m`, `state60m` (`afterState`) rules + clinical safety alerts.
2. **Time-Stepped Cardiovascular PK/PD Simulation (`engine/cardiovascularSimulation.ts`)** — 240-minute 1-compartment Bateman PK + Hill Emax PD + Windkessel/baroreflex ODE.
3. **Live Twin Applied Effect Blender (`engine/effect.ts`)** — 5-minute (`300,000 ms`) onset/plateau/washout interpolation onto observed/sensor vitals.

---

## 1. Available Drugs, Doses, Units & Model Status (`engine/drugs.ts` L38–168)

| Drug | Category | Patient Group | Unit | Min – Max Dose | Standard Dose | `modelStatus` | Exact Vital Effect Equations (`f = dose / (standardDose * weightKg / 70)`) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Metoprolol** | Beta-blocker | `P001` | `mg` | `25 – 100` | `50` | `validated` | `HR * (1 - 0.14*f)`, `SBP * (1 - 0.09*f)`, `DBP * (1 - 0.08*f)`, `RR * (1 - 0.02*f)` | **VERIFIED** |
| **Lisinopril** | ACE inhibitor | `P001` | `mg` | `5 – 40` | `10` | `validated` | `SBP * (1 - 0.12*f)`, `DBP * (1 - 0.10*f)`, `HR * (1 - 0.03*f)` | **VERIFIED** |
| **Furosemide** | Loop diuretic | `P001` | `mg` | `20 – 80` | `40` | `validated` | `SBP * (1 - 0.10*f)`, `DBP * (1 - 0.09*f)`, `RR * (1 - 0.05*f)` | **VERIFIED** |
| **Albuterol** | Bronchodilator (Beta-2) | `P002` | `mg` | `1 – 5` | `2.5` | `validated` | `clamp(SpO2 + 3.5*f, 0, 100)`, `RR * (1 - 0.08*f)`, `HR * (1 + 0.07*f)` | **VERIFIED** |
| **Budesonide** | Inhaled corticosteroid | `P002` | `mcg` | `200 – 800` | `400` | `unvalidated` | `{}` (Blocked — returns `classification: "unknown"` with warning) | **VERIFIED** |
| **Insulin** | Pancreatic Hormone | `P003` | `U` | `2 – 20` | `10` | `validated` | `Glucose * (1 - 0.30*f)`, `HR * (1 + 0.02*max(0, f - 1))` | **VERIFIED** |
| **Metformin** | Biguanide | `P003` | `mg` | `500 – 2000` | `1000` | `unvalidated` | `{}` (Blocked — returns `classification: "unknown"` with warning) | **VERIFIED** |
| **Paracetamol** | Antipyretic / Analgesic | `ALL` | `mg` | `250 – 1000` | `500` | `validated` | `Temp - 0.9*f`, `HR * (1 - 0.02*f)` | **VERIFIED** |

- **Administration Route:** **NOT FOUND** as an explicit parameter or route-selection field in `DrugEntry` (`drugs.ts`) or `simulateCardiovascularTrajectory` (`cardiovascularSimulation.ts` L148 comment notes *"Oral/Inhaled one-compartment Bateman function"*).
- **Indication Normalization & Timeline (`drugs.ts` L338–369):** When indication matches, `peak` is blended toward reference targets (`HR -> 75`, `SBP -> 120`, `DBP -> 78`, `Glucose -> 100`, `SpO2 -> 98`, `RR -> 16`, `Temp -> 36.8`) with `normalization = min(0.45, 0.18 + doseFactor * 0.18)`. Then `state30m = current + (peak - current) * 0.6` and `state60m = peak`.

---

## 2. Pharmacokinetic & Pharmacodynamic Equations (`engine/cardiovascularSimulation.ts`)

- **Duration & Time Step:** `horizonMinutes = 240` (4 hours), `dt = 2` minutes (`121` points: `m = 0, 2, ..., 240`), with checkpoints at `[0, 15, 30, 60, 120, 240]` minutes (`L99, L144, L201`).
- **One-Compartment Bateman PK Equation (`L152, L279`):**
  $$C_p(t) = \max\left(0,\; \frac{\text{Dose} \cdot k_a}{V_d (k_a - k_e)} \left(e^{-k_e t} - e^{-k_a t}\right)\right)$$
  where $V_d = 50.0\text{ L}$ (fixed for all drugs, `L132`), and $t$ is in minutes.

| Drug | $k_a$ ($\text{min}^{-1}$) | $k_e$ ($\text{min}^{-1}$) | Implied $t_{1/2} = \frac{\ln 2}{k_e}$ | $V_d$ (L) | $CL = k_e \cdot V_d$ (L/min) | PD Model (`L155–189`) | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **Metoprolol** | `0.04` | `0.0035` | `198.0 min` (`3.30 h`) | `50.0` | `0.175` | `E = 0.28 * Cp / (0.08 + Cp)`; `drugHREffect = E`, `drugSVREffect = 0.25*E` | **VERIFIED** |
| **Lisinopril** | `0.025` | `0.0018` | `385.1 min` (`6.42 h`) | `50.0` | `0.090` | `E = 0.32 * Cp / (0.05 + Cp)`; `drugSVREffect = E`, `drugHREffect = 0.08*E` | **VERIFIED** |
| **Albuterol** | `0.08` | `0.005` | `138.6 min` (`2.31 h`) | `50.0` | `0.250` | `E = 0.25 * Cp / (0.05 + Cp)`; `drugHREffect = -0.6*E`, `drugSVREffect = 0.4*E` | **VERIFIED** |
| **Furosemide** | `0.05` | `0.004` | `173.3 min` (`2.89 h`) | `50.0` | `0.200` | `E = 0.22 * Cp / (0.06 + Cp)`; `drugSVREffect = 0.35*E`, `drugHREffect = 0.1*E` | **VERIFIED** |
| **Generic fallback** | `0.03` | `0.0025` | `277.3 min` (`4.62 h`) | `50.0` | `0.125` | `E = 0.20 * Cp / (0.10 + Cp)`; `drugHREffect = 0.5*E`, `drugSVREffect = 0.5*E` | **VERIFIED** |

- **Hemodynamic & Baroreflex Equations (`L192–219`):**
  - `currentSVR = max(600, baseSVR * (1 - drugSVREffect))`
  - `baroreflexTargetHR = initialHR - 0.45 * (currentMAP - 95.0)`
  - `effectiveTargetHR = baroreflexTargetHR * (1 - drugHREffect)`
  - `currentHR += (dt / 8.0) * (effectiveTargetHR - currentHR)` (clamped `[45, 185]`)
  - `afterloadFactor = 1.0 - 0.15 * ((currentMAP - initialMAP) / max(50, initialMAP))`
  - `currentSV = baseSV * clamp(afterloadFactor, 0.65, 1.4)`
  - `currentCO = (currentHR * currentSV) / 1000.0`
  - `currentMAP = clamp((currentCO * currentSVR) / 80.0, 40, 220)`
  - `SBP = round(currentMAP + (2/3)*dynamicPP)`, `DBP = round(currentMAP - (1/3)*dynamicPP)`

---

## 3. Baseline Preservation & Pharmacological Nature

- **Preservation of Original Patient Data (`VERIFIED`):**
  - `engine/patientState.ts` (L10) enforces the invariant: *"Observed state is NEVER overwritten by simulations or ML predictions."*
  - `simulations` table (`database/schema.ts` L126–131) stores `beforeState`, `afterState`, `state30m`, `state60m`, `organRisksBefore`, and `organRisks` separately.
  - `engine/effect.ts` (`blendVitals`, L90–116) overlays a temporary 5-minute (`EFFECT_DURATION_MS = 300,000 ms`) delta onto the live vital stream without mutating `ORIGINAL_PATIENTS` or `beforeState`.
- **Pharmacological vs. Predefined Rules (`VERIFIED`):**
  - `engine/drugs.ts` uses **predefined hypothetical algebraic/heuristic rules** (linear percentage modifiers + target blending).
  - `engine/cardiovascularSimulation.ts` uses **textbook lumped-parameter PK/PD equations** (1-compartment Bateman + Hill Emax + Windkessel + first-order baroreflex) with **prototype/illustrative constants** (`Vd = 50 L`, fixed `ka`/`ke`/`Emax`/`EC50`), explicitly labeled in `L27`: *"Research prototype for exploratory scenario comparison; not clinically validated dosing guidance."*
