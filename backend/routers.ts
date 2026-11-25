import { z } from "zod";
import fs from "fs";
import path from "path";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { simulateDrug, drugCatalog, getDrugsForPatient, validateDrugDose, findDrug } from "./engine/drugs";
import { getAllSnapshots, getSnapshot, hasActiveDrugEffect, syncOnePatient } from "./engine/sync";
import { getMLModel } from "./engine/ml";
import { applyEffect, getActiveEffect } from "./engine/effect";
import {
  getTwin,
  getAllTwins,
  tickPatientState,
  refreshMLPredictions,
  executeHypotheticalSimulation,
} from "./engine/patientState";
import { executeAgentTool, AGENT_TOOLS_DEFINITIONS } from "./engine/agentTools";
import { runMLInference } from "./engine/mlBridge";
import { telemetryEngine } from "./engine/dataModes";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ---------- Patient management ----------
  patients: router({
    list: publicProcedure.query(() => db.listPatients()),
    get: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getPatient(input.patientId)),
    create: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(128),
          age: z.number().int().min(0).max(130),
          sex: z.enum(["Male", "Female"]),
          weight: z.number().optional(),
          height: z.number().optional(),
          medicalHistory: z.string().optional(),
          diseases: z.string().optional(),
          currentMedications: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const all = await db.listPatients();
        const nextNum = all.length + 1;
        const patientId = `PAT-${String(nextNum).padStart(3, "0")}`;
        await db.createPatient({ ...input, patientId, avatarSeed: nextNum });
        return { patientId };
      }),
    update: publicProcedure
      .input(
        z.object({
          patientId: z.string().min(1),
          name: z.string().min(1).max(128).optional(),
          age: z.number().int().min(0).max(130).optional(),
          sex: z.enum(["Male", "Female"]).optional(),
          weight: z.number().optional(),
          height: z.number().optional(),
          medicalHistory: z.string().optional(),
          diseases: z.string().optional(),
          currentMedications: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { patientId, ...rest } = input;
        await db.updatePatient(patientId, rest);
        return { success: true } as const;
      }),
    delete: publicProcedure.input(z.object({ patientId: z.string().min(1) })).mutation(async ({ input }) => {
      await db.deletePatient(input.patientId);
      return { success: true } as const;
    }),
  }),

  // ---------- Live vitals + digital twin ----------
  twin: router({
    /** Live synchronized state for all patients (called frequently by the dashboard). */
    all: publicProcedure.query(() => getAllSnapshots()),
    byId: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => getSnapshot(input.patientId)),
    /** Historical vital trend (for charts). */
    history: publicProcedure
      .input(z.object({ patientId: z.string().min(1), limit: z.number().int().min(10).max(300).default(120) }))
      .query(async ({ input }) => {
        const records = await db.getRecentVitals(input.patientId, input.limit);
        return records.reverse(); // oldest first for charts
      }),
    /** Current synchronized twin state from DB. */
    state: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getTwinState(input.patientId)),
    organs: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getOrganHealth(input.patientId)),
    damage: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getOrganDamage(input.patientId)),
    damageHistory: publicProcedure.input(z.object({ patientId: z.string().min(1), limit: z.number().int().min(10).max(500).default(100) })).query(({ input }) => db.getDamageHistory(input.patientId, input.limit)),
    /** 4-Layer Partitioned Digital Twin State (Observed, Estimated, Predicted, Simulated). */
    unified: publicProcedure
      .input(z.object({ patientId: z.string().min(1) }))
      .query(async ({ input }) => {
        let twin = getTwin(input.patientId);
        if (!twin) {
          twin = await tickPatientState(input.patientId);
        }
        return twin;
      }),
    /** Time-stepped Cardiovascular Dynamical Simulation & Comparison */
    compareScenarios: publicProcedure
      .input(
        z.object({
          patientId: z.string().min(1),
          drugName: z.string().default("Metoprolol"),
          dose: z.number().default(50),
          horizonMinutes: z.number().default(120),
        })
      )
      .mutation(async ({ input }) => {
        return executeHypotheticalSimulation(input.patientId, input.drugName, input.dose, input.horizonMinutes);
      }),
    /** Trigger asynchronous ML inference across all 3 trained pipelines */
    refreshML: publicProcedure
      .input(z.object({ patientId: z.string().min(1) }))
      .mutation(async ({ input }) => {
        return refreshMLPredictions(input.patientId);
      }),
    /** Mode-aware telemetry snapshot for the active patient (Mode A: Original, Mode B: Playback, Mode C: Simulated). */
    telemetry: publicProcedure
      .input(z.object({ patientId: z.string().min(1) }))
      .query(({ input }) => telemetryEngine.getSnapshot(input.patientId)),
    getModeState: publicProcedure
      .input(z.object({ patientId: z.string().min(1) }))
      .query(({ input }) => telemetryEngine.getSnapshot(input.patientId)),
    setMode: publicProcedure
      .input(z.object({ patientId: z.string().min(1), mode: z.enum(["original", "playback", "simulated"]) }))
      .mutation(async ({ input }) => {
        telemetryEngine.setActiveMode(input.patientId, input.mode);
        const p = await db.getPatient(input.patientId);
        if (p) {
          await syncOnePatient(input.patientId, p.age, p.diseases ?? "");
        }
        return telemetryEngine.getSnapshot(input.patientId);
      }),
    controlPlayback: publicProcedure
      .input(
        z.object({
          patientId: z.string().min(1),
          action: z.enum(["play", "pause", "resume", "restart", "step"]),
          speed: z.union([z.literal(1), z.literal(2), z.literal(5), z.literal(10)]).optional(),
        })
      )
      .mutation(async ({ input }) => {
        if (input.action === "play" || input.action === "resume") {
          telemetryEngine.setPlaybackPlaying(input.patientId, true);
        } else if (input.action === "pause") {
          telemetryEngine.setPlaybackPlaying(input.patientId, false);
        } else if (input.action === "restart") {
          telemetryEngine.restartPlayback(input.patientId);
        } else if (input.action === "step") {
          telemetryEngine.stepPlayback(input.patientId);
        }
        if (input.speed) {
          telemetryEngine.setPlaybackSpeed(input.patientId, input.speed);
        }
        const p = await db.getPatient(input.patientId);
        if (p) {
          await syncOnePatient(input.patientId, p.age, p.diseases ?? "");
        }
        return telemetryEngine.getPlaybackState(input.patientId);
      }),
    controlSimulation: publicProcedure
      .input(
        z.object({
          patientId: z.string().min(1),
          action: z.enum(["start", "pause", "resume", "reset"]),
        })
      )
      .mutation(async ({ input }) => {
        if (input.action === "start" || input.action === "resume") {
          telemetryEngine.setSimulationRunning(input.patientId, true);
        } else if (input.action === "pause") {
          telemetryEngine.setSimulationRunning(input.patientId, false);
        } else if (input.action === "reset") {
          telemetryEngine.resetSimulation(input.patientId);
        }
        const p = await db.getPatient(input.patientId);
        if (p) {
          await syncOnePatient(input.patientId, p.age, p.diseases ?? "");
        }
        return telemetryEngine.getSimulationState(input.patientId);
      }),
  }),

  ml: router({
    status: publicProcedure.query(() => getMLModel()),
    latest: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getLatestMLPrediction(input.patientId)),
    registry: publicProcedure.query(async () => {
      const regPath = path.resolve(process.cwd(), "models", "registry.json");
      if (fs.existsSync(regPath)) {
        return JSON.parse(fs.readFileSync(regPath, "utf-8"));
      }
      return null;
    }),
    infer: publicProcedure
      .input(
        z.object({
          task: z.enum(["P001_Cardiovascular", "P002_RespiratorySeverity", "P003_DiabetesReadmission"]),
          features: z.record(z.string(), z.union([z.string(), z.number()])),
        })
      )
      .mutation(async ({ input }) => {
        return runMLInference(input.task, input.features);
      }),
  }),

  // ---------- AI Clinician Agent Tools ----------
  agent: router({
    tools: publicProcedure.query(() => AGENT_TOOLS_DEFINITIONS),
    execute: publicProcedure
      .input(z.object({ tool: z.string(), args: z.record(z.string(), z.any()).default({}) }))
      .mutation(async ({ input }) => executeAgentTool(input.tool, input.args)),
  }),

  // ---------- AI risk ----------
  risk: router({
    latest: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(async ({ input }) => {
      const pred = await db.getLatestPrediction(input.patientId);
      if (!pred) return null;
      return { ...pred, factors: safeParse(pred.factors) };
    }),
  }),

  // ---------- Drug simulation ----------
  drugs: router({
    catalog: publicProcedure
      .input(z.object({ patientId: z.string().optional() }).optional())
      .query(({ input }) => {
        const drugs = input?.patientId ? getDrugsForPatient(input.patientId) : drugCatalog;
        return drugs.map(d => ({
          name: d.name,
          category: d.category,
          patientCategory: d.patientCategory,
          unit: d.unit,
          minDose: d.minDose,
          maxDose: d.maxDose,
          standardDose: d.standardDose,
          description: d.description,
          modelStatus: d.modelStatus,
          unvalidatedReason: d.unvalidatedReason,
        }));
      }),
    run: publicProcedure
      .input(z.object({ patientId: z.string().min(1), drugName: z.string().min(1).max(128), dose: z.number().positive() }))
      .mutation(async ({ input }) => {
        const validation = validateDrugDose(input.drugName, input.dose);
        if (!validation.valid) {
          throw new Error(validation.error || "Invalid dosage specification");
        }
        const snapshot = getSnapshot(input.patientId);
        const patient = await db.getPatient(input.patientId);
        if (!snapshot || !patient) {
          throw new Error("Patient twin state not available");
        }
        const result = simulateDrug(input.patientId, input.drugName, input.dose, snapshot.vitals, {
          age: patient.age,
          sex: patient.sex,
          weight: patient.weight,
          diseases: patient.diseases,
          currentMedications: patient.currentMedications,
        });
        const insertRow = await db.insertSimulation({
          patientId: input.patientId,
          drugName: input.drugName,
          dose: input.dose,
          doseUnit: result.drug.unit,
          beforeState: result.beforeState as never,
          afterState: result.afterState as never,
          state30m: result.state30m as never,
          state60m: result.state60m as never,
          organRisks: result.organRisks as never,
          organRisksBefore: result.organRisksBefore as never,
          alerts: result.alerts as never,
          classification: result.classification,
          riskLevel: result.riskLevel,
        });
        const simulationId = (insertRow as { insertId?: number })?.insertId ?? 0;
        // Persist simulation-derived alerts
        for (const a of result.alerts) {
          await db.insertAlert({
            patientId: input.patientId,
            severity: a.severity,
            title: a.title,
            detail: a.detail,
            recommendation: a.recommendation,
            source: "simulation",
          });
        }
        return {
          drug: { name: result.drug.name, category: result.drug.category, unit: result.drug.unit, description: result.drug.description },
          dose: result.dose,
          simulationId: simulationId || null,
          beforeState: result.beforeState,
          afterState: result.afterState,
          state30m: result.state30m,
          state60m: result.state60m,
          organRisks: result.organRisks,
          organRisksBefore: result.organRisksBefore,
          classification: result.classification,
          riskLevel: result.riskLevel,
          alerts: result.alerts,
        };
      }),
    /** Apply the last simulation to the live patient: live vitals will follow the predicted post-drug state. */
    runApply: publicProcedure.input(z.object({ patientId: z.string().min(1), simulationId: z.number().int().positive() })).mutation(async ({ input }) => {
      const [rows, patient] = await Promise.all([db.getSimulations(input.patientId, 50), db.getPatient(input.patientId)]);
      const sim = rows.find(s => s.id === input.simulationId);
      if (!sim || !patient) {
        throw new Error("Simulation not found for this patient");
      }
      const before = sim.beforeState as never;
      const after = sim.afterState as never;
      const state30m = (sim.state30m ?? after) as never;
      const state60m = (sim.state60m ?? state30m) as never;
      const organRisks = (sim.organRisks ?? {}) as never;
      const organRisksBefore = (sim.organRisksBefore ?? {}) as never;
      const targetDrug = findDrug(sim.drugName) ?? {
        name: sim.drugName,
        category: "Unknown",
        patientCategory: "ALL" as const,
        unit: (sim.doseUnit as any) || "mg",
        minDose: 0,
        maxDose: 0,
        standardDose: 0,
        description: "Not in catalog",
        modelStatus: "unvalidated" as const,
        effects: {},
      };
      applyEffect(input.patientId, {
        drug: targetDrug,
        dose: sim.dose,
        beforeState: before,
        afterState: after,
        state30m,
        state60m,
        organRisks,
        organRisksBefore,
        classification: sim.classification,
        riskLevel: sim.riskLevel,
        alerts: [],
      }, sim.doseUnit);
      // Refresh the in-memory snapshot immediately so Live Vitals reflects the applied effect now,
      // rather than waiting for the next three-second heartbeat.
      await syncOnePatient(input.patientId, patient.age, patient.diseases ?? "");
      await db.markSimulationApplied(sim.id, "yes");
      // Persist a decision-support alert documenting the applied intervention
      await db.insertAlert({
        patientId: input.patientId,
        severity: "info",
        title: `Intervention applied — ${sim.drugName} ${sim.dose}${sim.doseUnit}`,
        detail: `The simulated ${sim.drugName.toLowerCase()} regimen was applied to the digital twin. Live vitals will follow the predicted response and wash out as the drug is metabolized.`,
        recommendation: "Continue monitoring the live vitals dashboard; confirm the response against the predicted before/after values.",
        source: "simulation",
      });
      return { applied: true } as const;
    }),
    history: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getSimulations(input.patientId)),
    /** Whether an applied drug effect is currently active on the patient's live vitals. */
    activeEffect: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => {
      const e = getActiveEffect(input.patientId);
      if (!e) return null;
      return {
        drugName: e.drugName,
        dose: e.dose,
        doseUnit: e.doseUnit,
        appliedAt: e.appliedAt,
        classification: e.classification,
        riskLevel: e.riskLevel,
        target: e.target,
        state30m: e.state30m,
        state60m: e.state60m,
        organRisks: e.organRisks,
        organRisksBefore: e.organRisksBefore,
      };
    }),
    hasActiveEffect: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => ({ active: hasActiveDrugEffect(input.patientId) })),
  }),

  // ---------- Clinical alerts ----------
  alerts: router({
    list: publicProcedure.input(z.object({ patientId: z.string().min(1) })).query(({ input }) => db.getAlerts(input.patientId)),
    resolve: publicProcedure.input(z.object({ alertId: z.number().int() })).mutation(async ({ input }) => {
      await db.resolveAlert(input.alertId);
      return { success: true } as const;
    }),
    refresh: publicProcedure.input(z.object({ patientId: z.string().min(1) })).mutation(async ({ input }) => {
      await db.purgeStaleAlerts(input.patientId);
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;

function safeParse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [raw];
  }
}
