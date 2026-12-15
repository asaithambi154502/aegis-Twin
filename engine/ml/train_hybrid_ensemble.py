"""
AEGIS Master ML Training & Model Comparison Pipeline
Trains and evaluates P001 (Cardiovascular), P002 (Respiratory/COVID-19), and P003 (Diabetes 30-Day Readmission).

Scientific & Reproducibility Guarantees:
- Every CV fold uses fresh `sklearn.base.clone()` estimators and preprocessors (zero fold leakage).
- Model selection uses cross-validation metrics on the training split ONLY (never holdout test metrics).
- P003 uses patient-grouped `GroupShuffleSplit` + `StratifiedGroupKFold` with training-fold-only SMOTE / class weighting
  and training-OOF decision threshold tuning (maximizing positive F1 subject to specificity >= 0.60).
- Final pipelines are fit on the complete training split only and evaluated once on the untouched holdout split.
"""

import os
import json
import datetime
import joblib
import numpy as np
import pandas as pd

from sklearn.base import clone
from sklearn.model_selection import train_test_split, StratifiedKFold, GroupShuffleSplit, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import (
    RandomForestClassifier,
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    HistGradientBoostingClassifier,
    VotingClassifier,
)
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    average_precision_score,
    confusion_matrix,
    brier_score_loss,
)
from xgboost import XGBClassifier
from lightgbm import LGBMClassifier
from imblearn.pipeline import Pipeline as ImbPipeline
from imblearn.over_sampling import SMOTE
from imblearn.ensemble import BalancedRandomForestClassifier

os.makedirs("engine/models", exist_ok=True)
os.makedirs("docs/reports", exist_ok=True)

all_comparisons = []
trained_at = datetime.datetime.now(datetime.timezone.utc).isoformat()


def eval_binary(y_true, y_prob, threshold=0.5):
    y_pred = (np.asarray(y_prob) >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred).tolist()
    tn, fp = cm[0][0], cm[0][1]
    fn, tp = cm[1][0], cm[1][1]
    spec = round(float(tn / (tn + fp)), 4) if (tn + fp) > 0 else 0.0
    return {
        "test_accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "test_balanced_accuracy": round(float(balanced_accuracy_score(y_true, y_pred)), 4),
        "test_precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "test_recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "test_specificity": spec,
        "test_f1_pos": round(float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "test_f1_macro": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "test_roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4) if len(np.unique(y_true)) > 1 else 0.5,
        "test_pr_auc": round(float(average_precision_score(y_true, y_prob)), 4) if len(np.unique(y_true)) > 1 else 0.0,
        "test_brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "confusion_matrix": cm,
    }


def tune_threshold_oof(y_true, oof_probs, min_spec=0.60):
    best_t = 0.5
    best_f1 = -1.0
    for t in np.linspace(0.05, 0.85, 81):
        preds = (oof_probs >= t).astype(int)
        cm = confusion_matrix(y_true, preds)
        tn, fp = cm[0][0], cm[0][1]
        spec = tn / (tn + fp) if (tn + fp) > 0 else 0.0
        if spec < min_spec:
            continue
        f1_pos = f1_score(y_true, preds, pos_label=1, zero_division=0)
        if f1_pos > best_f1:
            best_f1 = f1_pos
            best_t = float(round(t, 4))
    return best_t


# ==============================================================================
# TASK 1: P001 CARDIOVASCULAR (UCI CLEVELAND CLINIC FOUNDATION, N=303)
# ==============================================================================
print("\n--- Training P001: Cardiovascular Disease ---")
cols_cleve = ["age", "sex", "cp", "trestbps", "chol", "fbs", "restecg", "thalach", "exang", "oldpeak", "slope", "ca", "thal", "num"]
df_p1 = pd.read_csv("dataset/p001_cardiovascular_uci/processed.cleveland.data", names=cols_cleve, na_values="?")
df_p1["target"] = (df_p1["num"] > 0).astype(int)
features_p1 = ["age", "sex", "cp", "trestbps", "chol", "fbs", "restecg", "thalach", "exang", "oldpeak", "slope", "ca", "thal"]

X1 = df_p1[features_p1]
y1 = df_p1["target"]
X1_tr, X1_te, y1_tr, y1_te = train_test_split(X1, y1, test_size=0.20, random_state=42, stratify=y1)

pre_p1 = ColumnTransformer([
    ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), features_p1)
])

