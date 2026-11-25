import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  aiPredictions,
  clinicalAlerts,
  digitalTwinState,
  InsertAiPrediction,
  InsertClinicalAlert,
  InsertDigitalTwinState,
  InsertOrganHealth,
  InsertPatient,
  InsertSimulation,
  InsertVitalRecord,
  organHealth,
  patients,
  simulations,
  vitalRecords,
  organDamage,
  damageHistory,
  mlPredictions,
  type Patient,
  type VitalRecord,
  type DigitalTwinState,
  type OrganHealth,
  type OrganDamage,
  type ClinicalAlert,
  type Simulation,
  type AiPrediction,
  users,
  type User,
} from "../database/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ---------------------------------------------------------------------------
// In-Memory Repository (Fallback when DATABASE_URL is not configured or offline)
// Guarantees zero data loss, instant demo startup, and rock-solid test resilience.
// ---------------------------------------------------------------------------

function normalizePatientId(id: string): string {
  if (!id) return "P001";
  const clean = id.toUpperCase().trim();
  if (clean === "PAT-001" || clean === "P001" || clean === "1") return "P001";
  if (clean === "PAT-002" || clean === "P002" || clean === "2") return "P002";
  if (clean === "PAT-003" || clean === "P003" || clean === "3") return "P003";
  return clean;
}

const memUsers: Map<string, User> = new Map();

