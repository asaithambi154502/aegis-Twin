# AEGIS Digital Twin Definition & Scientific Governance

## 1. Definition of a Biomedical Digital Twin
In the AEGIS platform, a **Healthcare Digital Twin** is defined as an active computational mirror of a patient's physiological state that continuously synchronizes with observed biological measurements, estimates hidden hemodynamic and organ-level states, evaluates validated predictive risk models, and conducts controlled in-silico counterfactual simulations without polluting or overwriting baseline medical truth.

## 2. The Four-State Separation Principle
A fundamental architectural flaw in naïve twin systems is the conflation of actual telemetry with simulation outputs. AEGIS enforces mathematical and architectural separation into four distinct, immutable state structures:

| State Layer | Definition | Origin / Engine | Mutability / Invariant |
| :--- | :--- | :--- | :--- |
| **`OBSERVED_STATE`** | Ground truth recorded observations. | Sensor telemetry, VitalDB playback, or clinical intake. | **Immutable by simulation.** Never overwritten by hypothetical predictions. |
| **`ESTIMATED_STATE`** | Hidden physiological variables calculated from observations. | Hemodynamic calculations ($CO, SV, SVR$) and structural organ damage models. | Derived directly from `OBSERVED_STATE`. |
| **`PREDICTED_STATE`** | Machine learning risk classifications and deterministic alerts. | Scikit-learn / XGBoost pipelines (P001, P002, P003) & AHA/ACC clinical rules. | Re-evaluated on demand or on fresh telemetry intake. |
| **`SIMULATED_STATE`** | Forward-looking counterfactual scenario trajectories. | Time-stepped 2-compartment Windkessel dynamical simulation. | **Completely isolated.** Produces scenario comparative deltas ($t=0 \dots 120\text{m}$). |

## 3. Data Provenance & Labeling Mandate
To maintain scientific credibility:
1. **Never label synthetic signals as real telemetry:** Synthetic telemetry is tagged as `[Simulated IoT Feed]`; playback of authentic surgical recordings is labeled `[Dataset Playback: VitalDB]`.
2. **Never present hypothetical outputs as clinical facts:** Simulated trajectories are explicitly marked `[Hypothetical Simulation — Horizon 120m]` with documented assumptions and parameter sources.
3. **Separate Rules from Predictions:** Deterministic guideline triggers (e.g. AHA/ACC hypertension stages) are partitioned from probabilistic machine learning scores.

