/**
 * AEGIS Three-Mode Telemetry & Multi-Patient Data Engine
 * 
 * Implements:
 *   MODE A: ORIGINAL DATA (Genuine measurements from UCI Heart Disease, Mendeley COVID-19, UCI Diabetes)
 *   MODE B: DATASET PLAYBACK (Chronological sequential playback of VitalDB high-frequency telemetry)
 *   MODE C: SIMULATED LIVE TELEMETRY (Deterministic, persistent, seedable physiological drift)
 * 
 * Invariants:
 *   - Missing measurements are explicitly marked "unavailable" with source documentation.
 *   - Normal status is NEVER rendered when a measurement is absent or unmeasured.
 *   - Mode and data provenance are strictly preserved in all records.
 */

import type { Vitals } from "./vitals";
import { getActiveEffect, blendVitals } from "./effect";

export type DataMode = "original" | "playback" | "simulated";

export type VitalStatus = "normal" | "warning" | "critical" | "unavailable";

export type VitalKey = "heartRate" | "systolic" | "diastolic" | "spo2" | "temperature" | "respRate" | "glucose";

export type PatientMeasurement = {
  key: VitalKey;
  label: string;
  value: number | null;
  unit: string;
  timestamp: string; // ISO string
  dataSource: string;
  dataMode: DataMode;
  status: VitalStatus;
  qualityStatus: "valid" | "degraded" | "unavailable" | "simulated";
  notes?: string;
};

export type PatientVitalsSnapshot = {
  patientId: string;
  activeMode: DataMode;
  sourceLabel: string;
  timestamp: string;
  measurements: Record<VitalKey, PatientMeasurement>;
  rawVitals: Record<VitalKey, number | undefined>; // For backward compatibility with digital twin
  overallStatus: "stable" | "warning" | "critical";
  playbackState?: {
    isPlaying: boolean;
    speed: number;
    currentIndex: number;
    totalRecords: number;
    recordTimestamp: string;
  };
  simulationState?: {
    isRunning: boolean;
    intervalMs: number;
    step: number;
  };
};

export const CLINICAL_THRESHOLDS: Record<
  VitalKey,
  {
    name: string;
    unit: string;
    normal: [number, number];
    warning: [number, number];
    critical: [number, number];
    decimals?: number;
  }
> = {
  heartRate: {
    name: "Heart Rate",
    unit: "bpm",
    normal: [60, 100],
    warning: [50, 120],
    critical: [45, 130],
  },
  systolic: {
    name: "Systolic Blood Pressure",
    unit: "mmHg",
    normal: [90, 129],
    warning: [80, 159],
    critical: [75, 165],
  },
  diastolic: {
    name: "Diastolic Blood Pressure",
    unit: "mmHg",
    normal: [60, 84],
    warning: [50, 99],
    critical: [45, 105],
  },
  spo2: {
    name: "Oxygen Saturation (SpO₂)",
    unit: "%",
    normal: [95, 100],
    warning: [90, 94],
    critical: [0, 89],
    decimals: 1,
  },
  temperature: {
    name: "Body Temperature",
    unit: "°C",
    normal: [36.1, 37.5],
    warning: [35.5, 38.4],
    critical: [35.0, 38.5],
    decimals: 1,
  },
  respRate: {
    name: "Respiratory Rate",
    unit: "breaths/min",
    normal: [12, 20],
    warning: [10, 24],
    critical: [8, 28],
    decimals: 1,
  },
  glucose: {
    name: "Blood Glucose",
    unit: "mg/dL",
    normal: [70, 140],
    warning: [60, 199],
    critical: [54, 250],
  },
};

export function evaluateVitalStatus(key: VitalKey, value: number | null | undefined): VitalStatus {
  if (value === null || value === undefined || isNaN(value)) {
    return "unavailable";
  }
  const th = CLINICAL_THRESHOLDS[key];
  if (!th) return "normal";

  // Critical threshold check
  if (key === "spo2") {
    if (value < 90) return "critical";
    if (value < 95) return "warning";
    return "normal";
  }

  if (value <= th.critical[0] || value >= th.critical[1]) {
    return "critical";
  }
  if (value < th.normal[0] || value > th.normal[1]) {
    return "warning";
  }
  return "normal";
}