p1_models = {
    "Dummy (Most Frequent)": DummyClassifier(strategy="most_frequent"),
    "Logistic Regression (L2)": LogisticRegression(C=1.0, max_iter=1000, random_state=42),
    "Random Forest": RandomForestClassifier(n_estimators=150, max_depth=5, random_state=42),
    "Extra Trees": ExtraTreesClassifier(n_estimators=150, max_depth=6, random_state=42),
    "Gradient Boosting": GradientBoostingClassifier(n_estimators=100, max_depth=3, learning_rate=0.05, random_state=42),
    "HistGradientBoosting": HistGradientBoostingClassifier(max_iter=80, min_samples_leaf=12, l2_regularization=1.5, random_state=42),
    "XGBoost": XGBClassifier(n_estimators=100, max_depth=3, learning_rate=0.05, eval_metric="logloss", random_state=42),
    "LightGBM": LGBMClassifier(n_estimators=100, max_depth=3, learning_rate=0.05, random_state=42, verbose=-1),
    "Hybrid HistGradientBoosting + L2-Logistic Regression": VotingClassifier([
        ("hgb", HistGradientBoostingClassifier(max_iter=100, min_samples_leaf=10, l2_regularization=1.5, random_state=42)),
        ("lr", LogisticRegression(C=1.2, max_iter=1000, random_state=42)),
    ], voting="soft", weights=[1.0, 1.0]),
    "Calibrated Ensemble (LR + RF + HGB)": CalibratedClassifierCV(
        estimator=VotingClassifier([
            ("lr", LogisticRegression(C=1.0, max_iter=1000, random_state=42)),
            ("rf", RandomForestClassifier(n_estimators=150, max_depth=5, random_state=42)),
            ("hgb", HistGradientBoostingClassifier(max_iter=80, min_samples_leaf=12, l2_regularization=1.5, random_state=42)),
        ], voting="soft"),
        cv=3,
        method="sigmoid",
    ),
}

p1_results = []
p1_pipes = {}
cv1 = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

for name, clf in p1_models.items():
    cv_accs, cv_aucs, cv_baccs = [], [], []
    for tr_idx, val_idx in cv1.split(X1_tr, y1_tr):
        p_c = Pipeline([("pre", clone(pre_p1)), ("clf", clone(clf))])
        p_c.fit(X1_tr.iloc[tr_idx], y1_tr.iloc[tr_idx])
        c_preds = p_c.predict(X1_tr.iloc[val_idx])
        c_probs = p_c.predict_proba(X1_tr.iloc[val_idx])[:, 1] if hasattr(p_c, "predict_proba") else c_preds
        cv_accs.append(accuracy_score(y1_tr.iloc[val_idx], c_preds))
        cv_baccs.append(balanced_accuracy_score(y1_tr.iloc[val_idx], c_preds))
        cv_aucs.append(roc_auc_score(y1_tr.iloc[val_idx], c_probs) if len(np.unique(y1_tr.iloc[val_idx])) > 1 else 0.5)

    pipe = Pipeline([("pre", clone(pre_p1)), ("clf", clone(clf))])
    pipe.fit(X1_tr, y1_tr)
    p1_pipes[name] = pipe
    probs = pipe.predict_proba(X1_te)[:, 1] if hasattr(pipe, "predict_proba") else pipe.predict(X1_te)
    metrics = eval_binary(y1_te, probs, threshold=0.5)
    res = {
        "task": "P001_Cardiovascular",
        "model": name,
        "cv_acc_mean": round(float(np.mean(cv_accs)), 4),
        "cv_acc_std": round(float(np.std(cv_accs)), 4),
        "cv_bacc_mean": round(float(np.mean(cv_baccs)), 4),
        "cv_auc_mean": round(float(np.mean(cv_aucs)), 4),
        **metrics,
    }
    p1_results.append(res)
    all_comparisons.append(res)
    print(f"P001 | {name:52s} | CV AUC: {res['cv_auc_mean']:.4f} | Test Acc: {res['test_accuracy']*100:.2f}% | Test AUC: {res['test_roc_auc']:.4f}")

