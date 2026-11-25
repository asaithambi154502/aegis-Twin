import { describe, expect, it } from "vitest";
import { buildClinicalReport, formatReportValue } from "@shared/clinicalReport";

describe("clinical report aggregation", () => {
  it("consolidates telemetry, organ health, risk, active therapy, projections, and alerts", () => {
    const report = buildClinicalReport({
      patient: { patientId: "PAT-001", name: "Asha Rao", age: 52, sex: "Female", weight: 68, height: 162, diseases: "Hypertension", currentMedications: "Lisinopril" },
      vitals: { heartRate: 82, systolic: 138, diastolic: 84, spo2: 97, temperature: 36.8, respRate: 17, glucose: 102 },
      organScores: { heart: 82, lungs: 91, brain: 88, liver: 94, kidneys: 78, vessels: 74 },
      risk: { score: 46, level: "Medium", updatedAt: 1700000000000, features: [{ name: "Systolic BP", value: 138, importance: 32 }] },
      simulations: [{ drugName: "Lisinopril", dose: 10, doseUnit: "mg", classification: "appropriate", riskLevel: "Low", state30m: { systolic: 130 }, state60m: { systolic: 122 }, applied: "yes" }],
      activeTherapy: { drugName: "Lisinopril", dose: 10, doseUnit: "mg", classification: "appropriate" },
      alerts: [{ severity: "warning" }, { severity: "critical" }],
    });

    expect(report.patient.name).toBe("Asha Rao");
    expect(report.vitals.systolic).toBe(138);
    expect(report.organScores.kidneys).toBe(78);
    expect(report.risk.level).toBe("Medium");
    expect(report.latestSimulation?.state60m?.systolic).toBe(122);
    expect(report.activeTherapy?.drugName).toBe("Lisinopril");
    expect(report.alertCount).toBe(2);
    expect(report.criticalAlertCount).toBe(1);
  });

  it("normalizes missing values and formats clinical display precision", () => {
    const report = buildClinicalReport({ patient: { patientId: "PAT-002", name: "Test", age: 40, sex: "Male" }, vitals: {}, alerts: [] });
    expect(report.vitals.spo2).toBe(0);
    expect(report.organScores.vessels).toBe(0);
    expect(formatReportValue("temperature", 36.78)).toBe("36.8");
    expect(formatReportValue("heartRate", 72.8)).toBe("73");
  });
});
