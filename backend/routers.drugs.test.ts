import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { clearEffect, getActiveEffect } from "./engine/effect";

const { getSimulations, getPatient, markSimulationApplied, insertAlert, insertSimulation, syncOnePatient } = vi.hoisted(() => ({
  getSimulations: vi.fn(),
  getPatient: vi.fn(),
  markSimulationApplied: vi.fn().mockResolvedValue(undefined),
  insertAlert: vi.fn().mockResolvedValue(undefined),
  insertSimulation: vi.fn().mockResolvedValue({ id: 99 }),
  syncOnePatient: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db", () => ({
  getSimulations,
  getPatient,
  markSimulationApplied,
  insertAlert,
  insertSimulation,
}));

vi.mock("./engine/sync", () => ({
  getSnapshot: (patientId: string) => ({
    patientId,
    vitals: { heartRate: 160, systolic: 170, diastolic: 100, spo2: 94, temperature: 37.8, respRate: 22, glucose: 240 },
  }),
  getAllSnapshots: vi.fn(),
  hasActiveDrugEffect: vi.fn(),
  syncOnePatient,
}));

const row = {
  id: 77,
  patientId: "PAT-001",
  drugName: "Metformin",
  dose: 500,
  doseUnit: "mg",
  beforeState: { heartRate: 160, systolic: 170, diastolic: 100, spo2: 94, temperature: 37.8, respRate: 22, glucose: 240 },
  afterState: { heartRate: 82, systolic: 128, diastolic: 82, spo2: 97, temperature: 37.1, respRate: 16, glucose: 150 },
  state30m: { heartRate: 78, systolic: 124, diastolic: 80, spo2: 98, temperature: 37, respRate: 15, glucose: 125 },
  state60m: { heartRate: 74, systolic: 120, diastolic: 78, spo2: 98, temperature: 36.9, respRate: 14, glucose: 105 },
  organRisks: { heart: 12, lungs: 8, brain: 10, liver: 14, kidneys: 18, vessels: 16 },
  organRisksBefore: { heart: 44, lungs: 24, brain: 31, liver: 40, kidneys: 48, vessels: 46 },
  classification: "appropriate" as const,
  riskLevel: "Low" as const,
};

describe("drugs.runApply integration", () => {
  afterEach(() => {
    clearEffect("PAT-001");
    clearEffect("PAT-002");
    vi.clearAllMocks();
  });

  it("preserves an adverse applied response for the selected patient", async () => {
    const adverseRow = {
      ...row,
      id: 78,
      drugName: "Insulin",
      classification: "adverse" as const,
      riskLevel: "High" as const,
      state30m: { ...row.state30m, glucose: 42 },
      state60m: { ...row.state60m, glucose: 35 },
    };
    getSimulations.mockResolvedValue([adverseRow]);
    getPatient.mockResolvedValue({ patientId: "PAT-001", age: 58, sex: "Male", weight: 88, diseases: "Hypertension", currentMedications: "Lisinopril" });
    const caller = appRouter.createCaller({ req: {} as never, res: {} as never, user: null });

    await caller.drugs.runApply({ patientId: "PAT-001", simulationId: 78 });

    const selectedEffect = getActiveEffect("PAT-001");
    expect(selectedEffect?.classification).toBe("adverse");
    expect(selectedEffect?.state60m.glucose).toBe(35);
    expect(insertAlert).toHaveBeenCalledWith(expect.objectContaining({ patientId: "PAT-001", severity: expect.any(String) }));
  });

  it("applies the persisted response only to the selected patient", async () => {
    getSimulations.mockResolvedValue([row]);
    getPatient.mockResolvedValue({ patientId: "PAT-001", age: 58, sex: "Male", weight: 88, diseases: "Type 2 Diabetes", currentMedications: "" });
    const caller = appRouter.createCaller({ req: {} as never, res: {} as never, user: null });

    await caller.drugs.runApply({ patientId: "PAT-001", simulationId: 77 });

    const selectedEffect = getActiveEffect("PAT-001");
    expect(selectedEffect?.state30m.glucose).toBe(125);
    expect(selectedEffect?.state60m.glucose).toBe(105);
    expect(selectedEffect?.organRisksBefore.kidneys).toBe(48);
    expect(getActiveEffect("PAT-002")).toBeUndefined();
    expect(syncOnePatient).toHaveBeenCalledWith("PAT-001", 58, "Type 2 Diabetes");
    expect(markSimulationApplied).toHaveBeenCalledWith(77, "yes");
    expect(insertAlert).toHaveBeenCalledWith(expect.objectContaining({ patientId: "PAT-001", source: "simulation" }));
  });

  it("filters drug catalog by patient category and provides correct clinical units", async () => {
    const caller = appRouter.createCaller({ req: {} as never, res: {} as never, user: null });

    const cardioDrugs = await caller.drugs.catalog({ patientId: "P001" });
    const cardioNames = cardioDrugs.map(d => d.name);
    expect(cardioNames).toContain("Metoprolol");
    expect(cardioNames).toContain("Lisinopril");
    expect(cardioNames).toContain("Furosemide");
    expect(cardioNames).not.toContain("Budesonide");

    const respDrugs = await caller.drugs.catalog({ patientId: "P002" });
    const respNames = respDrugs.map(d => d.name);
    expect(respNames).toContain("Albuterol");
    expect(respNames).toContain("Budesonide");
    const budesonide = respDrugs.find(d => d.name === "Budesonide");
    expect(budesonide?.unit).toBe("mcg");
    expect(budesonide?.modelStatus).toBe("unvalidated");

    const diabDrugs = await caller.drugs.catalog({ patientId: "P003" });
    const diabNames = diabDrugs.map(d => d.name);
    expect(diabNames).toContain("Insulin");
    expect(diabNames).toContain("Metformin");
    const insulin = diabDrugs.find(d => d.name === "Insulin");
    expect(insulin?.unit).toBe("U");
    expect(insulin?.modelStatus).toBe("validated");
    const metformin = diabDrugs.find(d => d.name === "Metformin");
    expect(metformin?.unit).toBe("mg");
    expect(metformin?.modelStatus).toBe("unvalidated");
  });

  it("handles unvalidated drug response simulation gracefully with appropriate notice", async () => {
    const caller = appRouter.createCaller({ req: {} as never, res: {} as never, user: null });
    getPatient.mockResolvedValue({ patientId: "P002", age: 65, sex: "Male", weight: 75, diseases: "COVID-19 Acute Respiratory Distress" });

    // Budesonide is unvalidated
    const simRes = await caller.drugs.run({ patientId: "P002", drugName: "Budesonide", dose: 400 });
    expect(simRes.classification).toBe("unknown");
    expect(simRes.alerts.some(a => a.title.includes("unvalidated") || a.title.includes("unavailable"))).toBe(true);
  });
});