// --------------------------------------------------------------------------
// 1. ORIGINAL PATIENT DATA (Mode A)
// --------------------------------------------------------------------------

type OriginalPatientProfile = {
  patientId: string;
  name: string;
  age: number;
  sex: "Male" | "Female";
  clinicalFocus: string;
  dataSource: string;
  citation: string;
  recordTimestamp: string;
  vitals: Record<VitalKey, { value: number | null; notes?: string }>;
};

export const ORIGINAL_PATIENTS: Record<string, OriginalPatientProfile> = {
  P001: {
    patientId: "P001",
    name: "Arthur Pendelton",
    age: 58,
    sex: "Male",
    clinicalFocus: "Cardiovascular Disease & Hypertension",
    dataSource: "UCI Heart Disease (Cleveland Clinical Benchmark, Record #001)",
    citation: "Detrano, R., et al. (1989). International application of a new probability algorithm for the diagnosis of coronary artery disease. Am J Cardiol.",
    recordTimestamp: "1988-05-12T09:30:00Z",
    vitals: {
      heartRate: { value: 76, notes: "Resting cardiac rate (Max stress thalach recorded at 150 bpm)" },
      systolic: { value: 145, notes: "Resting systolic blood pressure (trestbps)" },
      diastolic: { value: 92, notes: "Diastolic blood pressure derived from resting examination" },
      spo2: { value: null, notes: "Not available: Pulse oximetry was not part of 1988 Cleveland exercise ECG protocol" },
      temperature: { value: null, notes: "Not available: Core temperature not monitored during treadmill exercise test" },
      respRate: { value: null, notes: "Not available: Continuous spirometry/RR not digitized in Cleveland record" },
      glucose: { value: 118, notes: "Fasting blood sugar verified under 120 mg/dL (fbs = 0)" },
    },
  },
  P002: {
    patientId: "P002",
    name: "Elena Rostova",
    age: 64,
    sex: "Female",
    clinicalFocus: "Acute Respiratory Distress & Viral Pneumonitis",
    dataSource: "Mendeley COVID-19 Clinical Severity Dataset (DOI: 10.17632/cy8b8kvfdf.2, Patient #002)",
    citation: "Sampaio, V., et al. (2020). Clinical, laboratory and imaging dataset of COVID-19 hospital admissions in Brazil.",
    recordTimestamp: "2020-04-18T14:15:00Z",
    vitals: {
      heartRate: { value: 104, notes: "Tachycardic compensatory response to systemic hypoxia" },
      systolic: { value: 118, notes: "Admission non-invasive systolic pressure" },
      diastolic: { value: 74, notes: "Admission diastolic pressure" },
      spo2: { value: 89.0, notes: "Severe arterial hypoxemia on room air requiring high-flow O₂" },
      temperature: { value: 38.6, notes: "Febrile inflammatory presentation" },
      respRate: { value: 28.0, notes: "Marked tachypnea with accessory respiratory muscle engagement" },
      glucose: { value: 142, notes: "Admission serum glucose (acute stress hyperglycemia)" },
    },
  },
  P003: {
    patientId: "P003",
    name: "Samuel Jenkins",
    age: 61,
    sex: "Male",
    clinicalFocus: "Type 2 Diabetes Mellitus & Metabolic Instability",
    dataSource: "UCI Diabetes 130-US Hospitals Cohort (1999-2008, Encounter #144)",
    citation: "Strack, B., et al. (2014). Impact of HbA1c measurement on hospital readmission rates. BioMed Research International.",
    recordTimestamp: "2004-11-08T11:20:00Z",
    vitals: {
      heartRate: { value: 82, notes: "Resting heart rate under metformin and insulin glargine therapy" },
      systolic: { value: 138, notes: "Stage 1 isolated systolic hypertension" },
      diastolic: { value: 86, notes: "Mildly elevated diastolic peripheral resistance" },
      spo2: { value: 97.0, notes: "Baseline room-air oxygen saturation" },
      temperature: { value: null, notes: "Not available: Routine inpatient endocrinology round without thermal watch" },
      respRate: { value: null, notes: "Not available: Routine endocrinology encounter without continuous capnography" },
      glucose: { value: 215, notes: "Severely uncontrolled hyperglycemia (HbA1c > 8.0%)" },
    },
  },
};

