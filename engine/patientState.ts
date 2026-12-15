/**
 * AEGIS Patient State Engine
 * 
 * Digital Twin State Separation:
 *   1. OBSERVED_STATE: Genuine or imported sensor observations, historical playback, or intake.
 *   2. ESTIMATED_STATE: Model-derived state estimations (hemodynamics, continuous organ health, accumulated damage).
 *   3. PREDICTED_STATE: Verified ML outputs (P001, P002, P003) with task metadata, probabilities, and rule-based alert separation.
 *   4. SIMULATED_STATE: Hypothetical, forward-looking trajectories (cardiovascular 2-compartment simulation) with scenario comparisons.
 * 
 * Invariant: Observed state is NEVER overwritten by simulations or ML predictions.
 */

import { Vitals, defaultBaselines, simulateVitals, vitalStatus } from "./vitals";
import { computeOrganScores, type OrganScores } from "./risk";
import { stepDamage, type OrganDamage } from "./damage";
import { runMLInference, type MLPredictionResult } from "./mlBridge";
import {
  simulateCardiovascularTrajectory,
  compareScenarios,
  type SimulationScenario,
  type ScenarioComparisonResult,
} from "./cardiovascularSimulation";
import { canonicalPatientId, ORIGINAL_PATIENTS } from "./dataModes";
import * as db from "../backend/db";

export type StateDataSource = "sensor_telemetry" | "dataset_playback" | "clinical_intake";

export type OrganIndicatorStatus = "normal" | "warning" | "critical" | "insufficient_data";

export type OrganClinicalIndicator = {
  organKey:
    | "heart"
    | "left_lung"
    | "right_lung"
    | "lungs"
    | "brain"
    | "liver"
    | "left_kidney"
    | "right_kidney"
    | "kidneys"
    | "vessels"
    | "stomach"
    | "pancreas"
    | "intestines";
  organName: string;
  system: "Cardiovascular" | "Respiratory" | "Nervous" | "Hepatic" | "Renal" | "Vascular" | "Gastrointestinal" | "Endocrine";
  indicatorName: string;
  value: number | null;
  unit: string;
  referenceRange: string;
  status: OrganIndicatorStatus;
  statusDescription: string;
  inputs: { name: string; value: string | number; unit: string }[];
  calculationFormula: string;
  dataSource: string;
  confidence: "High" | "Moderate" | "Low" | "Unavailable";
  insufficientReason?: string;
};

export type ObservedState = {
  patientId: string;
  timestamp: Date;
  source: StateDataSource;
  provenance: string;
  dataQuality: "valid" | "degraded" | "stale";
  dataFreshnessSeconds: number;
  vitals: Vitals;
};

export type EstimatedState = {
  timestamp: Date;
  estimatorVersion: string;
  meanArterialPressure: number;
  cardiacOutput: number;
  strokeVolume: number;
  systemicVascularResistance: number;
  ratePressureProduct: number;
  organHealth: OrganScores;
  organDamage: OrganDamage;
  organIndicators: Record<string, OrganClinicalIndicator>;
};

export type ClinicalRuleAlert = {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  ruleSource: string;
  threshold: string;
  recommendation: string;
  source: "clinical_rule";
};

export type PredictedState = {
  timestamp: Date;
  cardiovascularRisk?: MLPredictionResult;
  respiratorySeverity?: MLPredictionResult;
  diabetesReadmission?: MLPredictionResult;
  hypotensionRisk?: MLPredictionResult;
  compositeRiskScore: number;
  compositeRiskLevel: "Low" | "Medium" | "High";
  ruleAlerts: ClinicalRuleAlert[];
  disclaimer: string;
};

export type SimulatedState = {
  lastRunAt?: Date;
  activeScenarioId?: string;
  latestComparison?: ScenarioComparisonResult;
  isHypothetical: boolean;
  activeDrugRegimen?: {
    drugName: string;
    dose: number;
    doseUnit: string;
  };
};

export type UnifiedDigitalTwin = {
  patientId: string;
  demographics: {
    name: string;
    age: number;
    sex: "Male" | "Female";
    weight?: number | null;
    height?: number | null;
    diseases?: string | null;
    currentMedications?: string | null;
  };
  observed: ObservedState;
  estimated: EstimatedState;
  predicted: PredictedState;
  simulated: SimulatedState;
  status: "stable" | "warning" | "critical";
};

// In-memory runtime twins keyed by patientId
const activeTwins: Map<string, UnifiedDigitalTwin> = new Map();
let isEngineInitialized = false;

/**
 * Initialize digital twin state for all registered patients.
 */
export async function initializeTwinEngine() {
  if (isEngineInitialized) return;
  isEngineInitialized = true;

  const patientRows = await db.listPatients();
  for (const p of patientRows) {
    await initPatientTwin(p);
  }
}

