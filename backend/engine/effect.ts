/**
 * Applied-drug effect model — connects drug simulation to the live twin.
 *
 * When a clinician "applies" a simulation to a patient, the twin's live vitals
 * are blended toward the predicted afterState, then washed out back to the
 * physiological baseline:
 *   onset      0 → effectDuration × 0.05  (vitals approach predicted state) — fast onset so clinicians see the response within ~15s
 *   plateau    effectDuration × 0.05 → ×0.70  (effect held at near-full strength)
 *   washout    remainder                (effect decays back toward the simulated
 *                                        sensor stream — i.e. the drug is metabolized)
 *
 * If no effect is active, the twin shows pure sensor values.
 */
import type { Vitals } from "./vitals";
import type { SimulationResult } from "./drugs";

export const EFFECT_DURATION_MS = 5 * 60 * 1000; // 5 minutes total from apply

export type AppliedEffect = {
  drugName: string;
  dose: number;
  doseUnit: string;
  baseline: Vitals;
  target: Vitals;
  state30m: Vitals;
  state60m: Vitals;
  organRisks: Record<string, number>;
  organRisksBefore: Record<string, number>;
  appliedAt: number;
  classification: "appropriate" | "adverse" | "unknown";
  riskLevel: "Low" | "Medium" | "High";
};

const effects: Map<string, AppliedEffect> = new Map();

function normalizeId(id: string): string {
  if (!id) return "P001";
  const clean = id.toUpperCase().trim();
  if (clean === "PAT-001" || clean === "P001" || clean === "1") return "P001";
  if (clean === "PAT-002" || clean === "P002" || clean === "2") return "P002";
  if (clean === "PAT-003" || clean === "P003" || clean === "3") return "P003";
  return clean;
}

export function applyEffect(patientId: string, result: SimulationResult, unit: string) {
  const norm = normalizeId(patientId);
  const data: AppliedEffect = {
    drugName: result.drug.name,
    dose: result.dose,
    doseUnit: unit,
    baseline: result.beforeState,
    target: result.afterState,
    state30m: result.state30m,
    state60m: result.state60m,
    organRisks: result.organRisks,
    organRisksBefore: result.organRisksBefore,
    appliedAt: Date.now(),
    classification: result.classification,
    riskLevel: result.riskLevel,
  };
  effects.set(norm, data);
  effects.set(patientId, data);
  if (norm === "P001") effects.set("PAT-001", data);
  if (norm === "P002") effects.set("PAT-002", data);
  if (norm === "P003") effects.set("PAT-003", data);
}

export function clearEffect(patientId: string) {
  const norm = normalizeId(patientId);
  effects.delete(norm);
  effects.delete(patientId);
  if (norm === "P001") effects.delete("PAT-001");
  if (norm === "P002") effects.delete("PAT-002");
  if (norm === "P003") effects.delete("PAT-003");
}

export function getActiveEffect(patientId: string): AppliedEffect | undefined {
  const norm = normalizeId(patientId);
  const e = effects.get(norm) || effects.get(patientId);
  if (!e) return undefined;
  if (Date.now() - e.appliedAt > EFFECT_DURATION_MS) {
    effects.delete(norm);
    effects.delete(patientId);
    return undefined;
  }
  return e;
}

/** Blend the sensor vitals toward the predicted post-drug state based on elapsed time. */
export function blendVitals(patientId: string, sensor: Vitals): Vitals {
  const e = getActiveEffect(patientId);
  if (!e) return sensor;
  const t = Date.now() - e.appliedAt;
  const onsetEnd = EFFECT_DURATION_MS * 0.05; // ~15s onset
  const holdEnd = EFFECT_DURATION_MS * 0.7;
  let f: number;
  if (t < onsetEnd) {
    // Immediate noticeable response starting at 18% progression, reaching 1.0 at onsetEnd
    f = Math.min(1, Math.max(0.18, t / onsetEnd));
  } else if (t < holdEnd) {
    f = 1; // full modeled effect
  } else {
    const decay = 1 - (t - holdEnd) / (EFFECT_DURATION_MS - holdEnd);
    f = Math.max(0, decay);
  }
  const keys = ["heartRate", "systolic", "diastolic", "spo2", "temperature", "respRate", "glucose"] as (keyof Vitals)[];
  const out: Record<string, number> = {};
  for (const k of keys) {
    const baseVal = e.baseline[k] ?? sensor[k] ?? 0;
    const targetVal = e.target[k] ?? baseVal;
    const delta = (targetVal - baseVal) * f;
    const blended = (sensor[k] ?? baseVal) + delta;
    out[k] = blended;
  }
  return out as Vitals;
}
