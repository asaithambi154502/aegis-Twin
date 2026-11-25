# AEGIS Biomedical Digital Twin
## Report 14: Complete Technical Explanation & Viva Defense Guide

**Date:** November 5, 2026  
**Scope:** Comprehensive Component-by-Component Rationale, Formulas & Defense Questions  
**Validation Status:** Complete Master Reference  

---

### 1. Component Explanations (Why We Use Each Technology)

#### 1.1 React 19 & TypeScript
- **What is it?** A declarative component-based frontend framework combined with static type checking.
- **Why use it?** Clinical dashboards demand zero runtime UI crashes (`undefined is not a function`). TypeScript ensures that vital units, status badges, and patient identifiers match backend contracts at compile time.
- **Alternatives:** Angular, Vue, vanilla HTML/JS. React was selected for its rich ecosystem of medical visualization libraries (Three.js/Fiber, Recharts).

#### 1.2 tRPC v11
- **What is it?** End-to-end type-safe RPC framework connecting TypeScript frontends and backends without manual API schema synchronization.
- **Why use it?** Eliminates boilerplate code and prevents schema drift between the server snapshot engine and client dashboards.
- **Alternatives:** REST (untyped), GraphQL (heavy overhead).

#### 1.3 Machine Learning Pipeline (Logistic Regression vs. XGBoost)
- **Why Logistic Regression with L2 for P001?** The Cleveland benchmark contains only 303 patients and 13 features. Complex deep learning models would severely overfit. L2 penalty shrinks coefficients, yielding a clinically interpretable model where odds ratios directly reflect cardiovascular disease risk.
- **Why XGBoost for P002?** The Mendeley dataset involves non-linear interactions between hypoxemia ($	ext{SpO}_2$), tachypnea ($RR$), and inflammatory blood markers. Decision trees naturally model step-threshold interactions.
- **Why Balanced Logistic Regression for P003?** The 89:11 class imbalance in early diabetes readmission causes standard classifiers to predict 100% negative. Balanced class weighting ($w_j = rac{N}{2 \cdot N_j}$) forces the optimization algorithm to penalize false negatives equally.

---

### 2. Key Mathematical Formulations

1. **Logistic Regression Log-Odds:**
   $$\ln\left(rac{p}{1 - p}ight) = eta_0 + \sum_{j=1}^m eta_j x_j$$
2. **Mean Arterial Pressure (MAP):**
   $$	ext{MAP} = rac{	ext{SBP} + 2 \cdot 	ext{DBP}}{3}$$
3. **Pharmacodynamic Modulation Function:**
   $$V(t) = V_{	ext{sensor}} + (V_{	ext{target}} - V_{	ext{baseline}}) \cdot f(t)$$
4. **Brier Score:**
   $$	ext{Brier} = rac{1}{N} \sum_{i=1}^N (p_i - y_i)^2$$
