# 07. Pharmacokinetic & Pharmacodynamic Validation

- **Bateman 1-Compartment PK (`cardiovascularSimulation.ts`):**
  `Cp(t) = max(0, (dose * ka / (Vd * (ka - ke))) * (exp(-ke * t) - exp(-ka * t)))`
  with `Vd = 50.0 L` (prototype constant), `dt = 2.0 min`, `horizon = 240 min`, no bioavailability factor `F`.
- **Hill Emax PD (`n = 1`):** `E = Emax * Cp / (EC50 + Cp)`.
- **Prototype Drug Constants (`cardiovascularSimulation.ts` L130–189):**
  - `Metoprolol`: `ka=0.04, ke=0.0035, Emax_hr=0.28, EC50=0.08`
  - `Lisinopril`: `ka=0.025, ke=0.0018, Emax_svr=0.32, EC50=0.05`
  - `Albuterol`: `ka=0.08, ke=0.005, Emax=0.25, EC50=0.05`
  - `Furosemide`: `ka=0.05, ke=0.004, Emax=0.22, EC50=0.06`
- **Rule-Based Drug Engine (`drugs.ts`):** 8 drugs — 6 rule-enabled (`Metoprolol 25–100 mg`, `Lisinopril 5–40 mg`, `Furosemide 20–80 mg`, `Albuterol 1–5 mg`, `Insulin 2–20 U`, `Paracetamol 250–1000 mg`), 2 blocked as `unvalidated` (`Budesonide`, `Metformin`), toxic ceiling `> 2.5 * maxDose` blocked.
- **Effect Blender (`effect.ts`):** 5-minute (`300,000 ms`) onset/plateau/washout overlay; never mutates `ObservedState`.
