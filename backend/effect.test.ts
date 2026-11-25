import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Vitals } from "./engine/vitals";
import { applyEffect, blendVitals, clearEffect, EFFECT_DURATION_MS, getActiveEffect } from "./engine/effect";
import type { SimulationResult } from "./engine/drugs";

function vitals(v: Partial<Vitals>): Vitals {
  return { heartRate: 80, systolic: 120, diastolic: 78, spo2: 97, temperature: 37.0, respRate: 16, glucose: 110, ...v };
}

function makeResult(before: Vitals, after: Vitals): SimulationResult {
  return {
    drug: { name: "Metoprolol", category: "Beta-blocker", unit: "mg", minDose: 25, maxDose: 100, description: "test", effects: {} },
    dose: 50,
    beforeState: before,
    afterState: after,
    organRisks: { heart: 90, lungs: 90, brain: 90, liver: 90, kidneys: 90 },
    organRisksBefore: { heart: 90, lungs: 90, brain: 90, liver: 90, kidneys: 90 },
    classification: "appropriate",
    riskLevel: "Low",
    alerts: [],
  };
}

const PATIENT = "PAT-001";

beforeEach(() => {
  clearEffect(PATIENT);
  vi.useFakeTimers();
});

describe("blendVitals — applied drug effect on live sensor stream", () => {
  it("passes the sensor value through unchanged when no effect is active", () => {
    const sensor = vitals({ heartRate: 84 });
    expect(blendVitals(PATIENT, sensor)).toEqual(sensor);
  });

  it("holds full predicted effect during the plateau phase", () => {
    const before = vitals();
    const after = vitals({ heartRate: 70 });
    applyEffect(PATIENT, makeResult(before, after), "mg");

    vi.advanceTimersByTime(EFFECT_DURATION_MS * 0.5); // plateau
    const sensor = vitals({ heartRate: 84 }); // sensor still 84
    const blended = blendVitals(PATIENT, sensor);
    expect(blended.heartRate).toBeCloseTo(84 + (70 - 80) * 1, 2);
    expect(blended.spo2).toBeCloseTo(sensor.spo2, 2); // unchanged vitals pass through
  });

  it("reaches full effect quickly during onset and washes out after hold ends", () => {
    const before = vitals();
    const after = vitals({ heartRate: 70 });
    applyEffect(PATIENT, makeResult(before, after), "mg");

    // Onset ends at 5% of effect window: HR should be at full target delta
    vi.advanceTimersByTime(EFFECT_DURATION_MS * 0.05);
    const onset = blendVitals(PATIENT, vitals({ heartRate: 84 }));
    expect(onset.heartRate).toBeCloseTo(84 + (70 - 80) * 1, 2);

    // Washout near end: effect nearly gone (t = 0.05D + 0.85D = 0.9D)
    vi.advanceTimersByTime(EFFECT_DURATION_MS * 0.85);
    const washout = blendVitals(PATIENT, vitals({ heartRate: 84 }));
    // decay = 1 - (0.9D - 0.7D) / (D - 0.7D) = 1 - 2/3 = 1/3
    expect(washout.heartRate).toBeCloseTo(84 + (70 - 80) * (1 / 3), 1);
  });

  it("clears the effect after the full duration", () => {
    applyEffect(PATIENT, makeResult(vitals(), vitals({ heartRate: 70 })), "mg");
    vi.advanceTimersByTime(EFFECT_DURATION_MS + 100);
    expect(getActiveEffect(PATIENT)).toBeUndefined();
    expect(blendVitals(PATIENT, vitals({ heartRate: 84 }))).toEqual(vitals({ heartRate: 84 }));
  });

  it("replaces a previous effect when a new drug is applied", () => {
    applyEffect(PATIENT, makeResult(vitals(), vitals({ heartRate: 70 })), "mg");
    applyEffect(PATIENT, makeResult(vitals(), vitals({ glucose: 80 })), "mg");
    vi.advanceTimersByTime(EFFECT_DURATION_MS * 0.5);
    const blended = blendVitals(PATIENT, vitals({ heartRate: 84, glucose: 110 }));
    expect(blended.heartRate).toBeCloseTo(84, 2); // old effect gone
    expect(blended.glucose).toBeCloseTo(110 + (80 - 110) * 1, 2); // new effect held
  });

  it("does not change another patient's live vitals", () => {
    const otherPatient = "PAT-002";
    clearEffect(otherPatient);
    const before = vitals({ systolic: 160 });
    const after = vitals({ systolic: 125 });
    applyEffect(PATIENT, makeResult(before, after), "mg");
    vi.advanceTimersByTime(EFFECT_DURATION_MS * 0.5);

    expect(blendVitals(PATIENT, vitals({ systolic: 160 })).systolic).toBeCloseTo(125, 2);
    expect(blendVitals(otherPatient, vitals({ systolic: 160 })).systolic).toBe(160);
    clearEffect(otherPatient);
  });
});
