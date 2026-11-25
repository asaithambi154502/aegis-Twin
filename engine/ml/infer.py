"""
AEGIS Production Inference Bridge
Loads genuine trained scikit-learn / XGBoost pipelines and returns structured, validated predictions.
Accepts JSON requests via command line or stdin.
"""

import sys
import os
import json
import joblib
import pandas as pd
import numpy as np

# Cache loaded models
_MODELS = {}

def _resolve_model_path(rel_path):
    candidates = [
        rel_path,
        os.path.join('engine', rel_path),
        os.path.join(os.path.dirname(__file__), '..', 'models', os.path.basename(rel_path)),
        os.path.join(os.path.dirname(__file__), '..', '..', 'models', os.path.basename(rel_path))
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return rel_path

def get_model(task_id):
    if task_id not in _MODELS:
        model_paths = {
            'P001_Cardiovascular': _resolve_model_path('models/p001_cardiovascular_pipeline.joblib'),
            'P002_RespiratorySeverity': _resolve_model_path('models/p002_respiratory_pipeline.joblib'),
            'P003_DiabetesReadmission': _resolve_model_path('models/p003_diabetes_pipeline.joblib'),
        }
        path = model_paths.get(task_id)
        if not path or not os.path.exists(path):
            raise FileNotFoundError(f"Model artifact for task {task_id} not found at {path}")
        _MODELS[task_id] = joblib.load(path)
    return _MODELS[task_id]

def predict(task_id, features_dict):
    model = get_model(task_id)
    
    # Load metadata for feature order and defaults
    meta_name = f"{task_id.split('_')[0].lower()}_metadata.json"
    meta_path = _resolve_model_path(os.path.join('models', meta_name))
    with open(meta_path, 'r') as f:
        meta = json.load(f)
        
    expected_features = meta.get('features') or (meta.get('num_features', []) + meta.get('cat_features', []))
    
    # Create DataFrame with exact column names
    row = {}
    for feat in expected_features:
        row[feat] = features_dict.get(feat, np.nan)
        
    df_input = pd.DataFrame([row])
    
    # Inference
    prediction = int(model.predict(df_input)[0])
    probabilities = None
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(df_input)[0]
        probabilities = {
            "class_0": round(float(probs[0]), 4),
            "class_1": round(float(probs[1]), 4),
            "risk_score_percent": round(float(probs[1]) * 100, 1)
        }
        
    risk_level = "Low"
    score = probabilities["risk_score_percent"] if probabilities else (100.0 if prediction == 1 else 0.0)
    if score >= 65:
        risk_level = "High"
    elif score >= 35:
        risk_level = "Medium"
        
    return {
        "status": "success",
        "task": task_id,
        "model_version": meta.get('best_model', 'Ensemble'),
        "prediction": prediction,
        "risk_level": risk_level,
        "score": score,
        "probabilities": probabilities,
        "dataset_reference": meta.get('dataset'),
        "limitations": meta.get('limitations', ["Research benchmark model; not for autonomous clinical dosing."])
    }

def main():
    if len(sys.argv) > 1:
        if sys.argv[1] == '--test':
            # Quick self test
            print("Testing P001...")
            res1 = predict('P001_Cardiovascular', {
                'age': 63, 'sex': 1, 'cp': 3, 'trestbps': 145, 'chol': 233,
                'fbs': 1, 'restecg': 0, 'thalach': 150, 'exang': 0,
                'oldpeak': 2.3, 'slope': 0, 'ca': 0, 'thal': 1
            })
            print("P001 Result:", json.dumps(res1, indent=2))
            
            print("\nTesting P002...")
            res2 = predict('P002_RespiratorySeverity', {
                'age': 65, 'gender': 2, 'bmi': 27.5, 'heart_rate': 98,
                'resp_rate': 26, 'spo2': 91, 'systolic': 130, 'diastolic': 80,
                'platelets': 180, 'urea': 45, 'creatinine': 1.2
            })
            print("P002 Result:", json.dumps(res2, indent=2))
            
            print("\nTesting P003...")
            res3 = predict('P003_DiabetesReadmission', {
                'time_in_hospital': 4,
                'num_lab_procedures': 45,
                'num_procedures': 1,
                'num_medications': 14,
                'number_outpatient': 0,
                'number_emergency': 0,
                'number_inpatient': 1,
                'number_diagnoses': 7,
                'race': 'Caucasian',
                'gender': 'Female',
                'age': '[60-70)',
                'max_glu_serum': 'None',
                'A1Cresult': '>8',
                'change': 'Ch',
                'diabetesMed': 'Yes'
            })
            print("P003 Result:", json.dumps(res3, indent=2))
            return
            
    # Read from STDIN
    raw_input = sys.stdin.read().strip()
    if not raw_input:
        print(json.dumps({"error": "Empty input"}))
        return
        
    try:
        req = json.loads(raw_input)
        task = req.get("task", "P001_Cardiovascular")
        features = req.get("features", {})
        result = predict(task, features)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"status": "error", "error": str(e)}))

if __name__ == '__main__':
    main()

