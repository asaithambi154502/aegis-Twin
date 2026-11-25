/**
 * Drug simulation engine — in-silico drug/dose response on the virtual patient.
 *
 * Simulation rules are reference-based (standard pharmacology relationships) and
 * clearly labelled as a research prototype — NOT real clinical prescribing advice.
 */
import type { Vitals } from "./vitals";
import { clamp } from "./vitals";
import { computeOrganScores, type OrganScores } from "./risk";

export type PatientCategory = "P001" | "P002" | "P003" | "ALL";
export type DoseUnit = "mg" | "mcg" | "U";

export type DrugEntry = {
  name: string;
  aliases?: string[];
  category: string;
  patientCategory: PatientCategory;
  unit: DoseUnit;
  minDose: number;
  maxDose: number; // therapeutic range upper bound
  standardDose: number;
  description: string;
  modelStatus: "validated" | "unvalidated";
  unvalidatedReason?: string;
  // Vital effect multipliers at the standard dose (1.0 = standard therapeutic dose)
  effects: Partial<Record<keyof Vitals, (v: number, doseFactor: number) => number>>;
};

export type PatientFactors = {
  age: number;
  sex?: string;
  weight?: number | null;
  diseases?: string | null;
  currentMedications?: string | null;
};

export const drugCatalog: DrugEntry[] = [
  // --- P001: Cardiovascular Candidates ---
  {
    name: "Metoprolol",
    category: "Beta-blocker",
    patientCategory: "P001",
    unit: "mg",
    minDose: 25,
    maxDose: 100,
    standardDose: 50,
    description: "Beta-1 selective adrenergic antagonist; reduces heart rate, myocardial contractility, and blood pressure.",
    modelStatus: "validated",
    effects: {
      heartRate: (v, f) => v * (1 - 0.14 * f),
      systolic: (v, f) => v * (1 - 0.09 * f),
      diastolic: (v, f) => v * (1 - 0.08 * f),
      respRate: (v, f) => v * (1 - 0.02 * f),
    },
  },
  {
    name: "Lisinopril",
    category: "ACE inhibitor",
    patientCategory: "P001",
    unit: "mg",
    minDose: 5,
    maxDose: 40,
    standardDose: 10,
    description: "Angiotensin-converting enzyme inhibitor; reduces vascular resistance, blood pressure, and cardiac afterload.",
    modelStatus: "validated",
    effects: {
      systolic: (v, f) => v * (1 - 0.12 * f),
      diastolic: (v, f) => v * (1 - 0.10 * f),
      heartRate: (v, f) => v * (1 - 0.03 * f),
    },
  },
  {
    name: "Furosemide",
    category: "Loop diuretic",
    patientCategory: "P001",
    unit: "mg",
    minDose: 20,
    maxDose: 80,
    standardDose: 40,
    description: "High-ceiling loop diuretic; promotes natriuresis, lowering plasma volume, venous return, and blood pressure.",
    modelStatus: "validated",
    effects: {
      systolic: (v, f) => v * (1 - 0.10 * f),
      diastolic: (v, f) => v * (1 - 0.09 * f),
      respRate: (v, f) => v * (1 - 0.05 * f),
    },
  },

  // --- P002: Respiratory Candidates ---
  {
    name: "Albuterol",
    category: "Bronchodilator (Beta-2 agonist)",
    patientCategory: "P002",
    unit: "mg",
    minDose: 1,
    maxDose: 5,
    standardDose: 2.5,
    description: "Short-acting beta-2 agonist; relaxes bronchial smooth muscle, improving ventilation and SpO₂ with mild tachycardic reflex.",
    modelStatus: "validated",
    effects: {
      spo2: (v, f) => clamp(v + 3.5 * f, 0, 100),
      respRate: (v, f) => v * (1 - 0.08 * f),
      heartRate: (v, f) => v * (1 + 0.07 * f),
    },
  },
  {
    name: "Budesonide",
    category: "Inhaled corticosteroid",
    patientCategory: "P002",
    unit: "mcg",
    minDose: 200,
    maxDose: 800,
    standardDose: 400,
    description: "Potent glucocorticoid for airway mucosal inflammation and maintenance therapy.",
    modelStatus: "unvalidated",
    unvalidatedReason: "Drug-response simulation unavailable — model/data not validated. Inhaled corticosteroids act through nuclear receptor gene expression over days to weeks; acute single-dose telemetry differential models are not clinically validated in AEGIS.",
    effects: {},
  },

  // --- P003: Diabetes Candidates ---
  {
    name: "Insulin",
    aliases: ["Insulin (Regular)", "Regular Insulin"],
    category: "Pancreatic Hormone / Antidiabetic",
    patientCategory: "P003",
    unit: "U",
    minDose: 2,
    maxDose: 20,
    standardDose: 10,
    description: "Exogenous regular insulin; facilitates peripheral cellular glucose uptake and suppresses hepatic gluconeogenesis.",
    modelStatus: "validated",
    effects: {
      glucose: (v, f) => v * (1 - 0.30 * f),
      heartRate: (v, f) => v * (1 + 0.02 * Math.max(0, f - 1)),
    },
  },
  {
    name: "Metformin",
    category: "Biguanide Antidiabetic",
    patientCategory: "P003",
    unit: "mg",
    minDose: 500,
    maxDose: 2000,
    standardDose: 1000,
    description: "Oral biguanide; suppresses basal hepatic glucose output and improves peripheral insulin sensitivity without provoking acute hypoglycemia.",
    modelStatus: "unvalidated",
    unvalidatedReason: "Drug-response simulation unavailable — model/data not validated. Chronic biguanide therapeutic response requires longitudinal glycemic monitoring (HbA1c); rapid acute vital differential model is unvalidated.",
    effects: {},
  },

  // --- General Supportive / Adjunct ---
  {
    name: "Paracetamol",
    category: "Antipyretic / Analgesic",
    patientCategory: "ALL",
    unit: "mg",
    minDose: 250,
    maxDose: 1000,
    standardDose: 500,
    description: "Central cyclooxygenase inhibitor; reduces febrile setpoint. Excessive doses induce hepatocyte oxidative stress.",
    modelStatus: "validated",
    effects: {
      temperature: (v, f) => v - 0.9 * f,
      heartRate: (v, f) => v * (1 - 0.02 * f),
    },
  },
];

