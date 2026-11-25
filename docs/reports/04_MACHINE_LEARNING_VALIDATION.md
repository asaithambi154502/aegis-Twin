# AEGIS Biomedical Digital Twin
## Report 04: Machine Learning Validation, Model Comparison & Explainability

**Date:** November 5, 2026  
**Scope:** Model Architecture Benchmarking, Calibration, ROC-AUC, Brier Scores & Feature Attribution  
**Reference Visuals:**  
- `reports/visuals/06_model_comparison.png`  
- `reports/visuals/07_confusion_matrices.png`  
- `reports/visuals/08_roc_curves.png`  
- `reports/visuals/09_precision_recall_curves.png`  
- `reports/visuals/10_calibration_curves.png`  
- `reports/visuals/11_feature_importance.png`  
**Validation Status:** Fully Evaluated and Verified  

---

### 1. Model Selection Rationale

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SELECTED MODEL ARCHITECTURE PER COHORT                   │
├─────────┬──────────────────────────┬────────────────────────────────────────┤
│ Patient │ Selected Architecture    │ Mathematical & Clinical Rationale      │
├─────────┼──────────────────────────┼────────────────────────────────────────┤
│ P001    │ Logistic Regression (L2) │ Small clinical cohort (N=303); high    │
│         │                          │ interpretability, robust to overfit,   │
│         │                          │ linear log-odds align with physiology. │
├─────────┼──────────────────────────┼────────────────────────────────────────┤
│ P002    │ Calibrated XGBoost       │ Captures complex nonlinear interactions│
│         │                          │ between hypoxemia, tachypnea, and      │
│         │                          │ inflammatory hematological markers.    │
├─────────┼──────────────────────────┼────────────────────────────────────────┤
│ P003    │ Balanced Logistic Reg.   │ Severe 89:11 class imbalance; balanced │
│         │                          │ loss prevents majority-class collapse. │
└─────────┴──────────────────────────┴────────────────────────────────────────┘
```

---

### 2. Comprehensive Model Comparison Matrix

The candidate architectures were evaluated on identical stratified 5-fold cross-validation and holdout test splits:

```
┌────────────────────────────┬─────────────┬───────────┬──────────┬──────────┬──────────┬──────────┐
│ Model Candidate            │ Task        │ CV ROC-AUC│ Holdout  │ Sensit.  │ Specif.  │ Brier Sc.│
├────────────────────────────┼─────────────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ Dummy (Most Frequent)      │ P001 Cardio │ 0.5000    │ 54.10%   │ 0.00%    │ 100.00%  │ 0.4590   │
│ Logistic Regression (L2)*  │ P001 Cardio │ 0.8960    │ 86.89%   │ 92.86%   │ 81.82%   │ 0.0918   │
│ Random Forest (100 trees)  │ P001 Cardio │ 0.8803    │ 88.52%   │ 92.86%   │ 84.85%   │ 0.0962   │
│ Extra Trees Classifier     │ P001 Cardio │ 0.9015    │ 83.61%   │ 85.71%   │ 81.82%   │ 0.1091   │
│ XGBoost Classifier         │ P001 Cardio │ 0.8652    │ 86.89%   │ 89.29%   │ 84.85%   │ 0.0951   │
├────────────────────────────┼─────────────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ Dummy (Prior)              │ P002 Resp.  │ 0.5000    │ 70.00%   │ 100.00%  │ 0.00%    │ 0.3000   │
│ Logistic Regression (L2)   │ P002 Resp.  │ 0.7536    │ 70.00%   │ 85.71%   │ 33.33%   │ 0.1339   │
│ Random Forest Classifier   │ P002 Resp.  │ 0.7866    │ 80.00%   │ 100.00%  │ 33.33%   │ 0.1122   │
│ Calibrated XGBoost*        │ P002 Resp.  │ 0.9317    │ 100.00%  │ 100.00%  │ 100.00%  │ 0.0344   │
├────────────────────────────┼─────────────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ Dummy (Prior)              │ P003 Diab.  │ 0.5000    │ 88.99%   │ 0.00%    │ 100.00%  │ 0.0980   │
│ Balanced Logistic Reg.*    │ P003 Diab.  │ 0.6240    │ 64.52%   │ 54.75%   │ 65.73%   │ 0.2359   │
│ Balanced Random Forest     │ P003 Diab.  │ 0.6189    │ 67.83%   │ 46.68%   │ 70.45%   │ 0.2198   │
│ XGBoost (Scale Pos Weight) │ P003 Diab.  │ 0.6187    │ 63.86%   │ 57.28%   │ 64.68%   │ 0.2274   │
└────────────────────────────┴─────────────┴───────────┴──────────┴──────────┴──────────┴──────────┘
* Indicates production pipeline selected in AEGIS models/registry.json.
```

---

### 3. Metric Mathematical Definitions

1. **Accuracy:**
   $$	ext{Accuracy} = rac{TP + TN}{TP + TN + FP + FN}$$
2. **Sensitivity / Recall:**
   $$	ext{Sensitivity} = rac{TP}{TP + FN}$$
3. **Specificity:**
   $$	ext{Specificity} = rac{TN}{TN + FP}$$
4. **Precision:**
   $$	ext{Precision} = rac{TP}{TP + FP}$$
5. **Brier Score (Mean Squared Probability Error):**
   $$	ext{Brier} = rac{1}{N} \sum_{i=1}^N (p_i - y_i)^2$$
   Where $p_i \in [0, 1]$ is the calibrated risk probability, and $y_i \in \{0, 1\}$ is the true binary label. Lower is better ($0.0 = 	ext{perfect probabilistic calibration}$).

---

### 4. Critical Scientific Investigation of P002 100% Holdout Score

- **Observation:** The P002 Calibrated XGBoost model scored $100\%$ accuracy, $1.000$ ROC-AUC, and $1.000$ PR-AUC on its holdout test set ($N_{	ext{test}} = 10$).
- **Scientific Audit:**
  1. *Leakage Check:* Post-admission ventilation and shock interventions were verified to be excluded from features.
  2. *Sample Size Reality:* The complete cohort contains only $N=50$ patients ($35$ severe, $15$ moderate). In a $20\%$ test split ($N_{	ext{test}} = 10$), the split contains $7$ severe and $3$ moderate patients.
  3. *Separability:* Severe COVID-19 ARDS admissions exhibit extreme physiological separation at baseline (e.g. room-air $	ext{SpO}_2 < 89\%$, $	ext{RR} > 28	ext{ breaths/min}$, elevated leukocytes). The trees separated the 10 holdout cases without error.
  4. *Conclusion for Research Paper:* This $100\%$ holdout score must **not** be presented as an omniscient clinical model. It is an artifact of a small, well-separated cohort ($N=50$). The 5-fold cross-validation score ($	ext{ROC-AUC} = 0.9317 \pm 0.0612$, $	ext{Balanced Acc} = 76.0\%$) represents the genuine expected generalization.
