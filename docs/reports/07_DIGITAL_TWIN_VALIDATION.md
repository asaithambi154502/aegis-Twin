# AEGIS Biomedical Digital Twin
## Report 07: 3D Digital Twin Architecture & Anatomical Mapping Validation

**Date:** November 5, 2026  
**Scope:** Three.js / WebGL Rendering, Raycasting, Organ-to-Sensor Mapping & Spatial State  
**Reference Visuals:**  
- `reports/visuals/18_digital_twin_architecture.png`  
- `reports/visuals/19_patient_to_organ_mapping.png`  
**Validation Status:** Passed and Verified  

---

### 1. Conceptual Digital Twin Definition vs. Static 3D Asset

A common failure mode in medical software is labeling a static 3D mesh an "anatomical digital twin." In AEGIS:
- **What it is:** A functional, 4-layer computational representation that couples real-time sensory inputs, hemodynamic derivations, and in-silico pharmacodynamic state to an interactive anatomical model.
- **What it is not:** A patient-specific radiological reconstruction (CT/MRI segmentation). The geometry utilizes anatomically informed procedural meshes mapped to physiological coordinates.

---

### 2. Four-Layer Digital Twin State Partition

1. **Observed Layer:** Ingests genuine sensor measurements ($HR$, $SBP$, $DBP$, $	ext{SpO}_2$, $RR$, $Temp$, $Glucose$) with provenance preserved.
2. **Estimated Layer:** Computes continuous physiological indices (MAP, Pulse Pressure, Cardiac Output, SVR) and 8-organ stress scores.
3. **Predicted Layer:** Executes trained machine learning pipelines to calculate probability of clinical deterioration and mortality.
4. **Simulated In-Silico Layer:** Models hypothetical drug interactions ($30	ext{m} / 60	ext{m}$ response curves) without corrupting observed baseline data.

---

### 3. Anatomical Raycasting & Organ State Mapping

- **Geometry & Shaders:** Rendered in WebGL via React Three Fiber.
- **Interactive Raycasting:** Mouse/touch pointer events project normalized device coordinates (NDC) into 3D world space, resolving intersections with organ colliders (`Heart`, `Lungs`, `Brain`, `Liver`, `Kidneys`, `Blood Vessels`).
- **Dynamic Stress Coloration:** Organs transition dynamically through a continuous multi-stop color palette based on their real-time health score $S \in [0, 100]$:
  - $S \ge 85$: Emerald Green (`#10B981`) — Optimal physiological state.
  - $65 \le S < 85$: Amber Yellow (`#F59E0B`) — Moderate compensatory stress.
  - $S < 65$: Rose Red (`#F43F5E`) — Critical organ hypoperfusion or failure.
