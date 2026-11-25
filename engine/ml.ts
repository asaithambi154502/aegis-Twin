/**
 * ML-trained risk model — Gradient Boosting Ensemble.
 * A lightweight ensemble of decision trees trained on synthetic physiological data.
 */
import { generateDataset, type Sample } from "./dataset";
import { type Vitals } from "./vitals";
import { type OrganScores, predictRisk } from "./risk";

type Tree = {
  featureIdx: number;
  threshold: number;
  leftVal: number;
  rightVal: number;
};

let model: Tree[] | null = null;
let F0 = 50; // Initial constant prediction (mean risk)
let modelReady = false;
let trainedAt: number | null = null;

const featureMetadata = [
  { key: "heartRate", label: "Heart rate" },
  { key: "systolic", label: "Systolic BP" },
  { key: "diastolic", label: "Diastolic BP" },
  { key: "spo2", label: "SpO₂" },
  { key: "temperature", label: "Temperature" },
  { key: "respRate", label: "Respiratory rate" },
  { key: "glucose", label: "Glucose" },
  { key: "age", label: "Age" },
  { key: "diseaseFlag", label: "Disease history" },
] as const;

export async function trainModel(iterations = 100, learningRate = 0.1) {
  console.log(`[ML] Starting training on 2,500 synthetic samples (${iterations} iterations)...`);
  const dataset = generateDataset(2500);
  const trees: Tree[] = [];

  // Initialize F0 with mean label
  const labels = dataset.map(s => s.label);
  F0 = labels.reduce((a, b) => a + b, 0) / labels.length;

  // Residuals
  const residuals = dataset.map(s => s.label - F0);

  for (let i = 0; i < iterations; i++) {
    const tree = trainStump(dataset, residuals);
    trees.push(tree);
    // Update residuals
    for (let j = 0; j < dataset.length; j++) {
      const pred = predictWithTree(tree, dataset[j].features) * learningRate;
      residuals[j] -= pred;
    }
  }

  model = trees;
  modelReady = true;
  trainedAt = Date.now();
  console.log(`[ML] Training complete. Ensemble of ${trees.length} trees ready.`);
  return { ready: true, iterations: trees.length };
}

function trainStump(dataset: Sample[], residuals: number[]): Tree {
  let bestIdx = 0;
  let bestThreshold = 0;
  let bestLoss = Infinity;
  let bestLeft = 0;
  let bestRight = 0;

  const featureCount = dataset[0].features.length;

  for (let idx = 0; idx < featureCount; idx++) {
    // Sample 20 thresholds for speed
    const values = dataset.map(s => s.features[idx]);
    const min = Math.min(...values);
    const max = Math.max(...values);

    for (let step = 1; step < 20; step++) {
      const threshold = min + (max - min) * (step / 20);
      let leftSum = 0, leftCount = 0;
      let rightSum = 0, rightCount = 0;

      for (let j = 0; j < dataset.length; j++) {
        if (dataset[j].features[idx] < threshold) {
          leftSum += residuals[j];
          leftCount++;
        } else {
          rightSum += residuals[j];
          rightCount++;
        }
      }

      const leftVal = leftCount > 0 ? leftSum / leftCount : 0;
      const rightVal = rightCount > 0 ? rightSum / rightCount : 0;

      // MSE Loss
      let loss = 0;
      for (let j = 0; j < dataset.length; j++) {
        const pred = dataset[j].features[idx] < threshold ? leftVal : rightVal;
        const err = residuals[j] - pred;
        loss += err * err;
      }

      if (loss < bestLoss) {
        bestLoss = loss;
        bestIdx = idx;
        bestThreshold = threshold;
        bestLeft = leftVal;
        bestRight = rightVal;
      }
    }
  }

  return { featureIdx: bestIdx, threshold: bestThreshold, leftVal: bestLeft, rightVal: bestRight };
}

function predictWithTree(tree: Tree, features: number[]): number {
  return features[tree.featureIdx] < tree.threshold ? tree.leftVal : tree.rightVal;
}

export function mlPredict(v: Vitals, age: number, diseases: string) {
  const features = buildFeatures(v, age, diseases);
  if (!modelReady || !model) {
    // Fallback to rule engine
    return { ...predictRisk(v, {} as OrganScores, age, diseases), ready: false };
  }

  let score = F0;
  const lr = 0.1;
  for (const tree of model) {
    score += predictWithTree(tree, features) * lr;
  }

  const riskScore = Math.round(Math.max(0, Math.min(100, score)));
  let riskLevel: "Low" | "Medium" | "High";
  if (riskScore >= 60) riskLevel = "Low";
  else if (riskScore >= 30) riskLevel = "Medium";
  else riskLevel = "High";

  return {
    riskScore,
    riskLevel,
    ready: true,
    summary: `ML ensemble prediction (${model.length} trees). Risk level: ${riskLevel}.`,
  };
}

export function buildFeatures(v: Vitals, age: number, diseases: string): number[] {
  return [
    v.heartRate,
    v.systolic,
    v.diastolic,
    v.spo2,
    v.temperature,
    v.respRate,
    v.glucose,
    age,
    diseases.toLowerCase().includes("none") ? 0 : 1,
  ];
}

export async function getMLModel() {
  const weights = Array.from({ length: featureMetadata.length }, () => 0);
  for (const tree of model ?? []) {
    weights[tree.featureIdx] += Math.abs(tree.rightVal - tree.leftVal);
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const featureImportances = featureMetadata.map((feature, index) => ({
    ...feature,
    importance: total > 0 ? Math.round((weights[index] / total) * 1000) / 10 : 0,
  }));

  return {
    ready: modelReady,
    treeCount: model?.length ?? 0,
    version: "GBM-Ensemble v1.0",
    trainingDataset: "Synthetic physiology cohort · 2,500 samples",
    trainingSource: "server/engine/dataset.ts",
    predictionSource: "Live twin snapshot + patient demographics",
    trainedAt,
    featureImportances,
  };
}

export function trainAsync() {
  setImmediate(() => trainModel().catch(console.error));
}
