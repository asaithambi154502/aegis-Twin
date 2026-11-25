"""
P001 — Cardiovascular Disease Classification Pipeline
Dataset: UCI Heart Disease (Cleveland Clinical Benchmark)
Target: Angiographic coronary artery disease (0: <50% stenosis, 1: >=50% stenosis)
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, average_precision_score, confusion_matrix, brier_score_loss
)
from xgboost import XGBClassifier

os.makedirs('models', exist_ok=True)
os.makedirs('reports', exist_ok=True)

# 1. Load Data
cols = ['age', 'sex', 'cp', 'trestbps', 'chol', 'fbs', 'restecg', 'thalach', 'exang', 'oldpeak', 'slope', 'ca', 'thal', 'num']

cleve_paths = ['data/raw/processed.cleveland.data', os.path.join('heart+disease (1)', 'processed.cleveland.data')]
cleve_path = next((p for p in cleve_paths if os.path.exists(p)), None)
if not cleve_path:
    raise FileNotFoundError("UCI Cleveland dataset not found.")

df = pd.read_csv(cleve_path, names=cols, na_values='?')
print(f"Loaded Cleveland dataset from {cleve_path}: {len(df)} rows, {len(df.columns)} columns.")

df['target'] = (df['num'] > 0).astype(int)
feature_cols = ['age', 'sex', 'cp', 'trestbps', 'chol', 'fbs', 'restecg', 'thalach', 'exang', 'oldpeak', 'slope', 'ca', 'thal']
X = df[feature_cols]
y = df['target']

# 2. Stratified Train-Test Split (80% train, 20% holdout test)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)
print(f"Train samples: {len(X_train)} (CAD: {y_train.sum()}, Non-CAD: {len(y_train) - y_train.sum()})")
print(f"Test samples: {len(X_test)} (CAD: {y_test.sum()}, Non-CAD: {len(y_test) - y_test.sum()})")

# 3. Define Preprocessing Pipeline
preprocessor = ColumnTransformer(
    transformers=[
        ('num', Pipeline([
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ]), feature_cols)
    ]
)

# 4. Define Candidate Models
candidates = {
    'Dummy (Most Frequent)': DummyClassifier(strategy='most_frequent'),
    'Logistic Regression (L2)': LogisticRegression(max_iter=1000, C=1.0, random_state=42),
    'Support Vector Classifier (RBF)': SVC(kernel='rbf', C=1.0, probability=True, random_state=42),
    'Random Forest': RandomForestClassifier(n_estimators=100, max_depth=5, random_state=42),
    'Extra Trees': ExtraTreesClassifier(n_estimators=100, max_depth=5, random_state=42),
    'XGBoost': XGBClassifier(n_estimators=80, max_depth=3, learning_rate=0.08, eval_metric='logloss', random_state=42)
}

# 5. Cross-Validation & Protected Test Set Comparison
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
results = []

for name, clf in candidates.items():
    pipe = Pipeline([
        ('prep', preprocessor),
        ('clf', clf)
    ])
    
    cv_res = cross_validate(
        pipe, X_train, y_train, cv=cv,
        scoring=['accuracy', 'balanced_accuracy', 'precision', 'recall', 'f1_macro', 'roc_auc'],
        return_train_score=False
    )
    
    pipe.fit(X_train, y_train)
    y_pred = pipe.predict(X_test)
    y_prob = pipe.predict_proba(X_test)[:, 1] if hasattr(pipe, "predict_proba") else [0.5] * len(y_test)
    
    test_acc = accuracy_score(y_test, y_pred)
    test_bacc = balanced_accuracy_score(y_test, y_pred)
    test_prec = precision_score(y_test, y_pred, zero_division=0)
    test_rec = recall_score(y_test, y_pred, zero_division=0)
    test_f1 = f1_score(y_test, y_pred, average='macro')
    test_auc = roc_auc_score(y_test, y_prob) if hasattr(pipe, "predict_proba") and len(np.unique(y_test)) > 1 else 0.5
    test_prauc = average_precision_score(y_test, y_prob) if hasattr(pipe, "predict_proba") else 0.5
    test_brier = brier_score_loss(y_test, y_prob) if hasattr(pipe, "predict_proba") else 0.25
    cm = confusion_matrix(y_test, y_pred).tolist()
    
    # Specificity = TN / (TN + FP)
    tn = cm[0][0]
    fp = cm[0][1]
    test_spec = round(float(tn / (tn + fp)), 4) if (tn + fp) > 0 else 0.0
    
    entry = {
        'task': 'P001_Cardiovascular',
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
    }
    results.append(entry)
    print(f"[{name}] CV Acc: {entry['cv_acc_mean']:.3f} +/- {entry['cv_acc_std']:.3f} | Test Acc: {entry['test_accuracy']:.3f} | Recall: {entry['test_recall']:.3f} | Spec: {entry['test_specificity']:.3f} | AUC: {entry['test_roc_auc']:.3f}")

# 6. Select Best Model Based on Cross-Validated Discrimination & Balanced Metric
valid_models = [r for r in results if 'Dummy' not in r['model']]
best_entry = max(valid_models, key=lambda x: (x['cv_auc_mean'] + x['cv_bacc_mean']) / 2)
best_candidate_name = best_entry['model']
print(f"\nBest Model Selected: {best_candidate_name}")

best_clf = candidates[best_candidate_name]
calibrated_clf = CalibratedClassifierCV(estimator=best_clf, cv=5, method='sigmoid')

final_pipeline = Pipeline([
    ('prep', preprocessor),
    ('clf', calibrated_clf)
])

final_pipeline.fit(X, y)

artifact_path = 'models/p001_cardiovascular_pipeline.joblib'
joblib.dump(final_pipeline, artifact_path)
print(f"Saved artifact to {artifact_path}")

output_meta = {
    'task': 'P001_Cardiovascular',
    'dataset': 'UCI Heart Disease (Cleveland benchmark)',
    'dataset_source': 'https://archive.ics.uci.edu/dataset/45/heart+disease',
    'sample_size': len(df),
    'features': feature_cols,
    'feature_descriptions': {
        'age': 'Age in years',
        'sex': 'Sex (1: male, 0: female)',
        'cp': 'Chest pain type (1: typical angina, 2: atypical angina, 3: non-anginal pain, 4: asymptomatic)',
        'trestbps': 'Resting blood pressure (mmHg on admission)',
        'chol': 'Serum cholesterol (mg/dL)',
        'fbs': 'Fasting blood sugar > 120 mg/dL (1: true, 0: false)',
        'restecg': 'Resting ECG results (0: normal, 1: ST-T wave abnormality, 2: left ventricular hypertrophy)',
        'thalach': 'Maximum heart rate achieved (bpm)',
        'exang': 'Exercise induced angina (1: yes, 0: no)',
        'oldpeak': 'ST depression induced by exercise relative to rest',
        'slope': 'Slope of the peak exercise ST segment (1: upsloping, 2: flat, 3: downsloping)',
        'ca': 'Number of major vessels (0-3) colored by fluoroscopy',
        'thal': 'Thallium heart scan (3: normal, 6: fixed defect, 7: reversible defect)'
    },
    'best_model': best_candidate_name,
    'artifact_path': artifact_path,
    'metrics_summary': best_entry,
    'results': results
}

with open('models/p001_metadata.json', 'w') as f:
    json.dump(output_meta, f, indent=2)

print("Cardiovascular model training and evaluation finished successfully.")
