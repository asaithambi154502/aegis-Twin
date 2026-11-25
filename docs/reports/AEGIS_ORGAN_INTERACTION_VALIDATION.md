# AEGIS Organ-Level 3D Interaction & Clinical Dossier Validation

**Document:** AEGIS Organ Interaction Architecture & Raycasting Verification  
**Author:** Biomedical Visualization Specialist & Senior 3D Graphics Engineer  
**Date:** November 3, 2026  
**Status:** Validated  

---

## 1. Overview

This document details the organ-by-organ interaction pipeline, Three.js raycasting implementation, camera tweening mechanics, and organ-specific clinical dossiers implemented in the AEGIS Biomedical Digital Twin.

---

## 2. Supported Selectable Anatomical Structures

Every organ is rendered as an independent mesh entity within `VirtualPatient3D.tsx` and can be clicked either via 3D raycasting in the canvas or through the accessible keyboard inspection toolbar.

| Organ Key | Label | 3D Coordinates \([x, y, z]\) | Camera Focus Offset | Visual Selection Cue |
| :--- | :--- | :--- | :--- | :--- |
| `heart` | Heart (Cardiovascular) | `[-0.08, 0.88, 0.16]` | `[-0.05, 0.93, 1.56]` | Animated spinning gold aura ring (`#D4AF37`) + dual-beat pulse |
| `left_lung` | Left Lung (Pulmonary) | `[-0.20, 0.94, 0.12]` | `[-0.12, 0.99, 1.52]` | Gold selection aura ring + respiratory tidal scaling |
| `right_lung` | Right Lung (Pulmonary) | `[0.20, 0.92, 0.12]` | `[0.12, 0.97, 1.52]` | Gold selection aura ring + 3-lobe tidal scaling |
| `brain` | Brain (CNS) | `[0.00, 1.64, 0.08]` | `[0.00, 1.69, 1.48]` | Gold selection aura ring + neural metabolic wave |
| `liver` | Liver (Hepatic) | `[0.14, 0.48, 0.14]` | `[0.08, 0.53, 1.54]` | Gold selection aura ring + gold falciform demarcation |
| `left_kidney` | Left Kidney (Renal) | `[-0.18, 0.25, -0.02]` | `[-0.11, 0.30, 1.38]` | Gold selection aura ring + reniform bean contour |
| `right_kidney` | Right Kidney (Renal) | `[0.18, 0.20, -0.02]` | `[0.11, 0.25, 1.38]` | Gold selection aura ring + displaced lower position |
| `vessels` | Blood Vessels (Vascular) | `[0.00, 0.72, 0.06]` | `[0.00, 0.77, 1.86]` | Large gold selection halo + continuous pulse wave |

---

## 3. Organ-Specific Clinical Dossiers

When an organ is selected, the Left Lower HUD panel transitions from general calculated hemodynamics to a **Targeted Anatomical Dossier**:

### A. Heart Dossier
- **Measurements:** Heart Rate (HR), Systolic & Diastolic BP, Mean Arterial Pressure (MAP), Cardiac Output (CO).
- **AI Prediction:** VitalDB Random Forest 10-minute hypotension risk score.
- **Hypothetical Response:** Chronotropic and inotropic delta under beta-blockade or ACE-inhibition.
- **Provenance:** `VitalDB High-Frequency Telemetry / Continuous Invasive Arterial Transducer`.

### B. Left & Right Lung Dossiers
- **Measurements:** Oxygen Saturation (SpO₂), Respiratory Rate (RR), Estimated Minute Ventilation (\(RR \times 0.48\text{ L/min}\)), Aeration Status.
- **AI Prediction:** MIMIC-IV XGBoost Respiratory Failure / Sepsis severity score.
- **Hypothetical Response:** Bronchodilation response under Albuterol or bronchoconstrictive risk under non-selective beta-blockade.
- **Provenance:** `MIMIC-IV Critical Care / Continuous Pulse Oximetry & Ventilator Waveforms`.

### C. Brain Dossier
- **Measurements:** Cerebral Perfusion Pressure (\(\text{CPP} = \text{MAP} - 10\text{ mmHg}\)), assumed intracranial baseline pressure.
- **Physiological Model:** Non-invasive CPP estimation based on systemic arterial delivery.
- **Honest Limitations:** Explicit notice that no invasive ICP probe or continuous EEG channel is connected; no fabricated brain damage percentages are shown.

### D. Liver Dossier
- **Measurements:** Estimated Hepatic Blood Flow (\(Q_h \approx 25\%\text{ of Cardiac Output}\)), CYP450 metabolic biotransformation status.
- **Physiological Model:** Two-compartment hepatic clearance kinetics.
- **Honest Limitations:** Live continuous transaminases (AST/ALT) are unavailable from bedside monitors; status reflects pharmacokinetic clearance capacity.

### E. Left & Right Kidney Dossiers
- **Measurements:** Renal Blood Flow (\(Q_r \approx 20\%\text{ of Cardiac Output}\)), Perfusion Adequacy Status.
- **Physiological Model:** Glomerular filtration autoregulation evaluated against the \(\text{MAP} \ge 65\text{ mmHg}\) critical threshold.
- **Honest Limitations:** Live continuous eGFR sensors do not exist; renal status reflects perfusion pressure rather than fabricated serum creatinine.

### F. Blood Vessels Dossier
- **Measurements:** Systemic Vascular Resistance Index (SVRI), Pulse Pressure (\(\text{SBP} - \text{DBP}\)), Arterial Compliance estimate (\(1.18\text{ mL/mmHg}\)), Venous Return status.
- **Physiological Model:** Calibrated two-element Windkessel circuit with Kalman state estimation.

---

## 4. Camera & Viewpoint Controls

The 3D canvas supports 6 distinct camera modes:
1. **Front View (`[0, 0.05, 5.2]`):** Full anatomical coronal overview.
2. **Side View (`[4.9, 0.05, 0.1]`):** Sagittal profile inspecting chest depth and spine curvature.
3. **Rear View (`[0, 0.05, -5.2]`):** Posterior dorsal view inspecting lungs, spine, and kidneys.
4. **Angled View (`[3.4, 1.2, 3.6]`):** Isometric perspective showing holographic layers.
5. **Focus Organ View:** Automatically tweens camera to the target coordinates of whichever organ is selected.
6. **Reset View:** Smoothly resets camera back to the default coronal perspective.