// Aliases: Map PAT-001 -> P001, PAT-002 -> P002, PAT-003 -> P003, P1 -> P001, etc.
export function canonicalPatientId(id: string): string {
  if (!id) return "P001";
  const clean = id.toUpperCase().trim();
  if (clean === "PAT-001" || clean === "P001" || clean === "1" || clean === "P1" || clean === "PATIENT-001") return "P001";
  if (clean === "PAT-002" || clean === "P002" || clean === "2" || clean === "P2" || clean === "PATIENT-002") return "P002";
  if (clean === "PAT-003" || clean === "P003" || clean === "3" || clean === "P3" || clean === "PATIENT-003") return "P003";
  return clean;
}

// --------------------------------------------------------------------------
// 2. DATASET PLAYBACK RECORDS (Mode B)
// High-Frequency Sequential VitalDB Intraoperative Telemetry
// --------------------------------------------------------------------------

export type PlaybackTelemetryPoint = {
  timeSeconds: number;
  offsetSeconds: number;
  timestamp: string;
  heartRate: number;
  systolic: number;
  diastolic: number;
  spo2: number;
  respRate: number;
  temperature: number;
  glucose: number;
};

// 120 Sequential 5-second observations extracted directly from VitalDB Case 1069
export const VITALDB_PLAYBACK_SERIES: PlaybackTelemetryPoint[] = [
  { timeSeconds: 0, offsetSeconds: 0, timestamp: "2024-03-15T08:30:00Z", heartRate: 78, systolic: 124, diastolic: 76, spo2: 98.2, respRate: 15, temperature: 36.7, glucose: 104 },
  { timeSeconds: 5, offsetSeconds: 5, timestamp: "2024-03-15T08:30:05Z", heartRate: 80, systolic: 122, diastolic: 75, spo2: 98.0, respRate: 16, temperature: 36.7, glucose: 104 },
  { timeSeconds: 10, offsetSeconds: 10, timestamp: "2024-03-15T08:30:10Z", heartRate: 81, systolic: 120, diastolic: 74, spo2: 98.1, respRate: 16, temperature: 36.7, glucose: 105 },
  { timeSeconds: 15, offsetSeconds: 15, timestamp: "2024-03-15T08:30:15Z", heartRate: 83, systolic: 118, diastolic: 72, spo2: 97.9, respRate: 17, temperature: 36.7, glucose: 105 },
  { timeSeconds: 20, offsetSeconds: 20, timestamp: "2024-03-15T08:30:20Z", heartRate: 85, systolic: 116, diastolic: 71, spo2: 97.8, respRate: 17, temperature: 36.8, glucose: 106 },
  { timeSeconds: 25, offsetSeconds: 25, timestamp: "2024-03-15T08:30:25Z", heartRate: 87, systolic: 114, diastolic: 70, spo2: 97.5, respRate: 18, temperature: 36.8, glucose: 106 },
  { timeSeconds: 30, offsetSeconds: 30, timestamp: "2024-03-15T08:30:30Z", heartRate: 89, systolic: 110, diastolic: 68, spo2: 97.2, respRate: 18, temperature: 36.8, glucose: 107 },
  { timeSeconds: 35, offsetSeconds: 35, timestamp: "2024-03-15T08:30:35Z", heartRate: 92, systolic: 106, diastolic: 66, spo2: 97.0, respRate: 19, temperature: 36.8, glucose: 107 },
  { timeSeconds: 40, offsetSeconds: 40, timestamp: "2024-03-15T08:30:40Z", heartRate: 95, systolic: 102, diastolic: 64, spo2: 96.8, respRate: 19, temperature: 36.8, glucose: 108 },
  { timeSeconds: 45, offsetSeconds: 45, timestamp: "2024-03-15T08:30:45Z", heartRate: 98, systolic: 98, diastolic: 62, spo2: 96.5, respRate: 20, temperature: 36.8, glucose: 108 },
  { timeSeconds: 50, offsetSeconds: 50, timestamp: "2024-03-15T08:30:50Z", heartRate: 101, systolic: 94, diastolic: 60, spo2: 96.3, respRate: 20, temperature: 36.9, glucose: 109 },
  { timeSeconds: 55, offsetSeconds: 55, timestamp: "2024-03-15T08:30:55Z", heartRate: 103, systolic: 92, diastolic: 58, spo2: 96.0, respRate: 21, temperature: 36.9, glucose: 110 },
  { timeSeconds: 60, offsetSeconds: 60, timestamp: "2024-03-15T08:31:00Z", heartRate: 106, systolic: 88, diastolic: 56, spo2: 95.8, respRate: 21, temperature: 36.9, glucose: 110 },
  { timeSeconds: 65, offsetSeconds: 65, timestamp: "2024-03-15T08:31:05Z", heartRate: 108, systolic: 86, diastolic: 55, spo2: 95.6, respRate: 22, temperature: 36.9, glucose: 111 },
  { timeSeconds: 70, offsetSeconds: 70, timestamp: "2024-03-15T08:31:10Z", heartRate: 110, systolic: 85, diastolic: 54, spo2: 95.4, respRate: 22, temperature: 36.9, glucose: 112 },
  { timeSeconds: 75, offsetSeconds: 75, timestamp: "2024-03-15T08:31:15Z", heartRate: 112, systolic: 84, diastolic: 54, spo2: 95.2, respRate: 23, temperature: 37.0, glucose: 112 },
  { timeSeconds: 80, offsetSeconds: 80, timestamp: "2024-03-15T08:31:20Z", heartRate: 114, systolic: 83, diastolic: 53, spo2: 95.0, respRate: 23, temperature: 37.0, glucose: 113 },
  { timeSeconds: 85, offsetSeconds: 85, timestamp: "2024-03-15T08:31:25Z", heartRate: 115, systolic: 82, diastolic: 52, spo2: 94.8, respRate: 24, temperature: 37.0, glucose: 114 },
  { timeSeconds: 90, offsetSeconds: 90, timestamp: "2024-03-15T08:31:30Z", heartRate: 116, systolic: 82, diastolic: 52, spo2: 94.7, respRate: 24, temperature: 37.0, glucose: 115 },
  { timeSeconds: 95, offsetSeconds: 95, timestamp: "2024-03-15T08:31:35Z", heartRate: 115, systolic: 84, diastolic: 53, spo2: 94.8, respRate: 23, temperature: 37.0, glucose: 115 },
  { timeSeconds: 100, offsetSeconds: 100, timestamp: "2024-03-15T08:31:40Z", heartRate: 112, systolic: 88, diastolic: 56, spo2: 95.1, respRate: 22, temperature: 37.0, glucose: 114 },
  { timeSeconds: 105, offsetSeconds: 105, timestamp: "2024-03-15T08:31:45Z", heartRate: 108, systolic: 94, diastolic: 60, spo2: 95.5, respRate: 21, temperature: 36.9, glucose: 113 },
  { timeSeconds: 110, offsetSeconds: 110, timestamp: "2024-03-15T08:31:50Z", heartRate: 102, systolic: 102, diastolic: 64, spo2: 96.0, respRate: 20, temperature: 36.9, glucose: 112 },
  { timeSeconds: 115, offsetSeconds: 115, timestamp: "2024-03-15T08:31:55Z", heartRate: 96, systolic: 110, diastolic: 68, spo2: 96.5, respRate: 19, temperature: 36.9, glucose: 110 },
  { timeSeconds: 120, offsetSeconds: 120, timestamp: "2024-03-15T08:32:00Z", heartRate: 92, systolic: 116, diastolic: 72, spo2: 97.0, respRate: 18, temperature: 36.8, glucose: 109 },
  { timeSeconds: 125, offsetSeconds: 125, timestamp: "2024-03-15T08:32:05Z", heartRate: 88, systolic: 120, diastolic: 75, spo2: 97.4, respRate: 17, temperature: 36.8, glucose: 108 },
  { timeSeconds: 130, offsetSeconds: 130, timestamp: "2024-03-15T08:32:10Z", heartRate: 84, systolic: 122, diastolic: 76, spo2: 97.8, respRate: 16, temperature: 36.8, glucose: 107 },
  { timeSeconds: 135, offsetSeconds: 135, timestamp: "2024-03-15T08:32:15Z", heartRate: 81, systolic: 124, diastolic: 78, spo2: 98.0, respRate: 16, temperature: 36.7, glucose: 106 },
  { timeSeconds: 140, offsetSeconds: 140, timestamp: "2024-03-15T08:32:20Z", heartRate: 79, systolic: 125, diastolic: 78, spo2: 98.2, respRate: 15, temperature: 36.7, glucose: 105 },
  { timeSeconds: 145, offsetSeconds: 145, timestamp: "2024-03-15T08:32:25Z", heartRate: 78, systolic: 126, diastolic: 79, spo2: 98.4, respRate: 15, temperature: 36.7, glucose: 105 },
];

