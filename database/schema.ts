import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, float, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Patient profiles: demographics, medical history, conditions, medications.
 */
export const patients = mysqlTable("patients", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  age: int("age").notNull(),
  sex: mysqlEnum("sex", ["Male", "Female"]).notNull(),
  weight: float("weight"), // kg
  height: float("height"), // cm
  medicalHistory: text("medicalHistory"),
  diseases: text("diseases"), // comma-separated existing diseases
  currentMedications: text("currentMedications"),
  avatarSeed: int("avatarSeed").default(0),
  active: mysqlEnum("active", ["active", "discharged"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Patient = typeof patients.$inferSelect;
export type InsertPatient = typeof patients.$inferInsert;

/**
 * Historical vital records from IoT sensors / vital simulator.
 */
export const vitalRecords = mysqlTable("vital_records", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull(),
  recordedAt: timestamp("recordedAt").defaultNow().notNull(),
  heartRate: float("heartRate"), // bpm
  systolic: float("systolic"), // mmHg
  diastolic: float("diastolic"), // mmHg
  spo2: float("spo2"), // %
  temperature: float("temperature"), // °C
  respRate: float("respRate"), // breaths/min
  glucose: float("glucose"), // mg/dL
});

export type VitalRecord = typeof vitalRecords.$inferSelect;
export type InsertVitalRecord = typeof vitalRecords.$inferInsert;

/**
 * Digital twin current synchronized state per patient.
 */
export const digitalTwinState = mysqlTable("digital_twin_state", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull().unique(),
  lastSyncAt: timestamp("lastSyncAt").defaultNow().notNull(),
  heartRate: float("heartRate"),
  systolic: float("systolic"),
  diastolic: float("diastolic"),
  spo2: float("spo2"),
  temperature: float("temperature"),
  respRate: float("respRate"),
  glucose: float("glucose"),
  status: mysqlEnum("status", ["stable", "warning", "critical"]).default("stable").notNull(),
});

export type DigitalTwinState = typeof digitalTwinState.$inferSelect;
export type InsertDigitalTwinState = typeof digitalTwinState.$inferInsert;

/**
 * Organ health scores computed by the organ risk model.
 */
export const organHealth = mysqlTable("organ_health", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull().unique(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  heart: float("heart").notNull().default(90),
  lungs: float("lungs").notNull().default(90),
  brain: float("brain").notNull().default(90),
  liver: float("liver").notNull().default(90),
  kidneys: float("kidneys").notNull().default(90),
});

export type OrganHealth = typeof organHealth.$inferSelect;
export type InsertOrganHealth = typeof organHealth.$inferInsert;

/**
 * Latest AI risk predictions per patient.
 */
export const aiPredictions = mysqlTable("ai_predictions", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull(),
  predictedAt: timestamp("predictedAt").defaultNow().notNull(),
  riskScore: float("riskScore").notNull(),
  riskLevel: mysqlEnum("riskLevel", ["Low", "Medium", "High"]).notNull(),
  factors: text("factors"), // JSON array of contributing factor strings
  summary: text("summary"),
});

export type AiPrediction = typeof aiPredictions.$inferSelect;
export type InsertAiPrediction = typeof aiPredictions.$inferInsert;

/**
 * In-silico drug/dose simulation history.
 */
export const simulations = mysqlTable("simulations", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull(),
  runAt: timestamp("runAt").defaultNow().notNull(),
  drugName: varchar("drugName", { length: 128 }).notNull(),
  dose: float("dose").notNull(),
  doseUnit: varchar("doseUnit", { length: 16 }).notNull().default("mg"),
  beforeState: json("beforeState"), // vital snapshot before simulation
  afterState: json("afterState"), // predicted immediate vitals
  state30m: json("state30m"), // predicted vitals at 30 minutes
  state60m: json("state60m"), // predicted vitals at 60 minutes
  organRisks: json("organRisks"), // per-organ predicted scores
  organRisksBefore: json("organRisksBefore"), // baseline organ scores
  alerts: json("alerts"), // clinical alerts generated
  classification: mysqlEnum("classification", ["appropriate", "adverse", "unknown"]).notNull().default("unknown"),
  riskLevel: mysqlEnum("riskLevel", ["Low", "Medium", "High"]).notNull().default("Low"),
  applied: mysqlEnum("applied", ["yes", "no"]).default("no").notNull(),
});

export type Simulation = typeof simulations.$inferSelect;
export type InsertSimulation = typeof simulations.$inferInsert;

/**
 * Clinical alerts surfaced to clinicians.
 */
export const clinicalAlerts = mysqlTable("clinical_alerts", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  severity: mysqlEnum("severity", ["info", "warning", "critical"]).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  detail: text("detail"),
  recommendation: text("recommendation"),
  source: mysqlEnum("source", ["ai_risk", "vitals", "simulation", "organ"]).notNull(),
  resolved: mysqlEnum("resolved", ["yes", "no"]).default("no").notNull(),
});

export type ClinicalAlert = typeof clinicalAlerts.$inferSelect;
export type InsertClinicalAlert = typeof clinicalAlerts.$inferInsert;

/**
 * Structural organ damage accumulated over time.
 */
export const organDamage = mysqlTable("organ_damage", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull().unique(),
  heart: float("heart").notNull().default(5),
  lungs: float("lungs").notNull().default(5),
  brain: float("brain").notNull().default(5),
  liver: float("liver").notNull().default(5),
  kidneys: float("kidneys").notNull().default(5),
  vessels: float("vessels").notNull().default(5),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OrganDamage = typeof organDamage.$inferSelect;

/**
 * Historical structural damage snapshots for trend analysis.
 */
export const damageHistory = mysqlTable("damage_history", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull(),
  recordedAt: timestamp("recordedAt").defaultNow().notNull(),
  heart: float("heart").notNull(),
  lungs: float("lungs").notNull(),
  brain: float("brain").notNull(),
  liver: float("liver").notNull(),
  kidneys: float("kidneys").notNull(),
  vessels: float("vessels").notNull(),
});

/**
 * ML-trained risk predictions.
 */
export const mlPredictions = mysqlTable("ml_predictions", {
  id: int("id").autoincrement().primaryKey(),
  patientId: varchar("patientId", { length: 32 }).notNull().unique(),
  score: float("score").notNull(),
  features: text("features"), // Using text for JSON compatibility
  modelReady: mysqlEnum("modelReady", ["yes", "no"]).notNull().default("no"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