# Select strictly by 5-fold CV ROC-AUC (no holdout leakage)
best_p1_entry = max([r for r in p1_results if "Dummy" not in r["model"]], key=lambda x: x["cv_auc_mean"])
best_p1_name = best_p1_entry["model"]
print(f"--> Selected P001 Best Model (by 5-Fold CV ROC-AUC): {best_p1_name}")
joblib.dump(p1_pipes[best_p1_name], "engine/models/p001_cardiovascular_pipeline.joblib")

p1_meta = {
    "task": "P001_Cardiovascular",
    "dataset": "UCI Heart Disease (Cleveland benchmark)",
    "dataset_source": "https://archive.ics.uci.edu/dataset/45/heart+disease",
    "sample_size": len(df_p1),
    "train_size": len(X1_tr),
    "test_size": len(X1_te),
    "random_seed": 42,
    "trained_at": trained_at,
    "features": features_p1,
    "selection_criterion": "5-fold Stratified CV ROC-AUC on training split (N=242)",
    "best_model": best_p1_name,
    "artifact_path": "engine/models/p001_cardiovascular_pipeline.joblib",
    "metrics_summary": best_p1_entry,
    "results": p1_results,
}
with open("engine/models/p001_metadata.json", "w") as f:
    json.dump(p1_meta, f, indent=2)


# ==============================================================================
# TASK 2: P002 RESPIRATORY SEVERITY (MENDELEY COVID-19 ARDS, N=50)
# ==============================================================================
print("\n--- Training P002: Respiratory Severity ---")
df2_raw = pd.read_excel("dataset/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx", header=1)
df2_raw.columns = [str(c).strip() for c in df2_raw.columns]
df2 = df2_raw.dropna(subset=["COVID-19 Severity level"]).copy()
df2["target"] = (df2["COVID-19 Severity level"].astype(float) >= 3.0).astype(int)

feature_mapping_p2 = {
    "Age": "age", "Gender": "gender", "Heart Rate(bpm)": "heart_rate", "Respiration Rate(bpm)": "resp_rate",
    "SatO2(%)": "spo2", "Systolic blood pressure(mmHg)": "systolic", "Diastolic Blood Pressure(mmHg)": "diastolic",
    "BMI": "bmi", "Red Cells(x 10^6/\u03bcL)": "red_cells", "Hemoglobin(g/dL)": "hemoglobin",
    "Hematocrit(%)": "hematocrit", "Neutrophil(%)": "neutrophil", "Leukocyte(cells/\u03bcL)": "leukocyte",
    "Lymphocyte(%)": "lymphocyte", "Platelets(\u03bcL)": "platelets", "Urea(mg/dL)": "urea", "Creatinine(mg/dL)": "creatinine",
}
valid_features_p2, rename_dict_p2 = [], {}
for orig_col, clean_name in feature_mapping_p2.items():
    matching = [c for c in df2.columns if clean_name.replace("_", "") in c.lower().replace(" ", "").replace("_", "") or orig_col.lower() in c.lower()]
    if matching:
        valid_features_p2.append(matching[0])
        rename_dict_p2[matching[0]] = clean_name
    elif orig_col in df2.columns:
        valid_features_p2.append(orig_col)
        rename_dict_p2[orig_col] = clean_name

X2 = df2[valid_features_p2].copy()
X2.columns = [rename_dict_p2.get(c, c) for c in valid_features_p2]
clean_features_p2 = list(X2.columns)
for c in clean_features_p2:
    X2[c] = pd.to_numeric(X2[c], errors="coerce")
y2 = df2["target"]

X2_tr, X2_te, y2_tr, y2_te = train_test_split(X2, y2, test_size=0.20, random_state=42, stratify=y2)
pre_p2 = ColumnTransformer([
    ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), clean_features_p2)
])

