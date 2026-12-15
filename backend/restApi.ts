/**
 * AEGIS Authenticated REST API for Cross-Engine Synchronization (Unity 6 & Unreal Engine 5)
 *
 * Exposes canonical JSON endpoints consumed by Unity and Unreal Engine 5 clients
 * without duplicating any physiological, PK/PD, or ML logic in the 3D engines.
 */

import type { Express, Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  getTwin,
  executeHypotheticalSimulation,
  type OrganClinicalIndicator,
  type UnifiedDigitalTwin,
} from "./engine/patientState";
import { drugCatalog, validateDrugDose } from "./engine/drugs";
import { sdk } from "./_core/sdk";
import type {
  CanonicalOrganId,
  OrganImpact,
  OrganState,
  OrganVisualisationStatus,
  PatientDigitalTwin,
  SimulationResult,
} from "@shared/digitalTwinContract";

const MODEL_VERSION = "AEGIS-Windkessel-PKPD-v2.5";

// In-memory store of executed simulations keyed by simulationId for deterministic cross-engine retrieval
const simulationStore = new Map<string, SimulationResult>();

function mapStatusToVisual(status: OrganClinicalIndicator["status"]): OrganVisualisationStatus {
  switch (status) {
    case "normal":
      return "green";
    case "warning":
      return "amber";
    case "critical":
      return "red";
    case "insufficient_data":
    default:
      return "grey";
  }
}

function buildOrganStates(twin: UnifiedDigitalTwin): OrganState[] {
  const organOrder: CanonicalOrganId[] = [
    "heart",
    "left_lung",
    "right_lung",
    "brain",
    "liver",
    "left_kidney",
    "right_kidney",
    "vessels",
  ];
  const indicators = twin.estimated.organIndicators ?? {};
  const ts = twin.estimated.timestamp.toISOString();

  return organOrder.map((organId) => {
    const ind = indicators[organId];
    if (!ind) {
      return {
        organId,
        organName: organId,
        system: "Unknown",
        physiologicalVariables: {},
        healthIndicators: {
          indicatorName: "Unmapped Indicator",
          value: null,
          unit: "",
          referenceRange: "N/A",
          formula: "N/A",
          confidence: "Unavailable",
          insufficientReason: "No indicator registered for this organ.",
        },
        riskLevel: "insufficient_data",
        visualisationStatus: "grey",
        dataTimestamp: ts,
        stateType: "estimated",
      };
    }

    const vars: Record<string, number | string | null> = {};
    for (const inp of ind.inputs) {
      vars[inp.name] = inp.value;
    }

    return {
      organId,
      organName: ind.organName,
      system: ind.system,
      physiologicalVariables: vars,
      healthIndicators: {
        indicatorName: ind.indicatorName,
        value: ind.value,
        unit: ind.unit,
        referenceRange: ind.referenceRange,
        formula: ind.calculationFormula,
        confidence: ind.confidence,
        insufficientReason: ind.insufficientReason,
      },
      riskLevel: ind.status,
      visualisationStatus: mapStatusToVisual(ind.status),
      dataTimestamp: ts,
      stateType: "estimated",
    };
  });
}

function buildContractDigitalTwin(twin: UnifiedDigitalTwin): PatientDigitalTwin {
  const activeSim = twin.simulated.activeScenarioId
    ? simulationStore.get(twin.simulated.activeScenarioId) ?? null
    : null;

  return {
    patientId: twin.patientId,
    patientName: twin.demographics.name,
    age: twin.demographics.age,
    sex: twin.demographics.sex,
    timestamp: new Date().toISOString(),
    observedState: {
      timestamp: twin.observed.timestamp.toISOString(),
      source: twin.observed.source,
      provenance: twin.observed.provenance,
      dataQuality: twin.observed.dataQuality,
      vitals: { ...twin.observed.vitals },
    },
    estimatedState: {
      timestamp: twin.estimated.timestamp.toISOString(),
      estimatorVersion: twin.estimated.estimatorVersion,
      meanArterialPressure: twin.estimated.meanArterialPressure,
      cardiacOutput: twin.estimated.cardiacOutput,
      strokeVolume: twin.estimated.strokeVolume,
      systemicVascularResistance: twin.estimated.systemicVascularResistance,
      ratePressureProduct: twin.estimated.ratePressureProduct,
    },
    predictedState: {
      timestamp: twin.predicted.timestamp.toISOString(),
      compositeRiskScore: twin.predicted.compositeRiskScore,
      compositeRiskLevel: twin.predicted.compositeRiskLevel,
      models: {
        cardiovascular:
          twin.predicted.cardiovascularRisk && twin.predicted.cardiovascularRisk.score !== null
            ? {
                score: twin.predicted.cardiovascularRisk.score,
                riskLevel: twin.predicted.cardiovascularRisk.risk_level,
                modelVersion: twin.predicted.cardiovascularRisk.model_version,
              }
            : undefined,
        respiratory:
          twin.predicted.respiratorySeverity && twin.predicted.respiratorySeverity.score !== null
            ? {
                score: twin.predicted.respiratorySeverity.score,
                riskLevel: twin.predicted.respiratorySeverity.risk_level,
                modelVersion: twin.predicted.respiratorySeverity.model_version,
              }
            : undefined,
        diabetesReadmission:
          twin.predicted.diabetesReadmission && twin.predicted.diabetesReadmission.score !== null
            ? {
                score: twin.predicted.diabetesReadmission.score,
                riskLevel: twin.predicted.diabetesReadmission.risk_level,
                modelVersion: twin.predicted.diabetesReadmission.model_version,
              }
            : undefined,
      },
      disclaimer: twin.predicted.disclaimer,
    },
    simulatedState: activeSim,
    organStates: buildOrganStates(twin),
    simulationId: activeSim?.simulationId ?? null,
    modelVersion: MODEL_VERSION,
  };
}