export type SimAlert = {
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  recommendation: string;
};

export type SimulationResult = {
  drug: DrugEntry;
  dose: number;
  beforeState: Vitals;
  afterState: Vitals;
  state30m: Vitals;
  state60m: Vitals;
  organRisks: OrganScores;
  organRisksBefore: OrganScores;
  classification: "appropriate" | "adverse" | "unknown";
  riskLevel: "Low" | "Medium" | "High";
  alerts: SimAlert[];
};

export function findDrug(name: string): DrugEntry | undefined {
  const q = name.trim().toLowerCase();
  return drugCatalog.find(
    d =>
      d.name.toLowerCase() === q ||
      d.name.toLowerCase().startsWith(q) ||
      d.aliases?.some(a => a.toLowerCase() === q || a.toLowerCase().startsWith(q))
  );
}

export function getDrugsForPatient(patientIdOrCategory: string): DrugEntry[] {
  const id = patientIdOrCategory.toUpperCase();
  let category: PatientCategory = "ALL";
  if (id.includes("001") || id.includes("CARDIO")) category = "P001";
  else if (id.includes("002") || id.includes("RESP")) category = "P002";
  else if (id.includes("003") || id.includes("DIABET") || id.includes("READM")) category = "P003";

  if (category === "ALL") return drugCatalog;
  return drugCatalog.filter(d => d.patientCategory === category || d.patientCategory === "ALL");
}