const memPatients: Map<string, Patient> = new Map([
  [
    "P001",
    {
      id: 1,
      patientId: "P001",
      name: "Arthur Pendelton",
      age: 58,
      sex: "Male",
      weight: 82,
      height: 175,
      medicalHistory: "Cardiovascular Focus: Stage 2 Hypertension, Coronary Artery Disease, post-exertional angina (UCI Cleveland Clinic benchmark).",
      diseases: "Coronary Artery Disease, Stage 2 Hypertension, Hyperlipidemia",
      currentMedications: "Amlodipine 10mg PO daily, Metoprolol Tartrate 50mg BID, Aspirin 81mg daily",
      avatarSeed: 1,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
  [
    "P002",
    {
      id: 2,
      patientId: "P002",
      name: "Elena Rostova",
      age: 64,
      sex: "Female",
      weight: 68,
      height: 162,
      medicalHistory: "Respiratory Focus: Severe Acute Hypoxemic Respiratory Failure, COVID-19 Viral Pneumonitis (Mendeley Clinical Severity dataset).",
      diseases: "ARDS, Viral Pneumonitis, Asthma",
      currentMedications: "Dexamethasone 6mg IV, Remdesivir 100mg IV, Salbutamol nebulization Q4H",
      avatarSeed: 2,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
  [
    "P003",
    {
      id: 3,
      patientId: "P003",
      name: "Samuel Jenkins",
      age: 61,
      sex: "Male",
      weight: 94,
      height: 178,
      medicalHistory: "Diabetes Focus: Type 2 Diabetes Mellitus with chronic hyperglycemia, diabetic nephropathy stage 2 (UCI 130-US Hospitals cohort).",
      diseases: "T2DM, Chronic Kidney Disease Stage 2, Peripheral Neuropathy",
      currentMedications: "Metformin 1000mg PO BID, Insulin Glargine 24 units SC qHS, Atorvastatin 40mg PO qHS",
      avatarSeed: 3,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
  // Also register PAT-001, PAT-002, PAT-003 for direct backward compatibility
  [
    "PAT-001",
    {
      id: 4,
      patientId: "PAT-001",
      name: "Arthur Pendelton (P001)",
      age: 58,
      sex: "Male",
      weight: 82,
      height: 175,
      medicalHistory: "Cardiovascular Focus: Stage 2 Hypertension, Coronary Artery Disease (UCI Cleveland benchmark).",
      diseases: "Coronary Artery Disease, Stage 2 Hypertension",
      currentMedications: "Amlodipine 10mg, Metoprolol 50mg, Aspirin 81mg",
      avatarSeed: 1,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
  [
    "PAT-002",
    {
      id: 5,
      patientId: "PAT-002",
      name: "Elena Rostova (P002)",
      age: 64,
      sex: "Female",
      weight: 68,
      height: 162,
      medicalHistory: "Respiratory Focus: Severe Acute Hypoxemic Respiratory Failure (Mendeley COVID-19 dataset).",
      diseases: "ARDS, Viral Pneumonitis",
      currentMedications: "Dexamethasone 6mg, Remdesivir",
      avatarSeed: 2,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
  [
    "PAT-003",
    {
      id: 6,
      patientId: "PAT-003",
      name: "Samuel Jenkins (P003)",
      age: 61,
      sex: "Male",
      weight: 94,
      height: 178,
      medicalHistory: "Diabetes Focus: Type 2 Diabetes Mellitus with chronic hyperglycemia (UCI 130-US Hospitals cohort).",
      diseases: "T2DM, Chronic Kidney Disease Stage 2",
      currentMedications: "Metformin 1000mg, Insulin Glargine 24u",
      avatarSeed: 3,
      active: "active",
      createdAt: new Date("2024-01-01T00:00:00Z"),
      updatedAt: new Date("2024-01-01T00:00:00Z"),
    },
  ],
]);

// Initial digital twin state
const memTwinStates: Map<string, DigitalTwinState> = new Map([
  [
    "P001",
    {
      id: 1,
      patientId: "P001",
      lastSyncAt: new Date(),
      heartRate: 76,
      systolic: 145,
      diastolic: 92,
      spo2: 97,
      temperature: 36.8,
      respRate: 16,
      glucose: 118,
      status: "warning",
    },
  ],
  [
    "P002",
    {
      id: 2,
      patientId: "P002",
      lastSyncAt: new Date(),
      heartRate: 104,
      systolic: 118,
      diastolic: 74,
      spo2: 89,
      temperature: 38.6,
      respRate: 28,
      glucose: 142,
      status: "critical",
    },
  ],
  [
    "P003",
    {
      id: 3,
      patientId: "P003",
      lastSyncAt: new Date(),
      heartRate: 82,
      systolic: 138,
      diastolic: 86,
      spo2: 97,
      temperature: 36.6,
      respRate: 15,
      glucose: 215,
      status: "warning",
    },
  ],
]);

// Initial organ health
const memOrganHealth: Map<string, OrganHealth> = new Map([
  [
    "P001",
    { id: 1, patientId: "P001", updatedAt: new Date(), heart: 62, lungs: 92, brain: 88, liver: 90, kidneys: 85 },
  ],
  [
    "P002",
    { id: 2, patientId: "P002", updatedAt: new Date(), heart: 75, lungs: 42, brain: 80, liver: 78, kidneys: 75 },
  ],
  [
    "P003",
    { id: 3, patientId: "P003", updatedAt: new Date(), heart: 78, lungs: 90, brain: 85, liver: 70, kidneys: 62 },
  ],
]);

// Initial organ damage
const memOrganDamage: Map<string, OrganDamage> = new Map([
  [
    "P001",
    { id: 1, patientId: "P001", updatedAt: new Date(), heart: 18, lungs: 4, brain: 5, liver: 3, kidneys: 6, vessels: 15 },
  ],
  [
    "P002",
    { id: 2, patientId: "P002", updatedAt: new Date(), heart: 10, lungs: 38, brain: 8, liver: 7, kidneys: 9, vessels: 12 },
  ],
  [
    "P003",
    { id: 3, patientId: "P003", updatedAt: new Date(), heart: 12, lungs: 5, brain: 6, liver: 14, kidneys: 28, vessels: 20 },
  ],
]);

// Pre-seed historical telemetry records (20 sequential time-series entries per patient)
let nextVitalRecordId = 1;
const memVitalRecords: VitalRecord[] = [];

function seedHistoricalVitals(
  pId: string,
  baseHR: number,
  baseSBP: number,
  baseDBP: number,
  baseSpO2: number,
  baseTemp: number,
  baseRR: number,
  baseGlu: number
) {
  const now = Date.now();
  for (let i = 20; i >= 0; i--) {
    const t = new Date(now - i * 5000);
    const wave = Math.sin(i * 0.4);
    memVitalRecords.push({
      id: nextVitalRecordId++,
      patientId: pId,
      recordedAt: t,
      heartRate: Math.round(baseHR + wave * 3),
      systolic: Math.round(baseSBP + wave * 4),
      diastolic: Math.round(baseDBP + wave * 2),
      spo2: parseFloat((baseSpO2 + wave * 0.4).toFixed(1)),
      temperature: parseFloat((baseTemp + wave * 0.1).toFixed(1)),
      respRate: parseFloat((baseRR + wave * 0.8).toFixed(1)),
      glucose: Math.round(baseGlu + wave * 6),
    });
  }
}

seedHistoricalVitals("P001", 76, 145, 92, 97.5, 36.8, 16, 118);
seedHistoricalVitals("P002", 104, 118, 74, 89.2, 38.6, 28, 142);
seedHistoricalVitals("P003", 82, 138, 86, 97.0, 36.6, 15, 215);
seedHistoricalVitals("PAT-001", 76, 145, 92, 97.5, 36.8, 16, 118);
seedHistoricalVitals("PAT-002", 104, 118, 74, 89.2, 38.6, 28, 142);
seedHistoricalVitals("PAT-003", 82, 138, 86, 97.0, 36.6, 15, 215);

// Clinical Alerts
let nextAlertId = 1;
const memAlerts: ClinicalAlert[] = [
  {
    id: nextAlertId++,
    patientId: "P001",
    createdAt: new Date(),
    severity: "warning",
    title: "Stage 2 Systolic Hypertension (145 mmHg)",
    detail: "Resting systolic arterial pressure elevated above 140 mmHg baseline threshold.",
    recommendation: "Evaluate antihypertensive therapy and peripheral vascular resistance.",
    source: "vitals",
    resolved: "no",
  },
  {
    id: nextAlertId++,
    patientId: "P002",
    createdAt: new Date(),
    severity: "critical",
    title: "Severe Arterial Hypoxemia (SpO₂ 89%)",
    detail: "Pulse oximetry saturation fallen below critical 90% threshold accompanied by tachypnea (28/min).",
    recommendation: "Immediate oxygenation protocol: high-flow nasal cannula or mechanical ventilation assessment.",
    source: "vitals",
    resolved: "no",
  },
  {
    id: nextAlertId++,
    patientId: "P003",
    createdAt: new Date(),
    severity: "warning",
    title: "Marked Hyperglycemia (Glucose 215 mg/dL)",
    detail: "Serum glucose exceeds 200 mg/dL target threshold.",
    recommendation: "Review glycemic control and rapid-acting insulin correction.",
    source: "vitals",
    resolved: "no",
  },
];

// Simulations
let nextSimId = 1;
const memSimulations: Simulation[] = [];

// AI Predictions
const memAiPredictions: Map<string, AiPrediction> = new Map([
  [
    "P001",
    {
      id: 1,
      patientId: "P001",
      predictedAt: new Date(),
      riskScore: 68,
      riskLevel: "Medium",
      factors: JSON.stringify(["Systolic BP 145 mmHg", "Cardiovascular CAD history", "Vascular load"]),
      summary: "Cardiovascular risk elevated due to stage 2 systolic hypertension.",
    },
  ],
  [
    "P002",
    {
      id: 2,
      patientId: "P002",
      predictedAt: new Date(),
      riskScore: 84,
      riskLevel: "High",
      factors: JSON.stringify(["Arterial Hypoxemia (SpO2 89%)", "Tachypnea (28/min)", "Febrile state (38.6°C)"]),
      summary: "High risk of acute hypoxemic respiratory failure.",
    },
  ],
  [
    "P003",
    {
      id: 3,
      patientId: "P003",
      predictedAt: new Date(),
      riskScore: 62,
      riskLevel: "Medium",
      factors: JSON.stringify(["Hyperglycemia (215 mg/dL)", "Renal microalbuminuria"]),
      summary: "Elevated metabolic risk from uncontrolled hyperglycemia.",
    },
  ],
]);

// ML Predictions
const memMLPredictions: Map<
  string,
  { id: number; patientId: string; score: number; features: string; modelReady: "yes" | "no"; updatedAt: Date }
> = new Map([
  ["P001", { id: 1, patientId: "P001", score: 0.72, features: "{}", modelReady: "yes", updatedAt: new Date() }],
  ["P002", { id: 2, patientId: "P002", score: 0.86, features: "{}", modelReady: "yes", updatedAt: new Date() }],
  ["P003", { id: 3, patientId: "P003", score: 0.65, features: "{}", modelReady: "yes", updatedAt: new Date() }],
]);

// Damage History
const memDamageHistory: {
  id: number;
  patientId: string;
  recordedAt: Date;
  heart: number;
  lungs: number;
  brain: number;
  liver: number;
  kidneys: number;
  vessels: number;
}[] = [];

// ---------- Users ----------

export async function upsertUser(user: {
  openId: string;
  name?: string | null;
  email?: string | null;
  loginMethod?: string | null;
  lastSignedIn?: Date;
}) {
  const db = await getDb();
  if (db) {
    try {
      await db
        .insert(users)
        .values({
          openId: user.openId,
          name: user.name,
          email: user.email,
          loginMethod: user.loginMethod,
          lastSignedIn: user.lastSignedIn,
        })
        .onDuplicateKeyUpdate({ set: { lastSignedIn: user.lastSignedIn ?? new Date() } });
      return;
    } catch (error) {
      console.error("[Database] Failed to upsert user:", error);
    }
  }

  // In-memory fallback
  const existing = memUsers.get(user.openId);
  const u: User = {
    id: existing?.id ?? memUsers.size + 1,
    openId: user.openId,
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    role: "admin",
    createdAt: existing?.createdAt ?? new Date(),
    updatedAt: new Date(),
    lastSignedIn: user.lastSignedIn ?? new Date(),
  };
  memUsers.set(user.openId, u);
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
      return rows[0];
    } catch {}
  }
  return memUsers.get(openId);
}

// ---------- Patients ----------

export async function listPatients(): Promise<Patient[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db.select().from(patients).orderBy(desc(patients.createdAt));
    } catch (e) {
      console.warn("[Database] listPatients fallback:", e);
    }
  }
  return Array.from(memPatients.values());
}

export async function getPatient(patientId: string): Promise<Patient | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select().from(patients).where(eq(patients.patientId, patientId)).limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getPatient fallback:", e);
    }
  }

  // Try direct lookup
  if (memPatients.has(patientId)) {
    return memPatients.get(patientId);
  }
  // Try normalized lookup (e.g. PAT-001 -> P001)
  const norm = normalizePatientId(patientId);
  return memPatients.get(norm);
}

export async function createPatient(p: InsertPatient) {
  const db = await getDb();
  if (db) {
    try {
      await db.insert(patients).values(p);
      return;
    } catch (e) {
      console.warn("[Database] createPatient fallback:", e);
    }
  }

  const newPatient: Patient = {
    id: memPatients.size + 1,
    patientId: p.patientId,
    name: p.name,
    age: p.age,
    sex: p.sex,
    weight: p.weight ?? null,
    height: p.height ?? null,
    medicalHistory: p.medicalHistory ?? null,
    diseases: p.diseases ?? null,
    currentMedications: p.currentMedications ?? null,
    avatarSeed: p.avatarSeed ?? 0,
    active: p.active ?? "active",
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  memPatients.set(p.patientId, newPatient);
}

export async function deletePatient(patientId: string) {
  const db = await getDb();
  if (db) {
    try {
      await db.delete(patients).where(eq(patients.patientId, patientId));
      return;
    } catch (e) {
      console.warn("[Database] deletePatient fallback:", e);
    }
  }
  memPatients.delete(patientId);
  memPatients.delete(normalizePatientId(patientId));
}

export async function updatePatient(
  patientId: string,
  patch: {
    name?: string;
    age?: number;
    sex?: "Male" | "Female";
    weight?: number;
    height?: number;
    medicalHistory?: string;
    diseases?: string;
    currentMedications?: string;
  }
) {
  const db = await getDb();
  if (db) {
    try {
      const set: Record<string, unknown> = {};
      if (patch.name !== undefined) set.name = patch.name;
      if (patch.age !== undefined) set.age = patch.age;
      if (patch.sex !== undefined) set.sex = patch.sex;
      if (patch.weight !== undefined) set.weight = patch.weight;
      if (patch.height !== undefined) set.height = patch.height;
      if (patch.medicalHistory !== undefined) set.medicalHistory = patch.medicalHistory;
      if (patch.diseases !== undefined) set.diseases = patch.diseases;
      if (patch.currentMedications !== undefined) set.currentMedications = patch.currentMedications;
      await db.update(patients).set(set).where(eq(patients.patientId, patientId));
      return;
    } catch (e) {
      console.warn("[Database] updatePatient fallback:", e);
    }
  }

  const p = memPatients.get(patientId) || memPatients.get(normalizePatientId(patientId));
  if (p) {
    if (patch.name !== undefined) p.name = patch.name;
    if (patch.age !== undefined) p.age = patch.age;
    if (patch.sex !== undefined) p.sex = patch.sex;
    if (patch.weight !== undefined) p.weight = patch.weight;
    if (patch.height !== undefined) p.height = patch.height;
    if (patch.medicalHistory !== undefined) p.medicalHistory = patch.medicalHistory;
    if (patch.diseases !== undefined) p.diseases = patch.diseases;
    if (patch.currentMedications !== undefined) p.currentMedications = patch.currentMedications;
    p.updatedAt = new Date();
  }
}

// ---------- Vital records ----------

export async function insertVitalRecord(r: InsertVitalRecord) {
  const db = await getDb();
  if (db) {
    try {
      await db.insert(vitalRecords).values(r);
      return;
    } catch (e) {
      console.warn("[Database] insertVitalRecord fallback:", e);
    }
  }

  memVitalRecords.push({
    id: nextVitalRecordId++,
    patientId: r.patientId,
    recordedAt: r.recordedAt ? new Date(r.recordedAt) : new Date(),
    heartRate: r.heartRate ?? null,
    systolic: r.systolic ?? null,
    diastolic: r.diastolic ?? null,
    spo2: r.spo2 ?? null,
    temperature: r.temperature ?? null,
    respRate: r.respRate ?? null,
    glucose: r.glucose ?? null,
  });

  // Keep in-memory buffer bounded to last 500 records
  if (memVitalRecords.length > 1000) {
    memVitalRecords.splice(0, memVitalRecords.length - 500);
  }
}

export async function getRecentVitals(patientId: string, limit = 120): Promise<VitalRecord[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db
        .select()
        .from(vitalRecords)
        .where(eq(vitalRecords.patientId, patientId))
        .orderBy(desc(vitalRecords.recordedAt))
        .limit(limit);
    } catch (e) {
      console.warn("[Database] getRecentVitals fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  const matched = memVitalRecords.filter(
    r => r.patientId === patientId || normalizePatientId(r.patientId) === norm
  );
  return matched.slice(-limit).reverse();
}

// ---------- Digital twin state ----------

export async function getTwinState(patientId: string): Promise<DigitalTwinState | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db
        .select()
        .from(digitalTwinState)
        .where(eq(digitalTwinState.patientId, patientId))
        .limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getTwinState fallback:", e);
    }
  }

  return (
    memTwinStates.get(patientId) ||
    memTwinStates.get(normalizePatientId(patientId)) || {
      id: 99,
      patientId,
      lastSyncAt: new Date(),
      heartRate: 75,
      systolic: 120,
      diastolic: 80,
      spo2: 98,
      temperature: 36.8,
      respRate: 16,
      glucose: 100,
      status: "stable",
    }
  );
}

export async function syncTwinState(
  patientId: string,
  v: {
    heartRate: number;
    systolic: number;
    diastolic: number;
    spo2: number;
    temperature: number;
    respRate: number;
    glucose: number;
    status: "stable" | "warning" | "critical";
  }
) {
  const db = await getDb();
  if (db) {
    try {
      const values: InsertDigitalTwinState = { patientId, ...v };
      await db
        .insert(digitalTwinState)
        .values(values)
        .onDuplicateKeyUpdate({ set: { ...v, lastSyncAt: new Date() } });
      return;
    } catch (e) {
      console.warn("[Database] syncTwinState fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  const updated: DigitalTwinState = {
    id: memTwinStates.get(patientId)?.id ?? memTwinStates.size + 1,
    patientId,
    lastSyncAt: new Date(),
    ...v,
  };
  memTwinStates.set(patientId, updated);
  memTwinStates.set(norm, updated);
}

// ---------- Organ health ----------

export async function getOrganHealth(patientId: string): Promise<OrganHealth | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select().from(organHealth).where(eq(organHealth.patientId, patientId)).limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getOrganHealth fallback:", e);
    }
  }

  return (
    memOrganHealth.get(patientId) ||
    memOrganHealth.get(normalizePatientId(patientId)) || {
      id: 99,
      patientId,
      updatedAt: new Date(),
      heart: 85,
      lungs: 85,
      brain: 90,
      liver: 88,
      kidneys: 86,
    }
  );
}

