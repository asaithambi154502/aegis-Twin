/**
 * Synchronization engine — the Digital Twin core.
 *
 * On each tick, for every active patient:
 *   1. Simulated IoT sensor produces a new vital reading (vital simulator)
 *   2. Reading is validated against physiological bounds (data validation)
 *   3. Current twin state is updated (digital twin state)
 *   4. Organ health model recomputes per-organ scores
 *   5. AI risk prediction is recomputed
 *   6. Alerts are generated from abnormal vitals, risk, and organ stress
 *   7. Historical record is persisted (vital_records)
 */
import { defaultBaselines, simulateVitals, vitalStatus, type Vitals } from "./vitals";
import { computeOrganScores, predictRisk, organColor, type OrganScores } from "./risk";
import { blendVitals, getActiveEffect } from "./effect";
import { stepDamage, type OrganDamage } from "./damage";
import { mlPredict, trainAsync } from "./ml";
import { telemetryEngine, canonicalPatientId, type PatientVitalsSnapshot } from "./dataModes";
import * as db from "../backend/db";

export type TwinSnapshot = {
  patientId: string;
  vitals: Vitals;
  organs: OrganScores;
  damage: OrganDamage;
  risk: ReturnType<typeof mlPredict>;
  status: "stable" | "warning" | "critical";
  lastSyncAt: Date;
  telemetry?: PatientVitalsSnapshot;
};

// In-memory latest snapshots per patient (single source of truth for live reads).
const snapshots: Map<string, TwinSnapshot> = new Map();
let initialized = false;

export async function ensureInitialized() {
  if (initialized) return;
  initialized = true;
  trainAsync();
  const allPatients = await db.listPatients();
  for (const p of allPatients) {
    await syncOnePatient(p.patientId, p.age, p.diseases ?? "");
  }
}

let tickCounter = 0;

