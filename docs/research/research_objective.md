# AEGIS Research Objective

## 1. Primary Objective
The objective of the AEGIS project is to design, implement, and evaluate a technically credible Healthcare Digital Twin research prototype that bridges continuous physiological observations with real-time state estimation, verified machine learning predictions, and time-stepped dynamical scenario simulations.

## 2. Core Scientific Problem
Many healthcare dashboards labeled as "Digital Twins" merely present static risk scores or run disconnected heuristics that overwrite live sensor telemetry with simulated drug responses. This conflation creates three critical scientific deficiencies:
1. **Loss of Telemetric Ground Truth:** When simulation models overwrite live sensor readings, the system loses the ability to monitor genuine physiological deviation or adverse events.
2. **Heuristic Pseudo-ML:** Systems often claim to be "AI-driven" while executing basic rule-based thresholding or training toy models on synthetically generated labels created by the same rules.
3. **Lack of Dynamical Physiological Constraints:** Pharmacological responses are frequently modeled as static percentage drops rather than time-stepped dynamical systems governed by pharmacokinetic clearance and autonomic baroreflex feedback.

## 3. AEGIS Solution & Scope
AEGIS addresses these deficiencies through a multi-tier architecture:
- **Strict Digital Twin State Separation:** Enforces an invariant 4-layer state model (`OBSERVED_STATE`, `ESTIMATED_STATE`, `PREDICTED_STATE`, `SIMULATED_STATE`) where observations are immutable ground truth.
- **Model-Driven Machine Learning:** Trains and deploys three distinct scikit-learn / XGBoost pipelines on official medical datasets (UCI Heart Disease, Mendeley COVID-19 Clinical Severity, UCI Diabetes 130-US Hospitals) with cross-validation and calibration.
- **Documented Hemodynamic Simulation:** Formulates a time-stepped 2-compartment Windkessel cardiovascular simulation with first-order baroreflex differential feedback and Bateman oral pharmacokinetics.
- **Reference-Matched Holographic Visualization:** Features a centered transparent cyan human in a T-pose with visible skeletal anatomy, rotating concentric platform, and responsive floating HUD diagnostic overlays.
- **Verifiable AI Agent Tool Interface:** Equips clinical assistants with 9 concrete backend tools returning structured outputs tagged with their exact state layer.