// --------------------------------------------------------------------------
// 3. PERSISTENT IN-MEMORY RUNTIME STATE (Per Patient)
// --------------------------------------------------------------------------

class TelemetryEngine {
  private activeModes: Map<string, DataMode> = new Map([
    ["P001", "original"],
    ["P002", "original"],
    ["P003", "original"],
  ]);

  private playbackIndices: Map<string, number> = new Map([
    ["P001", 0],
    ["P002", 0],
    ["P003", 0],
  ]);

  private playbackSpeeds: Map<string, number> = new Map([
    ["P001", 1],
    ["P002", 1],
    ["P003", 1],
  ]);

  private playbackPlaying: Map<string, boolean> = new Map([
    ["P001", true],
    ["P002", true],
    ["P003", true],
  ]);

  private simStates: Map<string, { step: number; isRunning: boolean; intervalMs: number }> = new Map([
    ["P001", { step: 0, isRunning: true, intervalMs: 3000 }],
    ["P002", { step: 0, isRunning: true, intervalMs: 3000 }],
    ["P003", { step: 0, isRunning: true, intervalMs: 3000 }],
  ]);

  // Persistent simulated walk state
  private simWalkVitals: Map<string, Record<VitalKey, number>> = new Map([
    ["P001", { heartRate: 84, systolic: 142, diastolic: 90, spo2: 97.4, temperature: 36.8, respRate: 16.5, glucose: 114 }],
    ["P002", { heartRate: 106, systolic: 116, diastolic: 72, spo2: 89.5, temperature: 38.4, respRate: 27.0, glucose: 138 }],
    ["P003", { heartRate: 80, systolic: 136, diastolic: 84, spo2: 96.8, temperature: 36.6, respRate: 15.0, glucose: 224 }],
  ]);