export async function syncOnePatient(patientId: string, age: number, diseases: string): Promise<TwinSnapshot | undefined> {
  const cid = canonicalPatientId(patientId);
  // Advance continuous telemetry step (for simulated drift and playback)
  telemetryEngine.stepPatientTelemetry(cid);
  const telemetry = telemetryEngine.getSnapshot(cid);
  const baseline = defaultBaselines[cid] ?? defaultBaselines["PAT-001"] ?? { heartRate: 75, systolic: 120, diastolic: 80, spo2: 98, temperature: 36.8, respRate: 16, glucose: 100 };

  const rawSensor: Vitals = {
    heartRate: telemetry.rawVitals.heartRate ?? baseline.heartRate,
    systolic: telemetry.rawVitals.systolic ?? baseline.systolic,
    diastolic: telemetry.rawVitals.diastolic ?? baseline.diastolic,
    spo2: telemetry.rawVitals.spo2 ?? baseline.spo2,
    temperature: telemetry.rawVitals.temperature ?? baseline.temperature,
    respRate: telemetry.rawVitals.respRate ?? baseline.respRate,
    glucose: telemetry.rawVitals.glucose ?? baseline.glucose,
  };
  const sensor = validate(rawSensor);

  // Applied drug effect — blend live vitals toward the simulated post-drug state.
  const vitals = blendVitals(patientId, sensor);

  const organs = computeOrganScores(vitals, age);
  const risk = mlPredict(vitals, age, diseases);

  // Step structural damage
  const prevDamage = (await db.getOrganDamage(patientId)) || { heart: 0, lungs: 0, brain: 0, liver: 0, kidneys: 0, vessels: 0 };
  const damage = stepDamage(prevDamage as OrganDamage, organs);

  const organColors = (Object.keys(organs) as (keyof OrganScores)[]).map(k => organColor(organs[k]));
  const criticalOrgans = organColors.filter(c => c === "red" || c === "orange").length;
  const status: TwinSnapshot["status"] =
    telemetry.overallStatus === "critical" || criticalOrgans >= 2 || risk.riskLevel === "High"
      ? "critical"
      : telemetry.overallStatus === "warning" || criticalOrgans >= 1 || risk.riskLevel === "Medium"
        ? "warning"
        : "stable";

  // Persist: twin state, organ health, vital record, prediction, damage
  tickCounter++;
  const tasks: Promise<any>[] = [
    db.syncTwinState(patientId, { ...vitals, status }),
    db.syncOrganHealth(patientId, organs),
    db.syncOrganDamage(patientId, damage),
    db.insertVitalRecord({ patientId, ...vitals, recordedAt: new Date() }).catch((e: any) => console.error(`[TwinSync] Vital record insert failed for ${patientId}:`, e)),
    db.insertPrediction({
      patientId,
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
      factors: JSON.stringify((risk as any).factors || []),
      summary: risk.summary,
    }).catch((e: any) => console.error(`[TwinSync] Prediction insert failed for ${patientId}:`, e)),
    db.insertMLPrediction({
      patientId,
      score: risk.riskScore,
      features: JSON.stringify(vitals),
      modelReady: risk.ready ? "yes" : "no",
    }).catch((e: any) => console.error(`[TwinSync] ML prediction insert failed for ${patientId}:`, e)),
  ];

  // Persist damage history every 20 ticks (~1 min)
  if (tickCounter % 20 === 0) {
    tasks.push(
      db.insertDamageHistory({
        patientId,
        ...damage,
        recordedAt: new Date()
      }).catch((e: any) => console.error(`[TwinSync] Damage history insert failed for ${patientId}:`, e))
    );
  }

  // Wait for all non-critical persistence tasks to finish or fail
  await Promise.allSettled(tasks);

  // Generate alerts from abnormal vitals
  for (const key of Object.keys(vitals) as (keyof Vitals)[]) {
    const s = vitalStatus(key, vitals[key]);
    if (s === "critical" || s === "warning") {
      const label = vitalStatusLabel(key, vitals[key], s);
      await db.insertAlert({
        patientId,
        severity: s,
        title: label.title,
        detail: label.detail,
        recommendation: label.recommendation,
        source: "vitals",
      });
    }
  }

  // Generate alerts from the AI risk prediction (only when risk is Medium/High)
  if (risk.riskLevel === "High") {
    await db.insertAlert({
      patientId,
      severity: "critical",
      title: `AI risk engine flags HIGH risk — score ${risk.riskScore}/100`,
      detail: `AI prediction: ${risk.summary}`,
      recommendation: "Urgent clinical review recommended. Weigh the contributing factors before acting.",
      source: "ai_risk",
    });
  } else if (risk.riskLevel === "Medium") {
    await db.insertAlert({
      patientId,
      severity: "warning",
      title: `AI risk engine flags MEDIUM risk — score ${risk.riskScore}/100`,
      detail: `AI prediction: ${risk.summary}`,
      recommendation: "Close monitoring advised. Re-check the vital trend before acting.",
      source: "ai_risk",
    });
  }

  // Generate alerts from organ stress
  const organColorsList = (Object.keys(organs) as (keyof OrganScores)[]).map(k => ({
    key: k,
    color: organColor(organs[k]),
    score: Math.round(organs[k]),
  }));
  for (const { key, color, score } of organColorsList) {
    if (color === "red") {
      await db.insertAlert({
        patientId,
        severity: "critical",
        title: `Organ stress — ${organNameFor(key)} score critical at ${score}/100`,
        detail: `Multiple physiological indicators point to stress in the ${organNameFor(key).toLowerCase()}.`,
        recommendation: "Urgent clinical review recommended. Verify sensor reading and assess the patient immediately.",
        source: "organ",
      });
    } else if (color === "orange") {
      await db.insertAlert({
        patientId,
        severity: "warning",
        title: `Organ stress — ${organNameFor(key)} score reduced at ${score}/100`,
        detail: `Multiple physiological indicators point to stress in the ${organNameFor(key).toLowerCase()}.`,
        recommendation: "Close monitoring advised. Re-check the vital trend before acting.",
        source: "organ",
      });
    }
  }

  const snapshot: TwinSnapshot = { patientId, vitals, organs, damage, risk, status, lastSyncAt: new Date(), telemetry };
  snapshots.set(patientId, snapshot);
  snapshots.set(cid, snapshot);
  if (cid === "P001") snapshots.set("PAT-001", snapshot);
  if (cid === "P002") snapshots.set("PAT-002", snapshot);
  if (cid === "P003") snapshots.set("PAT-003", snapshot);
  return snapshot;
}

/** Whether an applied drug effect is currently active on this patient. */
export function hasActiveDrugEffect(patientId: string) {
  return !!getActiveEffect(patientId);
}

function validate(v: Vitals): Vitals {
  // Data validation gate — clamp sensor garbage to plausible physiology
  return {
    heartRate: clampTo(v.heartRate, 30, 240),
    systolic: clampTo(v.systolic, 60, 280),
    diastolic: clampTo(v.diastolic, 30, 180),
    spo2: clampTo(v.spo2, 60, 100),
    temperature: clampTo(v.temperature, 32, 42),
    respRate: clampTo(v.respRate, 5, 50),
    glucose: clampTo(v.glucose, 20, 500),
  };
}