p2_models = {
    "Dummy (Most Frequent)": DummyClassifier(strategy="most_frequent"),
    "Logistic Regression (L2)": LogisticRegression(C=1.0, max_iter=1000, random_state=42),
    "Random Forest": RandomForestClassifier(n_estimators=80, max_depth=4, random_state=42),
    "HistGradientBoosting": HistGradientBoostingClassifier(max_iter=60, min_samples_leaf=3, random_state=42),
    "Hybrid HistGradientBoosting + L2-Logistic Regression": VotingClassifier([
        ("hgb", HistGradientBoostingClassifier(max_iter=60, min_samples_leaf=3, random_state=42)),
        ("lr", LogisticRegression(C=1.0, max_iter=1000, random_state=42)),
    ], voting="soft", weights=[1.0, 1.0]),
}

p2_results = []
p2_pipes = {}
cv2 = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

for name, clf in p2_models.items():
    cv_accs, cv_aucs, cv_baccs = [], [], []
    for tr_idx, val_idx in cv2.split(X2_tr, y2_tr):
        p_c = Pipeline([("pre", clone(pre_p2)), ("clf", clone(clf))])
        p_c.fit(X2_tr.iloc[tr_idx], y2_tr.iloc[tr_idx])
        c_preds = p_c.predict(X2_tr.iloc[val_idx])
        c_probs = p_c.predict_proba(X2_tr.iloc[val_idx])[:, 1] if hasattr(p_c, "predict_proba") else c_preds
        cv_accs.append(accuracy_score(y2_tr.iloc[val_idx], c_preds))
        cv_baccs.append(balanced_accuracy_score(y2_tr.iloc[val_idx], c_preds))
        cv_aucs.append(roc_auc_score(y2_tr.iloc[val_idx], c_probs) if len(np.unique(y2_tr.iloc[val_idx])) > 1 else 0.5)

    pipe = Pipeline([("pre", clone(pre_p2)), ("clf", clone(clf))])
    pipe.fit(X2_tr, y2_tr)
    p2_pipes[name] = pipe
    probs = pipe.predict_proba(X2_te)[:, 1] if hasattr(pipe, "predict_proba") else pipe.predict(X2_te)
    metrics = eval_binary(y2_te, probs, threshold=0.5)
    res = {
        "task": "P002_RespiratorySeverity",
        "model": name,
        "cv_acc_mean": round(float(np.mean(cv_accs)), 4),
        "cv_acc_std": round(float(np.std(cv_accs)), 4),
        "cv_bacc_mean": round(float(np.mean(cv_baccs)), 4),
        "cv_auc_mean": round(float(np.mean(cv_aucs)), 4),
        **metrics,
    }
    p2_results.append(res)
    all_comparisons.append(res)
    print(f"P002 | {name:52s} | CV AUC: {res['cv_auc_mean']:.4f} | Test Acc (N=10): {res['test_accuracy']*100:.2f}%")

best_p2_entry = max([r for r in p2_results if "Dummy" not in r["model"]], key=lambda x: x["cv_auc_mean"])
best_p2_name = best_p2_entry["model"]
print(f"--> Selected P002 Best Model (by 5-Fold CV ROC-AUC): {best_p2_name}")
joblib.dump(p2_pipes[best_p2_name], "engine/models/p002_respiratory_pipeline.joblib")

p2_meta = {
    "task": "P002_RespiratorySeverity",
    "dataset": "Mendeley COVID-19 Clinical Severity dataset (DOI: 10.17632/cy8b8kvfdf.2)",
    "dataset_source": "https://data.mendeley.com/datasets/cy8b8kvfdf/2",
    "sample_size": len(df2),
    "class_distribution": {"severe_ge_3": int(y2.sum()), "non_severe_lt_3": int((1 - y2).sum())},
    "train_size": len(X2_tr),
    "holdout_test_size": len(X2_te),
    "random_seed": 42,
    "trained_at": trained_at,
    "features": clean_features_p2,
    "selection_criterion": "5-fold Stratified CV ROC-AUC on training split (N=40)",
    "best_model": best_p2_name,
    "artifact_path": "engine/models/p002_respiratory_pipeline.joblib",
    "limitations": [
        "Small sample cohort (N=50 total; N_train=40, N_test=10); wide confidence intervals.",
        "Original clinical criteria for Severity Level 1-3 assignment are not documented in the Excel sheet; SpO2/RR may overlap with severity labels.",
        "Post-admission treatments strictly excluded to prevent target leakage.",
    ],
    "metrics_summary": best_p2_entry,
    "results": p2_results,
}
with open("engine/models/p002_metadata.json", "w") as f:
    json.dump(p2_meta, f, indent=2)