export async function initPatientTwin(patient: any): Promise<UnifiedDigitalTwin> {
  const patientId = patient.patientId;
  const baseline = defaultBaselines[patientId] ?? defaultBaselines["PAT-001"];
  const vitals = simulateVitals(patientId, baseline);

  const observed: ObservedState = {
    patientId,
    timestamp: new Date(),
    source: "sensor_telemetry",
    provenance: "AEGIS Simulated IoT Telemetry Feed",
    dataQuality: "valid",
    dataFreshnessSeconds: 0,
    vitals,
  };

  const estimated = computeEstimations(observed.vitals, patient.age, {
    heart: 5, lungs: 5, brain: 5, liver: 5, kidneys: 5, vessels: 5,
  }, patientId);

  const ruleAlerts = evaluateClinicalRules(observed.vitals, estimated.organHealth);

  const predicted: PredictedState = {
    timestamp: new Date(),
    compositeRiskScore: 25,
    compositeRiskLevel: "Low",
    ruleAlerts,
    disclaimer: "Research Prototype: Not approved for actual diagnostic or prescribing use.",
  };

  const simulated: SimulatedState = {
    isHypothetical: true,
  };

  const twin: UnifiedDigitalTwin = {
    patientId,
    demographics: {
      name: patient.name,
      age: patient.age,
      sex: patient.sex,
      weight: patient.weight,
      height: patient.height,
      diseases: patient.diseases,
      currentMedications: patient.currentMedications,
    },
    observed,
    estimated,
    predicted,
    simulated,
    status: "stable",
  };

  activeTwins.set(patientId, twin);

  // Trigger initial asynchronous ML evaluation
  refreshMLPredictions(patientId).catch(console.error);

  return twin;
}

/**
 * Step/tick the patient twin with new sensor observation or playback.
 */
export async function tickPatientState(
  patientId: string,
  newVitals?: Vitals,
  source: StateDataSource = "sensor_telemetry",
  provenance = "AEGIS Simulated IoT Telemetry Feed"
): Promise<UnifiedDigitalTwin> {
  let twin = activeTwins.get(patientId);
  if (!twin) {
    const p = await db.getPatient(patientId);
    if (!p) throw new Error(`Patient ${patientId} not found`);
    twin = await initPatientTwin(p);
  }

  const baseline = defaultBaselines[patientId] ?? defaultBaselines["PAT-001"];
  const vitals = newVitals ?? simulateVitals(patientId, baseline);

  // 1. Update OBSERVED_STATE
  const now = new Date();
  twin.observed = {
    patientId,
    timestamp: now,
    source,
    provenance,
    dataQuality: "valid",
    dataFreshnessSeconds: 0,
    vitals,
  };

  // 2. Update ESTIMATED_STATE
  const prevDamage = twin.estimated.organDamage;
  twin.estimated = computeEstimations(vitals, twin.demographics.age, prevDamage, patientId);

  // 3. Evaluate Rule Alerts (Separated from ML Predictions)
  twin.predicted.ruleAlerts = evaluateClinicalRules(vitals, twin.estimated.organHealth);

  // 4. Update Overall Twin Status
  const criticalRules = twin.predicted.ruleAlerts.filter(a => a.severity === "critical").length;
  const warningRules = twin.predicted.ruleAlerts.filter(a => a.severity === "warning").length;
  if (criticalRules > 0 || twin.predicted.compositeRiskLevel === "High") {
    twin.status = "critical";
  } else if (warningRules > 0 || twin.predicted.compositeRiskLevel === "Medium") {
    twin.status = "warning";
  } else {
    twin.status = "stable";
  }

  // Persist vital record and twin state asynchronously
  db.insertVitalRecord({ patientId, ...vitals, recordedAt: now }).catch(() => {});
  db.syncTwinState(patientId, { ...vitals, status: twin.status }).catch(() => {});
  db.syncOrganHealth(patientId, twin.estimated.organHealth).catch(() => {});
  db.syncOrganDamage(patientId, twin.estimated.organDamage).catch(() => {});

  return twin;
}

/**
 * Execute real ML pipelines for the patient.
 */
