# AEGIS Biomedical Digital Twin: Drug Catalogue & Medication Safety Report

**Document ID:** `AEGIS-DRUG-SAFETY-2026-V1`  
**System Module:** Drug Simulation Engine & Medication Safety Screening  
**Release Version:** `2.1.0`

---

## 1. Executive Summary

This report documents the architectural overhaul of the AEGIS Drug Simulation catalogue and medication safety screening framework. Key enhancements include:
1. **Patient-Category Filtered Catalogue:** Available drug protocols are directly mapped to patient pathophysiological focus (`P001` Cardiovascular, `P002` Respiratory, `P003` Diabetes).
2. **Clinical Unit & Dosage Rectification:** Corrected units (`mg`, `mcg`, `U`) across all agents, resolving the previous unit mismatch where Insulin was erroneously labeled in `mL` and inherited `50` from prior selections.
3. **Automated Dose Reset & Dynamic Boundary Validation:** Input doses automatically synchronize to the selected agent's standard therapeutic dose with strict validation against negative, zero, or toxic values.
4. **Unvalidated Drug Protocol Notification:** Research agents without validated acute differential response models (e.g. Budesonide, Metformin) are explicitly flagged with `modelStatus: "unvalidated"`, disabling simulated vital perturbation while explaining data requirements.

---

## 2. Patient-Category Drug Catalogue Specification

| Patient ID & Focus | Target Agent | Drug Class | Standard Therapeutic Range | Standard Default Dose | Unit | Model Status | Primary Simulated Physiological Effect |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **P001 (Cardiovascular)** | **Metoprolol** | Beta-1 selective adrenergic blocker | 25 – 100 | 50 | `mg` | **Validated** | Decreases HR (-14%), SBP (-9%), DBP (-8%) |
| **P001 (Cardiovascular)** | **Lisinopril** | Angiotensin-converting enzyme inhibitor | 5 – 40 | 10 | `mg` | **Validated** | Decreases SBP (-12%), DBP (-10%), mild HR reduction |
| **P001 (Cardiovascular)** | **Furosemide** | Loop diuretic | 20 – 80 | 40 | `mg` | **Validated** | Promotes natriuresis, decreases SBP (-10%), DBP (-9%) |
| **P002 (Respiratory)** | **Albuterol** | Short-acting beta-2 agonist | 1 – 5 | 2.5 | `mg` | **Validated** | Elevates SpO₂ (+3.5%), reduces RR (-8%), transient HR rise (+7%) |
| **P002 (Respiratory)** | **Budesonide** | Inhaled corticosteroid | 200 – 800 | 400 | `mcg` | **Unvalidated** | *Unavailable: Nuclear receptor anti-inflammatory effect requires longitudinal data* |
| **P003 (Diabetes)** | **Insulin (Regular)** | Exogenous pancreatic hormone | 2 – 20 | 10 | `U` | **Validated** | Lowers serum glucose (-30%), monitors for acute hypoglycemia (<70 mg/dL) |
| **P003 (Diabetes)** | **Metformin** | Biguanide antidiabetic | 500 – 2000 | 1000 | `mg` | **Unvalidated** | *Unavailable: Hepatic gluconeogenesis suppression lacks acute vital telemetry model* |
| **ALL (Adjunct)** | **Paracetamol** | Antipyretic / Analgesic | 250 – 1000 | 500 | `mg` | **Validated** | Lowers febrile temperature (-0.9°C); flags hepatic stress at overdose |

---

## 3. Rectification of Dosage and Unit Anomalies

### Root Cause Analysis of Previous UI Anomaly
In earlier builds, changing the active drug from Metoprolol to Insulin maintained the user's previously typed dosage string `"50"` while the unit was misconfigured as `"mL"`, resulting in the contradictory display: `50 mL (Max: 10 mL)`.

### Implemented Solutions
1. **Strict Unit Typing:** Units are strictly typed as `"mg" | "mcg" | "U"`. Insulin is clinical Units (`U`); Budesonide is micrograms (`mcg`).
2. **Context-Driven Auto-Reset:** In `client/src/pages/SimulationPage.tsx`, whenever a user switches virtual patients or selects a different drug from the dropdown, `setDose()` automatically syncs to `selectedDrug.standardDose.toString()` (e.g. `10 U` for Insulin, `2.5 mg` for Albuterol, `50 mg` for Metoprolol).
3. **Backend API Validation:** `validateDrugDose()` verifies that the requested dose is numerical, positive, and strictly within the physiological safety ceiling ($\le 2.5\times \text{maxDose}$).

---

## 4. Medication Safety Screening Rules

The in-silico screening subsystem evaluates patient-specific contraindications before simulation:

1. **Beta-Blocker Bradycardia Risk:** If patient baseline HR is $< 55\text{ bpm}$, Metoprolol triggers an alert: *"Baseline heart rate < 55 bpm: high risk of severe sinus bradycardia"*.
2. **Beta-Blocker Bronchospasm Risk:** If the patient has active asthma, COPD, or acute viral pneumonitis (`P002`), Metoprolol triggers a critical contraindication alert.
3. **Insulin Hypoglycemia Threshold:** If simulated or baseline glucose falls below $70\text{ mg/dL}$, a critical alert triggers recommending immediate dose reduction and glucose rescue protocol.
4. **Albuterol Tachycardia Risk:** If baseline HR $> 110\text{ bpm}$, a warning flags reflex tachycardia risk.
5. **Overdose & Sub-Therapeutic Detection:** Doses exceeding `maxDose` trigger overdose warnings; doses below `minDose` trigger sub-therapeutic warnings.

---

## 5. Unvalidated Drug Protocol Policy

When an unvalidated drug (such as Budesonide or Metformin) is selected:
- **UI Banner Displayed:** *"Drug-response simulation unavailable — model/data not validated."*
- **Action Buttons Disabled:** The "Simulate" and "Apply" buttons are disabled with explanatory state text.
- **Scientific Integrity:** Prevents fictitious vital number generation, preserving research credibility.

