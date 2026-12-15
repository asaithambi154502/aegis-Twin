"""
AEGIS Production Inference Bridge
Loads trained scikit-learn / XGBoost / imblearn pipelines and returns structured,
validated predictions with explicit feature provenance and missing-data warnings.
Accepts JSON requests via command line (--test) or stdin.
"""

import sys
import os
import json
import joblib
import pandas as pd
import numpy as np

_MODELS = {}

MODEL_FILES = {
    "P001_Cardiovascular": ("p001_cardiovascular_pipeline.joblib", "p001_metadata.json"),
    "P002_RespiratorySeverity": ("p002_respiratory_pipeline.joblib", "p002_metadata.json"),
    "P003_DiabetesReadmission": ("p003_diabetes_pipeline.joblib", "p003_metadata.json"),
    "P004_HypotensionRisk": ("p004_hypotension_pipeline.joblib", "p004_metadata.json"),
}


def _resolve_model_path(rel_path):
    candidates = [
        rel_path,
        os.path.join("engine", rel_path),
        os.path.join(os.path.dirname(__file__), "..", "models", os.path.basename(rel_path)),
        os.path.join(os.path.dirname(__file__), "..", "..", "models", os.path.basename(rel_path)),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return rel_path


def get_model(task_id):
    if task_id not in MODEL_FILES:
        raise ValueError(f"Unsupported ML task: {task_id}")
    if task_id not in _MODELS:
        model_file, _ = MODEL_FILES[task_id]
        path = _resolve_model_path(os.path.join("models", model_file))
        if not os.path.exists(path):
            raise FileNotFoundError(f"Model artifact for task {task_id} not found at {path}")
        _MODELS[task_id] = joblib.load(path)
    return _MODELS[task_id]


def predict(task_id, features_dict, provenance_dict=None, strict_validation=False):
    if task_id not in MODEL_FILES:
        return {"status": "error", "task": task_id, "error": f"Unsupported task: {task_id}"}

    model = get_model(task_id)
    _, meta_name = MODEL_FILES[task_id]
    meta_path = _resolve_model_path(os.path.join("models", meta_name))
    with open(meta_path, "r") as f:
        meta = json.load(f)

    expected_features = meta.get("features") or (meta.get("num_features", []) + meta.get("cat_features", []))

    row = {}
    missing_features = []
    feature_provenance = {}
    for feat in expected_features:
        val = features_dict.get(feat, None)
        is_missing = val is None or (isinstance(val, float) and np.isnan(val)) or val == ""
        if is_missing:
            row[feat] = np.nan
            missing_features.append(feat)
            feature_provenance[feat] = "unavailable"
        else:
            row[feat] = val
            feature_provenance[feat] = (provenance_dict or {}).get(feat, "measured")

    if strict_validation and len(missing_features) > 0:
        return {
            "status": "insufficient_data",
            "task": task_id,
            "model_version": meta.get("best_model", "Ensemble"),
            "prediction": None,
            "risk_level": "Unknown",
            "score": None,
            "missing_features": missing_features,
            "feature_provenance": feature_provenance,
            "error": f"Missing required features under strict validation: {', '.join(missing_features)}",
        }

    df_input = pd.DataFrame([row])
    threshold = float(meta.get("decision_threshold", 0.5))

    probabilities = None
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(df_input)[0]
        prob_1 = float(probs[1])
        prediction = int(prob_1 >= threshold)
        probabilities = {
            "class_0": round(float(probs[0]), 4),
            "class_1": round(prob_1, 4),
            "risk_score_percent": round(prob_1 * 100, 1),
        }
        score = probabilities["risk_score_percent"]
    else:
        prediction = int(model.predict(df_input)[0])
        score = 100.0 if prediction == 1 else 0.0

    if score >= 65:
        risk_level = "High"
    elif score >= 35:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    missing_ratio = len(missing_features) / max(1, len(expected_features))
    if len(missing_features) == 0:
        confidence = "High (all model features provided)"
    elif missing_ratio <= 0.35:
        confidence = f"Moderate ({len(missing_features)}/{len(expected_features)} features imputed)"
    else:
        confidence = f"Low ({len(missing_features)}/{len(expected_features)} features missing/imputed)"

    return {
        "status": "success",
        "task": task_id,
        "model_version": meta.get("best_model", "Ensemble"),
        "decision_threshold": threshold,
        "prediction": prediction,
        "risk_level": risk_level,
        "score": score,
        "probabilities": probabilities,
        "missing_features": missing_features,
        "feature_provenance": feature_provenance,
        "prediction_confidence": confidence,
        "vital_signs_only": bool(meta.get("vital_signs_only", False)),
        "research_only": bool(meta.get("research_only", False)),
        "dataset_reference": meta.get("dataset"),
        "limitations": meta.get("limitations", ["Research benchmark model; not for autonomous clinical dosing."]),
    }


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        print("Testing P001...")
        print("P001 Result:", json.dumps(predict("P001_Cardiovascular", {
            "age": 63, "sex": 1, "cp": 3, "trestbps": 145, "chol": 233,
            "fbs": 1, "restecg": 0, "thalach": 150, "exang": 0,
            "oldpeak": 2.3, "slope": 0, "ca": 0, "thal": 1,
        }), indent=2))

        print("\nTesting P002...")
        print("P002 Result:", json.dumps(predict("P002_RespiratorySeverity", {
            "age": 65, "gender": 2, "bmi": 27.5, "heart_rate": 98,
            "resp_rate": 26, "spo2": 91, "systolic": 130, "diastolic": 80,
            "platelets": 180, "urea": 45, "creatinine": 1.2,
        }), indent=2))

        print("\nTesting P003...")
        print("P003 Result:", json.dumps(predict("P003_DiabetesReadmission", {
            "time_in_hospital": 4, "num_lab_procedures": 45, "num_procedures": 1,
            "num_medications": 14, "number_outpatient": 0, "number_emergency": 0,
            "number_inpatient": 1, "number_diagnoses": 7, "race": "Caucasian",
            "gender": "Female", "age": "[60-70)", "max_glu_serum": "None",
            "A1Cresult": ">8", "change": "Ch", "diabetesMed": "Yes",
        }), indent=2))

        print("\nTesting P004 (Vital-Signs-Only)...")
        print("P004 Result:", json.dumps(predict("P004_HypotensionRisk", {
            "hr": 96, "sbp": 94, "dbp": 58, "mbp": 70,
            "spo2": 97, "rr": 19, "pulse_pressure": 36, "shock_index": 1.02,
        }), indent=2))
        return

    raw_input = sys.stdin.read().strip()
    if not raw_input:
        print(json.dumps({"status": "error", "error": "Empty input"}))
        return

    try:
        req = json.loads(raw_input)
        task = req.get("task", "P001_Cardiovascular")
        features = req.get("features", {})
        provenance = req.get("provenance")
        strict = bool(req.get("strict_validation", False))
        result = predict(task, features, provenance_dict=provenance, strict_validation=strict)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"status": "error", "error": str(e)}))


if __name__ == "__main__":
    main()