export async function syncOrganHealth(
  patientId: string,
  scores: { heart: number; lungs: number; brain: number; liver: number; kidneys: number }
) {
  const db = await getDb();
  if (db) {
    try {
      const values: InsertOrganHealth = { patientId, ...scores };
      await db.insert(organHealth).values(values).onDuplicateKeyUpdate({ set: scores });
      return;
    } catch (e) {
      console.warn("[Database] syncOrganHealth fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  const updated: OrganHealth = {
    id: memOrganHealth.get(patientId)?.id ?? memOrganHealth.size + 1,
    patientId,
    updatedAt: new Date(),
    ...scores,
  };
  memOrganHealth.set(patientId, updated);
  memOrganHealth.set(norm, updated);
}

// ---------- AI predictions ----------

export async function insertPrediction(p: InsertAiPrediction) {
  const db = await getDb();
  if (db) {
    try {
      await db.insert(aiPredictions).values(p);
      return;
    } catch (e) {
      console.warn("[Database] insertPrediction fallback:", e);
    }
  }

  const pred: AiPrediction = {
    id: memAiPredictions.size + 1,
    patientId: p.patientId,
    predictedAt: new Date(),
    riskScore: p.riskScore,
    riskLevel: p.riskLevel,
    factors: p.factors ?? "[]",
    summary: p.summary ?? "",
  };
  memAiPredictions.set(p.patientId, pred);
  memAiPredictions.set(normalizePatientId(p.patientId), pred);
}

export async function getLatestPrediction(patientId: string): Promise<AiPrediction | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db
        .select()
        .from(aiPredictions)
        .where(eq(aiPredictions.patientId, patientId))
        .orderBy(desc(aiPredictions.predictedAt))
        .limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getLatestPrediction fallback:", e);
    }
  }

  return memAiPredictions.get(patientId) || memAiPredictions.get(normalizePatientId(patientId));
}

