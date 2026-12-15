# 13. Final Research Limitations

1. **P002 Small Sample Size (`N=50`, `N_test=10`):** Wide confidence intervals; original clinical criteria for Severity Levels 1–3 are undocumented in the Mendeley Excel file (`SpO2` and `RR` may overlap with severity labels). No independent external COVID-19 ICU validation dataset is present in the repository.
2. **P003 Trade-off (`51.42%` Sens / `69.24%` Spec):** Improving sensitivity from `0.47%` to `51.42%` via class weighting and OOF threshold tuning (`t*=0.51`) increases false positives (`FP=1,572`, `Precision=17.13%`), reflecting the intrinsic difficulty of 30-day readmission (`PR-AUC=0.2055` vs `0.1101` random).
3. **P004 Research-Only Status:** Trained on 20 VitalDB patients (`Test ROC-AUC=0.6728`, `PR-AUC=0.2872`, `Sens=32.00%`); useful as a vital-signs-only prototype, not clinical hypotension alerting.
4. **Prototype PK/PD Constants:** `Vd = 50 L` and fixed `ka/ke/Emax/EC50` values in `cardiovascularSimulation.ts` are experimental assumptions, not patient-specific clinical pharmacology.
5. **Non-Clinical Prototype:** Software test passes verify code correctness and reproducibility, **not** clinical safety or regulatory validation.
