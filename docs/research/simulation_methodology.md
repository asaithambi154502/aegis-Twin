# AEGIS Simulation Methodology

## 1. Scope & Mathematical Formulation
AEGIS implements a time-stepped dynamical simulation of human cardiovascular hemodynamics to evaluate counterfactual pharmacological interventions. The simulation is decoupled from predictive risk ML and 3D visual rendering.

## 2. Hemodynamic State Equations
The simulation tracks five continuous state variables over discrete time horizons ($t \in [0, 120]$ minutes, step size $\Delta t = 2$ min):

1. **Cardiac Output ($CO$):**
   $$CO(t) = \frac{HR(t) \cdot SV(t)}{1000} \quad [\text{L/min}]$$

2. **Systemic Vascular Resistance ($SVR$):**
   $$SVR(t) = \frac{80 \cdot MAP(t)}{CO(t)} \quad [\text{dyn}\cdot\text{s}/\text{cm}^5]$$

3. **Stroke Volume Coupling ($SV$):**
   Modulated by afterload impedance and Frank-Starling compensation:
   $$SV(t) = SV_{\text{base}} \cdot \left[1 - 0.15 \cdot \left(\frac{MAP(t) - MAP_{\text{base}}}{MAP_{\text{base}}}\right)\right] \quad [\text{mL}]$$

4. **Autonomic Baroreflex Feedback:**
   Heart rate adjusts dynamically toward a setpoint with time constant $\tau_{\text{baro}} = 8.0$ minutes:
   $$\frac{d(HR)}{dt} = \frac{1}{\tau_{\text{baro}}} \left[ HR_{\text{target}}(MAP(t)) - HR(t) \right]$$
   where $HR_{\text{target}}(MAP) = HR_{\text{baseline}} - 0.45 \cdot (MAP(t) - 95.0)$.

5. **Pharmacokinetics / Pharmacodynamics (PK/PD):**
   - **One-Compartment Oral Bateman Function:**
     $$C_p(t) = \frac{\text{Dose} \cdot k_a}{V_d (k_a - k_e)} \left( e^{-k_e t} - e^{-k_a t} \right) \quad [\mu\text{g/mL}]$$
   - **Receptor Effect (Hill Equation):**
     $$E(t) = \frac{E_{\max} \cdot C_p(t)}{EC_{50} + C_p(t)}$$
   - *Metoprolol:* $\beta_1$-adrenergic antagonism predominantly induces negative chronotropy ($E_{\max} = 0.28, EC_{50} = 0.08$).
   - *Lisinopril:* ACE inhibition predominantly induces arterial vasodilation, dropping $SVR(t)$ ($E_{\max} = 0.32, EC_{50} = 0.05$).

## 3. Comparative Scenario Execution
For every simulation run:
- **Scenario A (Baseline):** Identical initial vitals snapshot, $\text{Dose} = 0$, evaluating physiological drift.
- **Scenario B (Intervention):** Identical initial vitals snapshot, $\text{Dose} = D$, evaluating drug absorption, vascular resistance reduction, and baroreflex compensation.
- The engine computes step-by-step comparative deltas ($\Delta MAP, \Delta HR, \Delta CO, \Delta SVR$), maximum reduction times, and clinical trajectory divergences.