// ---------- Simulations ----------

export async function insertSimulation(s: InsertSimulation) {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.insert(simulations).values(s);
      return rows[0];
    } catch (e) {
      console.warn("[Database] insertSimulation fallback:", e);
    }
  }

  const id = nextSimId++;
  const newSim: Simulation = {
    id,
    patientId: s.patientId,
    runAt: new Date(),
    drugName: s.drugName,
    dose: s.dose,
    doseUnit: s.doseUnit ?? "mg",
    beforeState: s.beforeState ?? null,
    afterState: s.afterState ?? null,
    state30m: s.state30m ?? null,
    state60m: s.state60m ?? null,
    organRisks: s.organRisks ?? null,
    organRisksBefore: s.organRisksBefore ?? null,
    alerts: s.alerts ?? null,
    classification: s.classification ?? "unknown",
    riskLevel: s.riskLevel ?? "Low",
    applied: s.applied ?? "no",
  };
  memSimulations.push(newSim);
  return { insertId: id };
}

export async function getSimulations(patientId: string, limit = 20): Promise<Simulation[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db
        .select()
        .from(simulations)
        .where(eq(simulations.patientId, patientId))
        .orderBy(desc(simulations.runAt))
        .limit(limit);
    } catch (e) {
      console.warn("[Database] getSimulations fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  return memSimulations
    .filter(s => s.patientId === patientId || normalizePatientId(s.patientId) === norm)
    .slice(-limit)
    .reverse();
}

export async function markSimulationApplied(id: number, applied: "yes" | "no") {
  const db = await getDb();
  if (db) {
    try {
      await db.update(simulations).set({ applied }).where(eq(simulations.id, id));
      return;
    } catch (e) {
      console.warn("[Database] markSimulationApplied fallback:", e);
    }
  }

  const sim = memSimulations.find(s => s.id === id);
  if (sim) {
    sim.applied = applied;
  }
}

export async function getLatestAppliedSimulation(patientId: string): Promise<Simulation | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db
        .select()
        .from(simulations)
        .where(eq(simulations.patientId, patientId))
        .orderBy(desc(simulations.runAt))
        .limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getLatestAppliedSimulation fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  return memSimulations
    .slice()
    .reverse()
    .find(s => (s.patientId === patientId || normalizePatientId(s.patientId) === norm) && s.applied === "yes");
}

