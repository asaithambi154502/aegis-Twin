import json
import os
import sys
import joblib
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import infer


def test_registry_and_metadata_consistency():
    with open("engine/models/registry.json") as f:
        reg = json.load(f)
    assert "models" in reg
    for task in ["P001_Cardiovascular", "P002_RespiratorySeverity", "P003_DiabetesReadmission", "P004_HypotensionRisk"]:
        assert task in reg["models"]
        art = reg["models"][task]["artifact_path"]
        assert os.path.exists(art), f"Missing artifact: {art}"
        model = joblib.load(art)
        assert hasattr(model, "predict")


def test_p001_inference_and_provenance():
    res = infer.predict("P001_Cardiovascular", {
        "age": 63, "sex": 1, "cp": 3, "trestbps": 145, "chol": 233,
        "fbs": 1, "restecg": 0, "thalach": 150, "exang": 0,
        "oldpeak": 2.3, "slope": 0, "ca": 0, "thal": 1,
    })
    assert res["status"] == "success"
    assert res["missing_features"] == []
    assert 0.0 <= res["probabilities"]["class_1"] <= 1.0


def test_p002_dataset_counts():
    df_raw = pd.read_excel("dataset/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx", header=1)
    df_raw.columns = [str(c).strip() for c in df_raw.columns]
    df = df_raw.dropna(subset=["COVID-19 Severity level"]).copy()
    assert len(df) == 50
    y = (df["COVID-19 Severity level"].astype(float) >= 3.0).astype(int)
    assert int(y.sum()) == 33
    assert int((1 - y).sum()) == 17


def test_p003_strict_validation_and_threshold():
    with open("engine/models/p003_metadata.json") as f:
        meta = json.load(f)
    assert 0.1 <= meta["decision_threshold"] <= 0.9
    res_strict = infer.predict("P003_DiabetesReadmission", {"gender": "Male"}, strict_validation=True)
    assert res_strict["status"] == "insufficient_data"
    assert len(res_strict["missing_features"]) > 0


def test_p004_vital_signs_only_inference():
    res = infer.predict("P004_HypotensionRisk", {
        "hr": 105, "sbp": 88, "dbp": 54, "mbp": 65.3,
        "spo2": 96, "rr": 20, "pulse_pressure": 34, "shock_index": 1.19,
    })
    assert res["status"] == "success"
    assert res["vital_signs_only"] is True
    assert res["research_only"] is True
    assert res["missing_features"] == []


def test_unsupported_task_handled():
    res = infer.predict("P999_Unknown", {})
    assert res["status"] == "error"
