# AEGIS Biomedical Digital Twin — Technical Architecture

## 1. System Overview
AEGIS is a React 19 + Three.js + Node.js/tRPC + Python ML biomedical digital twin research platform implementing strict 4-layer state separation:
1. **OBSERVED STATE:** Immutable benchmark/clinical telemetry (`P001` UCI Heart Disease, `P002` Respiratory Severity, `P003` Diabetes Readmission).
2. **ESTIMATED STATE:** Real-time hemodynamic & organ clinical indicators (`MAP`, `CO`, `SV`, `SVR`, `RPP`, `CPP` proxy, `eGFR`, glycemic homeostasis).
3. **PREDICTED STATE:** Hybrid HistGradientBoosting + L2-Logistic Regression ML risk scores via `engine/ml/infer.py`.
4. **SIMULATED STATE:** Hypothetical counterfactual 240-minute Windkessel + Bateman PK/PD trajectories (`isHypothetical: true`).

## 2. 11-Organ 3D Anatomical Twin (`VirtualPatient3D.tsx`)
- **Sculpted Anatomy:** `LatheGeometry` human torso silhouette, relaxed A-pose limbs, skeletal framework, vascular network, and 11 interactive organs (`heart`, `left_lung`, `right_lung`, `brain`, `liver`, `left_kidney`, `right_kidney`, `stomach`, `pancreas`, `intestines`, `vessels`).
- **Physiological Coupling:** Heart pulsation frequency scales with `heartRate` (bpm); lung expansion scales with `respRate` (breaths/min); Pancreas tracks Blood Glucose; Liver, Stomach, and Intestines honestly report `Data unavailable` (`#64748b`) when specific lab/GI telemetry is absent.
- **Interactive Modes:** 5 Heatmap Modes (`Organ Health`, `Disease Risk`, `Physiological Deviation`, `Drug Impact`, `Baseline vs Simulated`), Organ Isolation, Toggleable 3D Labels, and Orbit/Front/Side/Rear/Angled/Reset camera controls.

## 3. Running the Upgraded Platform
```bash
pnpm install
pnpm run check   # TypeScript verification
pnpm test        # Vitest regression & contract suite
pnpm run dev     # Start Express + Vite dev server on http://localhost:3000
```
