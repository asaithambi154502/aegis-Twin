"""
P004 — VitalDB Intraoperative Acute Hypotension / Hemodynamic Instability Predictor
Dataset: VitalDB High-Frequency Intraoperative Patient Telemetry (dataset/vitaldb_hypotension.csv)
Target: Acute Hypotensive Event (forward 30-step minimum MAP < 65 mmHg)
Zero-Leakage Group Split: GroupShuffleSplit & StratifiedGroupKFold on patient_id
Features: Pure real-time vital signs & derived hemodynamic ratios (zero lab/EHR fallback inputs!)
"""

import argparse
import datetime
import json
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

parser = argparse.ArgumentParser()
parser.add_argument("--data-csv", default="dataset/vitaldb_hypotension.csv")
args, _ = parser.parse_known_args()

if not os.path.exists(args.data_csv):
    raise FileNotFoundError(f"VitalDB dataset not found at {args.data_csv}")

os.makedirs("engine/models", exist_ok=True)
full_df = pd.read_csv(args.data_csv)
feature_cols = ["hr", "sbp", "dbp", "mbp", "spo2", "rr", "pulse_pressure", "shock_index"]
X = full_df[feature_cols]
y = full_df["target"].astype(int)
groups = full_df["patient_id"]

gss = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
train_idx, test_idx = next(gss.split(X, y, groups))
X_train, X_test = X.iloc[train_idx].reset_index(drop=True), X.iloc[test_idx].reset_index(drop=True)
y_train, y_test = y.iloc[train_idx].reset_index(drop=True), y.iloc[test_idx].reset_index(drop=True)
groups_train = groups.iloc[train_idx].reset_index(drop=True)

assert len(set(groups.iloc[train_idx]).intersection(set(groups.iloc[test_idx]))) == 0, "Patient leakage detected!"

preprocessor = ColumnTransformer([
    ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), feature_cols)
])

candidates = {
    "Dummy (Most Frequent)": DummyClassifier(strategy="most_frequent"),
    "Logistic Regression (Balanced)": LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42),
    "Random Forest (Balanced)": RandomForestClassifier(n_estimators=100, max_depth=6, class_weight="balanced", random_state=42),
    "Extra Trees (Balanced)": ExtraTreesClassifier(n_estimators=100, max_depth=6, class_weight="balanced", random_state=42),
    "HistGradientBoosting (Balanced)": HistGradientBoostingClassifier(max_iter=100, min_samples_leaf=20, class_weight="balanced", random_state=42),
}

sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
results = []

for name, clf in candidates.items():
    cv_aucs, cv_praucs = [], []
    for tr, va in sgkf.split(X_train, y_train, groups_train):
        p_fold = Pipeline([("prep", clone(preprocessor)), ("clf", clone(clf))])
        p_fold.fit(X_train.iloc[tr], y_train.iloc[tr])
        prob = p_fold.predict_proba(X_train.iloc[va])[:, 1]
        cv_aucs.append(roc_auc_score(y_train.iloc[va], prob) if len(np.unique(y_train.iloc[va])) > 1 else 0.5)
        cv_praucs.append(average_precision_score(y_train.iloc[va], prob) if len(np.unique(y_train.iloc[va])) > 1 else 0.0)

    pipe = Pipeline([("prep", clone(preprocessor)), ("clf", clone(clf))])
    pipe.fit(X_train, y_train)
    y_pred = pipe.predict(X_test)
    y_prob = pipe.predict_proba(X_test)[:, 1]
    cm = confusion_matrix(y_test, y_pred).tolist()
    tn, fp = cm[0][0], cm[0][1]

    results.append({
        "task": "P004_HypotensionRisk",
        "model": name,
        "cv_auc_mean": round(float(np.mean(cv_aucs)), 4),
        "cv_pr_auc_mean": round(float(np.mean(cv_praucs)), 4),
        "test_accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "test_balanced_accuracy": round(float(balanced_accuracy_score(y_test, y_pred)), 4),
        "test_precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "test_recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "test_specificity": round(float(tn / (tn + fp)), 4) if (tn + fp) > 0 else 0.0,
        "test_f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "test_roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "test_pr_auc": round(float(average_precision_score(y_test, y_prob)), 4),
        "test_brier_score": round(float(brier_score_loss(y_test, y_prob)), 4),
        "confusion_matrix": cm,
    })
    print(f"P004 | {name:32s} | CV AUC: {results[-1]['cv_auc_mean']:.4f} | Test AUC: {results[-1]['test_roc_auc']:.4f}")