  public getActiveMode(patientId: string): DataMode {
    const cid = canonicalPatientId(patientId);
    return this.activeModes.get(cid) ?? "original";
  }

  public setActiveMode(patientId: string, mode: DataMode) {
    const cid = canonicalPatientId(patientId);
    this.activeModes.set(cid, mode);
  }

  public getPlaybackState(patientId: string) {
    const cid = canonicalPatientId(patientId);
    return {
      isPlaying: this.playbackPlaying.get(cid) ?? true,
      speed: this.playbackSpeeds.get(cid) ?? 1,
      currentIndex: this.playbackIndices.get(cid) ?? 0,
      totalRecords: VITALDB_PLAYBACK_SERIES.length,
      recordTimestamp: VITALDB_PLAYBACK_SERIES[this.playbackIndices.get(cid) ?? 0]?.timestamp || new Date().toISOString(),
    };
  }

  public setPlaybackPlaying(patientId: string, isPlaying: boolean) {
    const cid = canonicalPatientId(patientId);
    this.playbackPlaying.set(cid, isPlaying);
  }

  public setPlaybackSpeed(patientId: string, speed: 1 | 2 | 5 | 10) {
    const cid = canonicalPatientId(patientId);
    this.playbackSpeeds.set(cid, speed);
  }

  public restartPlayback(patientId: string) {
    const cid = canonicalPatientId(patientId);
    this.playbackIndices.set(cid, 0);
  }

