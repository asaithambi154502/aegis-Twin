/**
 * AEGIS Time-Stepped Cardiovascular Dynamical Simulation Engine
 * 
 * Implements a documented, reproducible 2-compartment / Windkessel hemodynamic model
 * with autonomic baroreflex feedback and one-compartment pharmacokinetics/pharmacodynamics.
 * 
 * Supports extended 240-minute (4-hour) horizon with clinical timeline checkpoints:
 *   - Baseline (0m)
 *   - +15m
 *   - +30m
 *   - +60m
 *   - +2h (120m)
 *   - +4h (240m)
 * 
 * Units:
 *   - Mean Arterial Pressure (MAP): mmHg
 *   - Systolic / Diastolic Pressure (SBP/DBP): mmHg
 *   - Heart Rate (HR): bpm
 *   - Stroke Volume (SV): mL
 *   - Cardiac Output (CO): L/min  [CO = HR * SV / 1000]
 *   - Systemic Vascular Resistance (SVR): dyn·s/cm^5 [SVR = 80 * MAP / CO]
 *   - Time (t): minutes
 * 
 * Assumptions & Limitations:
 *   1. Lumped-parameter arterial compliance; does not model localized wave reflections.
 *   2. Linearized baroreflex response within physiological bounds (45-180 bpm).
 *   3. Research prototype for exploratory scenario comparison; not clinically validated dosing guidance.
 */

import { Vitals } from "./vitals";

export type HemodynamicPoint = {
  minute: number;
  timestamp: string;
  heartRate: number;
  systolic: number;
  diastolic: number;
  meanArterialPressure: number;
  cardiacOutput: number;
  strokeVolume: number;
  systemicVascularResistance: number;
  drugPlasmaConc: number; // ug/mL
};

export type SimulationScenario = {
  scenarioId: string;
  scenarioType: "baseline" | "intervention";
  drugName?: string;
  dose?: number;
  doseUnit?: string;
  horizonMinutes: number;
  initialVitals: Vitals;
  trajectory: HemodynamicPoint[];
  checkpoints: {
    minute: number;
    label: string;
    point: HemodynamicPoint;
  }[];
  assumptions: string[];
  equations: {
    cardiacOutput: string;
    systemicVascularResistance: string;
    meanArterialPressure: string;
    baroreflexDifferential: string;
    pharmacokinetics: string;
  };
};

export type ScenarioComparisonResult = {
  baseline: SimulationScenario;
  intervention: SimulationScenario;
  horizonMinutes: number;
  deltas: {
    minute: number;
    deltaHeartRate: number;
    deltaMAP: number;
    deltaCardiacOutput: number;
    deltaSVR: number;
  }[];
  checkpointDeltas: {
    minute: number;
    label: string;
    baseline: HemodynamicPoint;
    simulated: HemodynamicPoint;
    deltaHR: number;
    deltaSBP: number;
    deltaDBP: number;
    deltaMAP: number;
    pctChangeMAP: number;
  }[];
  summary: {
    maxMAPReduction: number;
    maxHRChange: number;
    endStateMAPDiff: number;
    clinicalObservation: string;
  };
};

export const STANDARD_CHECKPOINT_MINUTES = [0, 15, 30, 60, 120, 240];

/**
 * Run a time-stepped simulation of cardiovascular state.
 */
