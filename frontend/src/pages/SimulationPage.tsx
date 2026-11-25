import { HudPanel, RiskChip, useTwinStream } from "@/components/aegis/primitives";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Pill,
  Activity,
  Clock,
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
  Info,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { getPostApplyRoute } from "@shared/clinicalFlow";
import { useLocale } from "@/contexts/LocaleContext";
import { usePatientContext } from "@/contexts/PatientContext";

type VitalKey = "heartRate" | "systolic" | "diastolic" | "spo2" | "temperature" | "respRate" | "glucose";

const vitalLabels: Record<VitalKey, string> = {
  heartRate: "Heart Rate",
  systolic: "Systolic BP",
  diastolic: "Diastolic BP",
  spo2: "SpO₂",
  temperature: "Temperature",
  respRate: "Respiratory Rate",
  glucose: "Glucose",
};

const vitalUnits: Record<VitalKey, string> = {
  heartRate: "bpm",
  systolic: "mmHg",
  diastolic: "mmHg",
  spo2: "%",
  temperature: "°C",
  respRate: "/min",
  glucose: "mg/dL",
};

type OrganKey = "heart" | "lungs" | "brain" | "liver" | "kidneys" | "vessels";

const organLabels: Record<OrganKey, string> = {
  heart: "Heart",
  lungs: "Lungs",
  brain: "Brain",
  liver: "Liver",
  kidneys: "Kidneys",
  vessels: "Blood Vessels",
};

function fmt(val: number, key: VitalKey) {
  if (key === "temperature") return val.toFixed(1);
  return Math.round(val).toString();
}