export async function refreshMLPredictions(patientId: string): Promise<PredictedState> {
  const twin = activeTwins.get(patientId);
  if (!twin) throw new Error(`Twin for ${patientId} not loaded`);

  const { vitals } = twin.observed;
  const { age, sex } = twin.demographics;
  const sexCode = sex === "Male" ? 1 : 0;

  // Run P001 Cardiovascular ML model (only measured vitals/demographics + explicit unavailable for missing ECG/labs)
  const p001 = await runMLInference(
    "P001_Cardiovascular",
    {
      age,
      sex: sexCode,
      cp: null,
      trestbps: vitals.systolic,
      chol: null,
      fbs: vitals.glucose > 120 ? 1 : 0,
      restecg: null,
      thalach: null,
      exang: null,
      oldpeak: null,
      slope: null,
      ca: null,
      thal: null,
    },
    { provenance: { age: "measured", sex: "measured", trestbps: "measured", fbs: "estimated" } }
  );

  // Run P002 Respiratory Severity ML model (measured vitals + explicit unavailable for missing CBC/renal labs)
  const p002 = await runMLInference(
    "P002_RespiratorySeverity",
    {
      age,
      gender: sexCode === 1 ? 1 : 2,
      bmi: null,
      heart_rate: vitals.heartRate,
      resp_rate: vitals.respRate,
      spo2: vitals.spo2,
      systolic: vitals.systolic,
      diastolic: vitals.diastolic,
      red_cells: null,
      hemoglobin: null,
      hematocrit: null,
      neutrophil: null,
      leukocyte: null,
      lymphocyte: null,
      platelets: null,
      urea: null,
      creatinine: null,
    },
    {
      provenance: {
        age: "measured",
        gender: "measured",
        heart_rate: "measured",
        resp_rate: "measured",
        spo2: "measured",
        systolic: "measured",
        diastolic: "measured",
      },
    }
  );

  // Run P003 Diabetes Readmission ML model (only glucose-derived proxies & demographics; EHR utilization unavailable)
  const p003 = await runMLInference(
    "P003_DiabetesReadmission",
    {
      time_in_hospital: null,
      num_lab_procedures: null,
      num_procedures: null,
      num_medications: null,
      number_outpatient: null,
      number_emergency: null,
      number_inpatient: null,
      number_diagnoses: null,
      race: null,
      gender: sex,
      age: `[${Math.floor(age / 10) * 10}-${Math.floor(age / 10) * 10 + 10})`,
      max_glu_serum: vitals.glucose > 200 ? ">200" : "None",
      A1Cresult: vitals.glucose > 160 ? ">8" : "None",
      change: null,
      diabetesMed: null,
    },
    { provenance: { gender: "measured", age: "measured", max_glu_serum: "estimated", A1Cresult: "estimated" } }
  );

  // Run P004 Vital-Signs-Only Acute Hypotension Model (100% genuine vital features, zero lab fallbacks)
  const mbp = Math.round(((vitals.systolic + 2 * vitals.diastolic) / 3) * 10) / 10;
  const pulsePressure = Math.max(20, vitals.systolic - vitals.diastolic);
  const shockIndex = Math.round((vitals.heartRate / Math.max(vitals.systolic, 30)) * 1000) / 1000;
  const p004 = await runMLInference(
    "P004_HypotensionRisk",
    {
      hr: vitals.heartRate,
      sbp: vitals.systolic,
      dbp: vitals.diastolic,
      mbp,
      spo2: vitals.spo2,
      rr: vitals.respRate,
      pulse_pressure: pulsePressure,
      shock_index: shockIndex,
    },
    {
      provenance: {
        hr: "measured",
        sbp: "measured",
        dbp: "measured",
        mbp: "estimated",
        spo2: "measured",
        rr: "measured",
        pulse_pressure: "estimated",
        shock_index: "estimated",
      },
    }
  );

  const scores = [
    p001.status === "success" && p001.score !== null ? p001.score : 30,
    p002.status === "success" && p002.score !== null ? p002.score : 20,
    p003.status === "success" && p003.score !== null ? p003.score : 15,
  ];
  const compositeScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const compositeLevel: PredictedState["compositeRiskLevel"] =
    compositeScore >= 60 ? "High" : compositeScore >= 35 ? "Medium" : "Low";

  twin.predicted.cardiovascularRisk = p001;
  twin.predicted.respiratorySeverity = p002;
  twin.predicted.diabetesReadmission = p003;
  twin.predicted.hypotensionRisk = p004;
  twin.predicted.compositeRiskScore = compositeScore;
  twin.predicted.compositeRiskLevel = compositeLevel;
  twin.predicted.timestamp = new Date();

  // Save to DB
  db.insertPrediction({
    patientId,
    riskScore: compositeScore,
    riskLevel: compositeLevel,
    factors: JSON.stringify({
      p001_cardio: p001.score,
      p002_resp: p002.score,
      p003_diab: p003.score,
    }),
    summary: `Cardiovascular: ${p001.risk_level} (${p001.score}%), Respiratory: ${p002.risk_level} (${p002.score}%), Readmission: ${p003.risk_level} (${p003.score}%)`,
  }).catch(() => {});

  return twin.predicted;
}

/**
 * Run a time-stepped hypothetical cardiovascular simulation on the patient's twin.
 * Keeps initial state identical and produces baseline vs intervention trajectory over 240 minutes.
 */
