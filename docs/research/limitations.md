# AEGIS Limitations & Scientific Disclaimers

## 1. Translational Scope & Research Disclaimer
The AEGIS platform is an academic research prototype and biomedical visualization platform. It is designed to demonstrate digital twin state isolation, multi-model machine learning integration, and dynamical scenario simulation. It is **NOT** a certified medical device (SaMD) and must not be used for direct clinical diagnosis, triage, or autonomous patient dosing.

## 2. Machine Learning Limitations
- **Retrospective Benchmark Bias:** The models are trained on historic retrospective research cohorts (1988 UCI Heart Disease, 1999–2008 UCI Diabetes, and 2020–2024 COVID-19 datasets). Clinical practice patterns, demographics, and clinical definitions have evolved since these cohorts were collected.
- **Small Sample Constraints (P002):** The Mendeley COVID-19 cohort consists of 50 patients from a single medical center. While repeated stratified cross-validation was used, confidence intervals remain wide, and findings should be considered exploratory.
- **Class Imbalance in Readmission (P003):** 30-day readmissions account for ~11% of inpatient visits. While balanced class weights and PR-AUC were tracked, unmeasured socioeconomic and post-discharge factors cannot be captured by EHR data alone.

## 3. Physiological Simulation Limitations
- **Lumped-Parameter Approximation:** The 2-compartment Windkessel cardiovascular simulation is an idealized lumped-parameter model. It does not account for complex arterial tree branching geometry, localized pulse wave reflection, or non-linear vascular wall stiffness.
- **Simplified Pharmacokinetics:** Drug concentration profiles are approximated using one-compartment oral absorption with first-order elimination. Inter-individual variability in hepatic enzyme metabolism (e.g. CYP2D6 polymorphism for metoprolol) and renal clearance stages is not simulated.
- **No Treatment Efficacy Guarantee:** A simulated blood pressure drop or heart rate slowing in-silico does not predict individual pharmacological tolerance or safety in a living human.

## 4. 3D Anatomical Visualization Limitations
- The 3D holographic human visualization provides an anatomically informed skeletal, vascular, and organ layout in a reference-matched T-pose. While proportional and structured, it is an interactive WebGL visualization, not an individual patient MRI/CT volumetric segmentation.