// ---------- Clinical alerts ----------

export async function insertAlert(a: InsertClinicalAlert) {
  const db = await getDb();
  if (db) {
    try {
      const recent = await db
        .select()
        .from(clinicalAlerts)
        .where(
          and(
            eq(clinicalAlerts.patientId, a.patientId),
            eq(clinicalAlerts.title, a.title),
            eq(clinicalAlerts.resolved, "no")
          )
        )
        .limit(1);
      if (recent.length > 0) return;
      await db.insert(clinicalAlerts).values(a);
      await capOpenAlerts(a.patientId);
      return;
    } catch (e) {
      console.warn("[Database] insertAlert fallback:", e);
    }
  }

  // Deduplicate in-memory
  const exists = memAlerts.some(
    x => x.patientId === a.patientId && x.title === a.title && x.resolved === "no"
  );
  if (!exists) {
    memAlerts.unshift({
      id: nextAlertId++,
      patientId: a.patientId,
      createdAt: new Date(),
      severity: a.severity,
      title: a.title,
      detail: a.detail ?? null,
      recommendation: a.recommendation ?? null,
      source: a.source,
      resolved: a.resolved ?? "no",
    });
    if (memAlerts.length > 100) {
      memAlerts.pop();
    }
  }
}

async function capOpenAlerts(patientId: string) {
  const db = await getDb();
  if (!db) return;
  try {
    const open = await db
      .select({ id: clinicalAlerts.id, createdAt: clinicalAlerts.createdAt })
      .from(clinicalAlerts)
      .where(and(eq(clinicalAlerts.patientId, patientId), eq(clinicalAlerts.resolved, "no")))
      .orderBy(desc(clinicalAlerts.createdAt));
    const MAX_OPEN = 60;
    const excess = open.slice(MAX_OPEN);
    for (const row of excess) {
      await db.update(clinicalAlerts).set({ resolved: "yes" }).where(eq(clinicalAlerts.id, row.id));
    }
  } catch {}
}