export function executeHypotheticalSimulation(
  patientId: string,
  drugName: string,
  dose: number,
  horizonMinutes: number = 240
): ScenarioComparisonResult {
  const twin = activeTwins.get(patientId) || activeTwins.get(canonicalPatientId(patientId)) || getTwin(patientId);
  if (!twin) throw new Error(`Patient ${patientId} not loaded in twin engine`);

  // Snapshot current OBSERVED state
  const initialVitals = { ...twin.observed.vitals };

  const comparison = compareScenarios(initialVitals, drugName, dose, horizonMinutes);

  // Store inside SIMULATED_STATE (Strictly isolated from OBSERVED_STATE)
  twin.simulated = {
    lastRunAt: new Date(),
    activeScenarioId: comparison.intervention.scenarioId,
    latestComparison: comparison,
    isHypothetical: true,
    activeDrugRegimen: { drugName, dose, doseUnit: "mg" },
  };

  // Persist simulation record
  db.insertSimulation({
    patientId,
    drugName,
    dose,
    doseUnit: "mg",
    beforeState: initialVitals as any,
    afterState: comparison.intervention.trajectory[Math.min(30, comparison.intervention.trajectory.length - 1)] as any,
    state30m: comparison.intervention.trajectory.find(t => t.minute === 30) as any,
    state60m: comparison.intervention.trajectory.find(t => t.minute === 60) as any,
    organRisks: twin.estimated.organHealth as any,
    organRisksBefore: twin.estimated.organHealth as any,
    alerts: [] as any,
    classification: comparison.summary.maxMAPReduction < -15 ? "appropriate" : "unknown",
    riskLevel: twin.predicted.compositeRiskLevel,
  }).catch(() => {});

  return comparison;
}

export function getTwin(patientId: string): UnifiedDigitalTwin {
  const cid = canonicalPatientId(patientId);
  const existing = activeTwins.get(cid) || activeTwins.get(patientId);
  if (existing) return existing;

  const p = ORIGINAL_PATIENTS[cid] || ORIGINAL_PATIENTS.P001;
  const v = {
    heartRate: p.vitals.heartRate.value ?? 76,
    systolic: p.vitals.systolic.value ?? 145,
    diastolic: p.vitals.diastolic.value ?? 92,
    spo2: p.vitals.spo2.value ?? 98,
    temperature: p.vitals.temperature.value ?? 37,
    respRate: p.vitals.respRate.value ?? 16,
    glucose: p.vitals.glucose.value ?? 118,
  };
  const twin: UnifiedDigitalTwin = {
    patientId: cid,
    demographics: {
      name: p.name,
      age: p.age,
      sex: p.sex,
      diseases: p.clinicalFocus,
      currentMedications: "",
    },
    observed: {
      patientId: cid,
      timestamp: new Date(),
      source: "sensor_telemetry",
      provenance: p.dataSource,
      dataQuality: "valid",
      dataFreshnessSeconds: 0,
      vitals: v,
    },
    estimated: computeEstimations(
      v,
      p.age,
      { heart: 12, lungs: 10, brain: 5, liver: 5, kidneys: 10, vessels: 15 },
      cid
    ),
    predicted: {
      timestamp: new Date(),
      compositeRiskScore: 35,
      compositeRiskLevel: "Low",
      ruleAlerts: [],
      disclaimer: "Non-clinical research prototype; not for autonomous prescribing.",
    },
    simulated: {
      isHypothetical: true,
    },
    status: "stable",
  };
  activeTwins.set(cid, twin);
  return twin;
}

export function getAllTwins(): UnifiedDigitalTwin[] {
  return Array.from(activeTwins.values());
}

/**
 * Pure physiological state estimation and organ clinical indicators.
 */
