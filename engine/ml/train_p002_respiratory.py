"""
P002 — Respiratory / COVID-19 Clinical Severity Prediction Pipeline
Dataset: Mendeley Clinical COVID-19 Severity Dataset (DOI: 10.17632/cy8b8kvfdf.2)
Target: High Severity (Severity Level 3 vs Level 1 & 2)
Leakage Prevention: Post-admission treatments (mechanical ventilation, shock, prone positioning) excluded.
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, train_test_split, cross_validate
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
xlsx_paths = [
    'data/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx',
    os.path.join('ECG COVID-19 severity dataset (1)', 'ECG COVID-19 severity dataset', 'COVID-19 Database', 'COVID-19 Database', 'COVID-19 Patients Inforamtion.xlsx')
]
xlsx_path = next((p for p in xlsx_paths if os.path.exists(p)), None)
if not xlsx_path:
    raise FileNotFoundError("COVID-19 Patients Information excel dataset not found.")

df_raw = pd.read_excel(xlsx_path, header=1)
df_raw.columns = [str(c).strip() for c in df_raw.columns]

# Drop empty / note rows
df = df_raw.dropna(subset=['COVID-19 Severity level']).copy()
df['COVID-19 Severity level'] = df['COVID-19 Severity level'].astype(float)

# Define Target: Binary severe (Level 3.0: ICU/Severe ARDS, 1) vs non-severe (Level 1.0/2.0: Mild/Moderate, 0)
df['target'] = (df['COVID-19 Severity level'] >= 3.0).astype(int)

# 2. Select Admission Features ONLY (Excluding post-admission interventions to avoid target leakage)
feature_mapping = {
    'Age': 'age',
    'Gender': 'gender',
    'Heart Rate(bpm)': 'heart_rate',
    'Respiration Rate(bpm)': 'resp_rate',
    'SatO2(%)': 'spo2',
    'Systolic blood pressure(mmHg)': 'systolic',
    'Diastolic Blood Pressure(mmHg)': 'diastolic',
    'BMI': 'bmi',
    'Red Cells(x 10^6/\u03bcL)': 'red_cells',
    'Hemoglobin(g/dL)': 'hemoglobin',
    'Hematocrit(%)': 'hematocrit',
    'Neutrophil(%)': 'neutrophil',
    'Leukocyte(cells/\u03bcL)': 'leukocyte',
    'Lymphocyte(%)': 'lymphocyte',
    'Platelets(\u03bcL)': 'platelets',
    'Urea(mg/dL)': 'urea',
    'Creatinine(mg/dL)': 'creatinine',
}

valid_features = []
rename_dict = {}
for orig_col, clean_name in feature_mapping.items():
    matching = [c for c in df.columns if clean_name.replace('_', '') in c.lower().replace(' ', '').replace('_', '') or orig_col.lower() in c.lower()]
    if matching:
        valid_features.append(matching[0])
        rename_dict[matching[0]] = clean_name
    elif orig_col in df.columns:
        valid_features.append(orig_col)
        rename_dict[orig_col] = clean_name

X = df[valid_features].copy()
X.columns = [rename_dict.get(c, c) for c in valid_features]
clean_feature_cols = list(X.columns)
y = df['target']

for c in clean_feature_cols:
    X[c] = pd.to_numeric(X[c], errors='coerce')

print(f"Loaded {len(X)} instances from {xlsx_path}.")
print(f"Severe cases: {y.sum()} ({y.sum()/len(y)*100:.1f}%), Non-severe: {(1-y).sum()}")

# 3. Train-Test Split (80% train, 20% holdout test)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

# 4. Preprocessing Pipeline
preprocessor = ColumnTransformer(
    transformers=[
        ('num', Pipeline([
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ]), clean_feature_cols)
    ]
)

# 5. Define Candidate Models
candidates = {
    'Dummy (Most Frequent)': DummyClassifier(strategy='most_frequent'),
    'Logistic Regression (L2)': LogisticRegression(max_iter=1000, C=1.0, random_state=42),
    'Support Vector Classifier (RBF)': SVC(kernel='rbf', C=1.0, probability=True, random_state=42),
    'Random Forest': RandomForestClassifier(n_estimators=80, max_depth=4, random_state=42),
    'Extra Trees': ExtraTreesClassifier(n_estimators=80, max_depth=4, random_state=42),
    'XGBoost': XGBClassifier(n_estimators=50, max_depth=3, learning_rate=0.05, eval_metric='logloss', random_state=42)
}

# 6. Stratified Cross-Validation & Protected Evaluation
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
        'task': 'P002_RespiratorySeverity',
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

# 7. Select Best Model
valid_models = [r for r in results if 'Dummy' not in r['model']]
best_entry = max(valid_models, key=lambda x: (x['cv_auc_mean'] + x['cv_bacc_mean']) / 2)
best_candidate_name = best_entry['model']
print(f"\nBest Model Selected: {best_candidate_name}")

best_clf = candidates[best_candidate_name]
calibrated_clf = CalibratedClassifierCV(estimator=best_clf, cv=3, method='sigmoid')

final_pipeline = Pipeline([
    ('prep', preprocessor),
    ('clf', calibrated_clf)
])

final_pipeline.fit(X, y)

artifact_path = 'models/p002_respiratory_pipeline.joblib'
joblib.dump(final_pipeline, artifact_path)
print(f"Saved artifact to {artifact_path}")

output_meta = {
    'task': 'P002_RespiratorySeverity',
    'dataset': 'Mendeley COVID-19 Clinical Severity dataset (DOI: 10.17632/cy8b8kvfdf.2)',
    'dataset_source': 'https://data.mendeley.com/datasets/cy8b8kvfdf/2',
    'sample_size': len(df),
    'features': clean_feature_cols,
    'best_model': best_candidate_name,
    'artifact_path': artifact_path,
    'limitations': [
        "Small sample cohort (N=50 complete patients); wide confidence intervals.",
        "Post-admission treatments (mechanical ventilation, prone position, shock) strictly excluded to avoid target leakage.",
        "Cohort specific to pandemic viral pneumonitis presentation; caution when applying to non-viral acute respiratory distress."
    ],
    'metrics_summary': best_entry,
    'results': results
}

with open('models/p002_metadata.json', 'w') as f:
    json.dump(output_meta, f, indent=2)

print("Respiratory severity training and evaluation finished successfully.")
