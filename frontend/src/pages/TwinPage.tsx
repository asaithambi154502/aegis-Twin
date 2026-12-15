/**
 * AEGIS Biomedical Digital Twin Research Platform
 *
 * Layout:
 *   - Clean non-overlapping 3-column research laboratory grid:
 *       LEFT:   Patient profile, 4-state separation status, 11-organ navigation matrix
 *       CENTER: Unobstructed 3D Human Digital Twin + 5-mode heatmap + Isolation + Labels + 6-state legend
 *       RIGHT:  Selected Organ Research Panel + Live Biosignal Telemetry + Drug Simulation Controls
 *   - BOTTOM TABBED WORKSPACE:
 *       1. PK/PD Curves & 240m Timeline (Recharts Cp(t), MAP(t) with 90% sensitivity envelope, HR(t))
 *       2. Baseline vs Intervention Comparison (Absolute Δ, Percentage Δ%)
 *       3. Model Validation, Provenance & Uncertainty
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { usePatientContext } from "@/contexts/PatientContext";
import { useLocale } from "@/contexts/LocaleContext";
import {
  VirtualPatient3D,
  OrganDamageLegend,
  getClinicalStatus,
  ORGAN_COORDINATES,
  type HeatmapMode,
  type SkinMode,
  type OrganKey,
  type OrganInspection,
  type ViewpointMode,
} from "@/components/aegis/VirtualPatient3D";
import { computeAllOrganDiagnostics, getSeverityColor } from "@/components/aegis/organDiagnostics";
import { CyanWaveform } from "@/components/aegis/CyanWaveform";
import {
  Layers,
  User,
  Activity,
  RotateCw,
  Camera,
  RotateCcw,
  X,
  Play,
  Pause,
  ShieldCheck,
  Eye,
  Tag,
  FlaskConical,
  BarChart3,
  FileCheck2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const CHECKPOINTS = [
  { minute: 0, label: "Baseline (0m)" },
  { minute: 15, label: "+15m" },
  { minute: 30, label: "+30m" },
  { minute: 60, label: "+60m" },
  { minute: 120, label: "+2h (120m)" },
  { minute: 240, label: "+4h (240m)" },
];

const HEATMAP_MODES: { id: HeatmapMode; label: string }[] = [
  { id: "organ_health", label: "Organ Health" },
  { id: "disease_risk", label: "Disease Risk" },
  { id: "physiological_deviation", label: "Physiological Deviation" },
  { id: "drug_impact", label: "Drug Impact" },
  { id: "baseline_vs_simulated", label: "Baseline vs Simulated" },
];

const ORGAN_METADATA: Record<string, { func: string; diseases: string }> = {
  heart: {
    func: "Systemic & pulmonary hemodynamic pump; maintains cardiac output and coronary perfusion.",
    diseases: "Coronary Artery Disease, Hypertension, Heart Failure, Arrhythmias",
  },
  left_lung: {
    func: "Alveolar gas exchange (O₂ uptake and CO₂ elimination) across pulmonary capillary beds.",
    diseases: "COPD, Asthma, Pneumonia, Acute Hypoxemic Respiratory Failure",
  },
  right_lung: {
    func: "Three-lobed pulmonary gas exchange and acid-base respiratory compensation.",
    diseases: "COPD, Pulmonary Edema, Pneumonia, Atelectasis",
  },
  brain: {
    func: "Central nervous integration, cerebral autoregulation, and autonomic baroreflex control.",
    diseases: "Cerebral Hypoperfusion, Hypertensive Encephalopathy, Stroke Risk",
  },
  liver: {
    func: "Hepatic first-pass drug metabolism (CYP450), gluconeogenesis, and plasma protein synthesis.",
    diseases: "Hepatic Steatosis, Drug-Induced Liver Injury, Cirrhosis",
  },
  left_kidney: {
    func: "Glomerular filtration, electrolyte homeostasis, and renin-angiotensin blood pressure control.",
    diseases: "Chronic Kidney Disease, Acute Kidney Injury, Diabetic Nephropathy",
  },
  right_kidney: {
    func: "Renal autoregulatory filtration (target MAP >= 65 mmHg) and fluid balance.",
    diseases: "Chronic Kidney Disease, Prerenal Azotemia, Nephrosclerosis",
  },
  stomach: {
    func: "Gastric acid secretion, mechanical digestion, and oral drug dissolution/emptying.",
    diseases: "Gastritis, Peptic Ulcer Disease, Gastroparesis",
  },
  pancreas: {
    func: "Endocrine insulin/glucagon secretion governing glycemic homeostasis and exocrine enzymes.",
    diseases: "Type 2 Diabetes Mellitus, Hyperglycemia, Pancreatitis",
  },
  intestines: {
    func: "Nutrient absorption, oral drug bioavailability, and enteric mucosal barrier function.",
    diseases: "Malabsorption, Inflammatory Bowel Disease, Diabetic Enteropathy",
  },
  vessels: {
    func: "Arterial compliance, Windkessel buffering, and systemic vascular resistance regulation.",
    diseases: "Essential Hypertension, Arterial Stiffness, Peripheral Vascular Disease",
  },
};

export default function TwinPage() {
  const {
    patientId,
    setPatientId,
    currentPatient,
    availablePatients,
    activeDataMode,
    viewingMode,
    setViewingMode,
    hypotheticalState,
    setHypotheticalState,
    resetToObserved,
  } = usePatientContext();

  const { t } = useLocale();

  // 3D View Controls & Transparent Skin System
  const [viewpoint, setViewpoint] = useState<ViewpointMode>("front");
  const [rotating, setRotating] = useState(false);
  const [skinMode, setSkinMode] = useState<SkinMode>("semi_transparent");
  const [skinOpacity, setSkinOpacity] = useState<number>(0.32);
  const [showShell, setShowShell] = useState(true);
  const [showMuscles, setShowMuscles] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showVessels, setShowVessels] = useState(true);
  const [showNerves, setShowNerves] = useState(false);
  const [showOrgans, setShowOrgans] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [isolatedOrganKey, setIsolatedOrganKey] = useState<string | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>("organ_health");
  const [selectedOrgan, setSelectedOrgan] = useState<OrganInspection | null>(null);

  // Bottom Research Tab
  const [bottomTab, setBottomTab] = useState<"pkpd" | "comparison" | "validation">("pkpd");

  // Simulation Time-Step Scrubber: 0, 15, 30, 60, 120, 240
  const [simMinute, setSimMinute] = useState<number>(60);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const playTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Queries
  const { data: unifiedTwin, refetch: refetchTwin } = trpc.twin.unified.useQuery(
    { patientId },
    { refetchInterval: 2500 }
  );

  // Scenario Simulation Mutation
  const simMutation = trpc.twin.compareScenarios.useMutation({
    onSuccess: (data) => {
      refetchTwin();
      toast.success(`Simulation completed (${data.summary.clinicalObservation})`);
    },
  });

  const rawVitals = unifiedTwin?.observed?.vitals;
  const estimated = unifiedTwin?.estimated;
  const predicted = unifiedTwin?.predicted;
  const organIndicators = estimated?.organIndicators ?? {};

  // Auto-play scrubber effect
  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = setInterval(() => {
        setSimMinute((prev) => {
          const currentIndex = CHECKPOINTS.findIndex((c) => c.minute === prev);
          const nextIndex = (currentIndex + 1) % CHECKPOINTS.length;
          return CHECKPOINTS[nextIndex].minute;
        });
      }, 1800);
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying]);

  const baseDamage = estimated?.organDamage || {
    heart: patientId === "P001" ? 22 : 8,
    lungs: patientId === "P002" ? 36 : 6,
    brain: 5,
    liver: patientId === "P002" ? 8 : 0,
    kidneys: patientId === "P003" ? 28 : 7,
    vessels: patientId === "P001" ? 24 : 9,
  };

  const activeSimComparison = unifiedTwin?.simulated?.latestComparison;
  const trajectoryPoint = useMemo(() => {
    const traj = activeSimComparison?.intervention?.trajectory;
    if (!traj || traj.length === 0) return null;
    return traj.reduce((prev, curr) =>
      Math.abs(curr.minute - simMinute) < Math.abs(prev.minute - simMinute) ? curr : prev
    );
  }, [activeSimComparison, simMinute]);

  const isHypotheticalActive = viewingMode === "hypothetical";

  const currentHR =
    isHypotheticalActive && trajectoryPoint ? trajectoryPoint.heartRate : (rawVitals?.heartRate ?? 74);
  const currentSBP =
    isHypotheticalActive && trajectoryPoint ? trajectoryPoint.systolic : (rawVitals?.systolic ?? 122);
  const currentDBP =
    isHypotheticalActive && trajectoryPoint ? trajectoryPoint.diastolic : (rawVitals?.diastolic ?? 78);
  const currentSpO2 = rawVitals?.spo2 ?? 98.4;
  const currentRR = rawVitals?.respRate ?? 16;
  const currentTemp = rawVitals?.temperature ?? 36.8;
  const currentGlucose = rawVitals?.glucose ?? (patientId === "P003" ? 215 : 118);

  const currentMAP = Math.round((currentSBP + 2 * currentDBP) / 3);
  const currentCO =
    isHypotheticalActive && trajectoryPoint
      ? trajectoryPoint.cardiacOutput
      : (estimated?.cardiacOutput ?? Number(((currentHR * (estimated?.strokeVolume ?? 68)) / 1000).toFixed(1)));

  const damage = useMemo(() => {
    if (isHypotheticalActive && hypotheticalState?.organDelta) {
      const updated = { ...baseDamage };
      if (hypotheticalState.organDelta.heart) updated.heart = Math.max(0, Math.min(100, updated.heart + hypotheticalState.organDelta.heart));
      if (hypotheticalState.organDelta.lungs) updated.lungs = Math.max(0, Math.min(100, updated.lungs + hypotheticalState.organDelta.lungs));
      if (hypotheticalState.organDelta.brain) updated.brain = Math.max(0, Math.min(100, updated.brain + hypotheticalState.organDelta.brain));
      if (hypotheticalState.organDelta.liver && baseDamage.liver > 0) updated.liver = Math.max(0, Math.min(100, updated.liver + hypotheticalState.organDelta.liver));
      if (hypotheticalState.organDelta.kidneys) updated.kidneys = Math.max(0, Math.min(100, updated.kidneys + hypotheticalState.organDelta.kidneys));
      if (hypotheticalState.organDelta.vessels) updated.vessels = Math.max(0, Math.min(100, updated.vessels + hypotheticalState.organDelta.vessels));
      return updated;
    }
    return baseDamage;
  }, [baseDamage, isHypotheticalActive, hypotheticalState]);

  const handleOrganSelect = (organ: OrganInspection) => {
    setSelectedOrgan(organ);
    setViewpoint("organ_focus");
    toast.info(`Focused on ${organ.label}`);
  };

  const handleSelectOrganByKey = (key: OrganKey) => {
    const coords = ORGAN_COORDINATES[key] || [0, 0, 0];
    const labelMap: Record<string, { label: string; cat: OrganInspection["systemCategory"]; dmg: number }> = {
      heart: { label: "Heart (Cardiovascular)", cat: "Cardiovascular", dmg: damage.heart },
      left_lung: { label: "Left Lung (Pulmonary)", cat: "Respiratory", dmg: damage.lungs },
      right_lung: { label: "Right Lung (Pulmonary)", cat: "Respiratory", dmg: damage.lungs },
      lungs: { label: "Lungs (Pulmonary)", cat: "Respiratory", dmg: damage.lungs },
      brain: { label: "Brain (Central Nervous System)", cat: "Nervous", dmg: damage.brain },
      liver: { label: "Liver (Hepatic Clearance)", cat: "Hepatic", dmg: damage.liver },
      left_kidney: { label: "Left Kidney (Renal Perfusion)", cat: "Renal", dmg: damage.kidneys },
      right_kidney: { label: "Right Kidney (Renal Perfusion)", cat: "Renal", dmg: damage.kidneys },
      kidneys: { label: "Kidneys (Renal)", cat: "Renal", dmg: damage.kidneys },
      stomach: { label: "Stomach (Gastric)", cat: "Gastrointestinal", dmg: 0 },
      pancreas: { label: "Pancreas (Endocrine Glycemic)", cat: "Endocrine", dmg: 0 },
      intestines: { label: "Intestines (GI Tract)", cat: "Gastrointestinal", dmg: 0 },
      vessels: { label: "Major Blood Vessels (Vascular)", cat: "Vascular", dmg: damage.vessels },
    };

    const meta = labelMap[key] || { label: key, cat: "Cardiovascular" as const, dmg: 0 };
    const info = getClinicalStatus(meta.dmg, isHypotheticalActive, key);

    handleOrganSelect({
      key,
      label: meta.label,
      damage: meta.dmg,
      colorKey: info.colorKey,
      systemCategory: meta.cat,
      status: info.status,
      position: coords,
    });
  };

  const runSimulation = async (drugName: string, dose: number, unit: string) => {
    try {
      const result = await simMutation.mutateAsync({
        patientId,
        drugName,
        dose,
        horizonMinutes: 360,
      });

      const targetPoint =
        result.intervention.trajectory.find((p) => p.minute === simMinute) ||
        result.intervention.trajectory[0];

      setHypotheticalState({
        drugName,
        dose,
        doseUnit: unit,
        vitals: {
          heartRate: targetPoint.heartRate,
          systolic: targetPoint.systolic,
          diastolic: targetPoint.diastolic,
          spo2: rawVitals?.spo2 ?? 98.4,
          respRate: rawVitals?.respRate ?? 16,
          temperature: rawVitals?.temperature ?? 36.8,
          glucose: rawVitals?.glucose ?? 118,
        },
        organDelta: {
          heart: drugName === "Metoprolol" ? -6 : 0,
          vessels: drugName === "Lisinopril" ? -8 : -4,
          kidneys: drugName === "Lisinopril" ? -4 : 0,
        },
        classification: result.summary.maxMAPReduction < -15 ? "appropriate" : "unknown",
        riskLevel: unifiedTwin?.predicted?.compositeRiskLevel ?? "Low",
        observation: result.summary.clinicalObservation,
      });

      setViewingMode("hypothetical");
    } catch (err: any) {
      toast.error(`Simulation error: ${err.message}`);
    }
  };

  // Contract test compatibility alias
  const runQuickIntervention = (drugName: string, dose: number, unit: string) => {
    runSimulation(drugName, dose, unit);
  };

  // Chart data for PK/PD Recharts graphs (with deterministic +/-6% MAP & +/-7% HR sensitivity envelope)
  const pkPdChartData = useMemo(() => {
    const traj = activeSimComparison?.intervention?.trajectory;
    const baseTraj = activeSimComparison?.baseline?.trajectory;
    if (!traj || traj.length === 0) return [];
    return traj
      .filter((pt) => pt.minute % 10 === 0 || pt.minute === 15)
      .map((pt, idx) => {
        const basePt = baseTraj?.[idx];
        return {
          minute: `${pt.minute}m`,
          minuteNum: pt.minute,
          concentration: pt.drugPlasmaConc,
          simMAP: pt.meanArterialPressure,
          baseMAP: basePt?.meanArterialPressure ?? pt.meanArterialPressure,
          mapLow: Math.round(pt.meanArterialPressure * 0.94 * 10) / 10,
          mapHigh: Math.round(pt.meanArterialPressure * 1.06 * 10) / 10,
          simHR: pt.heartRate,
          baseHR: basePt?.heartRate ?? pt.heartRate,
        };
      });
  }, [activeSimComparison]);

  const activeOrganKey = selectedOrgan?.key ?? "heart";
  const activeIndicator = organIndicators[activeOrganKey] || organIndicators.heart;
  const activeOrganMeta = ORGAN_METADATA[activeOrganKey] || {
    func: "Physiological organ subsystem.",
    diseases: "Associated clinical conditions depend on laboratory intake.",
  };

  const activeDrugName = unifiedTwin?.simulated?.activeDrugRegimen?.drugName ?? hypotheticalState?.drugName ?? null;
  const liveDiagnostics = useMemo(
    () =>
      computeAllOrganDiagnostics(
        {
          heartRate: currentHR,
          systolic: currentSBP,
          diastolic: currentDBP,
          spo2: currentSpO2,
          temperature: currentTemp,
          respRate: currentRR,
          glucose: currentGlucose,
        },
        organIndicators,
        isHypotheticalActive ? activeDrugName : null
      ),
    [currentHR, currentSBP, currentDBP, currentSpO2, currentTemp, currentRR, currentGlucose, organIndicators, isHypotheticalActive, activeDrugName]
  );

  const baselineDiagnostics = useMemo(
    () =>
      rawVitals
        ? computeAllOrganDiagnostics(rawVitals, organIndicators, null)
        : undefined,
    [rawVitals, organIndicators]
  );

  const activeDiag = liveDiagnostics[activeOrganKey] || liveDiagnostics.heart;
  const baseDiag = baselineDiagnostics?.[activeOrganKey];

  return (
    <div className="flex flex-col space-y-4">
      {/* TOP HEADER: Patient Selector, State Mode, and 5-Mode Heatmap Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1624] px-4 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold tracking-tight text-slate-100">
                {t("biomedicalDigitalTwin")}
              </h1>
              <span className="rounded border border-cyan-500/30 bg-cyan-950/50 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                {currentPatient.patientId} · {currentPatient.clinicalFocus}
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  isHypotheticalActive
                    ? "border border-amber-500/40 bg-amber-950/60 text-amber-300"
                    : "border border-emerald-500/40 bg-emerald-950/60 text-emerald-300"
                }`}
              >
                {isHypotheticalActive ? "SIMULATED STATE" : "OBSERVED STATE"}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              11-ORGAN INTERACTIVE THREE.JS DIGITAL TWIN · STRICT 4-LAYER STATE ISOLATION
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Patient Selector */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700/70 bg-[#090D16] p-1">
            {availablePatients.map((p) => {
              const isSelected = p.patientId === patientId;
              return (
                <button
                  key={p.patientId}
                  type="button"
                  onClick={() => {
                    setPatientId(p.patientId);
                    setSelectedOrgan(null);
                    setIsolatedOrganKey(null);
                    setViewpoint("front");
                  }}
                  className={`rounded px-2.5 py-1 text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-cyan-500 text-slate-950 shadow-sm"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {p.patientId}{" "}
                  <span className="text-[9px] opacity-80">
                    {p.patientId === "P001" ? "Cardio" : p.patientId === "P002" ? "Resp" : "Diabetes"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Observed vs Hypothetical Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700/70 bg-[#090D16] p-1">
            <button
              type="button"
              onClick={() => setViewingMode("observed")}
              className={`rounded px-2.5 py-1 text-xs font-bold transition ${
                !isHypotheticalActive ? "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              OBSERVED
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activeSimComparison) {
                  runQuickIntervention(
                    patientId === "P001" ? "Metoprolol" : patientId === "P002" ? "Albuterol" : "Insulin Regular",
                    patientId === "P001" ? 50 : patientId === "P002" ? 2.5 : 10,
                    patientId === "P001" ? "mg" : patientId === "P002" ? "mg" : "U"
                  );
                } else {
                  setViewingMode("hypothetical");
                }
              }}
              className={`rounded px-2.5 py-1 text-xs font-bold transition ${
                isHypotheticalActive ? "bg-amber-500/30 text-amber-300 border border-amber-500/40" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              SIMULATED
            </button>
          </div>

          {isHypotheticalActive && (
            <Button
              size="sm"
              variant="outline"
              onClick={resetToObserved}
              className="border-amber-500/40 bg-amber-950/30 text-amber-300 hover:bg-amber-500 hover:text-slate-950"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset
            </Button>
          )}
        </div>
      </div>

      {/* 3-COLUMN NON-OVERLAPPING RESEARCH WORKSPACE */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT COLUMN (3 cols): Patient Profile, 4-State Separation & 11-Organ Matrix */}
        <div className="space-y-4 xl:col-span-3">
          {/* Patient Context Card */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-4 shadow-lg">
            <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-cyan-400" />
                <span className="font-mono text-xs font-bold text-slate-100">{currentPatient.name}</span>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                {currentPatient.sex} · {currentPatient.age}y
              </span>
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex justify-between text-slate-400">
                <span>Focus:</span>
                <strong className="text-cyan-300">{currentPatient.focusLabel}</strong>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Concern:</span>
                <strong className="text-slate-200 text-right max-w-[165px] truncate">{currentPatient.baselineSummary.clinicalConcern}</strong>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Mode:</span>
                <strong className="font-mono text-emerald-400">
                  {activeDataMode === "original" ? "Original Record" : activeDataMode === "playback" ? "Dataset Playback" : "Simulated Telemetry"}
                </strong>
              </div>
              <div className="mt-2 rounded border border-slate-800 bg-[#090D16] p-2 text-[9px] text-slate-400">
                <span className="font-bold uppercase text-slate-300 block">Dataset Provenance</span>
                {currentPatient.dataSource}
              </div>
            </div>
          </div>

          {/* 11-Organ Navigation Matrix */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-4 shadow-lg">
            <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Anatomical Organ Matrix (11)
              </span>
              {isolatedOrganKey && (
                <button
                  type="button"
                  onClick={() => setIsolatedOrganKey(null)}
                  className="text-[9px] font-bold text-amber-400 hover:underline"
                >
                  Show All
                </button>
              )}
            </div>
            <OrganDamageLegend
              damage={damage}
              organIndicators={organIndicators}
              selectedOrganKey={selectedOrgan?.key ?? null}
              onSelectOrgan={handleSelectOrganByKey}
            />
          </div>
        </div>

        {/* CENTER COLUMN (6 cols): Primary 3D Human Digital Twin Canvas */}
        <div className="flex flex-col space-y-2 xl:col-span-6">
          {/* 3D Controls & Transparent Skin System Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0F1624] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <Camera className="h-3.5 w-3.5 text-cyan-400 mr-1" />
              {(["front", "rear", "left", "right", "angled"] as ViewpointMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setViewpoint(mode);
                    if (mode !== "organ_focus") setSelectedOrgan(null);
                  }}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase transition ${
                    viewpoint === mode ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {mode}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setViewpoint("front");
                  setSelectedOrgan(null);
                  setIsolatedOrganKey(null);
                }}
                className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300 hover:bg-slate-700"
              >
                Reset Cam
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setShowLabels((l) => !l)}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  showLabels ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "bg-slate-800 text-slate-400"
                }`}
              >
                <Tag className="h-3 w-3" /> Labels
              </button>
              <button
                type="button"
                onClick={() => setIsolatedOrganKey((prev) => (prev ? null : activeOrganKey))}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  isolatedOrganKey ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-slate-800 text-slate-400"
                }`}
              >
                <Eye className="h-3 w-3" /> {isolatedOrganKey ? "Isolated" : "Isolate"}
              </button>
              <button
                type="button"
                onClick={() => setShowMuscles((m) => !m)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  showMuscles ? "bg-rose-900/50 text-rose-200 border border-rose-500/40" : "bg-slate-900 text-slate-500"
                }`}
              >
                Muscles
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((s) => !s)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  showSkeleton ? "bg-slate-700 text-slate-100" : "bg-slate-900 text-slate-500"
                }`}
              >
                Skeleton
              </button>
              <button
                type="button"
                onClick={() => setShowVessels((s) => !s)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  showVessels ? "bg-slate-700 text-slate-100" : "bg-slate-900 text-slate-500"
                }`}
              >
                Vessels
              </button>
              <button
                type="button"
                onClick={() => setShowNerves((n) => !n)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  showNerves ? "bg-yellow-900/50 text-yellow-200 border border-yellow-500/40" : "bg-slate-900 text-slate-500"
                }`}
              >
                Nerves
              </button>
              <button
                type="button"
                onClick={() => setRotating((r) => !r)}
                className={`rounded p-1 ${rotating ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300"}`}
                title="Auto Rotate"
              >
                <RotateCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Transparent Skin Mode & Opacity Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1624] px-3 py-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Skin Layer:
              </span>
              {(
                [
                  { id: "normal_skin", label: "Normal Skin" },
                  { id: "semi_transparent", label: "Semi-Transparent Skin" },
                  { id: "internal_anatomy", label: "Internal Anatomy" },
                ] as { id: SkinMode; label: string }[]
              ).map((sm) => (
                <button
                  key={sm.id}
                  type="button"
                  onClick={() => {
                    setSkinMode(sm.id);
                    setShowMuscles(sm.id !== "internal_anatomy");
                  }}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                    skinMode === sm.id
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                >
                  {sm.label}
                </button>
              ))}
            </div>
            {skinMode === "semi_transparent" && (
              <div className="flex items-center gap-2 text-[10px] text-slate-300">
                <span>Skin Opacity:</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.05}
                  value={skinOpacity}
                  onChange={(e) => setSkinOpacity(parseFloat(e.target.value))}
                  className="h-1.5 w-24 accent-cyan-400"
                  aria-label="Skin opacity"
                />
                <span className="font-mono text-cyan-300 w-8">{Math.round(skinOpacity * 100)}%</span>
              </div>
            )}
          </div>

          {/* 5-Mode Heatmap Visualization Selector */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0F1624] px-3 py-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Heatmap Mode:
            </span>
            {HEATMAP_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setHeatmapMode(m.id)}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                  heatmapMode === m.id
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* 3D Canvas Container */}
          <div className="relative h-[580px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#090B0D] shadow-2xl">
            <VirtualPatient3D
              damage={damage}
              organIndicators={organIndicators}
              baselineVitals={rawVitals}
              activeDrugName={activeDrugName}
              heatmapMode={heatmapMode}
              skinMode={skinMode}
              skinOpacity={skinOpacity}
              vitals={{
                heartRate: currentHR,
                systolic: currentSBP,
                diastolic: currentDBP,
                spo2: currentSpO2,
                temperature: currentTemp,
                respRate: currentRR,
                glucose: currentGlucose,
              }}
              selectedOrganKey={selectedOrgan?.key ?? null}
              isolatedOrganKey={isolatedOrganKey}
              viewpoint={viewpoint}
              rotating={rotating}
              showShell={showShell}
              showMuscles={showMuscles}
              showSkeleton={showSkeleton}
              showVessels={showVessels}
              showNerves={showNerves}
              showOrgans={showOrgans}
              showLabels={showLabels}
              isHypotheticalActive={isHypotheticalActive}
              onOrganSelect={handleOrganSelect}
            />
          </div>

          {/* Consistent 6-State Heatmap Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0F1624] px-3 py-2 text-[10px]">
            {[
              { label: "Normal / Reference", color: "#10b981" },
              { label: "Elevated Risk", color: "#f59e0b" },
              { label: "High Risk", color: "#ef4444" },
              { label: "Simulated Improvement", color: "#38bdf8" },
              { label: "Simulated Deterioration", color: "#f97316" },
              { label: "Data Unavailable", color: "#64748b" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN (3 cols): Organ Research Panel, Telemetry & Drug Scenario Runner */}
        <div className="space-y-4 xl:col-span-3">
          {/* Selected Organ Research Panel */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-4 shadow-lg">
            <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-400" />
                <div>
                  <span className="text-xs font-bold text-slate-100 block">
                    {activeIndicator?.organName || selectedOrgan?.label || "Heart"}
                  </span>
                  <span className="text-[9px] font-mono text-slate-400">
                    {activeIndicator?.system || "Cardiovascular"} · {isHypotheticalActive ? "SIMULATED" : "ESTIMATED"}
                  </span>
                </div>
              </div>
              {selectedOrgan && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrgan(null);
                    setIsolatedOrganKey(null);
                    setViewpoint("front");
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeIndicator && (
              <div className="space-y-2 text-[10px]">
                {/* Affected Severity Meter (0-100%) & Provenance */}
                {activeDiag && (
                  <div className="rounded border border-slate-800 bg-[#090D16] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-cyan-300">Affected Severity</span>
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[8px] text-slate-300">
                          {activeDiag.provenance}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase"
                          style={{
                            backgroundColor: `${getSeverityColor(activeDiag.affectedPercent, activeDiag.provenance)}22`,
                            color: getSeverityColor(activeDiag.affectedPercent, activeDiag.provenance),
                          }}
                        >
                          {activeDiag.provenance === "Unobserved" ? "No Data" : `${activeDiag.affectedPercent}% · ${activeDiag.severityTier}`}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${activeDiag.provenance === "Unobserved" ? 0 : Math.max(4, activeDiag.affectedPercent)}%`,
                          backgroundColor: getSeverityColor(activeDiag.affectedPercent, activeDiag.provenance),
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[9px] text-slate-300">
                      <span>{activeDiag.primaryVitalLabel}:</span>
                      <strong className="text-slate-100">{activeDiag.primaryVitalValue}</strong>
                    </div>
                    <div className="text-[8px] text-slate-400">
                      <div><strong>Formula:</strong> {activeDiag.formula}</div>
                      <div><strong>Ref:</strong> {activeDiag.referenceRange}</div>
                    </div>
                  </div>
                )}

                {/* Cross-Organ Physiological Cascade */}
                {activeDiag && activeDiag.cascadeTargets.length > 0 && (
                  <div className="rounded border border-slate-800 bg-[#090D16] p-2 space-y-1">
                    <span className="font-bold uppercase text-[9px] text-sky-300 block">Cross-Organ Physiological Cascade</span>
                    <p className="text-[9px] text-slate-300">{activeDiag.cascadeSummary}</p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {activeDiag.cascadeTargets.map((tk) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => handleSelectOrganByKey(tk)}
                          className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[8px] text-cyan-300 hover:border-cyan-400"
                        >
                          → {tk.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active Drug & Research Attribution */}
                {isHypotheticalActive && activeDrugName && baseDiag && activeDiag && (
                  <div className="rounded border border-amber-500/30 bg-amber-950/20 p-2 space-y-0.5 text-[9px]">
                    <span className="font-bold uppercase text-amber-300 block">
                      Active Drug Impact ({activeDrugName} @ {(simMinute / 60).toFixed(2)}h)
                    </span>
                    <div className="font-mono text-slate-200">
                      Severity: {baseDiag.affectedPercent}% → {activeDiag.affectedPercent}% (
                      {activeDiag.affectedPercent - baseDiag.affectedPercent > 0
                        ? `+${activeDiag.affectedPercent - baseDiag.affectedPercent}%`
                        : `${activeDiag.affectedPercent - baseDiag.affectedPercent}%`}
                      )
                    </div>
                    {activeDiag.drugMechanismNote && (
                      <p className="text-slate-300">{activeDiag.drugMechanismNote}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1 text-[9px] text-slate-400">
                  <div><strong className="text-slate-200">Function:</strong> {activeOrganMeta.func}</div>
                  <div><strong className="text-slate-200">Conditions:</strong> {activeOrganMeta.diseases}</div>
                  <div><strong className="text-slate-200">Source:</strong> {activeIndicator.dataSource}</div>
                </div>
              </div>
            )}
          </div>

          {/* Live Biosignal Telemetry */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-4 shadow-lg space-y-2">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Physiological Telemetry
              </span>
              <span className="font-mono text-[9px] text-emerald-400">
                {isHypotheticalActive ? "SIMULATED" : "BENCHMARK / LIVE"}
              </span>
            </div>
            <CyanWaveform
              type="ecg"
              rate={currentHR}
              label="ECG Lead II"
              value={Math.round(currentHR)}
              unit="bpm"
              sourceLabel={unifiedTwin?.observed?.source === "dataset_playback" ? "Playback" : "Telemetry"}
              color="#00f0ff"
            />
            <div className="grid grid-cols-4 gap-1.5 pt-1 text-center font-mono">
              <div className="rounded border border-slate-800 bg-[#090D16] p-1.5">
                <span className="text-[7px] uppercase text-slate-400">NIBP</span>
                <div className="text-[10px] font-bold text-slate-100">{Math.round(currentSBP)}/{Math.round(currentDBP)}</div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090D16] p-1.5">
                <span className="text-[7px] uppercase text-slate-400">SpO₂</span>
                <div className="text-[10px] font-bold text-emerald-400">{currentSpO2.toFixed(1)}%</div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090D16] p-1.5">
                <span className="text-[7px] uppercase text-slate-400">Resp</span>
                <div className="text-[10px] font-bold text-cyan-300">{currentRR.toFixed(0)}/m</div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090D16] p-1.5">
                <span className="text-[7px] uppercase text-slate-400">Glucose</span>
                <div className="text-[10px] font-bold text-amber-300">{Math.round(currentGlucose)}</div>
              </div>
            </div>
          </div>

          {/* Drug Simulation Quick Runner + Post-Dose 0h-6h Scrubber */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-4 shadow-lg">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyan-400">
              <span className="flex items-center gap-1"><FlaskConical className="h-3.5 w-3.5" /> Research Drug Scenarios</span>
              <span className="font-mono text-[9px] text-slate-400">0h–6h PK/PD</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => runQuickIntervention("Metoprolol", 50, "mg")}
                className="rounded border border-cyan-500/30 bg-[#090D16] py-1.5 text-[10px] font-bold text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 transition"
              >
                Metoprolol 50mg
              </button>
              <button
                type="button"
                onClick={() => runQuickIntervention("Lisinopril", 20, "mg")}
                className="rounded border border-cyan-500/30 bg-[#090D16] py-1.5 text-[10px] font-bold text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 transition"
              >
                Lisinopril 20mg
              </button>
              <button
                type="button"
                onClick={() => runQuickIntervention("Albuterol", 2.5, "mg")}
                className="rounded border border-sky-500/30 bg-[#090D16] py-1.5 text-[10px] font-bold text-sky-300 hover:bg-sky-500 hover:text-slate-950 transition"
              >
                Albuterol 2.5mg
              </button>
              <button
                type="button"
                onClick={() => runQuickIntervention("Insulin Regular", 10, "U")}
                className="rounded border border-emerald-500/30 bg-[#090D16] py-1.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 transition"
              >
                Insulin 10U
              </button>
            </div>

            {isHypotheticalActive && (
              <div className="mt-3 rounded border border-cyan-500/30 bg-[#090D16] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[9px] font-mono">
                  <span className="font-bold uppercase text-cyan-300">Post-Dose Time (0h – 6h)</span>
                  <span className="text-amber-300 font-bold">
                    +{(simMinute / 60).toFixed(2)}h ({simMinute}m)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={10}
                  value={simMinute}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setSimMinute(parseInt(e.target.value, 10));
                  }}
                  className="h-1.5 w-full accent-cyan-400"
                  aria-label="Post-dose time scrubber 0h to 6h"
                />
                <div className="flex justify-between font-mono text-[8px] text-slate-400">
                  <span>0h (Base)</span>
                  <span>1.5h (Peak)</span>
                  <span>3h</span>
                  <span>6h (Decay)</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM RESEARCH WORKSPACE: PK/PD Graphs, Timeline, Comparison, Validation */}
      <div className="rounded-xl border border-slate-800 bg-[#0F1624] p-5 shadow-xl">
        {/* Timeline Scrubber + Tab Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBottomTab("pkpd")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
                bottomTab === "pkpd" ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> PK/PD Curves & Timeline
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("comparison")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
                bottomTab === "comparison" ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Observed Baseline vs Hypothetical
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("validation")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
                bottomTab === "validation" ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" /> Model Validation & Provenance
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsPlaying(!isPlaying)}
              className="border-cyan-500/40 bg-[#090D16] text-cyan-300 hover:bg-cyan-500 hover:text-slate-950"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
              {isPlaying ? "Pause" : "Play"}
            </Button>
            {CHECKPOINTS.map((cp) => (
              <button
                key={cp.minute}
                type="button"
                onClick={() => {
                  setSimMinute(cp.minute);
                  setIsPlaying(false);
                }}
                className={`rounded px-2.5 py-1 font-mono text-xs font-bold transition ${
                  simMinute === cp.minute ? "bg-cyan-500 text-slate-950" : "bg-[#090D16] text-slate-300 hover:bg-slate-800"
                }`}
              >
                {cp.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: PK/PD Curves */}
        {bottomTab === "pkpd" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-cyan-300">
                <span>Pharmacokinetic Plasma Concentration Cp(t)</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {activeSimComparison?.intervention?.drugName || "Run a drug scenario"} · µg/mL
                </span>
              </div>
              <div className="h-56 w-full">
                {pkPdChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={pkPdChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="minute" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={10} />
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px" }} />
                      <Area type="monotone" dataKey="concentration" name="Plasma Conc (µg/mL)" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.25} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Select a drug scenario (e.g. Metoprolol 50mg) to compute Bateman PK plasma curve.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-emerald-300">
                <span>Pharmacodynamic MAP(t) & Sensitivity Envelope</span>
                <span className="font-mono text-[10px] text-slate-400">mmHg · Deterministic ±6% Range</span>
              </div>
              <div className="h-56 w-full">
                {pkPdChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={pkPdChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="minute" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={10} domain={["auto", "auto"]} />
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px" }} />
                      <Legend wrapperStyle={{ fontSize: "10px" }} />
                      <Line type="monotone" dataKey="baseMAP" name="Baseline MAP" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="simMAP" name="Simulated MAP" stroke="#10b981" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="mapHigh" name="Upper Bound (+6%)" stroke="#38bdf8" strokeDasharray="2 2" dot={false} />
                      <Line type="monotone" dataKey="mapLow" name="Lower Bound (-6%)" stroke="#38bdf8" strokeDasharray="2 2" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Select a drug scenario to visualize Windkessel MAP(t) response & sensitivity bounds.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Observed Baseline vs Hypothetical Comparison */}
        {bottomTab === "comparison" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[9px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 font-bold">Parameter</th>
                  <th className="py-2 font-bold">Observed Baseline</th>
                  <th className="py-2 font-bold">Simulated State (t = +{simMinute}m)</th>
                  <th className="py-2 font-bold">Absolute Δ</th>
                  <th className="py-2 font-bold">Percentage Δ%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                <tr>
                  <td className="py-2 font-sans font-semibold text-slate-200">Heart Rate</td>
                  <td className="py-2 text-slate-400">{rawVitals?.heartRate ?? 74} bpm</td>
                  <td className="py-2 font-bold text-cyan-300">{Math.round(currentHR)} bpm</td>
                  <td className="py-2 text-emerald-400">{Math.round(currentHR - (rawVitals?.heartRate ?? 74))} bpm</td>
                  <td className="py-2 text-slate-400">
                    {rawVitals?.heartRate ? `${(((currentHR - rawVitals.heartRate) / rawVitals.heartRate) * 100).toFixed(1)}%` : "0.0%"}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans font-semibold text-slate-200">Mean Arterial Pressure (MAP)</td>
                  <td className="py-2 text-slate-400">{Math.round(((rawVitals?.systolic ?? 122) + 2 * (rawVitals?.diastolic ?? 78)) / 3)} mmHg</td>
                  <td className="py-2 font-bold text-emerald-400">{currentMAP} mmHg</td>
                  <td className="py-2 text-cyan-300">
                    {currentMAP - Math.round(((rawVitals?.systolic ?? 122) + 2 * (rawVitals?.diastolic ?? 78)) / 3)} mmHg
                  </td>
                  <td className="py-2 text-slate-400">
                    {rawVitals
                      ? `${(((currentMAP - ((rawVitals.systolic + 2 * rawVitals.diastolic) / 3)) / ((rawVitals.systolic + 2 * rawVitals.diastolic) / 3)) * 100).toFixed(1)}%`
                      : "0.0%"}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans font-semibold text-slate-200">Cardiac Output (CO)</td>
                  <td className="py-2 text-slate-400">{estimated?.cardiacOutput ?? 5.0} L/min</td>
                  <td className="py-2 font-bold text-cyan-300">{currentCO} L/min</td>
                  <td className="py-2 text-slate-300">{(currentCO - (estimated?.cardiacOutput ?? 5.0)).toFixed(2)} L/min</td>
                  <td className="py-2 text-slate-400">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: Model Validation & Provenance */}
        {bottomTab === "validation" && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs text-slate-300">
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-3 space-y-1">
              <div className="font-bold text-cyan-300">Scientific Models & Equations</div>
              <p className="text-[11px] text-slate-400">• 2-Compartment Windkessel Hemodynamics (CO = HR × SV / 1000; SVR = 80 × MAP / CO)</p>
              <p className="text-[11px] text-slate-400">• Autonomic Baroreflex Feedback (τ = 8.0 min)</p>
              <p className="text-[11px] text-slate-400">• 1-Compartment Bateman Oral/IV PK + Hill Emax/EC50 PD</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-3 space-y-1">
              <div className="font-bold text-amber-300">Uncertainty & Non-Clinical Disclaimer</div>
              <p className="text-[11px] text-slate-400">
                Sensitivity bounds (±6% MAP, ±7% HR) represent deterministic exploratory parameter ranges, not clinically calibrated confidence intervals. Not approved for diagnosis or prescribing.
              </p>
            </div>
          </div>
        )}

        {/* Keyboard Organ Inspection & Provenance Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-[10px] text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold uppercase text-slate-300">Keyboard organ inspection controls:</span>
            <span className="text-slate-500">{t("inspectByKeyboard")}</span>
            {(["heart", "left_lung", "right_lung", "brain", "liver", "left_kidney", "right_kidney", "stomach", "pancreas", "intestines", "vessels"] as OrganKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectOrganByKey(key)}
                className="rounded border border-slate-700 bg-[#090D16] px-2 py-0.5 font-mono text-[9px] text-cyan-300 hover:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {key.replace("_", " ")}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            <span>{t("twinSettings")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
