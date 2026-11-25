/**
 * Vital-sign simulator — produces synthetic IoT vital streams per patient.
 * Each patient has a health baseline; readings walk around the baseline with noise
 * and occasional physiological drift, mimicking a real sensor feed.
 * Data is synthetic by design and clearly labelled as a research prototype.
 */

export type Vitals = {
  heartRate: number; // bpm
  systolic: number; // mmHg
  diastolic: number; // mmHg
  spo2: number; // %
  temperature: number; // °C
  respRate: number; // breaths/min
  glucose: number; // mg/dL
};

export type Baseline = {
  heartRate: number;
  systolic: number;
  diastolic: number;
  spo2: number;
  temperature: number;
  respRate: number;
  glucose: number;
  drift: number; // 0-1 severity factor driving deviation from baseline
};

export const defaultBaselines: Record<string, Baseline> = {
  "PAT-001": { heartRate: 76, systolic: 122, diastolic: 78, spo2: 98, temperature: 36.7, respRate: 16, glucose: 105, drift: 0.15 },
  "PAT-002": { heartRate: 94, systolic: 148, diastolic: 92, spo2: 93, temperature: 37.4, respRate: 22, glucose: 235, drift: 0.55 },
  "PAT-003": { heartRate: 68, systolic: 118, diastolic: 74, spo2: 97, temperature: 36.5, respRate: 14, glucose: 92, drift: 0.1 },
  "PAT-004": { heartRate: 108, systolic: 162, diastolic: 98, spo2: 90, temperature: 38.2, respRate: 26, glucose: 268, drift: 0.85 },
};

let walkState: Record<string, Vitals> = {};

export function simulateVitals(patientId: string, baseline: Baseline): Vitals {
  // Smooth random walk toward baseline, biased by drift severity
  const target = applyDrift(baseline);
  const prev = walkState[patientId] ?? baseline;

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const noise = (scale: number) => (Math.random() - 0.5) * 2 * scale;

  const next: Vitals = {
    heartRate: Math.round(clamp(lerp(prev.heartRate, target.heartRate, 0.12) + noise(3), 40, 220)),
    systolic: Math.round(clamp(lerp(prev.systolic, target.systolic, 0.1) + noise(4), 70, 260)),
    diastolic: Math.round(clamp(lerp(prev.diastolic, target.diastolic, 0.1) + noise(3), 40, 160)),
    spo2: parseFloat((clamp(lerp(prev.spo2, target.spo2, 0.12) + noise(0.6), 70, 100)).toFixed(1)),
    temperature: parseFloat((clamp(lerp(prev.temperature, target.temperature, 0.08) + noise(0.15), 33, 41)).toFixed(1)),
    respRate: parseFloat((clamp(lerp(prev.respRate, target.respRate, 0.1) + noise(1), 8, 40)).toFixed(1)),
    glucose: Math.round(clamp(lerp(prev.glucose, target.glucose, 0.06) + noise(6), 40, 400)),
  };
  walkState[patientId] = next;
  return next;
}

export function resetWalk(patientId: string, baseline: Baseline) {
  walkState[patientId] = applyDrift(baseline);
}

function applyDrift(b: Baseline): Vitals {
  // Higher drift -> progressively worse physiology
  const d = b.drift;
  return {
    heartRate: b.heartRate + d * 45,
    systolic: b.systolic + d * 40,
    diastolic: b.diastolic + d * 25,
    spo2: b.spo2 - d * 10,
    temperature: b.temperature + d * 1.8,
    respRate: b.respRate + d * 12,
    glucose: b.glucose + d * 160,
  };
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export const vitalMeta: Record<keyof Vitals, { label: string; unit: string; low: number; high: number; criticalLow: number; criticalHigh: number }> = {
  heartRate: { label: "Heart Rate", unit: "bpm", low: 60, high: 100, criticalLow: 45, criticalHigh: 130 },
  systolic: { label: "Systolic BP", unit: "mmHg", low: 90, high: 130, criticalLow: 80, criticalHigh: 160 },
  diastolic: { label: "Diastolic BP", unit: "mmHg", low: 60, high: 85, criticalLow: 50, criticalHigh: 100 },
  spo2: { label: "SpO₂", unit: "%", low: 95, high: 100, criticalLow: 92, criticalHigh: 101 },
  temperature: { label: "Temperature", unit: "°C", low: 36.1, high: 37.5, criticalLow: 35.0, criticalHigh: 38.5 },
  respRate: { label: "Respiratory Rate", unit: "/min", low: 12, high: 20, criticalLow: 10, criticalHigh: 24 },
  glucose: { label: "Glucose", unit: "mg/dL", low: 70, high: 140, criticalLow: 54, criticalHigh: 250 },
};

export function vitalStatus(key: keyof Vitals, value: number): "normal" | "warning" | "critical" {
  const m = vitalMeta[key];
  if (value <= m.criticalLow || value >= m.criticalHigh) return "critical";
  if (value < m.low || value > m.high) return "warning";
  return "normal";
}
