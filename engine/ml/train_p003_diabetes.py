"""
P003 — Diabetes-Associated 30-Day Hospital Readmission Pipeline
Dataset: UCI Diabetes 130-US Hospitals for years 1999-2008 (101,766 encounters)
Target: Early hospital readmission within 30 days (<30 days vs >=30 days / No readmission)
Group Separation: Grouped by patient_nbr to ensure zero patient leakage across train/validation splits.
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit, cross_validate, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, average_precision_score, confusion_matrix, brier_score_loss
)

os.makedirs('models', exist_ok=True)
os.makedirs('reports', exist_ok=True)

# 1. Load Data
csv_paths = [
    'data/raw/diabetes_130_us/dataset_diabetes/diabetic_data.csv',
    'diabetes+130-us+hospitals+for+years+1999-2008/diabetic_data.csv'
]
csv_path = next((p for p in csv_paths if os.path.exists(p)), None)
if not csv_path:
    raise FileNotFoundError("diabetic_data.csv dataset not found.")
print(f"Loading UCI Diabetes dataset from {csv_path}...")
df_full = pd.read_csv(csv_path, na_values=['?', 'Unknown/Invalid'], low_memory=False)
print(f"Full dataset shape: {df_full.shape}")

# Filter out deceased patients or hospice transfers (discharge_disposition_id: 11, 19, 20, 21) as they cannot be readmitted
leakage_dispositions = [11, 19, 20, 21]
df = df_full[~df_full['discharge_disposition_id'].isin(leakage_dispositions)].copy()
print(f"Filtered shape (excluding terminal/hospice discharges): {df.shape}")

# Subsample 25,000 patient-grouped records for cross-validation efficiency while retaining representative distribution
np.random.seed(42)
unique_patients = df['patient_nbr'].unique()
if len(unique_patients) > 20000:
    sampled_patients = np.random.choice(unique_patients, size=20000, replace=False)
    df = df[df['patient_nbr'].isin(sampled_patients)].copy()
    print(f"Sampled subset for CV training: {len(df)} encounters across {len(sampled_patients)} distinct patients.")

# Define Target: 1 if readmitted <30 days, else 0
df['target'] = (df['readmitted'] == '<30').astype(int)
pos_rate = df['target'].mean()
print(f"Class distribution: Readmitted <30d = {df['target'].sum()} ({pos_rate*100:.2f}%), Not readmitted <30d = {(1-df['target']).sum()}")

# Feature Selection
num_features = [
    'time_in_hospital', 'num_lab_procedures', 'num_procedures',
    'num_medications', 'number_outpatient', 'number_emergency',
    'number_inpatient', 'number_diagnoses'
]
cat_features = [
    'race', 'gender', 'age', 'max_glu_serum', 'A1Cresult', 'change', 'diabetesMed'
]

features = num_features + cat_features
X = df[features].copy()
y = df['target'].values
groups = df['patient_nbr'].values

# 2. Patient-Level Group Split (Train: 80%, Test Holdout: 20%)
gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
train_idx, test_idx = next(gss.split(X, y, groups=groups))

X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
y_train, y_test = y[train_idx], y[test_idx]
groups_train = groups[train_idx]

print(f"Train encounters: {len(X_train)} (Positive: {y_train.sum()}), Test encounters: {len(X_test)} (Positive: {y_test.sum()})")
# Confirm zero patient overlap
train_pts = set(groups[train_idx])
test_pts = set(groups[test_idx])
overlap = train_pts.intersection(test_pts)
assert len(overlap) == 0, f"Patient leakage detected: {len(overlap)} patients overlap!"
print("Zero patient leakage verified between train and test splits.")

# 3. Preprocessing Pipeline
preprocessor = ColumnTransformer(
    transformers=[
        ('num', Pipeline([
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ]), num_features),
        ('cat', Pipeline([
            ('imputer', SimpleImputer(strategy='most_frequent')),
            ('ohe', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
        ]), cat_features)
    ]
)

# 4. Candidate Models (Accounting for severe class imbalance)
scale_pos_weight = (len(y_train) - y_train.sum()) / max(1, y_train.sum())

candidates = {
    'Dummy (Prior)': DummyClassifier(strategy='prior'),
    'Logistic Regression (Balanced)': LogisticRegression(class_weight='balanced', max_iter=1000, random_state=42),
    'Random Forest (Balanced)': RandomForestClassifier(n_estimators=80, max_depth=8, class_weight='balanced', random_state=42, n_jobs=-1),
    'XGBoost (Imbalanced)': XGBClassifier(n_estimators=80, max_depth=4, learning_rate=0.08, scale_pos_weight=scale_pos_weight, eval_metric='logloss', random_state=42, n_jobs=-1)
}

# 5. Group Cross-Validation on Training Set
sgkf = StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=42)
results = []

for name, clf in candidates.items():
    pipe = Pipeline([
        ('prep', preprocessor),
        ('clf', clf)
    ])
    
    cv_res = cross_validate(
        pipe, X_train, y_train, groups=groups_train, cv=sgkf,
        scoring=['accuracy', 'balanced_accuracy', 'precision', 'recall', 'f1_macro', 'roc_auc'],
        return_train_score=False
    )
    
    pipe.fit(X_train, y_train)
    y_pred = pipe.predict(X_test)
    y_prob = pipe.predict_proba(X_test)[:, 1] if hasattr(pipe, "predict_proba") else [pos_rate]*len(y_test)
    
    test_acc = accuracy_score(y_test, y_pred)
    test_bacc = balanced_accuracy_score(y_test, y_pred)
    test_prec = precision_score(y_test, y_pred, zero_division=0)
    test_rec = recall_score(y_test, y_pred, zero_division=0)
    test_f1 = f1_score(y_test, y_pred, average='macro')
    test_auc = roc_auc_score(y_test, y_prob) if hasattr(pipe, "predict_proba") and len(np.unique(y_test)) > 1 else 0.5
    test_prauc = average_precision_score(y_test, y_prob) if hasattr(pipe, "predict_proba") else pos_rate
    test_brier = brier_score_loss(y_test, y_prob) if hasattr(pipe, "predict_proba") else 0.15
    cm = confusion_matrix(y_test, y_pred).tolist()
    tn = cm[0][0]
    fp = cm[0][1]
    test_spec = round(float(tn / (tn + fp)), 4) if (tn + fp) > 0 else 0.0
    
    results.append({
        'task': 'P003_DiabetesReadmission',
        'model': name,
        'cv_acc_mean': round(float(np.mean(cv_res['test_accuracy'])), 4),
        'cv_acc_std': round(float(np.std(cv_res['test_accuracy'])), 4),
        'cv_bacc_mean': round(float(np.mean(cv_res['test_balanced_accuracy'])), 4),
        'cv_f1_macro_mean': round(float(np.mean(cv_res['test_f1_macro'])), 4),
        'cv_auc_mean': round(float(np.mean(cv_res['test_roc_auc'])), 4),
        'test_accuracy': round(float(test_acc), 4),
        'test_balanced_accuracy': round(float(test_bacc), 4),
        'test_precision': round(float(test_prec), 4),
        'test_recall': round(float(test_rec), 4),
        'test_specificity': test_spec,
        'test_f1_macro': round(float(test_f1), 4),
        'test_roc_auc': round(float(test_auc), 4),
        'test_pr_auc': round(float(test_prauc), 4),
        'test_brier_score': round(float(test_brier), 4),
        'confusion_matrix': cm
    })
    print(f"[{name}] CV AUC: {np.mean(cv_res['test_roc_auc']):.3f} +/- {np.std(cv_res['test_roc_auc']):.3f} | Test AUC: {test_auc:.3f} | PR-AUC: {test_prauc:.3f}")

# 6. Select Best Candidate Model
best_candidate_name = max(results[1:], key=lambda x: x['cv_auc_mean'])['model']
print(f"\nBest Model Selected: {best_candidate_name}")

best_clf = candidates[best_candidate_name]
final_pipeline = Pipeline([
    ('prep', preprocessor),
    ('clf', best_clf)
])
final_pipeline.fit(X, y)

artifact_path = 'models/p003_diabetes_pipeline.joblib'
joblib.dump(final_pipeline, artifact_path)
print(f"Saved artifact to {artifact_path}")

output_meta = {
    'task': 'P003_DiabetesReadmission',
    'dataset': 'UCI Diabetes 130-US Hospitals (1999-2008)',
    'dataset_source': 'https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008',
    'total_encounters_analyzed': len(df),
    'num_features': num_features,
    'cat_features': cat_features,
    'best_model': best_candidate_name,
    'artifact_path': artifact_path,
    'imbalance_ratio': f"1:{int(1/pos_rate)}",
    'patient_level_separation': True,
    'results': results
}

with open('models/p003_metadata.json', 'w') as f:
    json.dump(output_meta, f, indent=2)

print("Diabetes readmission training and evaluation finished successfully.")