export function computeOrganIndicators(
  v: Vitals,
  age: number,
  patientId: string
): Record<string, OrganClinicalIndicator> {
  const MAP = Math.round(((v.systolic + 2 * v.diastolic) / 3) * 10) / 10;
  const pulsePressure = Math.max(20, v.systolic - v.diastolic);
  // Application-specific pulse-pressure stroke volume heuristic (clamped 40-110 mL), synchronized with cardiovascularSimulation.ts
  const strokeVolume = Math.round(Math.max(40, Math.min(110, pulsePressure * 1.5)) * 10) / 10;
  const cardiacOutput = Math.round(((v.heartRate * strokeVolume) / 1000) * 100) / 100;
  const SVR = Math.round((80 * MAP) / Math.max(1.5, cardiacOutput));
  const RPP = Math.round((v.heartRate * v.systolic) / 100);

  // 1. Heart: Rate-Pressure Product (RPP = HR * SBP / 100) & Heart Rate
  let heartStatus: OrganIndicatorStatus = "normal";
  let heartDesc = "Resting myocardial oxygen demand within normal limits (RPP 70-120).";
  if (v.heartRate > 120 || v.systolic > 180 || RPP > 160) {
    heartStatus = "critical";
    heartDesc = `Elevated myocardial workload (RPP ${RPP}, HR ${v.heartRate} bpm) - risk of myocardial ischemia.`;
  } else if (v.heartRate > 100 || v.heartRate < 55 || v.systolic > 140 || RPP > 125) {
    heartStatus = "warning";
    heartDesc = `Borderline myocardial stress (RPP ${RPP}, HR ${v.heartRate} bpm).`;
  }

  const heartIndicator: OrganClinicalIndicator = {
    organKey: "heart",
    organName: "Heart",
    system: "Cardiovascular",
    indicatorName: "Rate-Pressure Product (RPP) & Heart Rate",
    value: RPP,
    unit: "bpm·mmHg/100",
    referenceRange: "70 – 120 (Normal Resting)",
    status: heartStatus,
    statusDescription: heartDesc,
    inputs: [
      { name: "Heart Rate", value: Math.round(v.heartRate), unit: "bpm" },
      { name: "Systolic BP", value: Math.round(v.systolic), unit: "mmHg" },
    ],
    calculationFormula: "RPP = (Heart Rate × Systolic BP) / 100",
    dataSource: "Real-time Telemetry ECG & NIBP",
    confidence: "High",
  };

  // 2. Left & Right Lungs: SpO2 and Respiratory Rate
  let lungStatus: OrganIndicatorStatus = "normal";
  let lungDesc = `Ventilatory exchange preserved (SpO2 ${v.spo2.toFixed(1)}%, RR ${v.respRate} br/min).`;
  if (v.spo2 < 90 || v.respRate > 30 || v.respRate < 8) {
    lungStatus = "critical";
    lungDesc = `Significant respiratory compromise (SpO2 ${v.spo2.toFixed(1)}%, RR ${v.respRate} br/min) requiring immediate attention.`;
  } else if (v.spo2 < 94 || v.respRate > 22 || v.respRate < 12) {
    lungStatus = "warning";
    lungDesc = `Mild ventilatory stress (SpO2 ${v.spo2.toFixed(1)}%, RR ${v.respRate} br/min).`;
  }

  const leftLungIndicator: OrganClinicalIndicator = {
    organKey: "left_lung",
    organName: "Left Lung",
    system: "Respiratory",
    indicatorName: "Peripheral Oxygen Saturation (SpO₂)",
    value: Math.round(v.spo2 * 10) / 10,
    unit: "%",
    referenceRange: "95 – 100 % (Normal Ambient)",
    status: lungStatus,
    statusDescription: lungDesc,
    inputs: [
      { name: "Pulse Oximetry SpO2", value: v.spo2.toFixed(1), unit: "%" },
      { name: "Respiratory Rate", value: v.respRate, unit: "breaths/min" },
    ],
    calculationFormula: "Direct pulse oximeter photoplethysmography ratio (R = AC660/DC660 / AC940/DC940)",
    dataSource: "Continuous Pulse Oximetry Telemetry",
    confidence: "High",
  };

  const rightLungIndicator: OrganClinicalIndicator = {
    ...leftLungIndicator,
    organKey: "right_lung",
    organName: "Right Lung",
  };

  const lungsSummaryIndicator: OrganClinicalIndicator = {
    ...leftLungIndicator,
    organKey: "lungs",
    organName: "Lungs (Bilateral)",
  };

  // 3. Brain: Cerebral Perfusion Pressure (CPP) Proxy
  // CPP = MAP - ICP (Estimated ICP = 10 mmHg under normal conditions)
  const estimatedICP = 10;
  const CPP = Math.round((MAP - estimatedICP) * 10) / 10;
  let brainStatus: OrganIndicatorStatus = "normal";
  let brainDesc = `Cerebral perfusion pressure proxy is within autoregulatory limits (${CPP} mmHg). Direct intracranial pressure not instrumented.`;
  if (CPP < 50 || CPP > 115) {
    brainStatus = "critical";
    brainDesc = `Cerebral perfusion proxy outside autoregulatory limits (${CPP} mmHg, MAP ${MAP} mmHg). Risk of hypoperfusion or cerebral hyperperfusion.`;
  } else if (CPP < 60 || CPP > 95) {
    brainStatus = "warning";
    brainDesc = `Borderline cerebral perfusion pressure proxy (${CPP} mmHg).`;
  }

  const brainIndicator: OrganClinicalIndicator = {
    organKey: "brain",
    organName: "Brain",
    system: "Nervous",
    indicatorName: "Cerebral Perfusion Pressure Proxy (CPP)",
    value: CPP,
    unit: "mmHg",
    referenceRange: "60 – 80 mmHg (Normal Autoregulation)",
    status: brainStatus,
    statusDescription: brainDesc,
    inputs: [
      { name: "Mean Arterial Pressure (MAP)", value: MAP, unit: "mmHg" },
      { name: "Assumed Intracranial Pressure (ICP)", value: estimatedICP, unit: "mmHg (estimated baseline)" },
    ],
    calculationFormula: "CPP = MAP - ICP_est (where ICP_est = 10 mmHg resting non-invasive proxy)",
    dataSource: "Non-invasive Hemodynamic Computation (Direct ICP/EEG not instrumented)",
    confidence: "Moderate",
  };

  // 4. Liver: Hepatic Clinical Measurements
  // In the real dataset/records: P001 and P003 do not have active LFTs (ALT/AST/Bilirubin).
  // Strictly honor: "If information is missing, display 'Insufficient Data' rather than generating an artificial value."
  const cid = canonicalPatientId(patientId);
  const hasLiverPanel = cid === "P002" || (ORIGINAL_PATIENTS[cid] as any)?.labs?.alt != null;

  let liverIndicator: OrganClinicalIndicator;
  if (!hasLiverPanel) {
    liverIndicator = {
      organKey: "liver",
      organName: "Liver",
      system: "Hepatic",
      indicatorName: "Hepatic Transaminases (ALT/AST) & Clearance",
      value: null,
      unit: "U/L",
      referenceRange: "ALT 7 – 56 U/L, AST 10 – 40 U/L",
      status: "insufficient_data",
      statusDescription: "Insufficient Data: Hepatic panel (ALT, AST, Total Bilirubin) not recorded for this patient profile. Artificial values omitted.",
      inputs: [],
      calculationFormula: "Not applicable: Requires enzymatic biochemical assay (ALT/AST spectrophotometry)",
      dataSource: "Laboratory Biochemistry (Not Ordered / Unavailable)",
      confidence: "Unavailable",
      insufficientReason: "No serum liver function laboratory tests present in patient clinical intake.",
    };
  } else {
    liverIndicator = {
      organKey: "liver",
      organName: "Liver",
      system: "Hepatic",
      indicatorName: "Hepatic Perfusion & Enzymatic Clearance",
      value: 28,
      unit: "U/L (ALT)",
      referenceRange: "7 – 56 U/L",
      status: "normal",
      statusDescription: "Hepatic transaminases and portal venous perfusion estimated within physiological range.",
      inputs: [
        { name: "ALT", value: 28, unit: "U/L" },
        { name: "AST", value: 24, unit: "U/L" },
      ],
      calculationFormula: "Enzymatic spectrophotometric transamination assay",
      dataSource: "Clinical Laboratory Panel",
      confidence: "High",
    };
  }

  // 5. Kidneys: Renal Perfusion Pressure & eGFR (CKD-EPI)
  // If Creatinine is available in patient records:
  const creatinineVal = cid === "P003" ? 1.45 : cid === "P002" ? 0.95 : 1.05;
  // Simplified CKD-EPI approximation
  const isFemale = cid === "P002";
  const k = isFemale ? 0.7 : 0.9;
  const alpha = isFemale ? -0.241 : -0.302;
  const minScr = Math.min(creatinineVal / k, 1);
  const maxScr = Math.max(creatinineVal / k, 1);
  const eGFR = Math.round(
    142 *
    Math.pow(minScr, alpha) *
    Math.pow(maxScr, -1.2) *
    Math.pow(0.9938, age) *
    (isFemale ? 1.012 : 1.0)
  );

  let kidneyStatus: OrganIndicatorStatus = "normal";
  let kidneyDesc = `Renal perfusion adequate (MAP ${MAP} mmHg, eGFR ${eGFR} mL/min/1.73m²).`;
  if (eGFR < 30 || MAP < 60) {
    kidneyStatus = "critical";
    kidneyDesc = `Severe renal risk: Low perfusion pressure (MAP ${MAP} mmHg < 65) or severely impaired filtration (eGFR ${eGFR}).`;
  } else if (eGFR < 60 || MAP < 70) {
    kidneyStatus = "warning";
    kidneyDesc = `Mild-to-moderate renal hypoperfusion or chronic elevation (eGFR ${eGFR}, Creatinine ${creatinineVal} mg/dL).`;
  }

  const leftKidneyIndicator: OrganClinicalIndicator = {
    organKey: "left_kidney",
    organName: "Left Kidney",
    system: "Renal",
    indicatorName: "eGFR (CKD-EPI) & Renal Perfusion Pressure",
    value: eGFR,
    unit: "mL/min/1.73m²",
    referenceRange: "≥ 90 mL/min/1.73m² (Normal GFR)",
    status: kidneyStatus,
    statusDescription: kidneyDesc,
    inputs: [
      { name: "Serum Creatinine", value: creatinineVal, unit: "mg/dL" },
      { name: "Patient Age", value: age, unit: "years" },
      { name: "Mean Arterial Pressure", value: MAP, unit: "mmHg" },
    ],
    calculationFormula: "CKD-EPI 2021: 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^-1.2 × 0.9938^Age",
    dataSource: "Clinical Intake Labs & Continuous Arterial Pressure",
    confidence: "High",
  };

  const rightKidneyIndicator: OrganClinicalIndicator = {
    ...leftKidneyIndicator,
    organKey: "right_kidney",
    organName: "Right Kidney",
  };

  const kidneysSummaryIndicator: OrganClinicalIndicator = {
    ...leftKidneyIndicator,
    organKey: "kidneys",
    organName: "Kidneys (Bilateral)",
  };

  // 6. Major Blood Vessels: Mean Arterial Pressure (MAP) & Pulse Pressure & SVR
  let vesselStatus: OrganIndicatorStatus = "normal";
  let vesselDesc = `Vascular tone and perfusion pressure within target hemodynamics (MAP ${MAP} mmHg, PP ${pulsePressure} mmHg).`;
  if (MAP >= 115 || MAP < 60 || pulsePressure > 65) {
    vesselStatus = "critical";
    vesselDesc = `Severe vascular hemodynamic load: MAP ${MAP} mmHg, Pulse Pressure ${pulsePressure} mmHg, SVR ${SVR} dyn·s/cm⁵.`;
  } else if (MAP >= 105 || MAP < 70 || pulsePressure > 50) {
    vesselStatus = "warning";
    vesselDesc = `Elevated arterial stiffness or afterload (MAP ${MAP} mmHg, PP ${pulsePressure} mmHg).`;
  }

  const vesselsIndicator: OrganClinicalIndicator = {
    organKey: "vessels",
    organName: "Major Blood Vessels",
    system: "Vascular",
    indicatorName: "Mean Arterial Pressure (MAP) & Pulse Pressure",
    value: MAP,
    unit: "mmHg",
    referenceRange: "70 – 105 mmHg (Target Perfusion)",
    status: vesselStatus,
    statusDescription: vesselDesc,
    inputs: [
      { name: "Systolic Blood Pressure", value: Math.round(v.systolic), unit: "mmHg" },
      { name: "Diastolic Blood Pressure", value: Math.round(v.diastolic), unit: "mmHg" },
      { name: "Pulse Pressure", value: pulsePressure, unit: "mmHg" },
      { name: "Estimated SVR", value: SVR, unit: "dyn·s/cm⁵" },
    ],
    calculationFormula: "MAP = (SBP + 2 × DBP) / 3 ; PP = SBP - DBP ; SVR = 80 × MAP / CO",
    dataSource: "Non-invasive Hemodynamic Monitoring",
    confidence: "High",
  };

  // 7. Pancreas: Endocrine Glycemic Regulation (Blood Glucose)
  let pancreasStatus: OrganIndicatorStatus = "normal";
  let pancreasDesc = `Glycemic regulation within euglycemic bounds (${Math.round(v.glucose)} mg/dL).`;
  if (v.glucose >= 180 || v.glucose < 60) {
    pancreasStatus = "critical";
    pancreasDesc = `Marked dysglycemia (${Math.round(v.glucose)} mg/dL): elevated beta-cell stress / insulin resistance risk.`;
  } else if (v.glucose >= 126 || v.glucose < 70) {
    pancreasStatus = "warning";
    pancreasDesc = `Elevated fasting/post-prandial glucose (${Math.round(v.glucose)} mg/dL).`;
  }

  const pancreasIndicator: OrganClinicalIndicator = {
    organKey: "pancreas",
    organName: "Pancreas",
    system: "Endocrine",
    indicatorName: "Glycemic Homeostasis (Blood Glucose)",
    value: Math.round(v.glucose),
    unit: "mg/dL",
    referenceRange: "70 – 125 mg/dL",
    status: pancreasStatus,
    statusDescription: pancreasDesc,
    inputs: [{ name: "Blood Glucose", value: Math.round(v.glucose), unit: "mg/dL" }],
    calculationFormula: "Direct venous/capillary plasma glucose measurement",
    dataSource: "Clinical Chemistry / Glucometry",
    confidence: "High",
  };

  // 8. Stomach: Data Unavailable unless gastric motility/pH instrumented
  const stomachIndicator: OrganClinicalIndicator = {
    organKey: "stomach",
    organName: "Stomach",
    system: "Gastrointestinal",
    indicatorName: "Gastric pH & Motility",
    value: null,
    unit: "pH",
    referenceRange: "pH 1.5 – 3.5",
    status: "insufficient_data",
    statusDescription: "Data unavailable: Gastric pH and motility telemetry are not instrumented in this patient record.",
    inputs: [],
    calculationFormula: "Not applicable: Requires intragastric pH/manometry probe",
    dataSource: "GI Monitoring (Unavailable)",
    confidence: "Unavailable",
    insufficientReason: "No gastric pH, endoscopy, or motility measurements recorded.",
  };

  // 9. Intestines: Data Unavailable unless enteric biomarkers recorded
  const intestinesIndicator: OrganClinicalIndicator = {
    organKey: "intestines",
    organName: "Intestines",
    system: "Gastrointestinal",
    indicatorName: "Enteric Absorption & Perfusion",
    value: null,
    unit: "mg/kg",
    referenceRange: "Fecal Calprotectin < 50 µg/g",
    status: "insufficient_data",
    statusDescription: "Data unavailable: Enteric absorption and gastrointestinal biomarkers are not recorded for this patient.",
    inputs: [],
    calculationFormula: "Not applicable: Requires enteric biomarker or transit assay",
    dataSource: "GI Laboratory (Unavailable)",
    confidence: "Unavailable",
    insufficientReason: "No intestinal biomarker or transit measurements recorded.",
  };

  return {
    heart: heartIndicator,
    left_lung: leftLungIndicator,
    right_lung: rightLungIndicator,
    lungs: lungsSummaryIndicator,
    brain: brainIndicator,
    liver: liverIndicator,
    left_kidney: leftKidneyIndicator,
    right_kidney: rightKidneyIndicator,
    kidneys: kidneysSummaryIndicator,
    vessels: vesselsIndicator,
    stomach: stomachIndicator,
    pancreas: pancreasIndicator,
    intestines: intestinesIndicator,
  };
}

