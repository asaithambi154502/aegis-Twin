# AEGIS Canonical Patient Synchronization & Multi-Mode Telemetry

**Document:** AEGIS Multi-Patient Synchronization & State Isolation Verification  
**Author:** Data Architect & Principal Digital Health Researcher  
**Date:** November 3, 2026  
**Status:** Validated  

---

## 1. Overview

This document validates the central patient context architecture ensuring strict synchronization across all three clinical cohorts (P001, P002, P003) and across all application routes (`/vitals`, `/twin`, `/risk`, `/simulation`, `/settings`).

---

## 2. Canonical Patient Profiles

| Identifier | Identity | Demographics | Clinical Focus | Primary Dataset Source | Available Measurements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P001** | Arthur Pendelton | 58y, Male, 78kg | Cardiovascular Disease & Hypertension | UCI Heart Disease / VitalDB | HR, SBP, DBP, MAP, SpO₂, ECG Lead II |
| **P002** | Elena Rostova | 64y, Female, 62kg | Acute Respiratory Distress & Viral Pneumonitis | Mendeley COVID-19 / MIMIC-IV | SpO₂, RR, HR, Temp, Plethysmograph |
| **P003** | Rajesh Patel | 52y, Male, 84kg | Type 2 Diabetes Mellitus & Metabolic Instability | UCI Diabetes / MIMIC-IV Critical Care | Glucose, SBP, DBP, HR, Temp |

---

## 3. Supported Data Modes

### Mode A: Original Data
- **Mechanism:** Direct reads of genuine historical records from clinical cohorts (1988 Cleveland heart disease, 2020 COVID-19 admissions, UCI diabetes clinical registry).
- **Integrity Rule:** Missing measurements are explicitly marked `"Not available"` with documentation (e.g. pulse oximetry was not part of the 1988 treadmill ECG protocol).
- **Labeling:** Prominently tagged as `MODE A: ORIGINAL DATA`.

### Mode B: Dataset Playback
- **Mechanism:** High-frequency sequential playback of real timestamped surgical records from the VitalDB repository.
- **Controls:** Play, pause, speed adjustment (1x, 2x, 5x), and record scrubber.
- **Labeling:** Tagged as `MODE B: DATASET PLAYBACK` with genuine record timestamp.

### Mode C: Simulated Live Telemetry
- **Mechanism:** Deterministic, seedable physiological drift generating realistic cardiovascular fluctuations.
- **Integrity Rule:** Clearly distinguished from clinical datasets with an active `SIMULATED LIVE DATA` badge.
- **Labeling:** Never described as real IoT hardware.

---

## 4. Patient Isolation & Non-Contamination Verification

Empirical verification executed via Vitest confirms:
1. **P001 Isolation:** Executing Metoprolol simulation on P001 alters only P001's hypothetical state. P002's respiratory rate and P003's blood glucose remain unaffected.
2. **Context Synchronization:** Switching from P001 to P002 in the Digital Twin instantly swaps the 3D organ focus, camera view, AI risk predictions, and waveform streams to the P002 respiratory profile.
3. **Reset Invariant:** Calling `resetToObserved()` restores the exact baseline observed vitals across all connected modules.