export function simulateCardiovascularTrajectory(
  initialVitals: Vitals,
  drugName?: string,
  dose: number = 0,
  horizonMinutes: number = 240,
  startTime: Date = new Date()
): SimulationScenario {
  const scenarioId = `SIM-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
  const isIntervention = Boolean(drugName && dose > 0);

  // Initial hemodynamic derived variables
  const initialMAP = (initialVitals.systolic + 2 * initialVitals.diastolic) / 3;
  // Estimated base stroke volume based on pulse pressure
  const pulsePressure = Math.max(20, initialVitals.systolic - initialVitals.diastolic);
  let baseSV = Math.max(40, Math.min(110, pulsePressure * 1.5));
  let baseCO = (initialVitals.heartRate * baseSV) / 1000;
  let baseSVR = (80 * initialMAP) / Math.max(1.5, baseCO);

  // PK Parameters (Metoprolol or Lisinopril or Albuterol or generic)
  const drugLower = drugName?.toLowerCase() || "";
  const isBetaBlocker = drugLower.includes("metoprolol");
  const isACEi = drugLower.includes("lisinopril");
  const isBetaAgonist = drugLower.includes("albuterol");
  const isLoopDiuretic = drugLower.includes("furosemide");

  // Absorption rate ka (1/min), elimination rate ke (1/min), Vd (liters)
  const ka = isBetaBlocker ? 0.04 : isACEi ? 0.025 : isBetaAgonist ? 0.08 : isLoopDiuretic ? 0.05 : 0.03;
  const ke = isBetaBlocker ? 0.0035 : isACEi ? 0.0018 : isBetaAgonist ? 0.005 : isLoopDiuretic ? 0.004 : 0.0025;
  const Vd = 50.0; // apparent volume of distribution (L)

  // Baroreflex parameters
  const tau_baro = 8.0; // Baroreflex time constant (minutes)
  const setpointMAP = 95.0; // Reference MAP

  const trajectory: HemodynamicPoint[] = [];

  let currentHR = initialVitals.heartRate;
  let currentMAP = initialMAP;
  let currentSV = baseSV;

  for (let m = 0; m <= horizonMinutes; m += 2) {
    const timeOffsetMs = m * 60 * 1000;
    const pointTime = new Date(startTime.getTime() + timeOffsetMs).toISOString();

    // 1. Pharmacokinetics (Oral/Inhaled one-compartment Bateman function)
    let Cp = 0;
    if (isIntervention) {
      // Dose in mg, Cp in mg/L (ug/mL)
      Cp = Math.max(0, (dose * ka / (Vd * (ka - ke))) * (Math.exp(-ke * m) - Math.exp(-ka * m)));
    }

    // 2. Pharmacodynamics (Hill equation E = Emax * Cp / (EC50 + Cp))
    let drugHREffect = 0;
    let drugSVREffect = 0;

    if (isBetaBlocker) {
      // Metoprolol primarily reduces HR and modest myocardial contractility
      const Emax_hr = 0.28; // Up to 28% HR reduction
      const EC50_hr = 0.08;
      const effect = (Emax_hr * Cp) / (EC50_hr + Cp);
      drugHREffect = effect;
      drugSVREffect = effect * 0.25; // Slight secondary resistance reduction
    } else if (isACEi) {
      // Lisinopril primarily reduces systemic vascular resistance
      const Emax_svr = 0.32; // Up to 32% SVR reduction
      const EC50_svr = 0.05;
      const effect = (Emax_svr * Cp) / (EC50_svr + Cp);
      drugSVREffect = effect;
      drugHREffect = effect * 0.08; // Minimal direct chronotropic effect
    } else if (isBetaAgonist) {
      // Albuterol produces beta-2 vasodilation and reflex/direct tachycardia
      const Emax_hr = -0.18; // Increases HR
      const effect = (0.25 * Cp) / (0.05 + Cp);
      drugHREffect = -effect * 0.6; // negative reduction = increase HR
      drugSVREffect = effect * 0.4; // slight vasodilation
    } else if (isLoopDiuretic) {
      // Furosemide reduces intravascular volume and preload
      const effect = (0.22 * Cp) / (0.06 + Cp);
      drugSVREffect = effect * 0.35;
      drugHREffect = effect * 0.1;
    } else if (isIntervention) {
      // Generic active substance
      const effect = (0.2 * Cp) / (0.1 + Cp);
      drugHREffect = effect * 0.5;
      drugSVREffect = effect * 0.5;
    }

    // 3. Dynamic Resistance & Cardiac Output
    const currentSVR = Math.max(600, baseSVR * (1 - drugSVREffect));
    
    // 4. Baroreflex Feedback on Heart Rate
    // Target HR compensates for MAP drops away from baseline
    const baroreflexTargetHR = initialVitals.heartRate - 0.45 * (currentMAP - setpointMAP);
    // Drug blunts or directly reduces HR
    const effectiveTargetHR = baroreflexTargetHR * (1 - drugHREffect);
    
    // Euler step for HR baroreflex adaptation (dt = 2 min)
    const dt = 2.0;
    currentHR += (dt / tau_baro) * (effectiveTargetHR - currentHR);
    currentHR = Math.max(45, Math.min(185, currentHR));

    // 5. Stroke Volume with Frank-Starling and afterload sensitivity
    const afterloadFactor = 1.0 - 0.15 * ((currentMAP - initialMAP) / Math.max(50, initialMAP));
    currentSV = baseSV * Math.max(0.65, Math.min(1.4, afterloadFactor));

    // 6. Cardiac Output (L/min)
    const currentCO = (currentHR * currentSV) / 1000.0;

    // 7. Two-Element Windkessel RC Arterial ODE: C_art * d(MAP)/dt = CO - MAP / R_pru
    // C_art = 1.8 mL/mmHg = 0.0018 L/mmHg; R_pru = SVR / 80 [mmHg*min/L]
    // Analytical exponential step guarantees unconditional numerical stability for dt > 0.
    const C_art_L_per_mmHg = 0.0018;
    const R_pru = currentSVR / 80.0;
    const steadyStateMAP = currentCO * R_pru;
    const tauRC = Math.max(1e-4, R_pru * C_art_L_per_mmHg);
    currentMAP = steadyStateMAP + (currentMAP - steadyStateMAP) * Math.exp(-dt / tauRC);
    currentMAP = Math.max(40, Math.min(220, currentMAP));

    // Estimate SBP & DBP from MAP and pulse pressure
    const dynamicPP = Math.max(25, (currentSV / 1.5));
    const SBP = Math.round(currentMAP + (2 / 3) * dynamicPP);
    const DBP = Math.round(currentMAP - (1 / 3) * dynamicPP);

    trajectory.push({
      minute: m,
      timestamp: pointTime,
      heartRate: Math.round(currentHR),
      systolic: SBP,
      diastolic: DBP,
      meanArterialPressure: Math.round(currentMAP * 10) / 10,
      cardiacOutput: Math.round(currentCO * 100) / 100,
      strokeVolume: Math.round(currentSV * 10) / 10,
      systemicVascularResistance: Math.round(currentSVR),
      drugPlasmaConc: Math.round(Cp * 1000) / 1000,
    });
  }

  // Extract explicit clinical checkpoints
  const checkpointLabels: Record<number, string> = {
    0: "Baseline (0m)",
    15: "+15m",
    30: "+30m",
    60: "+60m",
    120: "+2h (120m)",
    240: "+4h (240m)",
  };

  const checkpoints = STANDARD_CHECKPOINT_MINUTES.map(minute => {
    // Find closest point
    const pt = trajectory.reduce((prev, curr) =>
      Math.abs(curr.minute - minute) < Math.abs(prev.minute - minute) ? curr : prev
    );
    return {
      minute,
      label: checkpointLabels[minute] || `+${minute}m`,
      point: pt,
    };
  });

  return {
    scenarioId,
    scenarioType: isIntervention ? "intervention" : "baseline",
    drugName: isIntervention ? drugName : undefined,
    dose: isIntervention ? dose : undefined,
    doseUnit: isIntervention ? "mg" : undefined,
    horizonMinutes,
    initialVitals,
    trajectory,
    checkpoints,
    assumptions: [
      "Two-element Windkessel RC arterial model (C_art = 1.8 mL/mmHg = 0.0018 L/mmHg, R_pru = SVR/80) integrated via unconditionally stable exponential step.",
      "First-order autonomic baroreflex adjustment with time constant tau = 8.0 min.",
      "One-compartment Bateman absorption and first-order elimination PK with prototype constants (Vd = 50.0 L; non-clinical research assumptions).",
      "Hill-type receptor pharmacodynamics (Hill coefficient n = 1) with prototype EC50 and Emax bounds.",
      "Linearized Frank-Starling preload-afterload coupling and pulse-pressure SV heuristic."
    ],
    equations: {
      cardiacOutput: "CO = (HR * SV) / 1000  [L/min]",
      systemicVascularResistance: "SVR = 80 * MAP / CO  [dyn·s/cm^5]",
      meanArterialPressure: "C_art * d(MAP)/dt = CO - MAP / (SVR/80)  [mmHg]",
      baroreflexDifferential: "d(HR)/dt = (1/tau_baro) * [HR_target(MAP) - HR(t)]",
      pharmacokinetics: "Cp(t) = [Dose * ka / (Vd * (ka - ke))] * [exp(-ke*t) - exp(-ka*t)]"
    }
  };
}

/**
 * Compare a Baseline scenario vs. a Hypothetical Intervention scenario.
 * Strictly maintains both initial states identical and reports point-by-point differences.
 */
export function compareScenarios(
  initialVitals: Vitals,
  drugName: string,
  dose: number,
  horizonMinutes: number = 240
): ScenarioComparisonResult {
  const startTime = new Date();
  const baseline = simulateCardiovascularTrajectory(initialVitals, undefined, 0, horizonMinutes, startTime);
  const intervention = simulateCardiovascularTrajectory(initialVitals, drugName, dose, horizonMinutes, startTime);

  const deltas = baseline.trajectory.map((basePt, i) => {
    const intPt = intervention.trajectory[i] || basePt;
    return {
      minute: basePt.minute,
      deltaHeartRate: intPt.heartRate - basePt.heartRate,
      deltaMAP: Math.round((intPt.meanArterialPressure - basePt.meanArterialPressure) * 10) / 10,
      deltaCardiacOutput: Math.round((intPt.cardiacOutput - basePt.cardiacOutput) * 100) / 100,
      deltaSVR: intPt.systemicVascularResistance - basePt.systemicVascularResistance,
    };
  });

  const checkpointDeltas = STANDARD_CHECKPOINT_MINUTES.map(min => {
    const baseCp = baseline.checkpoints.find(c => c.minute === min)?.point || baseline.trajectory[0];
    const intCp = intervention.checkpoints.find(c => c.minute === min)?.point || intervention.trajectory[0];
    const deltaMAP = Math.round((intCp.meanArterialPressure - baseCp.meanArterialPressure) * 10) / 10;
    const pctChangeMAP = baseCp.meanArterialPressure > 0 ? Math.round((deltaMAP / baseCp.meanArterialPressure) * 1000) / 10 : 0;
    const labels: Record<number, string> = {
      0: "Baseline (0m)",
      15: "+15m",
      30: "+30m",
      60: "+60m",
      120: "+2h (120m)",
      240: "+4h (240m)",
    };
    return {
      minute: min,
      label: labels[min] || `+${min}m`,
      baseline: baseCp,
      simulated: intCp,
      deltaHR: intCp.heartRate - baseCp.heartRate,
      deltaSBP: intCp.systolic - baseCp.systolic,
      deltaDBP: intCp.diastolic - baseCp.diastolic,
      deltaMAP,
      pctChangeMAP,
    };
  });

  const maxMAPReduction = Math.min(...deltas.map(d => d.deltaMAP));
  const maxHRChange = deltas.reduce((prev, curr) => Math.abs(curr.deltaHeartRate) > Math.abs(prev.deltaHeartRate) ? curr : prev).deltaHeartRate;
  const endState = deltas[deltas.length - 1];

  let clinicalObs = `Simulation over ${horizonMinutes}m predicts maximum MAP reduction of ${Math.abs(maxMAPReduction).toFixed(1)} mmHg at t=${deltas.find(d => d.deltaMAP === maxMAPReduction)?.minute || 60}m.`;
  if (drugName.toLowerCase().includes("metoprolol")) {
    clinicalObs += ` Cardioselective beta-1 blockade lowers HR by up to ${Math.abs(maxHRChange)} bpm with stabilized stroke volume.`;
  } else if (drugName.toLowerCase().includes("lisinopril")) {
    clinicalObs += ` Peripheral vasodilation reduces systemic vascular resistance with modest reflexive chronotropic response.`;
  } else if (drugName.toLowerCase().includes("albuterol")) {
    clinicalObs += ` Beta-2 adrenergic stimulation promotes bronchodilation with mild transient chronotropic elevation.`;
  }

  return {
    baseline,
    intervention,
    horizonMinutes,
    deltas,
    checkpointDeltas,
    summary: {
      maxMAPReduction,
      maxHRChange,
      endStateMAPDiff: endState.deltaMAP,
      clinicalObservation: clinicalObs
    }
  };
}