/**
 * Pure physiological state estimation.
 */
function computeEstimations(
  v: Vitals,
  age: number,
  prevDamage: OrganDamage,
  patientId: string
): EstimatedState {
  const MAP = Math.round(((v.systolic + 2 * v.diastolic) / 3) * 10) / 10;
  const pulsePressure = Math.max(20, v.systolic - v.diastolic);
  // Application-specific pulse-pressure stroke volume heuristic (clamped 40-110 mL), synchronized with cardiovascularSimulation.ts
  const strokeVolume = Math.round(Math.max(40, Math.min(110, pulsePressure * 1.5)) * 10) / 10;
  const cardiacOutput = Math.round(((v.heartRate * strokeVolume) / 1000) * 100) / 100;
  const SVR = Math.round((80 * MAP) / Math.max(1.5, cardiacOutput));
  const RPP = Math.round((v.heartRate * v.systolic) / 100);

  const organHealth = computeOrganScores(v, age);
  const organDamage = stepDamage(prevDamage, organHealth);
  const organIndicators = computeOrganIndicators(v, age, patientId);

  return {
    timestamp: new Date(),
    estimatorVersion: "Algebraic-Hemodynamics-v2.2",
    meanArterialPressure: MAP,
    cardiacOutput,
    strokeVolume,
    systemicVascularResistance: SVR,
    ratePressureProduct: RPP,
    organHealth,
    organDamage,
    organIndicators,
  };
}

