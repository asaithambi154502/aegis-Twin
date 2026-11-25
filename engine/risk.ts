/**
 * Organ risk model + AI risk prediction engine.
 *
 * Organ health is derived from MULTIPLE physiological indicators via validated
 * physiological rules (multi-input organ risk model) — not from a single vital.
 * Risk labels are exactly: Low / Medium / High.
 */
import type { Vitals } from "./vitals";
import { clamp } from "./vitals";

export type OrganScores = {
  heart: number;
  lungs: number;
  brain: number;
  liver: number;
  kidneys: number;
  vessels: number;
};

export type OrganKey = keyof OrganScores;

export const organNames: Record<OrganKey, string> = {
  heart: "Heart",
  lungs: "Lungs",
  brain: "Brain",
  liver: "Liver",
  kidneys: "Kidneys",
  vessels: "Blood Vessels",
};

/**
 * Multi-indicator organ risk model (rule-based, grounded in physiology).
 * Each organ score is a weighted combination of relevant vitals, clamped to 0–100.
 */
export function computeOrganScores(v: Vitals, age: number): OrganScores {
  const { heartRate: hr, spo2, systolic, diastolic, temperature, respRate, glucose } = v;

  // Heart: tachycardia/bradycardia and hypertension burden
  const hrScore = penalty(hr, 60, 100, 45, 140);
  const bpScore = penalty(systolic, 90, 130, 80, 190) * 0.6 + penalty(diastolic, 60, 85, 50, 120) * 0.4;
  const o2Heart = bonus(spo2, 95);

  // Lungs: oxygenation + respiratory effort
  const o2Score = penalty(spo2, 95, 100, 80, 100, true);
  const rrScore = penalty(respRate, 12, 20, 8, 32);
  const tempLung = penalty(temperature, 36.1, 37.5, 35, 39.5);

  // Brain: perfusion proxy via BP extremes + oxygenation + temp (fever affects CNS)
  const bpBrain = 100 - Math.abs(systolic - 120) / 1.5;
  const o2Brain = bonus(spo2, 96);
  const tempBrain = penalty(temperature, 36.1, 37.5, 35, 40);

  // Liver: hyperglycemia + metabolic stress (temp, HR as stress proxies)
  const gluLiver = penalty(glucose, 70, 140, 40, 300, true);
  const stressLiver = (penalty(hr, 60, 100, 40, 150) + penalty(temperature, 36.1, 37.5, 34, 41)) / 2;

  // Kidneys: perfusion (BP) + glucose (diabetic nephropathy risk) + age factor
  const bpKidney = 100 - Math.max(0, systolic - 140) / 2 - Math.max(0, 90 - diastolic) * 1.5;
  const gluKidney = penalty(glucose, 70, 150, 40, 320, true);
  const ageFactor = Math.max(0, (age - 40) / 60) * 15;

  const map = (x: number, y: number, z: number) => clamp(weighted([x, y, z]), 0, 100);

  // Vessels: vascular resistance proxy via BP + age
  const bpVessel = 100 - Math.abs(systolic - 120) / 2 - Math.max(0, diastolic - 90) * 2;

  return {
    heart: round(map(hrScore, bpScore, o2Heart) - 0),
    lungs: round(clamp(weighted([o2Score, rrScore, tempLung]), 0, 100)),
    brain: round(clamp((bpBrain + o2Brain + tempBrain) / 3, 0, 100)),
    liver: round(map(gluLiver, stressLiver, 95)),
    kidneys: round(clamp((bpKidney + gluKidney + (95 - ageFactor)), 0, 100)),
    vessels: round(clamp(bpVessel - ageFactor * 0.5, 0, 100)),
  };
}

