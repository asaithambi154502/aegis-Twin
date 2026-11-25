/**
 * Organ damage model — structural compromise accumulation.
 * Unlike organ risk (which is transient physiological stress), damage is
 * structural, accumulating over time when an organ is under stress.
 */
import { OrganScores } from "./risk";

export type OrganDamage = {
  heart: number;
  lungs: number;
  brain: number;
  liver: number;
  kidneys: number;
  vessels: number;
};

export const organLabels: Record<keyof OrganDamage, string> = {
  heart: "Heart",
  lungs: "Lungs",
  brain: "Brain",
  liver: "Liver",
  kidneys: "Kidneys",
  vessels: "Blood Vessels",
};

/**
 * Steps the structural damage for one tick.
 * Accumulates damage if risk is high; slowly repairs if risk is low.
 */
export function stepDamage(current: OrganDamage, risk: OrganScores): OrganDamage {
  const next = { ...current };
  const keys = ["heart", "lungs", "brain", "liver", "kidneys"] as const;

  for (const k of keys) {
    const r = risk[k];
    if (r < 40) {
      // High stress: accumulate damage (max 0.15% per tick)
      const stress = (40 - r) / 40;
      next[k] = Math.min(100, next[k] + stress * 0.15);
    } else if (r > 70) {
      // Low stress: gradual repair (max 0.05% per tick)
      const repair = (r - 70) / 30;
      next[k] = Math.max(0, next[k] - repair * 0.05);
    }
  }

  // Vessels damage is a weighted average of heart and kidney stress (perfusion markers)
  const vesselRisk = (risk.heart + risk.kidneys) / 2;
  if (vesselRisk < 45) {
    next.vessels = Math.min(100, next.vessels + 0.1);
  } else if (vesselRisk > 75) {
    next.vessels = Math.max(0, next.vessels - 0.03);
  }

  return {
    heart: round(next.heart),
    lungs: round(next.lungs),
    brain: round(next.brain),
    liver: round(next.liver),
    kidneys: round(next.kidneys),
    vessels: round(next.vessels),
  };
}

function round(v: number) {
  return Math.round(v * 100) / 100;
}