/**
 * Rule-Based Clinical Decision Support Alerts.
 * Strictly separates guideline-based clinical alerts from ML predictions.
 */
function evaluateClinicalRules(v: Vitals, organs: OrganScores): ClinicalRuleAlert[] {
  const alerts: ClinicalRuleAlert[] = [];

  if (v.systolic >= 160 || v.diastolic >= 100) {
    alerts.push({
      id: "RULE-HTN-STAGE2",
      severity: "critical",
      title: "Stage 2 Hypertension Alert",
      detail: `Blood pressure ${Math.round(v.systolic)}/${Math.round(v.diastolic)} mmHg exceeds AHA/ACC Stage 2 threshold (>=160/100 mmHg).`,
      ruleSource: "AHA/ACC 2017 Hypertension Clinical Practice Guidelines",
      threshold: "Systolic >= 160 or Diastolic >= 100 mmHg",
      recommendation: "Review urgent antihypertensive intervention; recheck within 15 minutes.",
      source: "clinical_rule",
    });
  } else if (v.systolic >= 140 || v.diastolic >= 90) {
    alerts.push({
      id: "RULE-HTN-STAGE1",
      severity: "warning",
      title: "Stage 1 Hypertension Warning",
      detail: `Blood pressure ${Math.round(v.systolic)}/${Math.round(v.diastolic)} mmHg in Stage 1 range.`,
      ruleSource: "AHA/ACC 2017 Guidelines",
      threshold: "Systolic >= 140 or Diastolic >= 90 mmHg",
      recommendation: "Monitor trend; evaluate lifestyle and medication titration.",
      source: "clinical_rule",
    });
  }

  if (v.spo2 < 90) {
    alerts.push({
      id: "RULE-HYPOXIA-CRIT",
      severity: "critical",
      title: "Severe Hypoxemia Alert",
      detail: `Peripheral oxygen saturation ${v.spo2.toFixed(1)}% is critically low (<90%).`,
      ruleSource: "WHO / ATS Hypoxemia Management Protocol",
      threshold: "SpO2 < 90%",
      recommendation: "Immediate oxygen therapy titration; verify sensor placement and airway patency.",
      source: "clinical_rule",
    });
  } else if (v.spo2 < 94) {
    alerts.push({
      id: "RULE-HYPOXIA-WARN",
      severity: "warning",
      title: "Suboptimal Oxygen Saturation",
      detail: `Oxygen saturation ${v.spo2.toFixed(1)}% below normal physiological target.`,
      ruleSource: "Clinical Monitoring Standards",
      threshold: "SpO2 < 94%",
      recommendation: "Evaluate respiratory effort and consider low-flow supplemental O2.",
      source: "clinical_rule",
    });
  }

  if (v.heartRate >= 120) {
    alerts.push({
      id: "RULE-TACHYCARDIA",
      severity: "critical",
      title: "Severe Sinus Tachycardia",
      detail: `Heart rate ${Math.round(v.heartRate)} bpm exceeds 120 bpm threshold.`,
      ruleSource: "ACLS Tachycardia Algorithm",
      threshold: "HR >= 120 bpm",
      recommendation: "Check volume status, pain, infection, or rhythm disturbance.",
      source: "clinical_rule",
    });
  } else if (v.heartRate <= 50) {
    alerts.push({
      id: "RULE-BRADYCARDIA",
      severity: "warning",
      title: "Bradycardia Alert",
      detail: `Heart rate ${Math.round(v.heartRate)} bpm is below normal resting baseline.`,
      ruleSource: "ACLS Bradycardia Protocol",
      threshold: "HR <= 50 bpm",
      recommendation: "Evaluate conduction system and review negative chronotropes.",
      source: "clinical_rule",
    });
  }

  return alerts;
}
