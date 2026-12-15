import { describe, it, expect } from "vitest";
import { simulateCardiovascularTrajectory, compareScenarios } from "./engine/cardiovascularSimulation";
import { validateDrugDose, simulateDrug } from "./engine/drugs";
import { runMLInference } from "./engine/mlBridge";
import { computeOrganIndicators } from "./engine/patientState";

describe("AEGIS Post-Audit Validation & Numerical Stability Suite", () => {
  it("computes Windkessel RC trajectory with valid bounds, units, and Bateman PK decay", () => {
    const baselineVitals = {
      heartRate: 88,
      systolic: 148,
      diastolic: 92,
      spo2: 97,
      temperature: 36.8,
      respRate: 17,
      glucose: 112,
    };
    const sim = simulateCardiovascularTrajectory(baselineVitals, "Metoprolol", 50, 240);
    expect(sim.trajectory.length).toBe(121);
    expect(sim.trajectory[0].drugPlasmaConc).toBe(0);
    expect(sim.equations.meanArterialPressure).toContain("C_art * d(MAP)/dt");

    for (const pt of sim.trajectory) {
      expect(pt.heartRate).toBeGreaterThanOrEqual(45);
      expect(pt.heartRate).toBeLessThanOrEqual(185);
      expect(pt.meanArterialPressure).toBeGreaterThanOrEqual(40);
      expect(pt.meanArterialPressure).toBeLessThanOrEqual(220);
      expect(pt.drugPlasmaConc).toBeGreaterThanOrEqual(0);
    }
    // Peak concentration occurs before 240m washout
    const peakConc = Math.max(...sim.trajectory.map(p => p.drugPlasmaConc));
    expect(peakConc).toBeGreaterThan(sim.trajectory[sim.trajectory.length - 1].drugPlasmaConc);
  });

  it("preserves identical baseline vitals across baseline vs intervention scenario comparison", () => {
    const vitals = {
      heartRate: 80,
      systolic: 142,
      diastolic: 88,
      spo2: 98,
      temperature: 36.7,
      respRate: 16,
      glucose: 105,
    };
    const comp = compareScenarios(vitals, "Lisinopril", 20, 240);
    expect(comp.baseline.trajectory[0].heartRate).toBe(comp.intervention.trajectory[0].heartRate);
    expect(comp.baseline.trajectory[0].meanArterialPressure).toBe(comp.intervention.trajectory[0].meanArterialPressure);
    expect(comp.summary.maxMAPReduction).toBeLessThan(0);
  });

  it("synchronizes SV heuristic (clamp(PP * 1.5, 40, 110)) and SVR = 80*MAP/CO without CVP", () => {
    const vitals = {
      heartRate: 75,
      systolic: 120,
      diastolic: 80,
      spo2: 98,
      temperature: 36.6,
      respRate: 15,
      glucose: 98,
    };
    const indicators = computeOrganIndicators(vitals, 55, "P001");
    expect(indicators.heart.value).toBe(90); // RPP = (75 * 120) / 100
    expect(indicators.vessels.calculationFormula).toContain("SVR = 80 × MAP / CO");
    expect(indicators.vessels.calculationFormula).not.toContain("CVP");
  });

  it("keeps unvalidated drugs (Budesonide, Metformin) disabled and blocks toxic doses", () => {
    const vitals = {
      heartRate: 84,
      systolic: 130,
      diastolic: 82,
      spo2: 94,
      temperature: 37.0,
      respRate: 18,
      glucose: 180,
    };
    const bud = simulateDrug("P002", "Budesonide", 400, vitals, { age: 60 });
    expect(bud.classification).toBe("unknown");
    expect(bud.afterState).toEqual(vitals);

    const met = simulateDrug("P003", "Metformin", 1000, vitals, { age: 60 });
    expect(met.classification).toBe("unknown");

    const toxic = validateDrugDose("Metoprolol", 500, "mg");
    expect(toxic.valid).toBe(false);
  });

  it("runs P004 vital-signs-only inference and enforces strict missing-feature validation", async () => {
    const p004 = await runMLInference("P004_HypotensionRisk", {
      hr: 96,
      sbp: 94,
      dbp: 58,
      mbp: 70,
      spo2: 97,
      rr: 19,
      pulse_pressure: 36,
      shock_index: 1.02,
    });
    expect(p004.status).toBe("success");
    expect(p004.vital_signs_only).toBe(true);
    expect(p004.research_only).toBe(true);
    expect(p004.missing_features).toEqual([]);

    const strictFail = await runMLInference(
      "P001_Cardiovascular",
      { age: 58, trestbps: 145 },
      { strictValidation: true }
    );
    expect(strictFail.status).toBe("insufficient_data");
    expect((strictFail.missing_features ?? []).length).toBeGreaterThan(0);
  }, 30000);
});
