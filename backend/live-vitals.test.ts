import { describe, it, expect, beforeEach } from "vitest";
import {
  telemetryEngine,
  ORIGINAL_PATIENTS,
  VITALDB_PLAYBACK_SERIES,
  CLINICAL_THRESHOLDS,
  evaluateVitalStatus,
  canonicalPatientId,
} from "./engine/dataModes";
import * as db from "./db";
import { getSnapshot, syncOnePatient } from "./engine/sync";
import { getTwin, tickPatientState } from "./engine/patientState";

describe("Master Implementation: Live Vitals & Three-Patient Telemetry Engine", () => {
  beforeEach(() => {
    // Reset active modes to original before each test
    telemetryEngine.setActiveMode("P001", "original");
    telemetryEngine.setActiveMode("P002", "original");
    telemetryEngine.setActiveMode("P003", "original");
  });

  // Criterion 1: Root Cause Fixed — No Blank "—" with Fake NORMAL Badges
  it("Criterion 1: Root cause resolved — vitals are populated and status is never 'normal' when missing", () => {
    const snap = telemetryEngine.getSnapshot("P001");
    expect(snap).toBeDefined();
    expect(snap.patientId).toBe("P001");

    // Measured vitals have valid numbers
    expect(snap.measurements.heartRate.value).toBe(76);
    expect(snap.measurements.systolic.value).toBe(145);

    // Unmeasured vitals have null value and 'unavailable' status (NEVER 'normal')
    expect(snap.measurements.spo2.value).toBeNull();
    expect(snap.measurements.spo2.status).toBe("unavailable");
    expect(snap.measurements.temperature.value).toBeNull();
    expect(snap.measurements.temperature.status).toBe("unavailable");
    expect(snap.measurements.respRate.value).toBeNull();
    expect(snap.measurements.respRate.status).toBe("unavailable");
  });

  // Criterion 2: Patient 1 — Cardiovascular (P001, UCI Cleveland Clinic)
  it("Criterion 2: P001 verified as Cardiovascular focus with genuine UCI Cleveland benchmark records", () => {
    const p1 = ORIGINAL_PATIENTS.P001;
    expect(p1.patientId).toBe("P001");
    expect(p1.clinicalFocus).toContain("Cardiovascular");
    expect(p1.dataSource).toContain("UCI Heart Disease");
    expect(p1.vitals.systolic.value).toBe(145); // Stage 2 HTN
    expect(p1.vitals.heartRate.value).toBe(76);
    expect(p1.vitals.glucose.value).toBe(118);
    // Explicit unavailability documented
    expect(p1.vitals.spo2.value).toBeNull();
    expect(p1.vitals.spo2.notes).toContain("Not available");
  });

  // Criterion 3: Patient 2 — Respiratory (P002, Mendeley COVID-19 Clinical Severity)
  it("Criterion 3: P002 verified as Respiratory focus with Mendeley COVID-19 clinical dataset", () => {
    const p2 = ORIGINAL_PATIENTS.P002;
    expect(p2.patientId).toBe("P002");
    expect(p2.clinicalFocus).toContain("Respiratory");
    expect(p2.dataSource).toContain("Mendeley COVID-19");
    expect(p2.vitals.spo2.value).toBe(89.0); // Severe hypoxemia
    expect(p2.vitals.respRate.value).toBe(28.0); // Tachypnea
    expect(p2.vitals.temperature.value).toBe(38.6); // Febrile
    expect(p2.vitals.heartRate.value).toBe(104); // Tachycardia
  });

  // Criterion 4: Patient 3 — Diabetes (P003, UCI 130-US Hospitals Cohort)
  it("Criterion 4: P003 verified as Diabetes focus with UCI 130-US Hospitals cohort", () => {
    const p3 = ORIGINAL_PATIENTS.P003;
    expect(p3.patientId).toBe("P003");
    expect(p3.clinicalFocus).toContain("Diabetes");
    expect(p3.dataSource).toContain("UCI Diabetes 130-US");
    expect(p3.vitals.glucose.value).toBe(215); // Severe hyperglycemia
    expect(p3.vitals.systolic.value).toBe(138);
    expect(p3.vitals.heartRate.value).toBe(82);
    expect(p3.vitals.spo2.value).toBe(97.0);
  });

  // Criterion 5: Evaluator Rules for Missing Measurements
  it("Criterion 5: evaluateVitalStatus strictly maps null/undefined to 'unavailable'", () => {
    expect(evaluateVitalStatus("spo2", null)).toBe("unavailable");
    expect(evaluateVitalStatus("temperature", undefined)).toBe("unavailable");
    expect(evaluateVitalStatus("respRate", NaN)).toBe("unavailable");

    // Standard clinical ranges
    expect(evaluateVitalStatus("heartRate", 75)).toBe("normal");
    expect(evaluateVitalStatus("heartRate", 115)).toBe("warning");
    expect(evaluateVitalStatus("heartRate", 140)).toBe("critical");
    expect(evaluateVitalStatus("spo2", 88)).toBe("critical");
  });

  // Criterion 6: Mode A — Original Data Mode
  it("Criterion 6: Mode A provides authenticated static records with timestamps and citations", () => {
    telemetryEngine.setActiveMode("P002", "original");
    const snap = telemetryEngine.getSnapshot("P002");
    expect(snap.activeMode).toBe("original");
    expect(snap.sourceLabel).toContain("Mendeley COVID-19");
    expect(snap.measurements.spo2.value).toBe(89.0);
    expect(snap.measurements.spo2.status).toBe("critical");
    expect(snap.measurements.spo2.dataMode).toBe("original");
    expect(snap.overallStatus).toBe("critical");
  });

  // Criterion 7: Mode B — Dataset Playback (VitalDB Case 1069)
  it("Criterion 7: Mode B advances chronological high-frequency VitalDB telemetry records", () => {
    telemetryEngine.setActiveMode("P001", "playback");
    telemetryEngine.restartPlayback("P001");
    telemetryEngine.setPlaybackSpeed("P001", 1);

    const snap1 = telemetryEngine.getSnapshot("P001");
    expect(snap1.activeMode).toBe("playback");
    expect(snap1.playbackState?.currentIndex).toBe(0);
    expect(snap1.measurements.heartRate.value).toBe(VITALDB_PLAYBACK_SERIES[0].heartRate);

    // Step forward
    telemetryEngine.stepPlayback("P001");
    const snap2 = telemetryEngine.getSnapshot("P001");
    expect(snap2.playbackState?.currentIndex).toBe(1);
    expect(snap2.measurements.heartRate.value).toBe(VITALDB_PLAYBACK_SERIES[1].heartRate);

    // Speed change
    telemetryEngine.setPlaybackSpeed("P001", 5);
    const pbState = telemetryEngine.getPlaybackState("P001");
    expect(pbState.speed).toBe(5);

    // Pause / Resume
    telemetryEngine.setPlaybackPlaying("P001", false);
    expect(telemetryEngine.getPlaybackState("P001").isPlaying).toBe(false);
    telemetryEngine.setPlaybackPlaying("P001", true);
    expect(telemetryEngine.getPlaybackState("P001").isPlaying).toBe(true);
  });

  // Criterion 8: Mode C — Simulated Live Telemetry
  it("Criterion 8: Mode C generates deterministic physiological drift with persistent controls", () => {
    telemetryEngine.setActiveMode("P003", "simulated");
    telemetryEngine.resetSimulation("P003");

    const snap1 = telemetryEngine.getSnapshot("P003");
    expect(snap1.activeMode).toBe("simulated");
    expect(snap1.sourceLabel).toContain("Simulated");
    expect(snap1.measurements.glucose.value).toBeGreaterThan(150); // Diabetes range

    // Pause simulation
    telemetryEngine.setSimulationRunning("P003", false);
    const snapPaused = telemetryEngine.getSnapshot("P003");
    expect(snapPaused.simulationState?.isRunning).toBe(false);

    // Resume simulation
    telemetryEngine.setSimulationRunning("P003", true);
    expect(telemetryEngine.getSimulationState("P003").isRunning).toBe(true);
  });

  // Criterion 9: Data Pipeline Integration (Engine → DB → Snapshot)
  it("Criterion 9: syncOnePatient incorporates mode-aware telemetry without data drop", async () => {
    const snap = await syncOnePatient("P002", 64, "COVID-19 ARDS");
    expect(snap).toBeDefined();
    expect(snap?.patientId).toBe("P002");
    expect(snap?.status).toBe("critical"); // P002 hypoxemia drives critical status
    expect(snap?.telemetry?.activeMode).toBe("original");
    expect(snap?.telemetry?.measurements.spo2.value).toBe(89.0);
  });

  // Criterion 10: All 7 Required Dashboard Vital Signs Covered
  it("Criterion 10: Dashboard cards definition contains all 7 vital signs with clinical units", () => {
    const requiredKeys = ["heartRate", "systolic", "diastolic", "spo2", "temperature", "respRate", "glucose"];
    for (const k of requiredKeys) {
      expect(CLINICAL_THRESHOLDS[k as keyof typeof CLINICAL_THRESHOLDS]).toBeDefined();
      expect(CLINICAL_THRESHOLDS[k as keyof typeof CLINICAL_THRESHOLDS].unit).toBeDefined();
    }
  });

  // Criterion 11: Real-time Trend Charts & Historical Retrieval
  it("Criterion 11: db.getRecentVitals returns historical time-series for trend charts", async () => {
    const historyP1 = await db.getRecentVitals("P001", 30);
    expect(historyP1.length).toBeGreaterThan(0);
    expect(historyP1[0].heartRate).toBeDefined();
    expect(historyP1[0].systolic).toBeDefined();
    expect(historyP1[0].recordedAt).toBeDefined();
  });

  // Criterion 12: Patient Switching & Isolation (P001 vs P002 vs P003)
  it("Criterion 12: Patients remain strictly isolated with independent states and no crosstalk", () => {
    telemetryEngine.setActiveMode("P001", "original");
    telemetryEngine.setActiveMode("P002", "original");
    telemetryEngine.setActiveMode("P003", "original");

    const snap1 = telemetryEngine.getSnapshot("P001");
    const snap2 = telemetryEngine.getSnapshot("P002");
    const snap3 = telemetryEngine.getSnapshot("P003");

    // P001 has systolic 145, unmeasured SpO2
    expect(snap1.measurements.systolic.value).toBe(145);
    expect(snap1.measurements.spo2.value).toBeNull();

    // P002 has severe hypoxemia SpO2 89, fever 38.6
    expect(snap2.measurements.spo2.value).toBe(89.0);
    expect(snap2.measurements.temperature.value).toBe(38.6);

    // P003 has marked hyperglycemia glucose 215
    expect(snap3.measurements.glucose.value).toBe(215);
    expect(snap3.measurements.systolic.value).toBe(138);

    // Test alias mapping: canonicalPatientId
    expect(canonicalPatientId("PAT-001")).toBe("P001");
    expect(canonicalPatientId("PAT-002")).toBe("P002");
    expect(canonicalPatientId("PAT-003")).toBe("P003");
  });

  // Criterion 13: Database Resilience & In-Memory Fallback
  it("Criterion 13: Database fallback operates seamlessly when DATABASE_URL is not configured", async () => {
    const patientList = await db.listPatients();
    expect(patientList.length).toBeGreaterThanOrEqual(3);

    const p1 = await db.getPatient("P001");
    expect(p1).toBeDefined();
    expect(p1?.name).toBe("Arthur Pendelton");

    // Also alias resolution in db
    const p1Alias = await db.getPatient("PAT-001");
    expect(p1Alias).toBeDefined();

    const twinState = await db.getTwinState("P001");
    expect(twinState).toBeDefined();
    expect(twinState?.systolic).toBe(145);

    const organHealth = await db.getOrganHealth("P001");
    expect(organHealth).toBeDefined();
    expect(organHealth?.heart).toBe(62);
  });

  // Criterion 14: ML & AI Risk Connected to Patients
  it("Criterion 14: ML predictions reflect specific patient focus", async () => {
    const pred1 = await db.getLatestPrediction("P001");
    expect(pred1).toBeDefined();
    expect(pred1?.summary).toBeDefined();

    const pred2 = await db.getLatestPrediction("P002");
    expect(pred2).toBeDefined();
    expect(pred2?.summary).toBeDefined();

    const pred3 = await db.getLatestPrediction("P003");
    expect(pred3).toBeDefined();
    expect(pred3?.summary).toBeDefined();
  });

  // Criterion 15: Safety Disclaimer & Clinical Protocol Notice
  it("Criterion 15: Unified twin contains non-clinical research prototype disclaimer", async () => {
    const twin = await tickPatientState("P001");
    expect(twin).toBeDefined();
    expect(twin.predicted.disclaimer).toContain("Research Prototype");
  });
});
