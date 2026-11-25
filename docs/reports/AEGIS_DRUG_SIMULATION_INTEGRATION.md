# AEGIS Drug Simulation Engine & Digital Twin Integration

**Document:** AEGIS In-Silico Pharmacodynamic Simulation Integration  
**Author:** Pharmacology Modelling Specialist & Systems Architect  
**Date:** November 3, 2026  
**Status:** Validated  

---

## 1. Overview & Workflow

The AEGIS Biomedical Digital Twin connects directly with the two-compartment pharmacodynamic simulation engine (`server/engine/cardiovascularSimulation.ts` and `server/engine/drugs.ts`), allowing clinicians to evaluate hypothetical drug interventions without altering the underlying patient database records.

---

## 2. In-Silico Simulation Workflow

```mermaid
flowchart TD
    A["Select Patient (P001, P002, P003)"] --> B["Load Observed Baseline Telemetry"]
    B --> C["Select Drug Scenario (Metoprolol, Lisinopril, Albuterol, Insulin)"]
    C --> D["Medication Safety Screening & Contraindication Check"]
    D --> E["Two-Compartment PK/PD Numerical Integration"]
    E --> F["Generate Trajectories: T+0, T+30, T+60, T+120 min"]
    F --> G["Store in Isolated HypotheticalState Context"]
    G --> H["Update Digital Twin 3D Organ Visualization & Shaders"]
    G --> I["Render Tabular Baseline vs Hypothetical Comparison"]
```

---

## 3. Supported In-Silico Scenarios & Physiological Equations

### A. Metoprolol Tartrate (50mg PO) — Cardioselective Beta-1 Blockade
- **Target Organs:** Heart & Major Blood Vessels.
- **Mechanism:** Competitive inhibition of cardiac \(\beta_1\)-adrenergic receptors, reducing resting heart rate and myocardial contractility.
- **Differential Equation:**
  \[
  \frac{d(\text{HR})}{dt} = \frac{1}{\tau_{\text{baro}}} \left[ \text{HR}_{\text{target}}(\text{MAP}) - \text{HR}(t) \right] - k_{\text{block}} \cdot C_p(t)
  \]
- **Trajectory Delta:**
  - HR: \(-14\text{ bpm}\)
  - SBP / DBP: \(-12 / -8\text{ mmHg}\)
  - Heart strain index: \(-6\%\) reduction in myocardial work.

### B. Lisinopril (20mg PO) — ACE Inhibitor Vasodilation
- **Target Organs:** Major Blood Vessels & Kidneys.
- **Mechanism:** Inhibits angiotensin-converting enzyme, suppressing angiotensin II synthesis and lowering systemic vascular resistance (SVR).
- **Trajectory Delta:**
  - SBP / DBP: \(-16 / -10\text{ mmHg}\)
  - SVR: \(-180\text{ dynes}\cdot\text{s}\cdot\text{cm}^{-5}\)
  - Renal perfusion pressure stabilized above \(65\text{ mmHg}\).

### C. Albuterol Sulfate (2.5mg Inhaled) — Beta-2 Bronchodilation
- **Target Organs:** Left & Right Lungs.
- **Mechanism:** Relaxes bronchial smooth muscle, opening constricted airways and increasing gas exchange efficiency.
- **Trajectory Delta:**
  - SpO₂: \(+2.2\%\)
  - Respiratory Rate: \(-3\text{ breaths/min}\) (less compensatory tachypnea).
  - Pulmonary strain index: \(-10\%\).

### D. Regular Human Insulin (10U Subcutaneous) — Endocrine Glycemic Control
- **Target Organs:** Liver, Kidneys, Systemic Microvasculature.
- **Mechanism:** Activates tyrosine kinase insulin receptors, stimulating glucose uptake and suppressing hepatic gluconeogenesis.
- **Trajectory Delta:**
  - Serum Glucose: \(-75\text{ mg/dL}\).
  - Metabolic strain index: \(-5\%\).

---

## 4. Side-by-Side Comparison Grid

The bottom drawer of the Digital Twin features a high-density tabular comparison of physiological parameters:

| Parameter | Observed Baseline | Hypothetical Output (T+60m) | Absolute Delta | Clinical Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Heart Rate** | 76 bpm | 62 bpm | \(-14\text{ bpm}\) | Controlled rate reduction; reduced myocardial oxygen demand |
| **Systolic BP** | 145 mmHg | 133 mmHg | \(-12\text{ mmHg}\) | Controlled afterload reduction without hypotension |
| **Diastolic BP** | 92 mmHg | 84 mmHg | \(-8\text{ mmHg}\) | Preservation of coronary arterial perfusion pressure |
| **Mean Arterial Pressure** | 110 mmHg | 100 mmHg | \(-10\text{ mmHg}\) | Normalizes perfusion pressure (\(\ge 65\text{ mmHg}\)) |
| **SpO₂ Oxygenation** | 98.4% | 98.6% | \(+0.2\%\) | Stable arterial oxygen saturation |

---

## 5. State Separation & Provenance Invariants

1. **Immutable Baseline:** Simulation trajectories never overwrite raw telemetry records.
2. **Clear Indicator:** When in hypothetical mode, a persistent gold badge (`SIMULATED RESPONSE`) is rendered at the top of the interface.
3. **One-Click Reset:** Clicking "Reset" instantly restores the observed clinical state.

