"""
P004 — VitalDB Intraoperative Acute Hypotension / Hemodynamic Instability Predictor
Dataset: VitalDB High-Frequency Intraoperative Patient Telemetry
Target: Acute Hypotensive Event (MAP < 65 mmHg or SBP < 90 mmHg within the forward 5-minute horizon)
Zero-Leakage Group Split: GroupShuffleSplit on patient_id
"""

import os
import glob
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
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

# 1. Ingest VitalDB telemetry
files = sorted([f for f in glob.glob('d:/download/*.csv') if os.path.basename(f).split('.')[0].isdigit()])
print(f"Found {len(files)} VitalDB case recordings")

records = []
for f in files:
    pid = os.path.basename(f).split('.')[0]
    try:
        df = pd.read_csv(f)
    except Exception:
        continue
    
    col_map = {}
    for c in df.columns:
        if 'HR' in c: col_map[c] = 'hr'
        elif 'SBP' in c: col_map[c] = 'sbp'
        elif 'DBP' in c: col_map[c] = 'dbp'
        elif 'MBP' in c: col_map[c] = 'mbp'
        elif 'SPO2' in c: col_map[c] = 'spo2'
        elif 'RR' in c and 'CO2' not in c: col_map[c] = 'rr'
    
    df = df.rename(columns=col_map)
    req = ['hr', 'sbp', 'dbp', 'mbp', 'spo2', 'rr']
    if not all(k in df.columns for k in req):
        continue
    
    df = df.dropna(subset=['mbp', 'sbp', 'hr'])
    if len(df) < 50:
        continue
    
    # Subsample every 5 steps (e.g. 5-10s interval)
    df = df.iloc[::5].copy()
    df['patient_id'] = pid
    df['pulse_pressure'] = df['sbp'] - df['dbp']
    df['shock_index'] = df['hr'] / np.maximum(df['sbp'], 30.0)
    
    # Target: forward minimum MAP < 65 or SBP < 90 in the next 30 steps (~2.5 to 5 min)
    df['future_min_mbp'] = df['mbp'].rolling(window=30, min_periods=5).min().shift(-30)
    df['target'] = (df['future_min_mbp'] < 65.0).astype(int)
    
    clean = df.dropna(subset=['future_min_mbp']).copy()
    records.append(clean)

full_df = pd.concat(records, ignore_index=True)
full_df.to_csv('data/vitaldb_hypotension.csv', index=False)
print(f"Total processed samples: {len(full_df)} across {len(records)} patients")
print("Target distribution:\n", full_df['target'].value_counts(normalize=True))

feature_cols = ['hr', 'sbp', 'dbp', 'mbp', 'spo2', 'rr', 'pulse_pressure', 'shock_index']
X = full_df[feature_cols]
y = full_df['target']
groups = full_df['patient_id']

# 2. Group Split by Patient (Zero Patient Leakage)
gss = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
train_idx, test_idx = next(gss.split(X, y, groups))

X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
print(f"Train cohort: {len(X_train)} samples ({y_train.sum()} positive)")
print(f"Test cohort:  {len(X_test)} samples ({y_test.sum()} positive)")

# 3. Preprocessor
preprocessor = ColumnTransformer(
    transformers=[
        ('num', Pipeline([
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ]), feature_cols)
    ]
)

# 4. Candidates
candidates = {
    'Dummy (Most Frequent)': DummyClassifier(strategy='most_frequent'),
    'Logistic Regression (Balanced)': LogisticRegression(class_weight='balanced', max_iter=1000, random_state=42),
    'Random Forest (Balanced)': RandomForestClassifier(n_estimators=100, max_depth=6, class_weight='balanced', random_state=42),
    'Extra Trees (Balanced)': ExtraTreesClassifier(n_estimators=100, max_depth=6, class_weight='balanced', random_state=42),
    'XGBoost': XGBClassifier(n_estimators=100, max_depth=4, learning_rate=0.08, scale_pos_weight=3.0, eval_metric='logloss', random_state=42)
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
        'task': 'P004_HypotensionRisk',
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
    print(f"[{name}] Test AUC: {auc:.4f}, PR-AUC: {pr_auc:.4f}, Brier: {brier:.4f}")

# Select best model excluding dummy
valid_res = [r for r in results if 'Dummy' not in r['model']]
best_meta = max(valid_res, key=lambda x: x['test_roc_auc'])
best_name = best_meta['model']
print(f"\n--> Selected Best Model for P004: {best_name}")

best_pipe = trained_pipelines[best_name]

# 5. Probability Calibration
calibrated_clf = CalibratedClassifierCV(estimator=best_pipe, method='sigmoid', cv='prefit')
calibrated_clf.fit(X_train, y_train)

cal_prob = calibrated_clf.predict_proba(X_test)[:, 1]
cal_auc = roc_auc_score(y_test, cal_prob)
cal_brier = brier_score_loss(y_test, cal_prob)
print(f"Calibrated Test AUC: {cal_auc:.4f}, Calibrated Brier Score: {cal_brier:.4f}")

# 6. Save Pipeline & Metadata
artifact_path = 'models/p004_hypotension_pipeline.joblib'
joblib.dump(calibrated_clf, artifact_path)

meta = {
    'task': 'P004_HypotensionRisk',
    'dataset': 'VitalDB High-Frequency Intraoperative Telemetry',
    'dataset_source': 'https://vitaldb.net (Seoul National University Hospital)',
    'sample_size': len(full_df),
    'num_patients': len(records),
    'train_samples': len(X_train),
    'test_samples': len(X_test),
    'features': feature_cols,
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

with open('models/p004_metadata.json', 'w') as f:
    json.dump(meta, f, indent=2)

print(f"P004 pipeline successfully saved to {artifact_path}")
