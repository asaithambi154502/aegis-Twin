/**
 * Deterministic Organ Diagnostics, % Affected Calculator & Cross-Organ Cascade Engine
 *
 * Computes 0-100% severity, severity tier, provenance, primary live vital,
 * and upstream/downstream physiological cascade links for all 11 AEGIS organs.
 */

import type { LiveVitals, OrganKey } from "./VirtualPatient3D";

export type SeverityTier = "Normal" | "Mild" | "Moderate" | "Critical";
export type DataProvenance = "Observed" | "Model-Estimated" | "Unobserved";

export interface OrganDiagnosticResult {
  organKey: OrganKey;
  organName: string;
  affectedPercent: number;
  severityTier: SeverityTier;
  provenance: DataProvenance;
  primaryVitalLabel: string;
  primaryVitalValue: string;
  formula: string;
  referenceRange: string;
  cascadeTargets: OrganKey[];
  cascadeSummary: string;
  drugMechanismNote?: string;
}

export function getSeverityTier(pct: number): SeverityTier {
  if (pct >= 75) return "Critical";
  if (pct >= 50) return "Moderate";
  if (pct >= 25) return "Mild";
  return "Normal";
}

export function getSeverityColor(pct: number, provenance: DataProvenance): string {
  if (provenance === "Unobserved") return "#64748b";
  if (pct >= 75) return "#ef4444";
  if (pct >= 50) return "#f97316";
  if (pct >= 25) return "#f59e0b";
  return "#10b981";
}

