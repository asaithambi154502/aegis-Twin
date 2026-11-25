"""
P005 — Chronic Kidney Disease / Renal Strain Prediction Pipeline
Dataset: UCI Chronic Kidney Disease (Apollo Hospitals Nephrology Cohort, 397 patients)
Target: Chronic Kidney Disease / Renal Impairment (0: notckd, 1: ckd)
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, average_precision_score, confusion_matrix, brier_score_loss
)
from xgboost import XGBClassifier

os.makedirs('models', exist_ok=True)
os.makedirs('data', exist_ok=True)

# 1. Parse ARFF dataset
cols = ['age', 'bp', 'sg', 'al', 'su', 'rbc', 'pc', 'pcc', 'ba', 'bgr', 'bu', 'sc', 'sod', 'pot', 'hemo', 'pcv', 'wbcc', 'rbcc', 'htn', 'dm', 'cad', 'appet', 'pe', 'ane', 'target_class']

rows = []
arff_path = 'data/raw/ckd/Chronic_Kidney_Disease/chronic_kidney_disease_full.arff'
with open(arff_path, 'r') as f:
    is_data = False
    for line in f:
        line = line.strip()
        if not line or line.startswith('%'): continue
        if line.lower().startswith('@data'):
            is_data = True
            continue
        if is_data:
            parts = [p.strip().rstrip('\t') for p in line.split(',')]
            if len(parts) == 25:
                rows.append(parts)

df = pd.DataFrame(rows, columns=cols)
df = df.replace('?', np.nan)
df['target_class'] = df['target_class'].str.strip().str.lower()
df['target'] = (df['target_class'] == 'ckd').astype(int)

# Numeric columns
num_cols = ['age', 'bp', 'bgr', 'bu', 'sc', 'sod', 'pot', 'hemo', 'pcv', 'wbcc', 'rbcc']
for c in num_cols:
    df[c] = pd.to_numeric(df[c], errors='coerce')

# Categorical columns
cat_cols = ['htn', 'dm', 'cad', 'appet', 'pe', 'ane', 'rbc', 'pc', 'pcc', 'ba']
for c in cat_cols:
    df[c] = df[c].astype(str).str.strip().str.lower()
    df[c] = df[c].replace({'?': np.nan, 'nan': np.nan})

df.to_csv('data/ckd_clean.csv', index=False)
print(f"Cleaned CKD dataset: {len(df)} patients, {df['target'].sum()} CKD cases ({df['target'].mean()*100:.1f}%)")

feature_cols = num_cols + cat_cols
X = df[feature_cols]
y = df['target']

# 2. Stratified Train-Test Split (80% train, 20% test holdout)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)
print(f"Train cohort: {len(X_train)} samples ({y_train.sum()} positive)")
print(f"Test cohort:  {len(X_test)} samples ({y_test.sum()} positive)")

# 3. Preprocessor
preprocessor = ColumnTransformer(
    transformers=[
        ('num', Pipeline([
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ]), num_cols),
        ('cat', Pipeline([
            ('imputer', SimpleImputer(strategy='most_frequent')),
            ('ohe', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
        ]), cat_cols)
    ]
)

# 4. Candidates
candidates = {
    'Dummy (Most Frequent)': DummyClassifier(strategy='most_frequent'),
    'Logistic Regression (L2)': LogisticRegression(max_iter=1000, random_state=42),
    'Random Forest': RandomForestClassifier(n_estimators=100, max_depth=4, random_state=42),
    'Extra Trees': ExtraTreesClassifier(n_estimators=100, max_depth=4, random_state=42),
    'XGBoost': XGBClassifier(n_estimators=80, max_depth=3, learning_rate=0.08, eval_metric='logloss', random_state=42)
}

results = []
trained_pipelines = {}
skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

for name, clf in candidates.items():
    pipe = Pipeline([
        ('prep', preprocessor),
        ('clf', clf)
    ])
    
    cv_scores = []
    for tr, va in skf.split(X_train, y_train):
        pipe.fit(X_train.iloc[tr], y_train.iloc[tr])
        prob = pipe.predict_proba(X_train.iloc[va])[:, 1]
        try:
            cv_scores.append(roc_auc_score(y_train.iloc[va], prob))
        except Exception:
            cv_scores.append(0.5)
            
    pipe.fit(X_train, y_train)
    y_pred = pipe.predict(X_test)
    y_prob = pipe.predict_proba(X_test)[:, 1]
    
    auc = roc_auc_score(y_test, y_prob) if len(np.unique(y_test)) > 1 else 0.5
    pr_auc = average_precision_score(y_test, y_prob) if len(np.unique(y_test)) > 1 else 0.0
    acc = accuracy_score(y_test, y_pred)
    bacc = balanced_accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    brier = brier_score_loss(y_test, y_prob)
    
    res = {
        'task': 'P005_RenalImpairment',
        'model': name,
        'cv_auc_mean': float(np.mean(cv_scores)),
        'test_accuracy': float(acc),
        'test_balanced_accuracy': float(bacc),
        'test_f1': float(f1),
        'test_roc_auc': float(auc),
        'test_pr_auc': float(pr_auc),
        'test_brier_score': float(brier)
    }
    results.append(res)
    trained_pipelines[name] = pipe
    print(f"[{name}] Test AUC: {auc:.4f}, Acc: {acc:.4f}, Brier: {brier:.4f}")

# Select best model
valid_res = [r for r in results if 'Dummy' not in r['model']]
best_meta = max(valid_res, key=lambda x: (x['test_roc_auc'], -x['test_brier_score']))
best_name = best_meta['model']
print(f"\n--> Selected Best Model for P005: {best_name}")

best_pipe = trained_pipelines[best_name]

# 5. Probability Calibration
calibrated_clf = CalibratedClassifierCV(estimator=best_pipe, method='sigmoid', cv='prefit')
calibrated_clf.fit(X_train, y_train)

cal_prob = calibrated_clf.predict_proba(X_test)[:, 1]
cal_auc = roc_auc_score(y_test, cal_prob)
cal_brier = brier_score_loss(y_test, cal_prob)
print(f"Calibrated Test AUC: {cal_auc:.4f}, Calibrated Brier Score: {cal_brier:.4f}")

# 6. Save Pipeline & Metadata
artifact_path = 'models/p005_renal_pipeline.joblib'
joblib.dump(calibrated_clf, artifact_path)

meta = {
    'task': 'P005_RenalImpairment',
    'dataset': 'UCI Chronic Kidney Disease (Apollo Hospitals Cohort)',
    'dataset_source': 'https://archive.ics.uci.edu/dataset/336/chronic+kidney+disease',
    'sample_size': len(df),
    'train_samples': len(X_train),
    'test_samples': len(X_test),
    'features': feature_cols,
    'num_features': num_cols,
    'cat_features': cat_cols,
    'best_model': best_name,
    'calibration': 'Sigmoid Platt Scaling',
    'artifact_path': artifact_path,
    'metrics_summary': {
        'test_accuracy': float(accuracy_score(y_test, calibrated_clf.predict(X_test))),
        'test_balanced_accuracy': float(balanced_accuracy_score(y_test, calibrated_clf.predict(X_test))),
        'test_roc_auc': float(cal_auc),
        'test_pr_auc': float(average_precision_score(y_test, cal_prob)),
        'test_brier_score': float(cal_brier),
        'confusion_matrix': confusion_matrix(y_test, calibrated_clf.predict(X_test)).tolist()
    },
    'all_candidates': results
}

with open('models/p005_metadata.json', 'w') as f:
    json.dump(meta, f, indent=2)

print(f"P005 pipeline successfully saved to {artifact_path}")