# Select strictly by StratifiedGroupKFold CV ROC-AUC (zero holdout leakage)
best_meta = max([r for r in results if "Dummy" not in r["model"]], key=lambda x: x["cv_auc_mean"])
best_name = best_meta["model"]
print(f"--> Selected P004 Best Model (by 5-Fold Group CV ROC-AUC): {best_name}")

# Fit calibrated pipeline on training split only (cv=3)
base_pipe = Pipeline([("prep", clone(preprocessor)), ("clf", clone(candidates[best_name]))])
calibrated_clf = CalibratedClassifierCV(estimator=base_pipe, method="sigmoid", cv=3)
calibrated_clf.fit(X_train, y_train)

cal_pred = calibrated_clf.predict(X_test)
cal_prob = calibrated_clf.predict_proba(X_test)[:, 1]
cm_cal = confusion_matrix(y_test, cal_pred).tolist()
tn, fp = cm_cal[0][0], cm_cal[0][1]

artifact_path = "engine/models/p004_hypotension_pipeline.joblib"
joblib.dump(calibrated_clf, artifact_path)

meta = {
    "task": "P004_HypotensionRisk",
    "dataset": "VitalDB High-Frequency Intraoperative Telemetry",
    "dataset_source": "https://vitaldb.net (Seoul National University Hospital)",
    "sample_size": len(full_df),
    "num_patients": int(groups.nunique()),
    "train_samples": len(X_train),
    "test_samples": len(X_test),
    "random_seed": 42,
    "trained_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "features": feature_cols,
    "vital_signs_only": True,
    "research_only": True,
    "selection_criterion": "5-fold StratifiedGroupKFold CV ROC-AUC on training split",
    "best_model": best_name,
    "calibration": "Sigmoid Platt Scaling (cv=3 on X_train)",
    "artifact_path": artifact_path,
    "metrics_summary": {
        "task": "P004_HypotensionRisk",
        "model": f"{best_name} (Calibrated)",
        "cv_auc_mean": best_meta["cv_auc_mean"],
        "cv_pr_auc_mean": best_meta["cv_pr_auc_mean"],
        "test_accuracy": round(float(accuracy_score(y_test, cal_pred)), 4),
        "test_balanced_accuracy": round(float(balanced_accuracy_score(y_test, cal_pred)), 4),
        "test_precision": round(float(precision_score(y_test, cal_pred, zero_division=0)), 4),
        "test_recall": round(float(recall_score(y_test, cal_pred, zero_division=0)), 4),
        "test_specificity": round(float(tn / (tn + fp)), 4) if (tn + fp) > 0 else 0.0,
        "test_f1": round(float(f1_score(y_test, cal_pred, zero_division=0)), 4),
        "test_roc_auc": round(float(roc_auc_score(y_test, cal_prob)), 4),
        "test_pr_auc": round(float(average_precision_score(y_test, cal_prob)), 4),
        "test_brier_score": round(float(brier_score_loss(y_test, cal_prob)), 4),
        "confusion_matrix": cm_cal,
    },
    "all_candidates": results,
}
with open("engine/models/p004_metadata.json", "w") as f:
    json.dump(meta, f, indent=2)

# Update master registry.json
reg_path = "engine/models/registry.json"
registry = {"platform": "AEGIS Digital Twin ML Subsystem", "version": "2.3.0-AUDITED", "models": {}}
for fn in ["p001_metadata.json", "p002_metadata.json", "p003_metadata.json", "p004_metadata.json"]:
    p = os.path.join("engine/models", fn)
    if os.path.exists(p):
        with open(p) as mf:
            m = json.load(mf)
            registry["models"][m["task"]] = m
with open(reg_path, "w") as rf:
    json.dump(registry, rf, indent=2)

print(f"P004 pipeline and registry updated successfully.")