function clampTo(value: number, min: number, max: number) {
  return value < min || value > max ? (value + min + max) / 3 : value;
}

function vitalStatusLabel(key: keyof Vitals, value: number, s: "warning" | "critical") {
  const labels: Record<keyof Vitals, { warn: (v: number) => string; crit: (v: number) => string }> = {
    heartRate: {
      warn: v => `Heart rate ${v} bpm outside the 60–100 normal range`,
      crit: v => `Heart rate ${v} bpm is critically abnormal`,
    },
    systolic: {
      warn: v => `Systolic blood pressure ${v} mmHg outside the 90–130 range`,
      crit: v => `Systolic blood pressure ${v} mmHg is critically abnormal`,
    },
    diastolic: {
      warn: v => `Diastolic blood pressure ${v} mmHg outside the 60–85 range`,
      crit: v => `Diastolic blood pressure ${v} mmHg is critically abnormal`,
    },
    spo2: {
      warn: v => `SpO₂ ${v}% below the 95% threshold`,
      crit: v => `SpO₂ ${v}% indicates severe hypoxemia`,
    },
    temperature: {
      warn: v => `Temperature ${v}°C indicates fever or hypothermia`,
      crit: v => `Temperature ${v}°C is critically abnormal`,
    },
    respRate: {
      warn: v => `Respiratory rate ${v}/min outside the 12–20 range`,
      crit: v => `Respiratory rate ${v}/min is critically abnormal`,
    },
    glucose: {
      warn: v => `Glucose ${v} mg/dL outside the 70–140 target range`,
      crit: v => `Glucose ${v} mg/dL is critically abnormal`,
    },
  };
  const l = labels[key];
  const title = s === "critical" ? l.crit(value) : l.warn(value);
  return {
    title,
    detail: `${title}. Detected during continuous synchronization of the digital twin.`,
    recommendation: s === "critical"
      ? "Urgent clinical review recommended. Verify sensor reading and assess the patient immediately."
      : "Close monitoring advised. Re-check the vital trend before acting.",
  };
}

export function getSnapshot(patientId: string): TwinSnapshot | undefined {
  const cid = canonicalPatientId(patientId);
  let snap = snapshots.get(patientId) || snapshots.get(cid);
  if (!snap) {
    const telemetry = telemetryEngine.getSnapshot(cid);
    const baseline = defaultBaselines[cid] ?? defaultBaselines["PAT-001"] ?? { heartRate: 75, systolic: 120, diastolic: 80, spo2: 98, temperature: 36.8, respRate: 16, glucose: 100 };
    const vitals: Vitals = {
      heartRate: telemetry.rawVitals.heartRate ?? baseline.heartRate,
      systolic: telemetry.rawVitals.systolic ?? baseline.systolic,
      diastolic: telemetry.rawVitals.diastolic ?? baseline.diastolic,
      spo2: telemetry.rawVitals.spo2 ?? baseline.spo2,
      temperature: telemetry.rawVitals.temperature ?? baseline.temperature,
      respRate: telemetry.rawVitals.respRate ?? baseline.respRate,
      glucose: telemetry.rawVitals.glucose ?? baseline.glucose,
    };
    const organs = computeOrganScores(vitals, 60);
    const risk = mlPredict(vitals, 60, "Observation");
    const damage = { heart: 5, lungs: 5, brain: 5, liver: 5, kidneys: 5, vessels: 5 };
    snap = {
      patientId,
      vitals,
      organs,
      damage,
      risk,
      status: telemetry.overallStatus,
      lastSyncAt: new Date(),
      telemetry,
    };
    snapshots.set(patientId, snap);
    snapshots.set(cid, snap);
  } else {
    snap.telemetry = telemetryEngine.getSnapshot(cid);
  }
  return snap;
}

export function getAllSnapshots(): TwinSnapshot[] {
  return Array.from(snapshots.values());
}

const organNameMap: Record<keyof OrganScores, string> = {
  heart: "Heart",
  lungs: "Lungs",
  brain: "Brain",
  liver: "Liver",
  kidneys: "Kidneys",
  vessels: "Blood Vessels",
};

function organNameFor(key: keyof OrganScores): string {
  return organNameMap[key] ?? String(key);
}
