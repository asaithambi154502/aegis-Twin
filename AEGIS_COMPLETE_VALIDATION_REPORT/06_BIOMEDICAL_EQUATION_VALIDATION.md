# 06. Biomedical Equation Validation

All equations verified in `backend/engine/patientState.ts`, `engine/patientState.ts`, `backend/engine/cardiovascularSimulation.ts`, and `backend/audit-validation.test.ts`:

- **MAP:** `MAP = (SBP + 2 * DBP) / 3` (`mmHg`)
- **Pulse Pressure:** `PP = max(20, SBP - DBP)` (`mmHg`)
- **Stroke Volume (Heuristic):** `SV = clamp(PP * 1.5, 40, 110)` (`mL`) — synchronized across `patientState.ts` and `cardiovascularSimulation.ts`.
- **Cardiac Output:** `CO = (HR * SV) / 1000` (`L/min`)
- **Systemic Vascular Resistance:** `SVR = 80 * MAP / max(1.5, CO)` (`dyn·s/cm^5`) — no CVP term.
- **Cerebral Perfusion Pressure:** `CPP = MAP - 10` (`mmHg`, fixed assumed `ICP = 10 mmHg`).
- **2-Element Windkessel RC Arterial ODE (`cardiovascularSimulation.ts`):**
  $$C_{\text{art}} \frac{d(\text{MAP})}{dt} = \text{CO} - \frac{\text{MAP}}{R_{\text{PRU}}}$$
  with $C_{\text{art}} = 0.0018\text{ L/mmHg}$ (`1.8 mL/mmHg`), $R_{\text{PRU}} = \text{SVR}/80\text{ mmHg}\cdot\text{min/L}$, integrated via unconditionally stable analytical exponential step $\text{MAP}(t+dt) = \text{MAP}_{\text{ss}} + (\text{MAP}(t) - \text{MAP}_{\text{ss}})e^{-dt/\tau_{\text{RC}}}$.
- **Baroreflex ODE:** `d(HR)/dt = (1/8.0) * [ (HR_0 - 0.45*(MAP - 95)) * (1 - drugHREffect) - HR ]`, clamped `[45, 185] bpm`.