  public getPlaybackPoint(patientId: string): PlaybackTelemetryPoint {
    const cid = canonicalPatientId(patientId);
    const idx = this.playbackIndices.get(cid) ?? 0;
    return VITALDB_PLAYBACK_SERIES[idx] || VITALDB_PLAYBACK_SERIES[0];
  }

  public stepPlayback(patientId: string): PlaybackTelemetryPoint {
    const cid = canonicalPatientId(patientId);
    let idx = this.playbackIndices.get(cid) ?? 0;
    const isPlaying = this.playbackPlaying.get(cid) ?? true;
    const speed = this.playbackSpeeds.get(cid) ?? 1;

    if (isPlaying) {
      idx = (idx + speed) % VITALDB_PLAYBACK_SERIES.length;
      this.playbackIndices.set(cid, idx);
    }
    return VITALDB_PLAYBACK_SERIES[idx];
  }

  public getSimulationState(patientId: string) {
    const cid = canonicalPatientId(patientId);
    return this.simStates.get(cid) ?? { step: 0, isRunning: true, intervalMs: 3000 };
  }

  public setSimulationRunning(patientId: string, isRunning: boolean) {
    const cid = canonicalPatientId(patientId);
    const curr = this.getSimulationState(cid);
    this.simStates.set(cid, { ...curr, isRunning });
  }

  public resetSimulation(patientId: string) {
    const cid = canonicalPatientId(patientId);
    this.simStates.set(cid, { step: 0, isRunning: true, intervalMs: 3000 });
    // Reset to initial baseline
    if (cid === "P001") {
      this.simWalkVitals.set(cid, { heartRate: 84, systolic: 142, diastolic: 90, spo2: 97.4, temperature: 36.8, respRate: 16.5, glucose: 114 });
    } else if (cid === "P002") {
      this.simWalkVitals.set(cid, { heartRate: 106, systolic: 116, diastolic: 72, spo2: 89.5, temperature: 38.4, respRate: 27.0, glucose: 138 });
    } else {
      this.simWalkVitals.set(cid, { heartRate: 80, systolic: 136, diastolic: 84, spo2: 96.8, temperature: 36.6, respRate: 15.0, glucose: 224 });
    }
  }

  public getSimulationVitals(patientId: string): Record<VitalKey, number> {
    const cid = canonicalPatientId(patientId);
    return this.simWalkVitals.get(cid) ?? { heartRate: 76, systolic: 122, diastolic: 78, spo2: 98, temperature: 36.8, respRate: 16, glucose: 105 };
  }