export function validateDrugDose(
  drugName: string,
  dose: number,
  unit?: string
): { valid: boolean; error?: string } {
  const drug = findDrug(drugName);
  if (!drug) {
    return { valid: false, error: `Clinical agent "${drugName}" not recognized in catalog.` };
  }
  if (typeof dose !== "number" || isNaN(dose) || dose <= 0) {
    return { valid: false, error: "Dosage must be a positive numerical quantity." };
  }
  if (unit && unit !== drug.unit) {
    return { valid: false, error: `Invalid unit "${unit}". Expected "${drug.unit}" for ${drug.name}.` };
  }
  if (dose > drug.maxDose * 2.5) {
    return {
      valid: false,
      error: `Dosage ${dose} ${drug.unit} exceeds toxic ceiling (${drug.maxDose * 2.5} ${drug.unit}). Simulation blocked for patient safety.`,
    };
  }
  return { valid: true };
}

export function simulateDrug(
  patientId: string,
  drugName: string,
  dose: number,
  current: Vitals,
  patient: PatientFactors | number
): SimulationResult {
  const patientFactors: PatientFactors = typeof patient === "number" ? { age: patient } : patient;
  const { age, sex = "Unknown", weight, diseases, currentMedications = "" } = patientFactors;
  const diseasesList = (diseases ?? "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  const medicationText = (currentMedications ?? "").toLowerCase();
  const weightKg = weight && weight > 0 ? weight : 70; // fallback to standard weight if missing
  const drug = findDrug(drugName);

  if (!drug) {
    // Unknown drug → treat as potentially adverse: no reliable effect model exists
    const alerts: SimAlert[] = [
      {
        severity: "critical",
        title: `Unknown drug: "${drugName}" not in the reference catalog`,
        detail: "No validated pharmacological effect model exists for this agent in the simulation engine.",
        recommendation: "Do not administer. Verify drug identity in the formulary and cross-check with clinical pharmacy before any in-silico or real intervention.",
      },
    ];
    return {
      drug: {
        name: drugName,
        category: "Unknown",
        patientCategory: "ALL",
        unit: "mg",
        minDose: 0,
        maxDose: 0,
        standardDose: 0,
        description: "Not in catalog",
        modelStatus: "unvalidated",
        effects: {},
      },
      dose,
      beforeState: current,
      afterState: { ...current },
      state30m: { ...current },
      state60m: { ...current },
      organRisks: computeOrganScores(current, age),
      organRisksBefore: computeOrganScores(current, age),
      classification: "adverse",
      riskLevel: "High",
      alerts,
    };
  }

  // Check if drug simulation model is unvalidated
  if (drug.modelStatus === "unvalidated") {
    const alerts: SimAlert[] = [
      {
        severity: "warning",
        title: `Drug-response simulation unavailable — model/data not validated`,
        detail: drug.unvalidatedReason || `Pharmacodynamic response model for ${drug.name} has not been validated on patient cohort ${patientId}.`,
        recommendation: "Research prototype notice: In-silico dynamic simulation is restricted to agents with peer-reviewed mathematical differential models.",
      },
    ];
    return {
      drug,
      dose,
      beforeState: current,
      afterState: { ...current },
      state30m: { ...current },
      state60m: { ...current },
      organRisks: computeOrganScores(current, age),
      organRisksBefore: computeOrganScores(current, age),
      classification: "unknown",
      riskLevel: "Low",
      alerts,
    };
  }

  // Adjust dose factor by weight (standard = 70kg)
  const weightAdj = weightKg / 70;
  // Use standardDose as baseline for 1.0 factor, capped by maxDose
  const baselineStandard = drug.standardDose || drug.maxDose;
  const adjustedMaxDose = drug.maxDose * weightAdj;
  const adjustedMinDose = drug.minDose * weightAdj;

  const doseFactor = dose / (baselineStandard * weightAdj);
  const overDose = dose > adjustedMaxDose;
  const underDose = dose < adjustedMinDose;
  const hasDiabetes = diseasesList.some(d => d.includes("diabet")) || medicationText.includes("insulin");
  const hasRespiratoryDisease = diseasesList.some(d => d.includes("asthma") || d.includes("copd") || d.includes("bronch") || d.includes("covid") || d.includes("pneumon"));
  const hasHypertension = diseasesList.some(d => d.includes("hypertension") || d.includes("high blood") || d.includes("pressure") || d.includes("cardio") || d.includes("heart"));
  const hasVolumeOverload = diseasesList.some(d => d.includes("edema") || d.includes("heart failure") || d.includes("fluid"));

  let after: Vitals = { ...current };
  const alerts: SimAlert[] = [];

  // Simulate time-based response (30m, 60m)
  const peak = { ...current };
  if (Object.keys(drug.effects).length > 0) {
    for (const k of Object.keys(vitalLabels) as VitalKey[]) {
      (peak as any)[k] = applyEffect(drug.effects[k], (current as any)[k], doseFactor);
    }
  }

  // Indication normalization toward reference values
  const normalization = Math.min(0.45, 0.18 + doseFactor * 0.18);
  if (drug.name === "Metoprolol" && (hasHypertension || current.heartRate > 100)) {
    peak.heartRate = blendTo(peak.heartRate, 75, normalization);
    peak.systolic = blendTo(peak.systolic, 120, normalization);
    peak.diastolic = blendTo(peak.diastolic, 78, normalization);
  }
  if (drug.name === "Lisinopril" && hasHypertension) {
    peak.systolic = blendTo(peak.systolic, 120, normalization);
    peak.diastolic = blendTo(peak.diastolic, 78, normalization);
  }
  if (drug.name.includes("Insulin") && hasDiabetes) {
    peak.glucose = blendTo(peak.glucose, 100, normalization);
  }
  if (drug.name === "Albuterol" && hasRespiratoryDisease) {
    peak.spo2 = blendTo(peak.spo2, 98, normalization);
    peak.respRate = blendTo(peak.respRate, 16, normalization);
  }
  if (drug.name === "Paracetamol" && current.temperature > 37.5) {
    peak.temperature = blendTo(peak.temperature, 36.8, normalization);
  }
  if (drug.name === "Furosemide" && hasVolumeOverload) {
    peak.systolic = blendTo(peak.systolic, 120, normalization);
    peak.diastolic = blendTo(peak.diastolic, 78, normalization);
    peak.respRate = blendTo(peak.respRate, 16, normalization);
  }

  const state30m: Vitals = { ...current };
  const state60m: Vitals = { ...peak };
  for (const k of Object.keys(vitalLabels) as VitalKey[]) {
    (state30m as any)[k] = (current as any)[k] + ((peak as any)[k] - (current as any)[k]) * 0.6;
  }
  after = state60m;

  // Wrong-indication handling: a catalog drug can still be inappropriate for this patient.
  const mismatchReasons: string[] = [];
  if (drug.name.includes("Insulin") && !hasDiabetes) {
    mismatchReasons.push("no diabetes or glucose-lowering indication was found");
    after.glucose = clamp(after.glucose - 35 * Math.max(0.5, doseFactor), 20, 500);
  }
  if (drug.name === "Metoprolol" && !hasHypertension && current.heartRate <= 100) {
    mismatchReasons.push("the current heart rate and history do not support beta-blockade");
    after.heartRate = clamp(after.heartRate - 12 * Math.max(0.5, doseFactor), 30, 240);
    after.systolic = clamp(after.systolic - 8 * Math.max(0.5, doseFactor), 60, 280);
  }
  if (drug.name === "Lisinopril" && !hasHypertension && current.systolic <= 130) {
    mismatchReasons.push("blood pressure is already within the reference range");
    after.systolic = clamp(after.systolic - 14 * Math.max(0.5, doseFactor), 60, 280);
    after.diastolic = clamp(after.diastolic - 8 * Math.max(0.5, doseFactor), 30, 180);
  }
  if (drug.name === "Albuterol" && !hasRespiratoryDisease && current.spo2 >= 95) {
    mismatchReasons.push("no obstructive airway or oxygenation indication was found");
    after.heartRate = clamp(after.heartRate + 14 * Math.max(0.5, doseFactor), 30, 240);
  }
  if (drug.name === "Furosemide" && !hasVolumeOverload && current.systolic <= 130) {
    mismatchReasons.push("no fluid-overload indication was found");
    after.systolic = clamp(after.systolic - 12 * Math.max(0.5, doseFactor), 60, 280);
    after.glucose = clamp(after.glucose + 8 * Math.max(0.5, doseFactor), 20, 500);
  }
  if (mismatchReasons.length > 0) {
    alerts.push({
      severity: "warning",
      title: `Potentially inappropriate therapy — ${drug.name}`,
      detail: `Patient-specific screening found that ${mismatchReasons.join("; ")}. Predicted vitals include an adverse response from this mismatch.`,
      recommendation: "Do not apply until the indication, diagnosis, allergies, and medication reconciliation are clinically verified.",
    });
  }

  const organBefore = computeOrganScores(current, age);
  const organAfter = computeOrganScores(after, age);

  // Dose-related alerts
  if (overDose) {
    alerts.push({
      severity: "critical",
      title: `Overdose detected — ${dose} ${drug.unit} exceeds the ${drug.maxDose} ${drug.unit} therapeutic ceiling`,
      detail: `Administering ${doseFactor.toFixed(2)}× the reference dose produces amplified pharmacological strain and potential toxicity.`,
      recommendation: `Reduce dose to the ${drug.minDose}–${drug.maxDose} ${drug.unit} therapeutic range. Simulate the corrected dose before any clinical decision.`,
    });
  } else if (underDose) {
    alerts.push({
      severity: "warning",
      title: `Sub-therapeutic dose — ${dose} ${drug.unit} is below the ${drug.minDose} ${drug.unit} minimum`,
      detail: "The dose is unlikely to produce a clinically meaningful response.",
      recommendation: `Consider increasing the dose toward the ${drug.minDose}–${drug.maxDose} ${drug.unit} range if clinically indicated.`,
    });
  }

  // Drug-specific adverse checks
  if (drug.name === "Metoprolol" && hasRespiratoryDisease) {
    alerts.push({
      severity: "critical",
      title: "Beta-blocker high risk in respiratory condition",
      detail: `Subject has documented respiratory involvement. Beta-blockers can trigger bronchospasm or worsen ventilation.`,
      recommendation: "Consider selective beta-1 blocker at lowest dose or alternative antihypertensive.",
    });
  }

  if (drug.name.includes("Insulin") && after.glucose < 70) {
    alerts.push({
      severity: "critical",
      title: "Predicted hypoglycemia after insulin administration",
      detail: `Simulated glucose falls to ${Math.round(after.glucose)} mg/dL (below 70 mg/dL threshold).`,
      recommendation: "Reduce insulin dose and confirm pre-administration glucose. Have glucose rescue protocol ready.",
    });
  }
  if (drug.name === "Metoprolol" && current.heartRate < 60) {
    alerts.push({
      severity: "critical",
      title: "Beta-blocker contraindicated at current heart rate",
      detail: `Current HR is ${current.heartRate} bpm; further lowering risks dangerous bradycardia (predicted ${Math.round(after.heartRate)} bpm).`,
      recommendation: "Select an alternative agent. Review indication and consult cardiology.",
    });
  }
  if (drug.name === "Metoprolol" && current.heartRate > 120 && doseFactor > 1.5) {
    alerts.push({
      severity: "warning",
      title: "Aggressive beta-blockade on tachycardic patient",
      detail: `High dose factor (${doseFactor.toFixed(2)}×) on HR ${current.heartRate} bpm risks over-correction and hypotension.`,
      recommendation: "Titrate from a lower dose and re-simulate before escalating.",
    });
  }
  if (drug.name === "Paracetamol" && overDose) {
    alerts.push({
      severity: "critical",
      title: "Hepatotoxicity risk at supra-therapeutic paracetamol dose",
      detail: `Simulated liver stress rises due to dose ${dose} ${drug.unit} exceeding the 1000 mg ceiling.`,
      recommendation: "Never exceed 4 g/24 h in clinical practice. Reduce to ≤1000 mg per dose and re-simulate.",
    });
  }
  if (drug.name === "Albuterol" && current.heartRate > 110) {
    alerts.push({
      severity: "warning",
      title: "Tachycardia amplification risk with albuterol",
      detail: `Current HR ${current.heartRate} bpm; beta-2 agonism predicted to raise it further.`,
      recommendation: "Monitor cardiac rhythm closely; consider dose reduction or alternative bronchodilator.",
    });
  }

  // Organ deterioration alerts
  for (const key of ["heart", "lungs", "brain", "liver", "kidneys", "vessels"] as (keyof OrganScores)[]) {
    const drop = organBefore[key] - organAfter[key];
    if (drop > 20) {
      alerts.push({
        severity: "critical",
        title: `Predicted organ deterioration: ${capitalize(key)}`,
        detail: `Organ health score drops from ${organBefore[key].toFixed(0)} to ${organAfter[key].toFixed(0)} under the simulated regimen.`,
        recommendation: "Predicted physiological deterioration — do not administer without senior review. Re-simulate with adjusted drug/dose.",
      });
    } else if (drop > 8) {
      alerts.push({
        severity: "warning",
        title: `Predicted stress on ${capitalize(key)}`,
        detail: `Organ health score declines from ${organBefore[key].toFixed(0)} to ${organAfter[key].toFixed(0)}.`,
        recommendation: "Proceed with caution and continuous monitoring of the affected organ system.",
      });
    }
  }

  if (alerts.length === 0) {
    alerts.push({
      severity: "info",
      title: "Simulation predicts an appropriate response",
      detail: `No adverse vital or organ-level effects detected within the simulated window for ${drug.name} ${dose} ${drug.unit}.`,
      recommendation: "Predicted parameters remain within acceptable bounds. Confirm against full clinical picture before administration.",
    });
  }

  const criticalCount = alerts.filter(a => a.severity === "critical").length;
  const hasDoseProblem = overDose || underDose;
  let classification: SimulationResult["classification"];
  let riskLevel: SimulationResult["riskLevel"];
  if (criticalCount > 0 || hasDoseProblem) {
    classification = "adverse";
    riskLevel = criticalCount > 0 ? "High" : "Medium";
  } else {
    classification = "appropriate";
    riskLevel = alerts.some(a => a.severity === "warning") ? "Medium" : "Low";
  }

  return {
    drug,
    dose,
    beforeState: current,
    afterState: after,
    state30m,
    state60m,
    organRisks: organAfter,
    organRisksBefore: organBefore,
    classification,
    riskLevel,
    alerts,
  };
}

const vitalLabels: Record<keyof Vitals, string> = {
  heartRate: "Heart Rate",
  systolic: "Systolic BP",
  diastolic: "Diastolic BP",
  spo2: "SpO₂",
  temperature: "Temperature",
  respRate: "Respiratory Rate",
  glucose: "Glucose",
};
type VitalKey = keyof Vitals;

function applyEffect(
  fn: ((v: number, f: number) => number) | undefined,
  value: number,
  doseFactor: number
): number {
  if (!fn) return value;
  return clamp(fn(value, doseFactor), 0, 400);
}

function blendTo(value: number, target: number, factor: number): number {
  return Number((value + (target - value) * factor).toFixed(1));
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
