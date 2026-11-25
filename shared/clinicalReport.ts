export type ReportVitalKey = "heartRate" | "systolic" | "diastolic" | "spo2" | "temperature" | "respRate" | "glucose";

export type ReportVitals = Record<ReportVitalKey, number>;
export type ReportOrganKey = "heart" | "lungs" | "brain" | "liver" | "kidneys" | "vessels";
export type ReportOrganScores = Record<ReportOrganKey, number>;

export type ReportPatient = {
  patientId: string;
  name: string;
  age: number;
  sex: string;
  weight?: number | null;
  height?: number | null;
  diseases?: string | null;
  currentMedications?: string | null;
};

export type ReportRisk = {
  score: number;
  level: "Low" | "Medium" | "High";
  updatedAt?: string | number | Date | null;
  features: Array<{ name: string; value: number | string; importance: number }>;
};

export type ReportSimulation = {
  id?: number | null;
  runAt?: string | number | Date | null;
  drugName: string;
  dose: number;
  doseUnit: string;
  classification: "appropriate" | "adverse" | "unknown";
  riskLevel: "Low" | "Medium" | "High";
  beforeState?: Partial<ReportVitals> | null;
  state30m?: Partial<ReportVitals> | null;
  state60m?: Partial<ReportVitals> | null;
  organRisks?: Partial<ReportOrganScores> | null;
  alerts?: Array<{ severity: string; title: string; detail?: string | null }> | null;
  applied?: "yes" | "no";
};

export type ClinicalReport = {
  patient: ReportPatient;
  vitals: ReportVitals;
  organScores: ReportOrganScores;
  risk: ReportRisk;
  latestSimulation: ReportSimulation | null;
  activeTherapy: { drugName: string; dose: number; doseUnit: string; classification: string } | null;
  alertCount: number;
  criticalAlertCount: number;
  generatedAt: Date;
};

const vitalKeys: ReportVitalKey[] = ["heartRate", "systolic", "diastolic", "spo2", "temperature", "respRate", "glucose"];
const organKeys: ReportOrganKey[] = ["heart", "lungs", "brain", "liver", "kidneys", "vessels"];

export function buildClinicalReport(input: {
  patient: ReportPatient;
  vitals: Partial<ReportVitals>;
  organScores?: Partial<ReportOrganScores> | null;
  risk?: Partial<ReportRisk> | null;
  simulations?: ReportSimulation[] | null;
  activeTherapy?: ClinicalReport["activeTherapy"];
  alerts?: Array<{ severity: string }> | null;
}): ClinicalReport {
  const vitals = Object.fromEntries(vitalKeys.map(key => [key, Number(input.vitals[key] ?? 0)])) as ReportVitals;
  const organScores = Object.fromEntries(organKeys.map(key => [key, Number(input.organScores?.[key] ?? 0)])) as ReportOrganScores;
  const latestSimulation = input.simulations?.[0] ?? null;
  const features = input.risk?.features ?? [];
  const score = Number(input.risk?.score ?? 0);
  const level = input.risk?.level ?? (score >= 70 ? "High" : score >= 40 ? "Medium" : "Low");
  const alerts = input.alerts ?? [];

  return {
    patient: input.patient,
    vitals,
    organScores,
    risk: { score, level, updatedAt: input.risk?.updatedAt ?? null, features },
    latestSimulation,
    activeTherapy: input.activeTherapy ?? null,
    alertCount: alerts.length,
    criticalAlertCount: alerts.filter(alert => alert.severity === "critical").length,
    generatedAt: new Date(),
  };
}

export function formatReportValue(key: ReportVitalKey, value: number): string {
  if (key === "temperature") return value.toFixed(1);
  if (key === "spo2") return value.toFixed(1);
  return Math.round(value).toString();
}