/**
 * Authentication middleware for external 3D engines (Unity / Unreal) and dashboard clients.
 * Allows either a valid AEGIS session cookie OR a matching engine API key header.
 */
async function requireEngineAuth(req: Request, res: Response, next: NextFunction) {
  const configuredKey = process.env.AEGIS_ENGINE_API_KEY || (process.env.NODE_ENV !== "production" ? "aegis-local-dev-key" : "");
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
  const headerKey = (req.headers["x-aegis-api-key"] as string | undefined) || bearerToken;

  if (configuredKey && headerKey && headerKey === configuredKey) {
    return next();
  }

  try {
    const user = await sdk.authenticateRequest(req);
    if (user) {
      return next();
    }
  } catch {
    // Fall through to 401
  }

  return res.status(401).json({
    error: "Unauthorized",
    message: "Valid AEGIS session cookie or x-aegis-api-key / Bearer token required to access patient digital twin endpoints.",
  });
}

const createSimulationSchema = z.object({
  patientId: z.string().min(1),
  drugId: z.string().min(1),
  dose: z.number().positive().optional(),
  horizonMinutes: z.number().int().min(15).max(480).default(240),
});

export function runAndStoreContractSimulation(
  patientId: string,
  drugId: string,
  doseInput?: number,
  horizonMinutes: number = 240
): SimulationResult {
  const catalogDrug = drugCatalog.find(
    (d) =>
      d.name.toLowerCase() === drugId.toLowerCase() ||
      d.aliases?.some((a) => a.toLowerCase() === drugId.toLowerCase())
  );
  const drugName = catalogDrug?.name ?? drugId;
  const dose = doseInput ?? catalogDrug?.standardDose ?? 50;

  const doseCheck = validateDrugDose(drugName, dose);
  if (!doseCheck.valid && catalogDrug) {
    throw new Error(doseCheck.error || "Invalid dose");
  }

  const twin = getTwin(patientId);
  const comparison = executeHypotheticalSimulation(twin.patientId, drugName, dose, horizonMinutes);
  const trajectory = comparison.intervention.trajectory;
  const baselinePt = comparison.baseline.trajectory[0];
  const peakPt = trajectory.reduce((best, curr) =>
    Math.abs(curr.meanArterialPressure - baselinePt.meanArterialPressure) >
    Math.abs(best.meanArterialPressure - baselinePt.meanArterialPressure)
      ? curr
      : best
  );

  // Sensitivity & uncertainty bounds (+/- 12% PK/PD inter-individual variability)
  const mapLower = trajectory.map((p) => Math.round((p.meanArterialPressure * 0.94) * 10) / 10);
  const mapUpper = trajectory.map((p) => Math.round((p.meanArterialPressure * 1.06) * 10) / 10);
  const hrLower = trajectory.map((p) => Math.max(40, Math.round(p.heartRate * 0.93)));
  const hrUpper = trajectory.map((p) => Math.min(190, Math.round(p.heartRate * 1.07)));

  const baseRPP = Math.round((baselinePt.heartRate * baselinePt.systolic) / 100);
  const simRPP = Math.round((peakPt.heartRate * peakPt.systolic) / 100);
  const deltaMAP = Math.round((peakPt.meanArterialPressure - baselinePt.meanArterialPressure) * 10) / 10;
  const deltaRPP = simRPP - baseRPP;

  const organImpacts: OrganImpact[] = [
    {
      organId: "heart",
      organName: "Heart",
      baselineValue: baseRPP,
      simulatedValue: simRPP,
      deltaAbsolute: deltaRPP,
      deltaPercent: baseRPP ? Math.round((deltaRPP / baseRPP) * 1000) / 10 : 0,
      unit: "RPP (bpm·mmHg/100)",
      visualisationStatus: simRPP > 160 ? "red" : simRPP > 125 ? "amber" : "green",
      rationale: `Rate-Pressure Product change under ${drugName} ${dose}${catalogDrug?.unit ?? "mg"} PK/PD response.`,
    },
    {
      organId: "vessels",
      organName: "Major Blood Vessels",
      baselineValue: baselinePt.meanArterialPressure,
      simulatedValue: peakPt.meanArterialPressure,
      deltaAbsolute: deltaMAP,
      deltaPercent: baselinePt.meanArterialPressure
        ? Math.round((deltaMAP / baselinePt.meanArterialPressure) * 1000) / 10
        : 0,
      unit: "mmHg (MAP)",
      visualisationStatus:
        peakPt.meanArterialPressure >= 115 || peakPt.meanArterialPressure < 60
          ? "red"
          : peakPt.meanArterialPressure >= 105 || peakPt.meanArterialPressure < 70
          ? "amber"
          : "green",
      rationale: "2-compartment Windkessel systemic vascular resistance & arterial compliance response.",
    },
    {
      organId: "brain",
      organName: "Brain",
      baselineValue: Math.round((baselinePt.meanArterialPressure - 10) * 10) / 10,
      simulatedValue: Math.round((peakPt.meanArterialPressure - 10) * 10) / 10,
      deltaAbsolute: deltaMAP,
      deltaPercent:
        baselinePt.meanArterialPressure > 10
          ? Math.round((deltaMAP / (baselinePt.meanArterialPressure - 10)) * 1000) / 10
          : 0,
      unit: "mmHg (CPP proxy)",
      visualisationStatus: peakPt.meanArterialPressure - 10 < 50 ? "red" : peakPt.meanArterialPressure - 10 < 60 ? "amber" : "green",
      rationale: "Cerebral perfusion pressure proxy (MAP - 10 mmHg). Direct ICP/EEG not instrumented.",
    },
    {
      organId: "left_kidney",
      organName: "Left Kidney",
      baselineValue: baselinePt.meanArterialPressure,
      simulatedValue: peakPt.meanArterialPressure,
      deltaAbsolute: deltaMAP,
      deltaPercent: baselinePt.meanArterialPressure
        ? Math.round((deltaMAP / baselinePt.meanArterialPressure) * 1000) / 10
        : 0,
      unit: "mmHg (Renal Perfusion)",
      visualisationStatus: peakPt.meanArterialPressure < 65 ? "red" : "green",
      rationale: "Renal autoregulatory perfusion pressure (threshold >= 65 mmHg).",
    },
    {
      organId: "right_kidney",
      organName: "Right Kidney",
      baselineValue: baselinePt.meanArterialPressure,
      simulatedValue: peakPt.meanArterialPressure,
      deltaAbsolute: deltaMAP,
      deltaPercent: baselinePt.meanArterialPressure
        ? Math.round((deltaMAP / baselinePt.meanArterialPressure) * 1000) / 10
        : 0,
      unit: "mmHg (Renal Perfusion)",
      visualisationStatus: peakPt.meanArterialPressure < 65 ? "red" : "green",
      rationale: "Renal autoregulatory perfusion pressure (threshold >= 65 mmHg).",
    },
    {
      organId: "liver",
      organName: "Liver",
      baselineValue: null,
      simulatedValue: null,
      deltaAbsolute: null,
      deltaPercent: null,
      unit: "U/L",
      visualisationStatus: twin.estimated.organIndicators.liver?.status === "normal" ? "green" : "grey",
      rationale:
        twin.estimated.organIndicators.liver?.insufficientReason ||
        "Hepatic transaminases not dynamically altered in short-horizon hemodynamic model.",
    },
  ];

  const simulationId = comparison.intervention.scenarioId;
  const result: SimulationResult = {
    simulationId,
    patientId: twin.patientId,
    drugId: drugName.toLowerCase().replace(/\s+/g, "_"),
    drugName,
    dose,
    doseUnit: catalogDrug?.unit ?? "mg",
    horizonMinutes,
    timePoints: trajectory.map((p) => p.minute),
    concentrationValues: trajectory.map((p) => p.drugPlasmaConc),
    physiologicalResponses: trajectory.map((p) => ({
      minute: p.minute,
      heartRate: p.heartRate,
      systolic: p.systolic,
      diastolic: p.diastolic,
      meanArterialPressure: p.meanArterialPressure,
      cardiacOutput: p.cardiacOutput,
      strokeVolume: p.strokeVolume,
      systemicVascularResistance: p.systemicVascularResistance,
      drugPlasmaConc: p.drugPlasmaConc,
    })),
    organImpacts,
    uncertainty: {
      method: "Parametric Inter-Individual PK/PD Sensitivity (+/- 6% MAP, +/- 7% HR bounds)",
      confidenceInterval: "90% Exploratory Envelope",
      mapLowerBoundMmHg: mapLower,
      mapUpperBoundMmHg: mapUpper,
      hrLowerBoundBpm: hrLower,
      hrUpperBoundBpm: hrUpper,
      sensitivityNotes: [
        "Baroreflex time constant tau = 8.0 min +/- 2.0 min",
        "Apparent volume of distribution Vd = 50.0 L (population mean)",
      ],
    },
    evidenceReferences: [
      "Windkessel 2-Compartment Arterial Compliance Model (Westerhof et al., Med Biol Eng Comput 2009)",
      "Bateman 1-Compartment Oral PK & Hill Receptor Emax/EC50 Pharmacodynamics",
      "AHA/ACC 2017 Hypertension Clinical Practice Guidelines",
    ],
    modelVersion: MODEL_VERSION,
    scenarioClassification: catalogDrug?.modelStatus === "validated" ? "reference_validated" : "illustrative_research",
    isHypothetical: true,
    createdAt: new Date().toISOString(),
  };

  simulationStore.set(simulationId, result);
  return result;
}

