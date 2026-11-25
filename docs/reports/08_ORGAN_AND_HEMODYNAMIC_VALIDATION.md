# AEGIS Biomedical Digital Twin
## Report 08: 8-Organ Health Matrix & Hemodynamic Derivations

**Date:** November 5, 2026  
**Scope:** Physiological Stress Calculations, Hemodynamic Formulas & Clinical Evidence  
**Reference Visual:** `reports/visuals/20_hemodynamic_calculation_flow.png`  
**Validation Status:** Passed with Documented Clinical Assumptions  

---

### 1. 8-Organ Physiological Health Matrix

AEGIS tracks an 8-organ stress matrix reflecting multi-system homeostasis:
1. **Heart:** Evaluated via resting rate, systolic/diastolic blood pressure, pulse pressure, and metabolic strain.
2. **Left Lung & Right Lung:** Evaluated via pulse oximetry ($	ext{SpO}_2$), respiratory rate ($RR$), and febrile hyperventilation.
3. **Brain (Cerebral Perfusion):** Evaluated via Mean Arterial Pressure ($MAP$), systemic oxygen delivery ($MAP \cdot 	ext{SpO}_2$), and severe glycemic extremes.
4. **Liver:** Evaluated via hemodynamic perfusion stability, core temperature, and systemic inflammatory burden.
5. **Left Kidney & Right Kidney:** Evaluated via renal perfusion pressure ($MAP$), systolic shear stress, and diabetic microvascular glucose toxicity.
6. **Blood Vessels (Vascular Bed):** Evaluated via pulse pressure ($PP = SBP - DBP$), stage 2 hypertension, and glycemic endothelial strain.

---

### 2. Hemodynamic Derivation Formulas

#### 2.1 Mean Arterial Pressure (MAP)
$$	ext{MAP} pprox rac{	ext{SBP} + 2 \cdot 	ext{DBP}}{3}$$
- *Normal Range:* $70 - 105	ext{ mmHg}$.
- *Clinical Importance:* Represents the average perfusion pressure driving blood through tissue capillary beds. $	ext{MAP} < 65	ext{ mmHg}$ indicates inadequate organ perfusion (shock).

#### 2.2 Pulse Pressure (PP)
$$	ext{PP} = 	ext{SBP} - 	ext{DBP}$$
- *Normal Range:* $30 - 50	ext{ mmHg}$.
- *Clinical Importance:* Widened pulse pressure ($> 60	ext{ mmHg}$) reflects arterial stiffness, aortic valve regurgitation, or severe atherosclerotic load.

#### 2.3 Systemic Vascular Resistance Index (SVR)
$$	ext{SVR} pprox rac{80 \cdot (	ext{MAP} - 	ext{CVP})}{	ext{CO}} \quad [	ext{dyn} \cdot 	ext{s} \cdot 	ext{cm}^{-5}]$$
- In non-invasive monitoring where Central Venous Pressure ($CVP$) is unmeasured, $CVP$ is estimated at $4	ext{ mmHg}$ baseline for stable patients. When Cardiac Output ($CO$) is unavailable, SVR is labeled as an *estimated hemodynamic parameter*.
