import { describe, it, expect } from "vitest";
import { executeAgentTool, AGENT_TOOLS_DEFINITIONS } from "./engine/agentTools";

describe("AI Agent Backend Tools", () => {
  it("exposes all 9 required tools with schemas", () => {
    expect(AGENT_TOOLS_DEFINITIONS.length).toBe(9);
    const names = AGENT_TOOLS_DEFINITIONS.map(t => t.name);
    expect(names).toContain("get_patient_state");
    expect(names).toContain("get_vital_history");
    expect(names).toContain("run_risk_prediction");
    expect(names).toContain("get_model_metadata");
    expect(names).toContain("run_scenario_simulation");
    expect(names).toContain("compare_scenarios");
    expect(names).toContain("get_active_alerts");
    expect(names).toContain("get_organ_health");
    expect(names).toContain("generate_patient_report");
  });

  it("executes get_patient_state with 4-layer state partitioning", async () => {
    const res = await executeAgentTool("get_patient_state", { patientId: "PAT-001" });
    expect(res.dataCategory).toBe("MULTI_LAYER");
    expect(res.result.observed).toBeDefined();
    expect(res.result.estimated).toBeDefined();
    expect(res.result.predicted).toBeDefined();
    expect(res.result.simulated).toBeDefined();
  });

  it("executes compare_scenarios returning genuine trajectory differences", async () => {
    const res = await executeAgentTool("compare_scenarios", {
      patientId: "PAT-001",
      drugName: "Metoprolol",
      dose: 50,
      horizonMinutes: 60,
    });
    expect(res.dataCategory).toBe("SIMULATED");
    expect(res.result.summary.maxMAPReduction).toBeDefined();
    expect(res.result.trajectorySample.length).toBeGreaterThan(0);
  });

  it("executes get_organ_health with structural damage and hemodynamics", async () => {
    const res = await executeAgentTool("get_organ_health", { patientId: "PAT-001" });
    expect(res.dataCategory).toBe("ESTIMATED");
    expect(res.result.organScores.heart).toBeDefined();
    expect(res.result.hemodynamicEstimates.meanArterialPressure).toBeDefined();
  });

  it("executes generate_patient_report with clear layer labels", async () => {
    const res = await executeAgentTool("generate_patient_report", { patientId: "PAT-001" });
    expect(res.result.reportMarkdown).toContain("OBSERVED PATIENT STATE");
    expect(res.result.reportMarkdown).toContain("ESTIMATED PHYSIOLOGICAL STATE");
    expect(res.result.reportMarkdown).toContain("PREDICTED ML RISK");
    expect(res.result.reportMarkdown).toContain("SIMULATED STATE");
  });
});

