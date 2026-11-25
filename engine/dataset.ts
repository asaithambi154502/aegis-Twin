/**
 * Synthetic physiological dataset generator for ML risk model training.
 * Generates thousands of samples across various clinical phenotypes.
 */
import { type Vitals } from "./vitals";
import { computeOrganScores, predictRisk } from "./risk";

export type Sample = {
  features: number[];
  label: number;
  raw: {
    vitals: Vitals;
    organs: any;
    age: number;
    diseases: string;
  };
};

export function generateDataset(samplesPerCondition = 2000): Sample[] {
  const conditions = [
    { name: "None", hr: [60, 90], bp: [110, 130], spo2: [96, 100], age: [20, 45] },
    { name: "Type 2 Diabetes", hr: [70, 95], bp: [125, 145], spo2: [95, 99], age: [45, 75], glu: [160, 240] },
    { name: "Hypertension", hr: [65, 90], bp: [145, 180], spo2: [94, 98], age: [50, 80] },
    { name: "Heart Failure", hr: [85, 115], bp: [90, 115], spo2: [88, 94], age: [60, 85] },
    { name: "CKD Stage 3", hr: [70, 90], bp: [140, 165], spo2: [94, 98], age: [55, 80], glu: [100, 180] },
    { name: "COPD", hr: [80, 105], bp: [120, 140], spo2: [85, 92], age: [55, 80], rr: [22, 28] },
    { name: "Sepsis", hr: [105, 140], bp: [80, 105], spo2: [88, 94], age: [40, 85], temp: [38.5, 40.5] },
    { name: "Healthy Athlete", hr: [45, 60], bp: [100, 120], spo2: [98, 100], age: [18, 35] },
  ];

  const dataset: Sample[] = [];

  for (const c of conditions) {
    for (let i = 0; i < samplesPerCondition; i++) {
      const age = rand(c.age[0], c.age[1]);
      const vitals: Vitals = {
        heartRate: rand(c.hr[0], c.hr[1]),
        systolic: rand(c.bp[0], c.bp[1]),
        diastolic: rand(c.bp[0] * 0.6, c.bp[1] * 0.7),
        spo2: rand(c.spo2[0], c.spo2[1]),
        temperature: (c as any).temp ? rand((c as any).temp[0], (c as any).temp[1]) : rand(36.4, 37.2),
        respRate: (c as any).rr ? rand((c as any).rr[0], (c as any).rr[1]) : rand(12, 18),
        glucose: (c as any).glu ? rand((c as any).glu[0], (c as any).glu[1]) : rand(80, 120),
      };

      const organs = computeOrganScores(vitals, age);
      const risk = predictRisk(vitals, organs, age, c.name);

      dataset.push({
        features: [
          vitals.heartRate,
          vitals.systolic,
          vitals.diastolic,
          vitals.spo2,
          vitals.temperature,
          vitals.respRate,
          vitals.glucose,
          age,
          c.name === "None" ? 0 : 1,
        ],
        label: risk.riskScore,
        raw: { vitals, organs, age, diseases: c.name },
      });
    }
  }

  return dataset;
}

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}