# ==============================================================================
# TASK 3: P003 DIABETES INPATIENT (UCI DIABETES 130-US HOSPITALS)
# ==============================================================================
print("\n--- Training P003: Diabetes Metabolic Readmission & Risk ---")
df3 = pd.read_csv("dataset/p003_diabetes_uci/diabetic_data.csv", na_values=["?", "Unknown/Invalid"], low_memory=False)
df3 = df3[~df3["discharge_disposition_id"].isin([11, 19, 20, 21])].copy()

np.random.seed(42)
patients_p3 = np.random.choice(df3["patient_nbr"].unique(), size=20000, replace=False)
df3_sub = df3[df3["patient_nbr"].isin(patients_p3)].copy()
df3_sub["target"] = (df3_sub["readmitted"] == "<30").astype(int)

num_features_p3 = [
    "time_in_hospital", "num_lab_procedures", "num_procedures",
    "num_medications", "number_outpatient", "number_emergency",
    "number_inpatient", "number_diagnoses",
]
cat_features_p3 = ["race", "gender", "age", "max_glu_serum", "A1Cresult", "change", "diabetesMed"]
all_cols_p3 = num_features_p3 + cat_features_p3

gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
tr_idx, te_idx = next(gss.split(df3_sub, groups=df3_sub["patient_nbr"]))
X3_tr = df3_sub.iloc[tr_idx][all_cols_p3].reset_index(drop=True)
X3_te = df3_sub.iloc[te_idx][all_cols_p3].reset_index(drop=True)
y3_tr = df3_sub["target"].iloc[tr_idx].reset_index(drop=True)
y3_te = df3_sub["target"].iloc[te_idx].reset_index(drop=True)
groups_tr = df3_sub["patient_nbr"].iloc[tr_idx].reset_index(drop=True)

pre_p3 = ColumnTransformer([
    ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), num_features_p3),
    ("cat", Pipeline([("imp", SimpleImputer(strategy="constant", fill_value="missing")), ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False))]), cat_features_p3),
])

scale_pos = float((len(y3_tr) - y3_tr.sum()) / max(1, y3_tr.sum()))

p3_builders = {
    "Dummy (Prior Prevalence)": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", DummyClassifier(strategy="prior"))]),
    "Logistic Regression (L2, Balanced)": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", LogisticRegression(C=0.5, class_weight="balanced", max_iter=1000, random_state=42))]),
    "Balanced Random Forest": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", BalancedRandomForestClassifier(n_estimators=120, max_depth=8, random_state=42, n_jobs=-1))]),
    "SMOTE + L2-Logistic Regression": lambda: ImbPipeline([("pre", clone(pre_p3)), ("smote", SMOTE(random_state=42)), ("clf", LogisticRegression(C=0.5, max_iter=1000, random_state=42))]),
    "HistGradientBoosting (Balanced)": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", HistGradientBoostingClassifier(max_iter=120, min_samples_leaf=25, l2_regularization=2.0, class_weight="balanced", random_state=42))]),
    "XGBoost (Cost-Sensitive)": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", XGBClassifier(n_estimators=120, max_depth=4, learning_rate=0.06, scale_pos_weight=scale_pos, eval_metric="logloss", random_state=42, n_jobs=-1))]),
    "Hybrid HGB (Balanced) + L2-LR (Balanced)": lambda: Pipeline([("pre", clone(pre_p3)), ("clf", VotingClassifier([
        ("hgb", HistGradientBoostingClassifier(max_iter=120, min_samples_leaf=25, l2_regularization=2.0, class_weight="balanced", random_state=42)),
        ("lr", LogisticRegression(C=0.5, class_weight="balanced", max_iter=1000, random_state=42)),
    ], voting="soft", weights=[1.0, 1.0]))]),
}

p3_results = []
p3_pipes = {}
sgkf = StratifiedGroupKFold(n_splits=3, shuffle=True, random_state=42)