function clampPct(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function computeAllOrganDiagnostics(
  vitals: LiveVitals,
  organIndicators?: Record<string, { status: string; value: number | null; unit: string }>,
  activeDrugName?: string | null
): Record<string, OrganDiagnosticResult> {
  const hr = vitals.heartRate || 74;
  const sbp = vitals.systolic || 122;
  const dbp = vitals.diastolic || 78;
  const map = Math.round((sbp + 2 * dbp) / 3);
  const spo2 = vitals.spo2 || 98.4;
  const rr = vitals.respRate || 16;
  const glucose = vitals.glucose || 118;
  const rpp = Math.round((hr * sbp) / 100);
  const cpp = Math.round(map - 10);

  // 1. Heart
  const heartLoad = Math.max(0, (rpp - 95) * 0.9) + Math.max(0, Math.abs(hr - 75) - 15) * 1.1;
  const heartPct = clampPct(heartLoad);

  // 2. Lungs (Left & Right)
  const spo2Drop = Math.max(0, 96 - spo2) * 8.5;
  const rrDev = Math.max(0, Math.abs(rr - 16) - 4) * 3.5;
  const lungPct = clampPct(spo2Drop + rrDev);

  // 3. Brain (CPP proxy)
  const cppDev = cpp < 60 ? (60 - cpp) * 2.8 : cpp > 85 ? (cpp - 85) * 1.6 : 0;
  const brainPct = clampPct(cppDev + (spo2 < 92 ? (92 - spo2) * 4 : 0));

  // 4. Liver (Unobserved if no LFTs)
  const liverInd = organIndicators?.liver;
  const liverObserved = liverInd && liverInd.status !== "insufficient_data" && liverInd.value != null;
  const liverPct = liverObserved ? 12 : 0;

  // 5. Kidneys (eGFR / MAP perfusion)
  const kidneyInd = organIndicators?.left_kidney;
  const egfr = kidneyInd?.value ?? 85;
  const mapPenalty = map < 65 ? (65 - map) * 3.0 : map > 110 ? (map - 110) * 1.1 : 0;
  const egfrPenalty = egfr < 90 ? (90 - egfr) * 0.75 : 0;
  const kidneyPct = clampPct(mapPenalty + egfrPenalty);

  // 6. Stomach & Intestines (Unobserved)
  const stomachInd = organIndicators?.stomach;
  const stomachObs = Boolean(stomachInd && stomachInd.status !== "insufficient_data");
  const intestinesInd = organIndicators?.intestines;
  const intestinesObs = Boolean(intestinesInd && intestinesInd.status !== "insufficient_data");

  // 7. Pancreas (Blood Glucose)
  const glucPenalty = glucose > 125 ? (glucose - 125) * 0.65 : glucose < 70 ? (70 - glucose) * 1.8 : 0;
  const pancreasPct = clampPct(glucPenalty);

  // 8. Blood Vessels (MAP & Pulse Pressure)
  const pp = Math.max(20, sbp - dbp);
  const vesselPenalty = Math.max(0, map - 100) * 1.6 + Math.max(0, 70 - map) * 2.2 + Math.max(0, pp - 50) * 1.1;
  const vesselPct = clampPct(vesselPenalty);

  const drugLower = (activeDrugName || "").toLowerCase();

  return {
    heart: {
      organKey: "heart",
      organName: "Heart",
      affectedPercent: heartPct,
      severityTier: getSeverityTier(heartPct),
      provenance: "Observed",
      primaryVitalLabel: "HR / RPP",
      primaryVitalValue: `${Math.round(hr)} bpm · RPP ${rpp}`,
      formula: "RPP = (HR × SBP) / 100; Stress scales above RPP 95",
      referenceRange: "HR 60–100 bpm · RPP 70–120",
      cascadeTargets: ["vessels", "brain", "left_kidney", "right_kidney"],
      cascadeSummary: "Heart → Major Blood Vessels (Afterload/CO) → Kidneys & Brain perfusion",
      drugMechanismNote: drugLower.includes("metoprolol")
        ? "Beta-1 blockade lowers HR & myocardial O₂ demand."
        : drugLower.includes("lisinopril")
        ? "ACE inhibition lowers systemic afterload on left ventricle."
        : undefined,
    },
    left_lung: {
      organKey: "left_lung",
      organName: "Left Lung",
      affectedPercent: lungPct,
      severityTier: getSeverityTier(lungPct),
      provenance: "Observed",
      primaryVitalLabel: "SpO₂ / RR",
      primaryVitalValue: `${spo2.toFixed(1)}% · ${Math.round(rr)} /min`,
      formula: "Hypoxic load = 8.5×max(0, 96−SpO₂) + 3.5×max(0, |RR−16|−4)",
      referenceRange: "SpO₂ 95–100% · RR 12–20 /min",
      cascadeTargets: ["heart", "brain"],
      cascadeSummary: "Left Lung (Gas Exchange) → Heart (Pulmonary Return) → Brain (O₂ Delivery)",
      drugMechanismNote: drugLower.includes("albuterol")
        ? "Beta-2 bronchodilation reduces airway resistance."
        : undefined,
    },
    right_lung: {
      organKey: "right_lung",
      organName: "Right Lung",
      affectedPercent: lungPct,
      severityTier: getSeverityTier(lungPct),
      provenance: "Observed",
      primaryVitalLabel: "SpO₂ / RR",
      primaryVitalValue: `${spo2.toFixed(1)}% · ${Math.round(rr)} /min`,
      formula: "Hypoxic load = 8.5×max(0, 96−SpO₂) + 3.5×max(0, |RR−16|−4)",
      referenceRange: "SpO₂ 95–100% · RR 12–20 /min",
      cascadeTargets: ["heart", "brain"],
      cascadeSummary: "Right Lung (Gas Exchange) → Heart → Brain O₂ saturation",
      drugMechanismNote: drugLower.includes("albuterol")
        ? "Beta-2 bronchodilation improves alveolar ventilation."
        : undefined,
    },
    brain: {
      organKey: "brain",
      organName: "Brain",
      affectedPercent: brainPct,
      severityTier: getSeverityTier(brainPct),
      provenance: "Model-Estimated",
      primaryVitalLabel: "CPP Proxy",
      primaryVitalValue: `${cpp} mmHg`,
      formula: "CPP_proxy = MAP − ICP_est (10 mmHg); Autoregulation 60–85 mmHg",
      referenceRange: "CPP 60–80 mmHg (Non-invasive proxy)",
      cascadeTargets: ["heart", "vessels"],
      cascadeSummary: "Brain (Autonomic Baroreflex) ↔ Vessels & Heart rate regulation",
    },
    liver: {
      organKey: "liver",
      organName: "Liver",
      affectedPercent: liverPct,
      severityTier: getSeverityTier(liverPct),
      provenance: liverObserved ? "Observed" : "Unobserved",
      primaryVitalLabel: "ALT / LFT",
      primaryVitalValue: liverObserved ? `${liverInd?.value} U/L` : "Unobserved",
      formula: "Enzymatic LFT assay (ALT/AST); dimmed when unrecorded",
      referenceRange: "ALT 7–56 U/L",
      cascadeTargets: ["vessels", "kidneys" as OrganKey],
      cascadeSummary: "Liver (CYP450 Drug Clearance) → Systemic Plasma Concentration",
    },
    left_kidney: {
      organKey: "left_kidney",
      organName: "Left Kidney",
      affectedPercent: kidneyPct,
      severityTier: getSeverityTier(kidneyPct),
      provenance: "Model-Estimated",
      primaryVitalLabel: "eGFR / MAP",
      primaryVitalValue: `${Math.round(egfr)} mL/min · MAP ${map}`,
      formula: "CKD-EPI eGFR + Renal Perfusion penalty (MAP < 65 or > 110 mmHg)",
      referenceRange: "eGFR ≥ 90 · MAP ≥ 65 mmHg",
      cascadeTargets: ["vessels", "heart"],
      cascadeSummary: "Left Kidney (RAAS / Volume) → Blood Vessels → Heart preload",
      drugMechanismNote: drugLower.includes("lisinopril")
        ? "Efferent arteriolar dilation lowers intraglomerular pressure."
        : undefined,
    },
    right_kidney: {
      organKey: "right_kidney",
      organName: "Right Kidney",
      affectedPercent: kidneyPct,
      severityTier: getSeverityTier(kidneyPct),
      provenance: "Model-Estimated",
      primaryVitalLabel: "eGFR / MAP",
      primaryVitalValue: `${Math.round(egfr)} mL/min · MAP ${map}`,
      formula: "CKD-EPI eGFR + Renal Perfusion penalty (MAP < 65 or > 110 mmHg)",
      referenceRange: "eGFR ≥ 90 · MAP ≥ 65 mmHg",
      cascadeTargets: ["vessels", "heart"],
      cascadeSummary: "Right Kidney (RAAS / Volume) → Blood Vessels → Heart preload",
    },
    stomach: {
      organKey: "stomach",
      organName: "Stomach",
      affectedPercent: 0,
      severityTier: "Normal",
      provenance: stomachObs ? "Observed" : "Unobserved",
      primaryVitalLabel: "Gastric pH",
      primaryVitalValue: stomachObs ? "Recorded" : "Unobserved",
      formula: "Intragastric pH/motility not instrumented in intake record",
      referenceRange: "pH 1.5–3.5",
      cascadeTargets: ["intestines", "liver"],
      cascadeSummary: "Stomach (Oral Dissolution) → Intestines → Liver First-Pass",
    },
    pancreas: {
      organKey: "pancreas",
      organName: "Pancreas",
      affectedPercent: pancreasPct,
      severityTier: getSeverityTier(pancreasPct),
      provenance: "Observed",
      primaryVitalLabel: "Glucose",
      primaryVitalValue: `${Math.round(glucose)} mg/dL`,
      formula: "Glycemic stress = 0.65×max(0, Glucose−125) + 1.8×max(0, 70−Glucose)",
      referenceRange: "70–125 mg/dL",
      cascadeTargets: ["vessels", "left_kidney", "right_kidney"],
      cascadeSummary: "Pancreas (Hyperglycemia) → Blood Vessels (Endothelial) → Kidneys",
      drugMechanismNote: drugLower.includes("insulin")
        ? "Exogenous insulin accelerates peripheral glucose uptake."
        : undefined,
    },
    intestines: {
      organKey: "intestines",
      organName: "Intestines",
      affectedPercent: 0,
      severityTier: "Normal",
      provenance: intestinesObs ? "Observed" : "Unobserved",
      primaryVitalLabel: "GI Biomarker",
      primaryVitalValue: intestinesObs ? "Recorded" : "Unobserved",
      formula: "Enteric absorption biomarkers not instrumented",
      referenceRange: "Calprotectin < 50 µg/g",
      cascadeTargets: ["liver", "vessels"],
      cascadeSummary: "Intestines (Portal Absorption) → Liver → Systemic Circulation",
    },
    vessels: {
      organKey: "vessels",
      organName: "Blood Vessels",
      affectedPercent: vesselPct,
      severityTier: getSeverityTier(vesselPct),
      provenance: "Observed",
      primaryVitalLabel: "BP / MAP",
      primaryVitalValue: `${Math.round(sbp)}/${Math.round(dbp)} · MAP ${map}`,
      formula: "Vascular load = 1.6×max(0, MAP−100) + 1.1×max(0, PP−50)",
      referenceRange: "MAP 70–105 mmHg · PP 30–50 mmHg",
      cascadeTargets: ["heart", "brain", "left_kidney", "right_kidney"],
      cascadeSummary: "Blood Vessels (SVR / Compliance) → Heart, Brain & Kidneys",
      drugMechanismNote: drugLower.includes("lisinopril")
        ? "Vasodilation reduces SVR and arterial MAP."
        : undefined,
    },
  };
}
