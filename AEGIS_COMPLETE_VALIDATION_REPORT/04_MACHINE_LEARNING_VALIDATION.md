# 04. Machine Learning Validation Report

All models were trained and evaluated with strict fold isolation (`sklearn.base.clone()`), CV-only model selection, and untouched holdout evaluation (`random_seed=42`).

| Task & Cohort | Selected Model | Validation / Split | Acc | Sens | Spec | Prec | Bal Acc | ROC-AUC | PR-AUC | Brier | Confusion Matrix `[[TN,FP],[FN,TP]]` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **P001** Cardio (`N=303`) | `Extra Trees` | `242/61`; 5-CV `AUC=0.9010` (`Acc=80.98%±1.69%`) | `88.52%` | `92.86%` | `84.85%` | `83.87%` | `88.85%` | `0.9535` | `0.9438` | `0.1021` | `[[28, 5], [2, 26]]` |
| **P002** Resp (`N=50: 33/17`) | `HistGradientBoosting` | `40/10`; 5-CV `AUC=0.9133` (`Acc=80.00%±6.12%`) | `80.00%` | `71.43%` | `100.00%` | `100.00%` | `85.71%` | `1.0000` | `1.0000` | `0.1910` | `[[3, 0], [2, 5]]` |
| **P003** Diabetes (`N=28,445`) | `Hybrid HGB (Bal) + L2-LR (Bal)` (`t*=0.51`) | `22,703/5,742` `GroupShuffleSplit`; 3-fold `StratifiedGroupKFold` (`AUC=0.6252±0.0078`) | `67.28%` | **`51.42%`** | `69.24%` | `17.13%` | `60.33%` | `0.6545` | `0.2055` | `0.2300` | `[[3538, 1572], [307, 325]]` |
| **P004** VitalDB (`N=7,793`, 20 pts) | `Extra Trees (Balanced) (Calibrated)` | `5,884/1,909` `GroupShuffleSplit`; 5-fold `StratifiedGroupKFold` (`AUC=0.7933`) | `91.59%` | `32.00%` | `94.32%` | `20.51%` | `63.16%` | `0.6728` | `0.2872` | `0.0820` | `[[1544, 93], [51, 24]]` |

- **P003 Note:** At default `t=0.50`, `Acc=64.63%`, `Sens=54.27%`, `Spec=65.91%`, `CM=[[3368,1742],[289,343]]`. Dummy baseline on `X3_te` has `Acc=88.99%`, `Sens=0.00%`, `PR-AUC=0.1101`.
- **P004 Note:** Uses **only** real-time vital signs (`hr, sbp, dbp, mbp, spo2, rr, pulse_pressure, shock_index`); marked `vital_signs_only: true`, `research_only: true`.