for name, build_pipe in p3_builders.items():
    oof_probs = np.zeros(len(y3_tr))
    cv_aucs, cv_praucs = [], []
    for f_tr, f_val in sgkf.split(X3_tr, y3_tr, groups_tr):
        p_fold = build_pipe()
        p_fold.fit(X3_tr.iloc[f_tr], y3_tr.iloc[f_tr])
        f_probs = p_fold.predict_proba(X3_tr.iloc[f_val])[:, 1]
        oof_probs[f_val] = f_probs
        cv_aucs.append(roc_auc_score(y3_tr.iloc[f_val], f_probs))
        cv_praucs.append(average_precision_score(y3_tr.iloc[f_val], f_probs))

    # Threshold tuned strictly on training OOF probabilities (never test set)
    tuned_t = 0.5 if "Dummy" in name else tune_threshold_oof(y3_tr.values, oof_probs, min_spec=0.60)

    final_pipe = build_pipe()
    final_pipe.fit(X3_tr, y3_tr)
    p3_pipes[name] = final_pipe

    te_probs = final_pipe.predict_proba(X3_te)[:, 1]
    metrics_tuned = eval_binary(y3_te, te_probs, threshold=tuned_t)
    metrics_default = eval_binary(y3_te, te_probs, threshold=0.5)

    res = {
        "task": "P003_DiabetesReadmission",
        "model": name,
        "cv_method": "3-fold StratifiedGroupKFold on training split (N=22,703, zero patient overlap)",
        "cv_auc_mean": round(float(np.mean(cv_aucs)), 4),
        "cv_auc_std": round(float(np.std(cv_aucs)), 4),
        "cv_pr_auc_mean": round(float(np.mean(cv_praucs)), 4),
        "decision_threshold": tuned_t,
        "default_threshold_metrics": {
            "accuracy": metrics_default["test_accuracy"],
            "recall": metrics_default["test_recall"],
            "specificity": metrics_default["test_specificity"],
            "confusion_matrix": metrics_default["confusion_matrix"],
        },
        **metrics_tuned,
    }
    p3_results.append(res)
    all_comparisons.append(res)
    print(f"P003 | {name:40s} | CV AUC: {res['cv_auc_mean']:.4f} | t*={tuned_t:.2f} | Acc: {res['test_accuracy']*100:.2f}% | Sens: {res['test_recall']*100:.2f}% | Spec: {res['test_specificity']*100:.2f}% | PR-AUC: {res['test_pr_auc']:.4f}")

best_p3_entry = max([r for r in p3_results if "Dummy" not in r["model"]], key=lambda x: (x["cv_pr_auc_mean"], x["cv_auc_mean"]))
best_p3_name = best_p3_entry["model"]
print(f"--> Selected P003 Best Model (by 3-Fold Group CV PR-AUC): {best_p3_name} (threshold={best_p3_entry['decision_threshold']})")
joblib.dump(p3_pipes[best_p3_name], "engine/models/p003_diabetes_pipeline.joblib")

p3_meta = {
    "task": "P003_DiabetesReadmission",
    "dataset": "UCI Diabetes 130-US Hospitals (1999-2008)",
    "dataset_source": "https://archive.ics.uci.edu/dataset/296/diabetes+130-us-hospitals+for+years+1999-2008",
    "original_encounters": 101766,
    "filtered_encounters": 100114,
    "sample_size": len(df3_sub),
    "unique_patients": 20000,
    "train_encounters": len(X3_tr),
    "test_encounters": len(X3_te),
    "random_seed": 42,
    "trained_at": trained_at,
    "num_features": num_features_p3,
    "cat_features": cat_features_p3,
    "selection_criterion": "3-fold StratifiedGroupKFold CV PR-AUC on training split; threshold tuned on training OOF only (min_spec >= 0.60)",
    "decision_threshold": best_p3_entry["decision_threshold"],
    "best_model": best_p3_name,
    "artifact_path": "engine/models/p003_diabetes_pipeline.joblib",
    "metrics_summary": best_p3_entry,
    "results": p3_results,
}
with open("engine/models/p003_metadata.json", "w") as f:
    json.dump(p3_meta, f, indent=2)

# Save CSV comparison
df_comp = pd.DataFrame(all_comparisons)
df_comp.to_csv("docs/reports/model_comparison.csv", index=False)
print(f"\nSaved {len(df_comp)} model evaluations to docs/reports/model_comparison.csv.")
