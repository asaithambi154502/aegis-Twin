import { describe, it, expect } from "vitest";
import { runMLInference } from "./engine/mlBridge";

describe("ML Inference Bridge", () => {
  it("runs P001 cardiovascular inference through real trained artifact", async () => {
    const res = await runMLInference("P001_Cardiovascular", {
      age: 63, sex: 1, cp: 3, trestbps: 145, chol: 233,
      fbs: 1, restecg: 0, thalach: 150, exang: 0,
      oldpeak: 2.3, slope: 0, ca: 0, thal: 1
    });

    expect(res.status).toBe("success");
    expect(res.task).toBe("P001_Cardiovascular");
    expect(res.probabilities).toBeDefined();
    expect(typeof res.score).toBe("number");
    expect(["Low", "Medium", "High"]).toContain(res.risk_level);
  }, 30000);

  it("runs P002 respiratory severity inference through real trained artifact", async () => {
    const res = await runMLInference("P002_RespiratorySeverity", {
      age: 65, gender: 2, bmi: 27.5, heart_rate: 98,
      resp_rate: 26, spo2: 91, systolic: 130, diastolic: 80,
      platelets: 180, urea: 45, creatinine: 1.2
    });

    expect(res.status).toBe("success");
    expect(res.task).toBe("P002_RespiratorySeverity");
    expect(res.probabilities).toBeDefined();
    expect(typeof res.score).toBe("number");
  }, 30000);

  it("runs P003 diabetes readmission inference through real trained artifact", async () => {
    const res = await runMLInference("P003_DiabetesReadmission", {
      time_in_hospital: 4,
      num_lab_procedures: 45,
      num_procedures: 1,
      num_medications: 14,
      number_outpatient: 0,
      number_emergency: 0,
      number_inpatient: 1,
      number_diagnoses: 7,
      race: "Caucasian",
      gender: "Female",
      age: "[60-70)",
      max_glu_serum: "None",
      A1Cresult: ">8",
      change: "Ch",
      diabetesMed: "Yes"
    });

    expect(res.status).toBe("success");
    expect(res.task).toBe("P003_DiabetesReadmission");
    expect(res.probabilities).toBeDefined();
    expect(typeof res.score).toBe("number");
    expect(["Low", "Medium", "High"]).toContain(res.risk_level);
  }, 30000);
});

