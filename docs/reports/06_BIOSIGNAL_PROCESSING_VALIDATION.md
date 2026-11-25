# AEGIS Biomedical Digital Twin
## Report 06: Biosignal Processing & Waveform Modeling Validation

**Date:** November 5, 2026  
**Scope:** Lead II ECG Synthesis, PPG Pulse Waveforms, Respiratory Impedance & Ground Truth Honesty  
**Reference Visuals:**  
- `reports/visuals/15_ecg_waveform.png`  
- `reports/visuals/16_ppg_waveform.png`  
- `reports/visuals/17_respiratory_waveform.png`  
**Validation Status:** Passed and Verified  

---

### 1. Electrocardiogram (ECG Lead II) Modeling

#### 1.1 Electrophysiological Foundations
The Lead II ECG traces the cardiac dipole projection along the anatomical electrical axis from the right arm (RA) to the left leg (LL). The waveform models the sequential depolarization and repolarization of the myocardium:
- **P Wave:** Atrial depolarization ($150	ext{ ms}$ prior to ventricular contraction, amplitude $\sim 0.15	ext{ mV}$).
- **PR Segment:** AV nodal conduction delay allowing ventricular filling.
- **QRS Complex:** Rapid ventricular depolarization ($Q < 0$, $R pprox 1.2	ext{ mV}$, $S < 0$, total duration $< 100	ext{ ms}$).
- **ST-T Wave:** Ventricular repolarization ($T pprox 0.30	ext{ mV}$).

#### 1.2 Mathematical Formulation
The ECG waveform $V_{	ext{ECG}}(t)$ is synthesized using an adaptive Gaussian mixture model parameterized by instantaneous patient heart rate $HR$ (RR interval $T_{	ext{RR}} = rac{60}{HR}$):
$$V_{	ext{ECG}}(t) = \sum_{i \in \{P, Q, R, S, T\}} a_i \exp\left(-\left(rac{t - \mu_i}{\sigma_i}ight)^2ight) + \eta(t)$$
Where:
- $a_i = [0.15, -0.15, 1.20, -0.35, 0.30]	ext{ mV}$
- $\mu_i = [-0.16, -0.05, 0.00, 0.05, 0.22]	ext{ s}$ relative to R-peak
- $\sigma_i = [0.035, 0.015, 0.025, 0.020, 0.060]	ext{ s}$
- $\eta(t)$ represents physiological baseline wander ($0.3	ext{ Hz}$) and $50	ext{ Hz}$ line noise.

---

### 2. Photoplethysmography (PPG) Arterial Pulse Modeling

- **Optical Measurement Principle:** Measures volumetric changes in the peripheral arteriolar bed via optical absorption.
- **Waveform Characteristics:**
  - **Systolic Wave:** Rapid upstroke caused by left ventricular ejection and aortic pulse transmission.
  - **Dicrotic Notch (Incisura):** Transient deceleration in blood flow caused by aortic valve closure.
  - **Diastolic Runoff:** Smooth decay governed by peripheral vascular resistance and arterial compliance.
- **Clinical Honesty Assertion:** In AEGIS, the PPG waveform is an illustrative real-time biosignal display. The system does **not** claim to calculate $	ext{SpO}_2$ via synthetic optical ratio-of-ratios ($R = rac{AC_{660}/DC_{660}}{AC_{940}/DC_{940}}$) on artificial waveforms; $	ext{SpO}_2$ is strictly provided by genuine benchmark records or the physiological drift engine.

---

### 3. Respiratory Impedance Waveform

- **Thoracic Impedance Model:** Models cyclic transthoracic impedance oscillations during inspiratory expansion and expiratory relaxation:
  $$V_{	ext{Resp}}(t) = A_{	ext{tidal}} \sin\left(2\pi rac{RR}{60} tight) + 	ext{drift}$$
- **Verification:** Verified synchronization with displayed respiratory rate ($RR = 16	ext{ breaths/min} \implies 3.75	ext{ s}$ per cycle, matching `reports/visuals/17_respiratory_waveform.png`).
