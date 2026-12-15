import { describe, it, expect, beforeEach } from "vitest";
import {
  initPatientTwin,
  tickPatientState,
  executeHypotheticalSimulation,
  getTwin,
  UnifiedDigitalTwin,
} from "./engine/patientState";

describe("Patient State Engine — Digital Twin State Separation", () => {
  const testPatient = {
    patientId: "PAT-TEST-01",
    name: "Eleanor Vance",
    age: 64,
    sex: "Female" as const,
    weight: 68,
    height: 165,
    diseases: "Hypertension, T2D",
    currentMedications: "Metformin 500mg",
  };

  let twin: UnifiedDigitalTwin;

  beforeEach(async () => {
    twin = await initPatientTwin(testPatient);
  });

  it("strictly separates OBSERVED, ESTIMATED, PREDICTED, and SIMULATED state structures", () => {
    expect(twin.observed).toBeDefined();
    expect(twin.estimated).toBeDefined();
    expect(twin.predicted).toBeDefined();
    expect(twin.simulated).toBeDefined();

    expect(twin.observed.source).toBe("sensor_telemetry");
    expect(twin.estimated.estimatorVersion).toBe("Algebraic-Hemodynamics-v2.2");
    expect(typeof twin.estimated.meanArterialPressure).toBe("number");
    expect(twin.predicted.disclaimer).toContain("Research Prototype");
    expect(twin.simulated.isHypothetical).toBe(true);
  });

  it("ensures hypothetical simulation NEVER mutates or overwrites OBSERVED state", () => {
    const originalObservedHR = twin.observed.vitals.heartRate;
    const originalObservedSBP = twin.observed.vitals.systolic;

    // Run high-dose Metoprolol hypothetical simulation
    const comparison = executeHypotheticalSimulation(testPatient.patientId, "Metoprolol", 100, 120);

    // Verify simulation output
    expect(comparison.baseline).toBeDefined();
    expect(comparison.intervention).toBeDefined();
    expect(comparison.deltas.length).toBeGreaterThan(10);
    expect(comparison.summary.maxMAPReduction).toBeLessThan(0);

    // INVARIANT CHECK: Observed state MUST remain identical to pre-simulation values!
    expect(twin.observed.vitals.heartRate).toBe(originalObservedHR);
    expect(twin.observed.vitals.systolic).toBe(originalObservedSBP);

    // Simulated state holds the separate trajectory
    expect(twin.simulated.activeScenarioId).toBeDefined();
    expect(twin.simulated.latestComparison).toBeDefined();
  });

  it("provides fair scenario comparison with identical initial states and delta trajectory", () => {
    const comparison = executeHypotheticalSimulation(testPatient.patientId, "Lisinopril", 20, 60);

    const baseInit = comparison.baseline.trajectory[0];
    const intInit = comparison.intervention.trajectory[0];

    // Same initial state at minute 0
    expect(baseInit.heartRate).toBe(intInit.heartRate);
    expect(baseInit.meanArterialPressure).toBe(intInit.meanArterialPressure);

    // Dynamic trajectory divergence
    const endBase = comparison.baseline.trajectory[comparison.baseline.trajectory.length - 1];
    const endInt = comparison.intervention.trajectory[comparison.intervention.trajectory.length - 1];
    expect(endInt.meanArterialPressure).toBeLessThan(endBase.meanArterialPressure);
  });

  it("strictly separates guideline-based clinical alerts with exact threshold and source", () => {
    const highBpVitals = {
      heartRate: 75,
      systolic: 172,
      diastolic: 104,
      spo2: 97,
      temperature: 36.8,
      respRate: 16,
      glucose: 110,
    };

    tickPatientState(testPatient.patientId, highBpVitals);
    const updated = getTwin(testPatient.patientId)!;

    const alert = updated.predicted.ruleAlerts.find(a => a.id === "RULE-HTN-STAGE2");
    expect(alert).toBeDefined();
    expect(alert?.severity).toBe("critical");
    expect(alert?.ruleSource).toContain("AHA/ACC");
    expect(alert?.threshold).toContain(">= 160");
    expect(alert?.source).toBe("clinical_rule");
  });
});