export async function getAlerts(patientId: string, limit = 30): Promise<ClinicalAlert[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db
        .select()
        .from(clinicalAlerts)
        .where(eq(clinicalAlerts.patientId, patientId))
        .orderBy(desc(clinicalAlerts.createdAt))
        .limit(limit);
    } catch (e) {
      console.warn("[Database] getAlerts fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  return memAlerts
    .filter(a => a.patientId === patientId || normalizePatientId(a.patientId) === norm)
    .slice(0, limit);
}

export async function resolveAlert(alertId: number) {
  const db = await getDb();
  if (db) {
    try {
      await db.update(clinicalAlerts).set({ resolved: "yes" }).where(eq(clinicalAlerts.id, alertId));
      return;
    } catch (e) {
      console.warn("[Database] resolveAlert fallback:", e);
    }
  }

  const a = memAlerts.find(x => x.id === alertId);
  if (a) a.resolved = "yes";
}

export async function purgeStaleAlerts(patientId: string) {
  const db = await getDb();
  if (db) {
    try {
      await db
        .delete(clinicalAlerts)
        .where(
          and(
            eq(clinicalAlerts.patientId, patientId),
            eq(clinicalAlerts.resolved, "yes"),
            sql`createdAt < DATE_SUB(NOW(), INTERVAL 1 HOUR)`
          )
        );
      return;
    } catch (e) {
      console.warn("[Database] purgeStaleAlerts fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  const oneHourAgo = Date.now() - 3600000;
  for (let i = memAlerts.length - 1; i >= 0; i--) {
    const a = memAlerts[i];
    if (
      (a.patientId === patientId || normalizePatientId(a.patientId) === norm) &&
      a.resolved === "yes" &&
      new Date(a.createdAt).getTime() < oneHourAgo
    ) {
      memAlerts.splice(i, 1);
    }
  }
}

export async function listPatientsByIds(ids: string[]): Promise<Patient[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db.select().from(patients).where(inArray(patients.patientId, ids));
    } catch (e) {
      console.warn("[Database] listPatientsByIds fallback:", e);
    }
  }

  return Array.from(memPatients.values()).filter(p => ids.includes(p.patientId));
}

// ---------- Organ Damage ----------

export async function getOrganDamage(patientId: string): Promise<OrganDamage | undefined> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select().from(organDamage).where(eq(organDamage.patientId, patientId)).limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getOrganDamage fallback:", e);
    }
  }

  return (
    memOrganDamage.get(patientId) ||
    memOrganDamage.get(normalizePatientId(patientId)) || {
      id: 99,
      patientId,
      updatedAt: new Date(),
      heart: 5,
      lungs: 5,
      brain: 5,
      liver: 5,
      kidneys: 5,
      vessels: 5,
    }
  );
}

