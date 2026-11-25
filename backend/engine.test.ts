import { describe, expect, it } from "vitest";
import { computeOrganScores, predictRisk, organColor } from "./engine/risk";
import { simulateDrug, findDrug, drugCatalog } from "./engine/drugs";
import { vitalStatus, simulateVitals, defaultBaselines } from "./engine/vitals";

const healthy = { heartRate: 76, systolic: 122, diastolic: 78, spo2: 98, temperature: 36.7, respRate: 16, glucose: 105 };
const critical = { heartRate: 130, systolic: 190, diastolic: 115, spo2: 85, temperature: 39.5, respRate: 30, glucose: 300 };

describe("vitalStatus", () => {
  it("classifies normal vitals as normal", () => {
    expect(vitalStatus("heartRate", 76)).toBe("normal");
    expect(vitalStatus("spo2", 98)).toBe("normal");
    expect(vitalStatus("glucose", 110)).toBe("normal");
  });
  it("classifies abnormal vitals as warning", () => {
    expect(vitalStatus("heartRate", 105)).toBe("warning");
    expect(vitalStatus("spo2", 93)).toBe("warning");
  });
  it("classifies extreme vitals as critical", () => {
    expect(vitalStatus("heartRate", 40)).toBe("critical");
    expect(vitalStatus("spo2", 88)).toBe("critical");
    expect(vitalStatus("glucose", 300)).toBe("critical");
  });
});

describe("vitals simulator", () => {
  it("produces readings within physiological bounds", () => {
    const b = defaultBaselines["PAT-001"];
    for (let i = 0; i < 20; i++) {
      const v = simulateVitals(`test-${Date.now()}-${i}`, b);
      expect(v.heartRate).toBeGreaterThanOrEqual(40);
      expect(v.heartRate).toBeLessThanOrEqual(220);
      expect(v.spo2).toBeGreaterThan(70);
      expect(v.spo2).toBeLessThanOrEqual(100);
    }
  });
});

describe("organ risk model", () => {
  it("returns five organs with scores in 0-100", () => {
    const o = computeOrganScores(healthy, 42);
    for (const v of Object.values(o)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(Object.keys(o)).toHaveLength(6);
  });
  it("scores healthy organs higher than critical organs", () => {
    const ok = computeOrganScores(healthy, 42);
    const ck = computeOrganScores(critical, 67);
    expect(Object.values(ok).reduce((a, b) => a + b, 0)).toBeGreaterThan(
      Object.values(ck).reduce((a, b) => a + b, 0)
    );
  });
});

describe("organColor", () => {
  it("uses the four-level color scheme", () => {
    expect(organColor(90)).toBe("green");
    expect(organColor(65)).toBe("yellow");
    expect(organColor(45)).toBe("orange");
    expect(organColor(20)).toBe("red");
  });
});

describe("AI risk prediction", () => {
  const oHealthy = computeOrganScores(healthy, 42);
  const oCritical = computeOrganScores(critical, 67);

  it("labels healthy patient Low", () => {
    const r = predictRisk(healthy, oHealthy, 42, "None reported");
    expect(r.riskLevel).toBe("Low");
    expect(r.riskScore).toBeGreaterThanOrEqual(0);
    expect(r.riskScore).toBeLessThanOrEqual(100);
    expect(r.factors).toBeInstanceOf(Array);
  });
  it("labels critically ill patient High", () => {
    const r = predictRisk(critical, oCritical, 67, "Heart Failure, Type 2 Diabetes");
    expect(r.riskLevel).toBe("High");
    expect(r.riskScore).toBeLessThan(50);
  });
  it("only uses Low/Medium/High labels", () => {
    const levels = new Set<string>();
    for (let d = 0; d <= 1; d += 0.1) {
      const v = {
        heartRate: 60 + d * 100,
        systolic: 90 + d * 120,
        diastolic: 60 + d * 60,
        spo2: 98 - d * 14,
        temperature: 36.5 + d * 3.5,
        respRate: 14 + d * 16,
        glucose: 80 + d * 280,
      };
      const organs = computeOrganScores(v, 50);
      levels.add(predictRisk(v, organs, 50, "").riskLevel);
    }
    expect(levels).toEqual(new Set(["Low", "Medium", "High"]));
  });
});

describe("drug simulation", () => {
  it("applies expected beta-blocker effect: lowers HR and BP", () => {
    const r = simulateDrug("PAT-001", "Metoprolol", 50, healthy, 42);
    expect(r.afterState.heartRate).toBeLessThan(r.beforeState.heartRate);
    expect(r.afterState.systolic).toBeLessThan(r.beforeState.systolic);
    expect(r.classification).toBe("appropriate");
  });
  it("classifies overdose as adverse", () => {
    const r = simulateDrug("PAT-001", "Metoprolol", 200, healthy, 42);
    expect(r.classification).toBe("adverse");
    expect(r.riskLevel).toBe("High");
    expect(r.alerts.some(a => a.title.includes("Overdose"))).toBe(true);
  });
  it("classifies sub-therapeutic dose as adverse/warning", () => {
    const r = simulateDrug("PAT-001", "Metoprolol", 5, healthy, 42);
    expect(r.alerts.some(a => a.title.includes("Sub-therapeutic"))).toBe(true);
  });
  it("flags unknown drugs as adverse with critical alert", () => {
    const r = simulateDrug("PAT-001", "Unknownium", 10, healthy, 42);
    expect(r.classification).toBe("adverse");
    expect(r.riskLevel).toBe("High");
    expect(r.alerts[0]?.severity).toBe("critical");
  });
  it("predicts hypoglycemia when insulin drops glucose below 70 mg/dL", () => {
    // Glucose 240 * (1 - 0.30 * dose/10) < 70  => dose > 25.3; overdose alert also fires
    const highGlu = { ...healthy, glucose: 240 };
    const r = simulateDrug("PAT-002", "Insulin", 28, highGlu, 58);
    expect(r.afterState.glucose).toBeLessThan(70);
    expect(r.alerts.some(a => a.title.toLowerCase().includes("hypoglycemia"))).toBe(true);
  });
  it("finds catalog drugs case-insensitively", () => {
    expect(findDrug("metoprolol")).toBeDefined();
    expect(findDrug("LISINOPRIL")).toBeDefined();
    expect(findDrug("zzz")).toBeUndefined();
  });
  it("moves an indicated diabetic patient's glucose toward normal", () => {
    const diabetic = { ...healthy, glucose: 240 };
    const r = simulateDrug("PAT-002", "Insulin", 8, diabetic, {
      age: 58,
      sex: "Female",
      weight: 70,
      diseases: "Type 2 diabetes",
      currentMedications: "Metformin",
    });
    expect(r.afterState.glucose).toBeLessThan(diabetic.glucose);
    expect(Math.abs(r.afterState.glucose - 100)).toBeLessThan(Math.abs(diabetic.glucose - 100));
    expect(r.classification).toBe("appropriate");
  });
  it("warns and models an adverse response for insulin without a diabetes indication", () => {
    const r = simulateDrug("PAT-001", "Insulin", 8, healthy, {
      age: 42,
      sex: "Male",
      weight: 70,
      diseases: "Hypertension",
      currentMedications: "Lisinopril",
    });
    expect(r.alerts.some(a => a.title.includes("Potentially inappropriate therapy"))).toBe(true);
    expect(r.afterState.glucose).toBeLessThan(healthy.glucose);
    expect(r.classification).toBe("adverse");
  });
  it("catalog has all documented drugs", () => {
    expect(drugCatalog.length).toBeGreaterThanOrEqual(6);
  });
});