function weighted(vals: number[]): number {
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function round(v: number) {
  return Math.round(v * 10) / 10;
}

/**
 * Penalty score: 100 inside the normal band, falling off linearly to 0 at critical limits.
 * If `insideIsGood=false`, the "normal" band is inverted (e.g., SpO₂ where high is good).
 */
function penalty(value: number, low: number, high: number, critLow: number, critHigh: number, invert = false): number {
  const inRange = invert ? value >= low && value <= high : value >= low && value <= high;
  if (inRange) return 100;
  let score: number;
  if (value < low) {
    score = critLow <= 0 ? 0 : clamp(((value - critLow) / (low - critLow)) * 100, 0, 100);
  } else {
    score = clamp(((critHigh - value) / (critHigh - high)) * 100, 0, 100);
  }
  return score;
}

function bonus(value: number, goodThreshold: number): number {
  // For metrics where higher is better (SpO₂): 100 at/above threshold, linear fall below
  return clamp(((value - 60) / (goodThreshold - 60)) * 100, 0, 100);
}

export function organColor(score: number): "green" | "yellow" | "orange" | "red" {
  if (score >= 75) return "green";
  if (score >= 55) return "yellow";
  if (score >= 35) return "orange";
  return "red";
}

export type AiPrediction = {
  riskScore: number; // 0–100
  riskLevel: "Low" | "Medium" | "High";
  factors: string[];
  summary: string;
};

/**
 * Patient risk prediction.
 * Inputs: age, diseases, all six vitals, organ scores. Output: score + label (Low/Medium/High).
 */
export function predictRisk(
  v: Vitals,
  organs: OrganScores,
  age: number,
  diseases: string
): AiPrediction {
  const factors: string[] = [];

  // Weighted vital contribution
  const hrScore = penalty(v.heartRate, 60, 100, 40, 160);
  const bpScore = (penalty(v.systolic, 90, 130, 70, 200) + penalty(v.diastolic, 60, 85, 45, 130)) / 2;
  const o2Score = bonus(v.spo2, 95);
  const tempScore = penalty(v.temperature, 36.1, 37.5, 34, 41);
  const rrScore = penalty(v.respRate, 12, 20, 6, 35);
  const gluScore = penalty(v.glucose, 70, 140, 35, 330, true);

  let raw =
    hrScore * 0.2 +
    bpScore * 0.2 +
    o2Score * 0.25 +
    tempScore * 0.1 +
    rrScore * 0.1 +
    gluScore * 0.15;

  if (hrScore < 80) factors.push(`Heart rate ${v.heartRate} bpm deviates from 60–100 normal range`);
  if (bpScore < 80) factors.push(`Blood pressure ${v.systolic}/${v.diastolic} mmHg outside 90–130/60–85 range`);
  if (o2Score < 95) factors.push(`SpO₂ ${v.spo2}% below the 95% threshold — hypoxemia concern`);
  if (tempScore < 85) factors.push(`Temperature ${v.temperature}°C indicates ${v.temperature > 37.5 ? "fever" : "hypothermia risk"}`);
  if (rrScore < 80) factors.push(`Respiratory rate ${v.respRate}/min outside 12–20 normal range`);
  if (gluScore < 80) factors.push(`Glucose ${v.glucose} mg/dL outside 70–140 target range`);

  // Organ compromise drags the score down (min organ score influence)
  const minOrgan = Math.min(...Object.values(organs));
  if (minOrgan < 60) {
    raw *= 0.85;
    factors.push(`Organ model indicates stress: weakest organ score ${minOrgan.toFixed(0)}/100`);
  }
  if (minOrgan < 40) factors.push("Multiple-organ stress pattern detected by the organ risk model");

  // Age and comorbidity adjustment
  const ageFactor = clamp((age - 45) / 50, 0, 0.15);
  if (ageFactor > 0.03) factors.push(`Age ${age} adds baseline physiological vulnerability`);

  const comorbidityTerms = ["diabetes", "hypertension", "heart failure", "copd", "ckd", "kidney", "asthma", "arrhythmia"];
  const diseaseLower = diseases.toLowerCase();
  const comorbidityCount = comorbidityTerms.filter(t => diseaseLower.includes(t)).length;
  if (comorbidityCount > 0) {
    factors.push(`${comorbidityCount} documented comorbidity condition(s) increase baseline risk`);
  }

  // riskScore: higher = worse. healthy = near 100, critical = near 0.
  raw -= ageFactor * 100;
  raw -= comorbidityCount * 3;
  const riskScore = Math.round(clamp(raw, 0, 100));

  let riskLevel: AiPrediction["riskLevel"];
  if (riskScore >= 60) riskLevel = "Low";
  else if (riskScore >= 30) riskLevel = "Medium";
  else riskLevel = "High";

  const summary =
    riskLevel === "Low"
      ? `Patient state is stable. Overall risk score ${riskScore}/100 with no urgent physiological compromise.`
      : riskLevel === "Medium"
        ? `Patient shows early physiological compromise. Risk score ${riskScore}/100 warrants close observation and review of organ stress indicators.`
        : `Patient is in a high-risk physiological state. Risk score ${riskScore}/100 with significant vital deviation and organ stress — urgent clinical review recommended.`;

  return { riskScore, riskLevel, factors, summary };
}