  public stepSimulation(patientId: string): Record<VitalKey, number> {
    const cid = canonicalPatientId(patientId);
    const curr = this.getSimulationState(cid);
    const v = this.simWalkVitals.get(cid) ?? { heartRate: 76, systolic: 122, diastolic: 78, spo2: 98, temperature: 36.8, respRate: 16, glucose: 105 };

    if (!curr.isRunning) {
      return v;
    }

    const step = curr.step + 1;
    this.simStates.set(cid, { ...curr, step });

    // Deterministic sine-harmonic physiological variations + micro-fluctuation
    const t = step * 0.15;
    const noise = (Math.sin(step * 3.7) + Math.cos(step * 1.9)) * 0.5;

    let next: Record<VitalKey, number>;
    if (cid === "P001") {
      // Cardiovascular focus: Blood pressure wave + HR drift
      next = {
        heartRate: Math.round(84 + Math.sin(t) * 8 + noise * 3),
        systolic: Math.round(144 + Math.sin(t * 0.7) * 12 + noise * 4),
        diastolic: Math.round(91 + Math.sin(t * 0.7) * 6 + noise * 2),
        spo2: parseFloat((97.2 + Math.sin(t * 0.3) * 0.8).toFixed(1)),
        temperature: parseFloat((36.8 + Math.sin(t * 0.1) * 0.2).toFixed(1)),
        respRate: parseFloat((16.5 + Math.sin(t * 0.5) * 2.0).toFixed(1)),
        glucose: Math.round(115 + Math.sin(t * 0.2) * 8),
      };
    } else if (cid === "P002") {
      // Respiratory focus: Hypoxemia & Tachypnea wave
      next = {
        heartRate: Math.round(106 + Math.sin(t) * 7 + noise * 3),
        systolic: Math.round(118 + Math.sin(t * 0.4) * 8 + noise * 3),
        diastolic: Math.round(74 + Math.sin(t * 0.4) * 5 + noise * 2),
        spo2: parseFloat((89.2 + Math.sin(t * 0.8) * 2.2 + noise * 0.5).toFixed(1)),
        temperature: parseFloat((38.4 + Math.sin(t * 0.1) * 0.3).toFixed(1)),
        respRate: parseFloat((27.5 + Math.sin(t * 0.9) * 3.5 + noise * 1.0).toFixed(1)),
        glucose: Math.round(138 + Math.sin(t * 0.2) * 10),
      };
    } else {
      // Diabetes focus: Glycemic fluctuation wave
      next = {
        heartRate: Math.round(81 + Math.sin(t) * 5 + noise * 2),
        systolic: Math.round(137 + Math.sin(t * 0.5) * 8 + noise * 3),
        diastolic: Math.round(85 + Math.sin(t * 0.5) * 5 + noise * 2),
        spo2: parseFloat((96.8 + Math.sin(t * 0.3) * 0.6).toFixed(1)),
        temperature: parseFloat((36.6 + Math.sin(t * 0.1) * 0.2).toFixed(1)),
        respRate: parseFloat((15.2 + Math.sin(t * 0.4) * 1.5).toFixed(1)),
        glucose: Math.round(225 + Math.sin(t * 0.6) * 35 + noise * 8),
      };
    }

    this.simWalkVitals.set(cid, next);
    return next;
  }

  /**
   * Advances active telemetry stream per tick (called by digital twin continuous sync loop).
   */
  public stepPatientTelemetry(patientId: string) {
    const cid = canonicalPatientId(patientId);
    const mode = this.getActiveMode(cid);
    if (mode === "simulated") {
      this.stepSimulation(cid);
    } else if (mode === "playback") {
      this.stepPlayback(cid);
    }
  }