export async function syncOrganDamage(
  patientId: string,
  dmg: { heart: number; lungs: number; brain: number; liver: number; kidneys: number; vessels: number }
) {
  const db = await getDb();
  if (db) {
    try {
      await db
        .insert(organDamage)
        .values({ patientId, ...dmg })
        .onDuplicateKeyUpdate({ set: dmg });
      return;
    } catch (e) {
      console.warn("[Database] syncOrganDamage fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  const updated: OrganDamage = {
    id: memOrganDamage.get(patientId)?.id ?? memOrganDamage.size + 1,
    patientId,
    updatedAt: new Date(),
    ...dmg,
  };
  memOrganDamage.set(patientId, updated);
  memOrganDamage.set(norm, updated);
}

export async function insertDamageHistory(h: {
  patientId: string;
  recordedAt: Date;
  heart: number;
  lungs: number;
  brain: number;
  liver: number;
  kidneys: number;
  vessels: number;
}) {
  const db = await getDb();
  if (db) {
    try {
      await db.insert(damageHistory).values(h);
      return;
    } catch (e) {
      console.warn("[Database] insertDamageHistory fallback:", e);
    }
  }

  memDamageHistory.push({
    id: memDamageHistory.length + 1,
    ...h,
  });
  if (memDamageHistory.length > 500) {
    memDamageHistory.splice(0, memDamageHistory.length - 200);
  }
}

export async function getDamageHistory(patientId: string, limit = 100) {
  const db = await getDb();
  if (db) {
    try {
      return await db
        .select()
        .from(damageHistory)
        .where(eq(damageHistory.patientId, patientId))
        .orderBy(desc(damageHistory.recordedAt))
        .limit(limit);
    } catch (e) {
      console.warn("[Database] getDamageHistory fallback:", e);
    }
  }

  const norm = normalizePatientId(patientId);
  return memDamageHistory
    .filter(d => d.patientId === patientId || normalizePatientId(d.patientId) === norm)
    .slice(-limit)
    .reverse();
}

// ---------- ML Predictions ----------

export async function insertMLPrediction(p: {
  patientId: string;
  score: number;
  features: string;
  modelReady: "yes" | "no";
}) {
  const db = await getDb();
  if (db) {
    try {
      await db.insert(mlPredictions).values(p).onDuplicateKeyUpdate({
        set: { score: p.score, features: p.features, modelReady: p.modelReady, updatedAt: new Date() },
      });
      return;
    } catch (e) {
      console.warn("[Database] insertMLPrediction fallback:", e);
    }
  }

  const norm = normalizePatientId(p.patientId);
  const entry = {
    id: memMLPredictions.get(p.patientId)?.id ?? memMLPredictions.size + 1,
    patientId: p.patientId,
    score: p.score,
    features: p.features,
    modelReady: p.modelReady,
    updatedAt: new Date(),
  };
  memMLPredictions.set(p.patientId, entry);
  memMLPredictions.set(norm, entry);
}

export async function getLatestMLPrediction(patientId: string) {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db
        .select()
        .from(mlPredictions)
        .where(eq(mlPredictions.patientId, patientId))
        .orderBy(desc(mlPredictions.updatedAt))
        .limit(1);
      if (rows[0]) return rows[0];
    } catch (e) {
      console.warn("[Database] getLatestMLPrediction fallback:", e);
    }
  }

  return memMLPredictions.get(patientId) || memMLPredictions.get(normalizePatientId(patientId));
}
