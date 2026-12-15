# AEGIS Biomedical Digital Twin — Research Validation & Reproducibility

## 1. Model Versioning & Provenance
- **Hemodynamic & PK/PD Engine:** `AEGIS-Windkessel-PKPD-v2.5`
  - 2-Compartment Windkessel arterial compliance (`CO = HR * SV / 1000`, `SVR = 80 * MAP / CO`).
  - First-order autonomic baroreflex ($\tau = 8.0\text{ min}$).
  - 1-Compartment Bateman oral/IV PK + Hill $E_{\max}/EC_{50}$ PD over 240 minutes (`0, 15, 30, 60, 120, 240` min checkpoints).
- **ML Subsystem:** `2.2.0-HYBRID-ENSEMBLE` (`engine/models/registry.json`), evaluated on UCI Heart Disease (`P001`), Respiratory Severity (`P002`), and Diabetes Readmission (`P003`).

## 2. Uncertainty & Limitations
- **Deterministic Sensitivity Bounds:** PK/PD response charts display $\pm 6\%$ MAP and $\pm 7\%$ HR parameter perturbation bounds. These are exploratory sensitivity envelopes, **not** statistically calibrated clinical confidence intervals.
- **Missing Data Honesty:** Uninstrumented organs (e.g., Liver LFTs for `P001`/`P003`, Stomach gastric pH, Intestines enteric biomarkers) explicitly display `Data unavailable` rather than synthetic values.
- **Non-Clinical Disclaimer:** AEGIS is an academic research prototype and is not approved for clinical diagnosis or prescribing.

## 3. Automated Verification Coverage
- **15 Test Files / 114 Tests (`vitest run`):** Covers physiological equations, PK/PD trajectories, observed vs. simulated state isolation, 4-layer state separation, authenticated REST contracts, ML inference bridge, and UI flow contracts.