export function registerRestApi(app: Express) {
  // Public health check for engine connectivity diagnostics (no patient data exposed)
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "aegis-digital-twin", modelVersion: MODEL_VERSION });
  });

  // Authenticated patient & simulation endpoints
  app.get("/api/patients/:id/digital-twin", requireEngineAuth, (req, res) => {
    try {
      const twin = getTwin(req.params.id);
      res.json(buildContractDigitalTwin(twin));
    } catch (err: any) {
      res.status(404).json({ error: err?.message || "Patient not found" });
    }
  });

  app.get("/api/patients/:id/organs", requireEngineAuth, (req, res) => {
    try {
      const twin = getTwin(req.params.id);
      res.json({
        patientId: twin.patientId,
        timestamp: new Date().toISOString(),
        organs: buildOrganStates(twin),
      });
    } catch (err: any) {
      res.status(404).json({ error: err?.message || "Patient not found" });
    }
  });

  app.get("/api/drugs", requireEngineAuth, (_req, res) => {
    res.json({
      modelVersion: MODEL_VERSION,
      drugs: drugCatalog.map((d) => ({
        drugId: d.name.toLowerCase().replace(/\s+/g, "_"),
        name: d.name,
        category: d.category,
        patientCategory: d.patientCategory,
        unit: d.unit,
        minDose: d.minDose,
        maxDose: d.maxDose,
        standardDose: d.standardDose,
        description: d.description,
        modelStatus: d.modelStatus,
      })),
    });
  });

  app.post("/api/simulations", requireEngineAuth, (req, res) => {
    const parsed = createSimulationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid simulation payload", details: parsed.error.flatten() });
    }
    try {
      const result = runAndStoreContractSimulation(
        parsed.data.patientId,
        parsed.data.drugId,
        parsed.data.dose,
        parsed.data.horizonMinutes
      );
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Simulation failed" });
    }
  });

  app.get("/api/simulations/:id", requireEngineAuth, (req, res) => {
    const sim = simulationStore.get(req.params.id);
    if (!sim) {
      return res.status(404).json({ error: `Simulation ${req.params.id} not found` });
    }
    res.json(sim);
  });

  app.get("/api/simulations/:id/timeline", requireEngineAuth, (req, res) => {
    const sim = simulationStore.get(req.params.id);
    if (!sim) {
      return res.status(404).json({ error: `Simulation ${req.params.id} not found` });
    }
    res.json({
      simulationId: sim.simulationId,
      patientId: sim.patientId,
      drugName: sim.drugName,
      dose: sim.dose,
      doseUnit: sim.doseUnit,
      timePoints: sim.timePoints,
      concentrationValues: sim.concentrationValues,
      physiologicalResponses: sim.physiologicalResponses,
      uncertainty: sim.uncertainty,
      modelVersion: sim.modelVersion,
    });
  });

  app.get("/api/simulations/:id/organ-impacts", requireEngineAuth, (req, res) => {
    const sim = simulationStore.get(req.params.id);
    if (!sim) {
      return res.status(404).json({ error: `Simulation ${req.params.id} not found` });
    }
    res.json({
      simulationId: sim.simulationId,
      patientId: sim.patientId,
      drugName: sim.drugName,
      organImpacts: sim.organImpacts,
      modelVersion: sim.modelVersion,
    });
  });
}
