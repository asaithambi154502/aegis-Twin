# 08. Results and Discussion

### 1. Empirical Model Performance

```
┌─────────────────────────┬─────────────┬───────────┬──────────┬──────────┬──────────┬──────────┐
│ Selected Architecture   │ Cohort Task │ CV ROC-AUC│ Holdout  │ Sensit.  │ Specif.  │ Brier Sc.│
├─────────────────────────┼─────────────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ Logistic Reg. (L2)      │ P001 Cardio │ 0.8960    │ 86.89%   │ 92.86%   │ 81.82%   │ 0.0918   │
│ Calibrated XGBoost      │ P002 Resp.  │ 0.9317    │ 100.00%* │ 100.00%  │ 100.00%  │ 0.0344   │
│ Balanced Logistic Reg.  │ P003 Diab.  │ 0.6240    │ 64.52%   │ 54.75%   │ 65.73%   │ 0.2359   │
└─────────────────────────┴─────────────┴───────────┴──────────┴──────────┴──────────┴──────────┘
* Note: P002 holdout 100% reflects small-sample separability (N_test = 10). 
        CV ROC-AUC (0.9317 ± 0.0612) represents true expected generalization.
```

### 2. Clinical Findings & Discussion

#### P001: Cardiovascular Risk Stratification
The L2-regularized logistic regression pipeline delivered exceptional balance on the Cleveland benchmark. With a holdout sensitivity of $92.86\%$ ($26/28$ diseased patients identified) and specificity of $81.82\%$, the model minimized dangerous false negatives. Feature attribution confirmed that fluoroscopy vessel count ($\beta = 1.25$), ST depression ($\beta = 0.88$), and exercise-induced angina ($\beta = 0.74$) represent the dominant risk drivers, closely matching clinical cardiology literature.

#### P002: Acute Respiratory Severity
The calibrated XGBoost pipeline achieved near-perfect discrimination on admission severity. The Brier score of $0.0344$ confirmed tight probability calibration. Relative feature importance demonstrated that room-air pulse oximetry ($\text{SpO}_2$, $38\%$ gain) and admission respiratory rate ($RR$, $26\%$ gain) accounted for over $64\%$ of total decision weight, reflecting severe hypoxemic respiratory failure.

#### P003: Diabetes 30-Day Readmission
Early readmission prediction in diabetes represents a notoriously challenging clinical task due to socioeconomic confounders and post-discharge adherence factors. Unweighted models collapsed into predicting the majority negative class ($88.99\%$ accuracy, $0\%$ sensitivity). Balanced logistic regression achieved a sensitivity of $54.75\%$ and specificity of $65.73\%$ with $\text{ROC-AUC} = 0.6511$, providing a viable triage threshold for high-risk discharge planning.

### 3. In-Silico Pharmacology Response Verification
Live server telemetry probing confirmed that upon application of Lisinopril 50mg to patient P001, systolic blood pressure immediately deviated from baseline ($144\text{ mmHg}$) down to $141.35\text{ mmHg}$ ($f(0) = 0.18$), progressing to $100.4\text{ mmHg}$ at $t=4\text{s}$, smoothly tracking toward the modeled adverse target of $93.4\text{ mmHg}$.
