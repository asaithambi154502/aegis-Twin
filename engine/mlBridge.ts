/**
 * AEGIS Python ML Inference Bridge
 * Spawns ml/infer.py with JSON payload and returns typed model predictions.
 */

import { spawn } from "child_process";
import fs from "fs";
import path from "path";

export type MLPredictionResult = {
  status: "success" | "insufficient_data" | "error";
  task: string;
  model_version: string;
  decision_threshold?: number;
  prediction: number | null;
  risk_level: "Low" | "Medium" | "High" | "Unknown";
  score: number | null;
  probabilities?: {
    class_0: number;
    class_1: number;
    risk_score_percent: number;
  };
  missing_features?: string[];
  feature_provenance?: Record<string, string>;
  prediction_confidence?: string;
  vital_signs_only?: boolean;
  research_only?: boolean;
  dataset_reference?: string;
  limitations?: string[];
  error?: string;
};

export function normalizeMLTask(
  task: string
): "P001_Cardiovascular" | "P002_RespiratorySeverity" | "P003_DiabetesReadmission" | "P004_HypotensionRisk" {
  const t = task.toUpperCase().trim();
  if (t.includes("004") || t.includes("HYPOTEN") || t.includes("VITALDB")) return "P004_HypotensionRisk";
  if (t.includes("001") || t.includes("CARDIO")) return "P001_Cardiovascular";
  if (t.includes("002") || t.includes("RESP")) return "P002_RespiratorySeverity";
  if (t.includes("003") || t.includes("DIABET") || t.includes("READM")) return "P003_DiabetesReadmission";
  return "P001_Cardiovascular";
}

export async function runMLInference(
  rawTask:
    | "P001_Cardiovascular"
    | "P002_RespiratorySeverity"
    | "P003_DiabetesReadmission"
    | "P004_HypotensionRisk"
    | string,
  features: Record<string, number | string | null | undefined>,
  options?: { provenance?: Record<string, string>; strictValidation?: boolean }
): Promise<MLPredictionResult> {
  const task = normalizeMLTask(rawTask);
  return new Promise((resolve) => {
    const pythonExe = process.platform === "win32" ? "python" : "python3";
    const scriptPath = fs.existsSync(path.resolve(process.cwd(), "engine", "ml", "infer.py"))
      ? path.resolve(process.cwd(), "engine", "ml", "infer.py")
      : path.resolve(process.cwd(), "ml", "infer.py");

    const child = spawn(pythonExe, [scriptPath], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      resolve({
        status: "error",
        task,
        model_version: "Fallback",
        prediction: 0,
        risk_level: "Low",
        score: 0,
        error: "Python ML inference timed out after 30000ms",
      });
    }, 30000);

    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        console.error(`[ML Bridge] Python process exited with code ${code}: ${stderr}`);
        resolve({
          status: "error",
          task,
          model_version: "Fallback",
          prediction: 0,
          risk_level: "Low",
          score: 0,
          error: stderr || `Process failed with exit code ${code}`,
        });
        return;
      }

      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(parsed);
      } catch (e) {
        console.error("[ML Bridge] Failed to parse output:", stdout);
        resolve({
          status: "error",
          task,
          model_version: "Fallback",
          prediction: 0,
          risk_level: "Low",
          score: 0,
          error: "Malformed JSON response from Python ML engine",
        });
      }
    });

    child.stdin.write(
      JSON.stringify({
        task,
        features,
        provenance: options?.provenance,
        strict_validation: options?.strictValidation ?? false,
      })
    );
    child.stdin.end();
  });
}