export default function SimulationPage() {
  const { patientId, snapshot, refetch: refetchTwin } = useTwinStream(3000);
  const { t } = useLocale();
  const [, navigate] = useLocation();
  const { currentPatient, setHypotheticalState, setViewingMode, resetToObserved } = usePatientContext();

  const { data: catalog, isLoading: catalogLoading } = trpc.drugs.catalog.useQuery({ patientId: currentPatient.patientId });
  const runMutation = trpc.drugs.run.useMutation();
  const applyMutation = trpc.drugs.runApply.useMutation();
  const { data: history } = trpc.drugs.history.useQuery({ patientId });
  const { data: activeEffect } = trpc.drugs.activeEffect.useQuery({ patientId }, { refetchInterval: 3000 });
  const utils = trpc.useUtils();

  const [drugName, setDrugName] = useState("");
  const [dose, setDose] = useState("50");
  const [lastSimulationId, setLastSimulationId] = useState<number | null>(null);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    setApplied(false);
    setLastSimulationId(null);
  }, [drugName, dose]);

  // Filter catalogue specifically to the active patient focus
  const filteredCatalog = useMemo(() => {
    if (!catalog) return [];
    const cat = currentPatient.patientId;
    return catalog.filter(d =>
      d.patientCategory === "ALL" ||
      (cat.includes("001") && d.patientCategory === "P001") ||
      (cat.includes("002") && d.patientCategory === "P002") ||
      (cat.includes("003") && d.patientCategory === "P003") ||
      d.patientCategory === cat
    );
  }, [catalog, currentPatient.patientId]);

  // Set intelligent default drug based on patient focus whenever patient or catalog changes
  useEffect(() => {
    if (!filteredCatalog || filteredCatalog.length === 0) return;
    
    // Check if current drug is in the patient-filtered catalog
    const matchingDrug = filteredCatalog.find(d => d.name === drugName);
    if (!matchingDrug || !drugName) {
      let defaultDrug = filteredCatalog[0];
      if (currentPatient.patientId.includes("001")) {
        defaultDrug = filteredCatalog.find(d => d.name === "Metoprolol") || filteredCatalog[0];
      } else if (currentPatient.patientId.includes("002")) {
        defaultDrug = filteredCatalog.find(d => d.name === "Albuterol") || filteredCatalog[0];
      } else if (currentPatient.patientId.includes("003")) {
        defaultDrug = filteredCatalog.find(d => d.name.toLowerCase().includes("insulin")) || filteredCatalog[0];
      }
      setDrugName(defaultDrug.name);
      setDose((defaultDrug.standardDose ?? defaultDrug.minDose).toString());
    }
  }, [currentPatient.patientId, filteredCatalog]);

  const selected = filteredCatalog.find(d => d.name === drugName) || catalog?.find(d => d.name === drugName);

  const handleDrugChange = (newDrugName: string) => {
    setDrugName(newDrugName);
    const target = (filteredCatalog || catalog)?.find(d => d.name === newDrugName);
    if (target) {
      setDose((target.standardDose ?? target.minDose).toString());
    }
  };

  // Medication Safety Screening logic
  const screeningAnalysis = useMemo(() => {
    if (!selected) return null;

    const warnings: string[] = [];
    const contraindications: string[] = [];
    const missingInputs: string[] = [];

    // Indication & contraindication checks per patient
    if (currentPatient.patientId === "P001") {
      if (selected.name === "Metoprolol") {
        // indicated for hypertension, but check bradycardia
        if ((snapshot?.vitals.heartRate ?? 76) < 55) {
          contraindications.push("Baseline heart rate < 55 bpm: high risk of severe sinus bradycardia");
        }
      } else if (selected.name === "Albuterol") {
        warnings.push("Beta-2 agonist may cause reflex tachycardia exacerbating patient's exertional angina");
      }
      missingInputs.push("SpO₂ and Respiratory Rate omitted from UCI Cleveland dataset — standard assumptions used");
    } else if (currentPatient.patientId === "P002") {
      if (selected.name === "Metoprolol") {
        contraindications.push("Non-cardioselective or high-dose beta-blocker contraindicated in active viral pneumonitis and asthma");
      }
    } else if (currentPatient.patientId === "P003") {
      if (selected.name === "Insulin") {
        if ((snapshot?.vitals.glucose ?? 215) < 90) {
          contraindications.push("Glucose < 90 mg/dL: risk of acute symptomatic hypoglycemia");
        }
      }
      missingInputs.push("Temperature and Respiratory Rate unmeasured in outpatient diabetic cohort — simulation bounded");
    }

    const numDose = parseFloat(dose) || 0;
    if (numDose > selected.maxDose) {
      warnings.push(`Specified dose (${numDose} ${selected.unit}) exceeds recommended therapeutic maximum (${selected.maxDose} ${selected.unit})`);
    } else if (numDose < selected.minDose) {
      warnings.push(`Specified dose (${numDose} ${selected.unit}) below typical therapeutic threshold (${selected.minDose} ${selected.unit})`);
    }

    return {
      safe: contraindications.length === 0,
      contraindications,
      warnings,
      missingInputs,
    };
  }, [selected, dose, currentPatient, snapshot]);

  const handleResetBaseline = () => {
    resetToObserved();
    setLastSimulationId(null);
    setApplied(false);
    runMutation.reset();
    toast.success("Reset to observed patient baseline state.");
  };

  function handleRun() {
    if (!drugName || !dose) {
      toast.error(t("selectDrugDose"));
      return;
    }
    if (selected?.modelStatus === "unvalidated") {
      toast.error("Drug-response simulation unavailable — model/data not validated.");
      return;
    }
    const numeric = parseFloat(dose);
    if (!numeric || numeric <= 0) {
      toast.error(t("positiveDose"));
      return;
    }
    runMutation.mutate(
      { patientId, drugName, dose: numeric },
      {
        onSuccess: data => {
          toast.success(t("simulationComplete"));
          setLastSimulationId(data.simulationId);
          setApplied(false);
        },
        onError: e => toast.error(e.message),
      }
    );
  }

  function handleApply() {
    if (lastSimulationId == null) {
      toast.error(t("runFirst"));
      return;
    }
    applyMutation.mutate(
      { patientId, simulationId: lastSimulationId },
      {
        onSuccess: async () => {
          setApplied(true);

          // Update central PatientContext with the hypothetical state
          if (result) {
            setHypotheticalState({
              activeDrug: result.drug.name,
              dose: result.dose,
              doseUnit: result.drug.unit,
              timestamp: Date.now(),
              horizonMinutes: 60,
              vitals: {
                heartRate: result.state60m.heartRate,
                systolic: result.state60m.systolic,
                diastolic: result.state60m.diastolic,
                spo2: result.state60m.spo2,
                temperature: result.state60m.temperature,
                respRate: result.state60m.respRate,
                glucose: result.state60m.glucose,
              },
              organDelta: {
                heart: (result.organRisks.heart ?? 90) - (result.organRisksBefore.heart ?? 90),
                lungs: (result.organRisks.lungs ?? 90) - (result.organRisksBefore.lungs ?? 90),
                brain: (result.organRisks.brain ?? 90) - (result.organRisksBefore.brain ?? 90),
                liver: (result.organRisks.liver ?? 90) - (result.organRisksBefore.liver ?? 90),
                kidneys: (result.organRisks.kidneys ?? 90) - (result.organRisksBefore.kidneys ?? 90),
                vessels: (result.organRisks.vessels ?? 90) - (result.organRisksBefore.vessels ?? 90),
              },
              classification: result.classification,
              riskLevel: result.riskLevel,
              observation:
                result.classification === "appropriate"
                  ? "Therapeutic hemodynamic modulation observed"
                  : "Adverse cardiovascular or metabolic strain detected",
            });
            setViewingMode("hypothetical");
          }

          await Promise.all([
            utils.twin.byId.invalidate({ patientId }),
            utils.twin.telemetry.invalidate({ patientId }),
            utils.twin.all.invalidate(),
            utils.twin.history.invalidate(),
            utils.drugs.activeEffect.invalidate({ patientId }),
            refetchTwin(),
          ]);
          toast.success(
            `${result?.drug.name ?? drugName} applied to ${patientId} — opening live telemetry`,
            { duration: 8000 }
          );
          const destination = getPostApplyRoute(true);
          if (destination) navigate(destination);
        },
        onError: e => toast.error(e.message),
      }
    );
  }

  const result = runMutation.data;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF37]/20 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D4AF37]">
              {currentPatient.patientId} · {currentPatient.clinicalFocus}
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F0]">
              {t("inSilicoSimulation")}
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#A7ADB4]">
            {t("predictResponse")} — Subject: <strong className="text-[#F5F5F0]">{currentPatient.name}</strong> ({currentPatient.age}y, {currentPatient.sex})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Badge
            variant="outline"
            className="border-[#D4AF37]/40 bg-[#171B20] text-[#D4AF37] font-bold tracking-widest text-[9px] uppercase px-3 py-1.5"
          >
            {t("simulationMode")}
          </Badge>
          <div className="text-[10px] font-mono text-[#A88B42] hidden sm:block">
            Provenance: {currentPatient.dataSource}
          </div>
        </div>
      </div>

      {/* Main Grid: Control & Configuration + Two-Scenario Comparison */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Drug Configuration & Medication Safety Screening */}
        <div className="space-y-6">
          <HudPanel title={t("protocolConfiguration")} accent="gold">
            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-[#D4AF37]">
                  {t("targetAgent")}
                </label>
                {catalogLoading ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select value={drugName} onValueChange={handleDrugChange}>
                    <SelectTrigger className="w-full border border-[#D4AF37]/25 bg-[#111418] text-sm text-[#F5F5F0] focus:ring-1 focus:ring-[#D4AF37]">
                      <SelectValue placeholder={t("selectClinicalAgent")} />
                    </SelectTrigger>
                    <SelectContent className="border-[#D4AF37]/30 bg-[#171B20] text-[#F5F5F0]">
                      {filteredCatalog.map(d => (
                        <SelectItem key={d.name} value={d.name} className="focus:bg-[#20252B] focus:text-[#D4AF37]">
                          <span className="font-semibold">{d.name}</span> — <span className="text-xs text-[#A7ADB4]">{d.category}</span>
                          {d.modelStatus === "unvalidated" && (
                            <span className="ml-2 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.2 text-[9px] font-mono text-amber-400">
                              Unvalidated
                            </span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {selected && (
                  <div className="mt-2.5 rounded border border-[#D4AF37]/15 bg-[#111418] p-2.5 text-[11px] leading-relaxed text-[#A7ADB4] italic">
                    "{selected.description}"
                  </div>
                )}
                {selected?.modelStatus === "unvalidated" && (
                  <div className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
                    <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px]">
                      <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>Drug-response simulation unavailable — model/data not validated</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-amber-200/90 font-sans">
                      {selected.unvalidatedReason || "No differential response model or validated physiological dataset exists for this drug in the simulation engine."}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-[#D4AF37]">
                  {t("dosage")} {selected ? `(${selected.unit})` : "(mg)"}
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={dose}
                    onChange={e => setDose(e.target.value)}
                    className="border border-[#D4AF37]/25 bg-[#111418] font-mono text-lg text-[#F5F5F0] pl-4 pr-14 py-5 focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
                    placeholder="0.00"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase text-[#A88B42]">
                    {selected?.unit || "mg"}
                  </span>
                </div>
                {selected && (
                  <div className="mt-1.5 flex justify-between px-1 text-[9px] font-bold uppercase tracking-wider text-[#A88B42]">
                    <span>Min: {selected.minDose} {selected.unit}</span>
                    <span>Max: {selected.maxDose} {selected.unit}</span>
                  </div>
                )}
              </div>

              {/* Medication Safety Screening Card */}
              {screeningAnalysis && (
                <div className={`rounded-lg border p-3.5 text-xs ${
                  screeningAnalysis.safe
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/40 bg-red-500/10 text-red-300"
                }`}>
                  <div className="flex items-center gap-2 mb-1.5 font-bold uppercase tracking-wider text-[10px]">
                    {screeningAnalysis.safe ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-red-400" />
                    )}
                    <span>Safety Screening: {screeningAnalysis.safe ? "Approved" : "Caution / Contraindicated"}</span>
                  </div>

                  {screeningAnalysis.contraindications.map((c, i) => (
                    <p key={i} className="mt-1 text-[11px] text-red-200">
                      • <strong>Contraindication:</strong> {c}
                    </p>
                  ))}

                  {screeningAnalysis.warnings.map((w, i) => (
                    <p key={i} className="mt-1 text-[11px] text-amber-200">
                      • <strong>Warning:</strong> {w}
                    </p>
                  ))}

                  {screeningAnalysis.missingInputs.map((m, i) => (
                    <p key={i} className="mt-1 text-[10px] text-[#A7ADB4]">
                      • <em>Data Notice:</em> {m}
                    </p>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button
                  onClick={handleRun}
                  disabled={runMutation.isPending || !snapshot || selected?.modelStatus === "unvalidated"}
                  className="bg-gradient-to-r from-[#D4AF37] to-[#E6C875] text-[#090B0D] font-bold uppercase tracking-wider text-[11px] py-5 hover:opacity-90 shadow-sm disabled:opacity-50"
                >
                  <FlaskConical className="mr-2 h-4 w-4" />
                  {selected?.modelStatus === "unvalidated"
                    ? "Unavailable"
                    : runMutation.isPending
                    ? t("computing")
                    : t("simulate")}
                </Button>

                <Button
                  onClick={handleApply}
                  disabled={!lastSimulationId || applyMutation.isPending || applied || selected?.modelStatus === "unvalidated"}
                  variant="outline"
                  className="border border-[#D4AF37]/50 bg-[#171B20] text-[#D4AF37] hover:bg-[#20252B] font-bold uppercase tracking-wider text-[11px] py-5 disabled:opacity-50"
                >
                  <Pill className="mr-2 h-4 w-4" />
                  {applied ? t("active") : t("applyViewLive")}
                </Button>
              </div>

              {/* 1-Click Baseline Reset */}
              <Button
                onClick={handleResetBaseline}
                variant="ghost"
                className="w-full border border-[#D4AF37]/20 text-[#A7ADB4] hover:text-[#F5F5F0] hover:bg-[#171B20] text-xs font-mono py-2"
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                Reset to Observed Baseline
              </Button>

              {/* Active Effect Banner */}
              {activeEffect && (
                <div
                  className={`rounded-lg border p-3.5 ${
                    activeEffect.classification === "appropriate"
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : "border-red-500/30 bg-red-500/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Activity
                        className={`h-3.5 w-3.5 ${
                          activeEffect.classification === "appropriate" ? "text-emerald-400" : "text-red-400"
                        }`}
                      />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#F5F5F0]">
                        {t("liveEffectLinked")}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[#E6C875]">
                      {activeEffect.drugName} {activeEffect.dose}
                      {activeEffect.doseUnit}
                    </span>
                  </div>
                  <p className="mt-2 text-[10px] leading-relaxed text-[#A7ADB4]">
                    {t("patientTelemetryBlending")} {patientId} {t("telemetryToward")}{" "}
                    {activeEffect.classification === "appropriate" ? t("therapeutic") : t("adverse")}{" "}
                    {t("predictedState")}. {t("viewsUpdateNextSync")}
                  </p>
                </div>
              )}

              {/* Non-Clinical Research Disclaimer */}
              <div className="rounded-lg border border-[#D4AF37]/15 bg-[#111418] p-3 text-[10px] leading-relaxed text-[#737C85]">
                <div className="flex items-center gap-1.5 mb-1 text-[#A88B42] font-semibold uppercase tracking-wider text-[9px]">
                  <ShieldAlert className="h-3 w-3" />
                  <span>{t("safetyNotice")}</span>
                </div>
                {t("simulationDisclaimer")}
              </div>
            </div>
          </HudPanel>
        </div>

        {/* Right 2-Columns: Two-Scenario Side-by-Side Comparison */}
        <div className="lg:col-span-2">
          <HudPanel title="Two-Scenario Comparison: Observed Baseline vs Hypothetical Response" accent="gold" className="h-full">
            {result ? (
              <div className="flex flex-col h-full space-y-4">
                {/* Result Summary Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex items-center gap-2 px-3 py-1.5 rounded border text-[10px] font-bold uppercase tracking-[0.14em] ${
                        result.classification === "appropriate"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                          : "border-red-500/40 bg-red-500/10 text-red-400"
                      }`}
                    >
                      {result.classification === "appropriate" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {result.classification === "appropriate"
                          ? t("appropriateResponse")
                          : t("adverseReaction")}
                      </span>
                    </div>
                    <RiskChip level={result.riskLevel} className="py-1" />
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-mono text-[#A88B42]">
                    <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Horizon: 60m Pharmacodynamic Endpoint</span>
                  </div>
                </div>

                {/* Narrative Assessment (Required Contract Strings Preserved) */}
                <div
                  className={`rounded-lg border p-3.5 ${
                    result.classification === "appropriate"
                      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200"
                      : "border-red-500/30 bg-red-500/5 text-red-200"
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider">
                    {result.classification === "appropriate"
                      ? t("expectedImprovement")
                      : t("adverseChangeWarning")}
                  </p>
                  <p className="mt-1 text-xs text-[#A7ADB4] leading-relaxed">
                    {t("comparisonCopy")}{" "}
                    {result.classification === "appropriate"
                      ? t("reviewNormalization")
                      : t("propagateAdverse")}
                  </p>
                </div>

                {/* Two-Scenario Comparison Table */}
                <div className="overflow-x-auto rounded-lg border border-[#D4AF37]/20 bg-[#111418]">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead>
                      <tr className="border-b border-[#D4AF37]/20 bg-[#171B20] text-[9px] font-bold uppercase tracking-[0.18em] text-[#A88B42]">
                        <th className="px-4 py-3 text-left">{t("physiologicalFeature")}</th>
                        <th className="px-4 py-3 text-right text-[#D4AF37]">
                          Scenario A ({t("liveNow")})
                        </th>
                        <th className="px-4 py-3 text-right text-[#A7ADB4]">t + 30m</th>
                        <th className="px-4 py-3 text-right text-[#E6C875]">
                          Scenario B (t + 60m)
                        </th>
                        <th className="px-4 py-3 text-right">Absolute Δ</th>
                        <th className="px-4 py-3 text-right">{t("trend")}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono divide-y divide-[#D4AF37]/10 text-xs">
                      {(Object.keys(vitalLabels) as VitalKey[]).map(k => {
                        const live = snapshot?.vitals[k] ?? result.beforeState[k];
                        const t30 = result.state30m[k];
                        const t60 = result.state60m[k];
                        const delta = t60 - live;
                        const pct = ((delta / (live || 1)) * 100);
                        const isMissing = currentPatient.missingMeasurements.includes(k);

                        return (
                          <tr key={k} className="hover:bg-[#171B20]/60 transition-colors">
                            <td className="px-4 py-3 text-left font-medium text-[#F5F5F0]">
                              {vitalLabels[k]}
                              {isMissing && (
                                <span className="ml-1.5 text-[9px] font-sans text-[#737C85]">
                                  (simulated baseline)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-[#F5F5F0]">
                              {fmt(live, k)} {vitalUnits[k]}
                            </td>
                            <td className="px-4 py-3 text-right text-[#A7ADB4]">
                              {fmt(t30, k)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-[#E6C875]">
                              {fmt(t60, k)} {vitalUnits[k]}
                            </td>
                            <td className={`px-4 py-3 text-right font-mono ${
                              Math.abs(delta) < 0.1 ? "text-[#737C85]" : delta > 0 ? "text-amber-400" : "text-emerald-400"
                            }`}>
                              {delta > 0 ? "+" : ""}{k === "temperature" ? delta.toFixed(1) : Math.round(delta)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {Math.abs(pct) > 2 ? (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                                    delta > 0 ? "text-amber-400" : "text-emerald-400"
                                  }`}
                                >
                                  {delta > 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}%
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#737C85]">{t("stable")}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Organ Stress Predictions */}
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 pt-2">
                  {(Object.keys(organLabels) as OrganKey[]).map(k => {
                    const before = result.organRisksBefore[k] ?? 90;
                    const after = result.organRisks[k] ?? 90;
                    const diff = after - before;
                    const toxic = diff < -8;

                    return (
                      <div
                        key={k}
                        className={`rounded-lg border p-2.5 text-center ${
                          toxic
                            ? "border-red-500/40 bg-red-500/10"
                            : "border-[#D4AF37]/20 bg-[#111418]"
                        }`}
                      >
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#A88B42]">
                          {organLabels[k]}
                        </span>
                        <div
                          className={`mt-1 font-mono text-lg font-bold ${
                            toxic ? "text-red-400" : diff < 0 ? "text-amber-400" : "text-emerald-400"
                          }`}
                        >
                          {Math.round(after)}
                        </div>
                        <span className="text-[9px] font-mono text-[#737C85]">
                          {diff > 0 ? "+" : ""}{Math.round(diff)} pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex h-80 flex-col items-center justify-center gap-4 rounded-lg border-2 border-dashed border-[#D4AF37]/20 bg-[#111418] text-center p-6">
                <FlaskConical className="h-10 w-10 text-[#D4AF37]/30 animate-pulse" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#F5F5F0]">
                    {t("readySimulation")}
                  </p>
                  <p className="mt-1 text-[11px] text-[#737C85] max-w-sm">
                    Select a target agent and dosage to execute side-by-side comparative simulation across a 60-minute in-silico horizon.
                  </p>
                </div>
              </div>
            )}
          </HudPanel>
        </div>
      </div>
    </div>
  );
}
