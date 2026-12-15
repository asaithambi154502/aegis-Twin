/**
 * AEGIS Shared Digital Twin Data Contract
 *
 * Canonical JSON contract consumed identically by:
 *   1. React + Three.js Web Dashboard
 *   2. Unity 6 Biomedical Digital Twin (AEGIS-Unity)
 *   3. Unreal Engine 5 Anatomical Visualisation (AEGIS-Unreal)
 *
 * Invariant: Observed state is strictly separated from estimated, predicted, and simulated states.
 * Neither Unity nor Unreal may overwrite observed patient measurements.
 */

export type TwinStateType = "observed" | "estimated" | "predicted" | "simulated";

export type OrganRiskLevel = "normal" | "warning" | "critical" | "insufficient_data";

export type OrganVisualisationStatus = "green" | "amber" | "red" | "grey";

export type CanonicalOrganId =
  | "heart"
  | "left_lung"
  | "right_lung"
  | "brain"
  | "liver"
  | "left_kidney"
  | "right_kidney"
  | "vessels";

export interface OrganState {
  organId: CanonicalOrganId;
  organName: string;
  system: string;
  physiologicalVariables: Record<string, number | string | null>;
  healthIndicators: {
    indicatorName: string;
    value: number | null;
    unit: string;
    referenceRange: string;
    formula: string;
    confidence: "High" | "Moderate" | "Low" | "Unavailable";
    insufficientReason?: string;
  };
  riskLevel: OrganRiskLevel;
  visualisationStatus: OrganVisualisationStatus;
  dataTimestamp: string;
  stateType: "observed" | "estimated" | "simulated";
}

export interface ObservedTwinState {
  timestamp: string;
  source: "sensor_telemetry" | "dataset_playback" | "clinical_intake";
  provenance: string;
  dataQuality: "valid" | "degraded" | "stale";
  vitals: {
    heartRate: number;
    systolic: number;
    diastolic: number;
    spo2: number;
    temperature: number;
    respRate: number;
    glucose: number;
  };
}

export interface EstimatedTwinState {
  timestamp: string;
  estimatorVersion: string;
  meanArterialPressure: number;
  cardiacOutput: number;
  strokeVolume: number;
  systemicVascularResistance: number;
  ratePressureProduct: number;
}

export interface PredictedTwinState {
  timestamp: string;
  compositeRiskScore: number;
  compositeRiskLevel: "Low" | "Medium" | "High";
  models: {
    cardiovascular?: { score: number; riskLevel: string; modelVersion: string };
    respiratory?: { score: number; riskLevel: string; modelVersion: string };
    diabetesReadmission?: { score: number; riskLevel: string; modelVersion: string };
  };
  disclaimer: string;
}

export interface OrganImpact {
  organId: CanonicalOrganId;
  organName: string;
  baselineValue: number | null;
  simulatedValue: number | null;
  deltaAbsolute: number | null;
  deltaPercent: number | null;
  unit: string;
  visualisationStatus: OrganVisualisationStatus;
  rationale: string;
}

export interface SimulationTimePointResponse {
  minute: number;
  heartRate: number;
  systolic: number;
  diastolic: number;
  meanArterialPressure: number;
  cardiacOutput: number;
  strokeVolume: number;
  systemicVascularResistance: number;
  drugPlasmaConc: number;
}

export interface SimulationUncertainty {
  method: string;
  confidenceInterval: string;
  mapLowerBoundMmHg: number[];
  mapUpperBoundMmHg: number[];
  hrLowerBoundBpm: number[];
  hrUpperBoundBpm: number[];
  sensitivityNotes: string[];
}

export interface SimulationResult {
  simulationId: string;
  patientId: string;
  drugId: string;
  drugName: string;
  dose: number;
  doseUnit: string;
  horizonMinutes: number;
  timePoints: number[];
  concentrationValues: number[];
  physiologicalResponses: SimulationTimePointResponse[];
  organImpacts: OrganImpact[];
  uncertainty: SimulationUncertainty;
  evidenceReferences: string[];
  modelVersion: string;
  scenarioClassification: "reference_validated" | "illustrative_research";
  isHypothetical: true;
  createdAt: string;
}

export interface PatientDigitalTwin {
  patientId: string;
  patientName: string;
  age: number;
  sex: "Male" | "Female";
  timestamp: string;
  observedState: ObservedTwinState;
  estimatedState: EstimatedTwinState;
  predictedState: PredictedTwinState;
  simulatedState: SimulationResult | null;
  organStates: OrganState[];
  simulationId: string | null;
  modelVersion: string;
}