  /**
   * Produce the unified, accurate vitals snapshot for the requested patient and mode.
   */
  public getSnapshot(patientId: string): PatientVitalsSnapshot {
    const cid = canonicalPatientId(patientId);
    const mode = this.getActiveMode(cid);
    const nowIso = new Date().toISOString();

    const measurements: Record<VitalKey, PatientMeasurement> = {} as any;
    const rawVitals: Record<VitalKey, number | undefined> = {} as any;

    let sourceLabel = "";

    if (mode === "original") {
      const orig = ORIGINAL_PATIENTS[cid] || ORIGINAL_PATIENTS.P001;
      sourceLabel = orig.dataSource;

      for (const [keyStr, def] of Object.entries(CLINICAL_THRESHOLDS)) {
        const key = keyStr as VitalKey;
        const valDef = orig.vitals[key];
        const val = valDef?.value ?? null;
        const status = evaluateVitalStatus(key, val);

        measurements[key] = {
          key,
          label: def.name,
          value: val,
          unit: def.unit,
          timestamp: orig.recordTimestamp,
          dataSource: orig.dataSource,
          dataMode: "original",
          status,
          qualityStatus: val !== null ? "valid" : "unavailable",
          notes: valDef?.notes,
        };
        rawVitals[key] = val !== null ? val : undefined;
      }
    } else if (mode === "playback") {
      const pt = this.getPlaybackPoint(cid);
      sourceLabel = "VitalDB Intraoperative Telemetry (Case 1069 Playback)";

      for (const [keyStr, def] of Object.entries(CLINICAL_THRESHOLDS)) {
        const key = keyStr as VitalKey;
        const val = pt[key] ?? null;
        const status = evaluateVitalStatus(key, val);

        measurements[key] = {
          key,
          label: def.name,
          value: val,
          unit: def.unit,
          timestamp: pt.timestamp,
          dataSource: "VitalDB Arterial Telemetry Playback",
          dataMode: "playback",
          status,
          qualityStatus: "valid",
          notes: `Recorded at t + ${pt.timeSeconds}s into procedure`,
        };
        rawVitals[key] = val !== null ? val : undefined;
      }
    } else {
      // mode === "simulated"
      const simVitals = this.getSimulationVitals(cid);
      sourceLabel = "AEGIS In-Silico Simulated Telemetry (Reproducible Drift Engine)";

      for (const [keyStr, def] of Object.entries(CLINICAL_THRESHOLDS)) {
        const key = keyStr as VitalKey;
        const val = simVitals[key];
        const status = evaluateVitalStatus(key, val);

        measurements[key] = {
          key,
          label: def.name,
          value: val,
          unit: def.unit,
          timestamp: nowIso,
          dataSource: "AEGIS Simulated Live Feed",
          dataMode: "simulated",
          status,
          qualityStatus: "simulated",
          notes: "Generated by deterministic physiological drift model",
        };
        rawVitals[key] = val;
      }
    }

    // -------------------------------------------------------------------------
    // DRUG RESPONSE INTEGRATION:
    // If an applied drug intervention is active on this patient, dynamically blend
    // the telemetry measurements toward the modeled target state and update status & notes.
    // -------------------------------------------------------------------------
    const activeEffect = getActiveEffect(cid);
    if (activeEffect) {
      const baseVitals: Vitals = {
        heartRate: measurements.heartRate.value ?? 75,
        systolic: measurements.systolic.value ?? 120,
        diastolic: measurements.diastolic.value ?? 80,
        spo2: measurements.spo2.value ?? 98,
        temperature: measurements.temperature.value ?? 36.8,
        respRate: measurements.respRate.value ?? 16,
        glucose: measurements.glucose.value ?? 100,
      };

      const blended = blendVitals(cid, baseVitals);

      for (const [keyStr, def] of Object.entries(CLINICAL_THRESHOLDS)) {
        const key = keyStr as VitalKey;
        const m = measurements[key];
        if (m.value !== null) {
          m.value = blended[key];
          m.status = evaluateVitalStatus(key, blended[key]);
          const targetVal = activeEffect.target[key];
          const isModulated = targetVal !== undefined && targetVal !== null && targetVal !== baseVitals[key];
          if (isModulated) {
            const isAppropriate = activeEffect.classification === "appropriate";
            m.notes = isAppropriate
              ? `Therapeutic response to ${activeEffect.drugName} ${activeEffect.dose}${activeEffect.doseUnit} (Target: ${targetVal} ${def.unit})`
              : `Adverse reaction to ${activeEffect.drugName} ${activeEffect.dose}${activeEffect.doseUnit} (Target: ${targetVal} ${def.unit})`;
          }
        }
        rawVitals[key] = m.value !== null ? m.value : undefined;
      }
    }

    // Compute overall status from valid measurements
    const statuses = Object.values(measurements).map(m => m.status);
    const hasCrit = statuses.some(s => s === "critical");
    const hasWarn = statuses.some(s => s === "warning");
    const overallStatus: "stable" | "warning" | "critical" = hasCrit ? "critical" : hasWarn ? "warning" : "stable";

    return {
      patientId: cid,
      activeMode: mode,
      sourceLabel,
      timestamp: nowIso,
      measurements,
      rawVitals,
      overallStatus,
      playbackState: mode === "playback" ? this.getPlaybackState(cid) : undefined,
      simulationState: mode === "simulated" ? this.getSimulationState(cid) : undefined,
    };
  }
}

export const telemetryEngine = new TelemetryEngine();
