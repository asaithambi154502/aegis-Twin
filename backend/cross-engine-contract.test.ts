import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import http from "http";
import fs from "fs";
import path from "path";
import { registerRestApi } from "./restApi";

describe("AEGIS Cross-Engine REST API & Contract Validation (React / Unity 6 / Unreal Engine 5)", () => {
  let server: http.Server;
  let baseUrl: string;
  const apiKey = "aegis-local-dev-key";

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    registerRestApi(app);

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("enforces authentication on all patient and simulation endpoints", async () => {
    const res = await fetch(`${baseUrl}/api/patients/P001/digital-twin`);
    expect(res.status).toBe(401);

    const simRes = await fetch(`${baseUrl}/api/simulations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patientId: "P001", drugId: "Metoprolol", dose: 50 }),
    });
    expect(simRes.status).toBe(401);
  });

  it("returns canonical PatientDigitalTwin contract with 8 organs and honest insufficient_data for P001 liver", async () => {
    const res = await fetch(`${baseUrl}/api/patients/P001/digital-twin`, {
      headers: { "x-aegis-api-key": apiKey },
    });
    expect(res.status).toBe(200);
    const twin = await res.json();

    expect(twin.patientId).toBe("P001");
    expect(twin.observedState?.vitals?.heartRate).toBeGreaterThan(0);
    expect(twin.estimatedState?.meanArterialPressure).toBeGreaterThan(0);
    expect(twin.predictedState?.disclaimer).toBeTruthy();
    expect(twin.organStates).toHaveLength(8);

    const organIds = twin.organStates.map((o: any) => o.organId);
    expect(organIds).toEqual([
      "heart",
      "left_lung",
      "right_lung",
      "brain",
      "liver",
      "left_kidney",
      "right_kidney",
      "vessels",
    ]);

    const liver = twin.organStates.find((o: any) => o.organId === "liver");
    expect(liver.riskLevel).toBe("insufficient_data");
    expect(liver.visualisationStatus).toBe("grey");
    expect(liver.healthIndicators.value).toBeNull();
  });

  it("executes reproducible drug simulations and preserves observedState immutability", async () => {
    const beforeRes = await fetch(`${baseUrl}/api/patients/P001/digital-twin`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const beforeTwin = await beforeRes.json();

    const simRes = await fetch(`${baseUrl}/api/simulations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-aegis-api-key": apiKey,
      },
      body: JSON.stringify({ patientId: "P001", drugId: "Metoprolol", dose: 50, horizonMinutes: 240 }),
    });
    expect(simRes.status).toBe(201);
    const sim = await simRes.json();

    expect(sim.simulationId).toMatch(/^SIM-/);
    expect(sim.isHypothetical).toBe(true);
    expect(sim.timePoints[0]).toBe(0);
    expect(sim.timePoints[sim.timePoints.length - 1]).toBe(240);
    expect(sim.uncertainty.mapLowerBoundMmHg.length).toBe(sim.timePoints.length);
    expect(sim.evidenceReferences.length).toBeGreaterThan(0);

    // Retrieve timeline & organ impacts by simulationId
    const timelineRes = await fetch(`${baseUrl}/api/simulations/${sim.simulationId}/timeline`, {
      headers: { "x-aegis-api-key": apiKey },
    });
    expect(timelineRes.status).toBe(200);
    const timeline = await timelineRes.json();
    expect(timeline.simulationId).toBe(sim.simulationId);

    const impactsRes = await fetch(`${baseUrl}/api/simulations/${sim.simulationId}/organ-impacts`, {
      headers: { "x-aegis-api-key": apiKey },
    });
    expect(impactsRes.status).toBe(200);
    const impacts = await impactsRes.json();
    expect(impacts.organImpacts.length).toBeGreaterThanOrEqual(5);

    // Verify observedState was NOT overwritten
    const afterRes = await fetch(`${baseUrl}/api/patients/P001/digital-twin`, {
      headers: { "x-aegis-api-key": apiKey },
    });
    const afterTwin = await afterRes.json();
    expect(afterTwin.observedState.vitals).toEqual(beforeTwin.observedState.vitals);
  });

  it("verifies Unity 6 and Unreal Engine 5 projects mirror the shared REST endpoints and organ IDs", () => {
    const root = process.cwd();
    const unityApi = fs.readFileSync(path.join(root, "AEGIS-Unity/Assets/Scripts/API/AegisApiClient.cs"), "utf8");
    const unityHierarchy = fs.readFileSync(path.join(root, "AEGIS-Unity/Assets/Scripts/Anatomy/AnatomicalHierarchy.cs"), "utf8");
    const ueClient = fs.readFileSync(path.join(root, "AEGIS-Unreal/Source/AEGIS/DataIntegration/AegisRestClient.cpp"), "utf8");
    const ueOrgan = fs.readFileSync(path.join(root, "AEGIS-Unreal/Source/AEGIS/OrganInteraction/AegisOrganActor.cpp"), "utf8");

    expect(unityApi).toContain("/api/patients/");
    expect(unityApi).toContain("/api/simulations");
    expect(unityHierarchy).toContain("left_kidney");
    expect(ueClient).toContain("/api/patients/%s/digital-twin");
    expect(ueClient).toContain("/api/simulations");
    expect(ueOrgan).toContain("StatusToLinearColor");
  });
});
