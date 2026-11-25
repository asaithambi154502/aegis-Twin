import { HudPanel, LiveDot, useTwinStream } from "@/components/aegis/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  Flame,
  Heart,
  Thermometer,
  Wind,
  Droplets,
  Play,
  Pause,
  RotateCcw,
  Gauge,
  Info,
  Clock,
  Database,
  Radio,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Target,
  Zap,
  BarChart3,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { usePatientContext } from "@/contexts/PatientContext";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

type VitalKey = "heartRate" | "systolic" | "diastolic" | "spo2" | "temperature" | "respRate" | "glucose";

type VitalCardDef = {
  key: VitalKey;
  labelKey: string;
  fallbackLabel: string;
  unit: string;
  icon: React.ReactNode;
  chartColor: string;
  low: number;
  high: number;
  critLow: number;
  critHigh: number;
  decimals?: number;
};

const vitalCards: VitalCardDef[] = [
  {
    key: "heartRate",
    labelKey: "heartRate",
    fallbackLabel: "Heart Rate",
    unit: "bpm",
    icon: <Heart className="h-4 w-4" />,
    chartColor: "#ef4444",
    low: 60,
    high: 100,
    critLow: 45,
    critHigh: 130,
  },
  {
    key: "systolic",
    labelKey: "systolicBp",
    fallbackLabel: "Systolic Blood Pressure",
    unit: "mmHg",
    icon: <Activity className="h-4 w-4" />,
    chartColor: "#f97316",
    low: 90,
    high: 129,
    critLow: 75,
    critHigh: 165,
  },
  {
    key: "diastolic",
    labelKey: "diastolicBp",
    fallbackLabel: "Diastolic Blood Pressure",
    unit: "mmHg",
    icon: <Activity className="h-4 w-4" />,
    chartColor: "#f59e0b",
    low: 60,
    high: 84,
    critLow: 45,
    critHigh: 105,
  },
  {
    key: "spo2",
    labelKey: "spo2",
    fallbackLabel: "Oxygen Saturation (SpO₂)",
    unit: "%",
    icon: <Droplets className="h-4 w-4" />,
    chartColor: "#06b6d4",
    low: 95,
    high: 100,
    critLow: 90,
    critHigh: 100,
    decimals: 1,
  },
  {
    key: "temperature",
    labelKey: "temperature",
    fallbackLabel: "Body Temperature",
    unit: "°C",
    icon: <Thermometer className="h-4 w-4" />,
    chartColor: "#10b981",
    low: 36.1,
    high: 37.5,
    critLow: 35.0,
    critHigh: 38.5,
    decimals: 1,
  },
  {
    key: "respRate",
    labelKey: "respiratoryRate",
    fallbackLabel: "Respiratory Rate",
    unit: "/min",
    icon: <Wind className="h-4 w-4" />,
    chartColor: "#8b5cf6",
    low: 12,
    high: 20,
    critLow: 8,
    critHigh: 28,
    decimals: 1,
  },
  {
    key: "glucose",
    labelKey: "glucose",
    fallbackLabel: "Blood Glucose",
    unit: "mg/dL",
    icon: <Flame className="h-4 w-4" />,
    chartColor: "#ec4899",
    low: 70,
    high: 140,
    critLow: 54,
    critHigh: 250,
  },
];

const dotColor = {
  normal: "green",
  warning: "yellow",
  critical: "red",
  unavailable: "yellow",
} as const;

export default function VitalsPage() {
  const { patientId, setPatientId } = usePatientContext();
  const { snapshot, refetch } = useTwinStream(2000);
  const { t } = useLocale();

  const [historyLimit, setHistoryLimit] = useState<number>(60);
  const [selectedVitalChart, setSelectedVitalChart] = useState<VitalKey | "all">("all");

  // Mode and Telemetry state
  const { data: telemetry, refetch: refetchTelemetry } = trpc.twin.telemetry.useQuery(
    { patientId },
    { refetchInterval: 2000 }
  );

  const { data: history } = trpc.twin.history.useQuery(
    { patientId, limit: historyLimit },
    { refetchInterval: 2500 }
  );

  const { data: activeEffect } = trpc.drugs.activeEffect.useQuery(
    { patientId },
    { refetchInterval: 2000 }
  );

  const setModeMutation = trpc.twin.setMode.useMutation({
    onSuccess: () => {
      refetch();
      refetchTelemetry();
    },
  });

  const controlPlaybackMutation = trpc.twin.controlPlayback.useMutation({
    onSuccess: () => {
      refetch();
      refetchTelemetry();
    },
  });

  const controlSimulationMutation = trpc.twin.controlSimulation.useMutation({
    onSuccess: () => {
      refetch();
      refetchTelemetry();
    },
  });

  const activeMode = telemetry?.activeMode ?? "original";
  const playbackState = telemetry?.playbackState;
  const simulationState = telemetry?.simulationState;

  // Chart time-series points
  const chartData = useMemo(() => {
    return (history ?? []).map((r, i) => ({
      t: new Date(r.recordedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      heartRate: r.heartRate ?? null,
      systolic: r.systolic ?? null,
      diastolic: r.diastolic ?? null,
      spo2: r.spo2 ?? null,
      temperature: r.temperature ?? null,
      respRate: r.respRate ?? null,
      glucose: r.glucose ?? null,
      idx: i,
    }));
  }, [history]);

  // Status mapping
  const overallStatus = telemetry?.overallStatus ?? snapshot?.status ?? "stable";

  return (
    <div className="space-y-6">
      {/* Top Header & Patient Identity */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("liveTelemetry")}</h1>
            <Badge
              variant="outline"
              className={`border font-mono text-[10px] font-bold uppercase tracking-wider ${
                activeMode === "original"
                  ? "border-sky-500/40 bg-sky-500/10 text-sky-400"
                  : activeMode === "playback"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                  : "border-purple-500/40 bg-purple-500/10 text-purple-400"
              }`}
            >
              {activeMode === "original"
                ? "MODE A: ORIGINAL DATA"
                : activeMode === "playback"
                ? "MODE B: DATASET PLAYBACK"
                : "MODE C: SIMULATED LIVE DATA"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("continuousIot")} · Subject: <span className="font-semibold text-foreground">{patientId}</span> · Provenance:{" "}
            <span className="text-primary/90">{telemetry?.sourceLabel || "Authenticated Medical Dataset"}</span>
          </p>
        </div>

        {/* Top Status & Patient Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-card p-1">
            <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Patient:</span>
            {(["P001", "P002", "P003"] as const).map(pId => (
              <Button
                key={pId}
                variant={patientId.toUpperCase().includes(pId) ? "default" : "ghost"}
                size="sm"
                onClick={() => setPatientId(pId)}
                className="h-7 px-2.5 text-xs font-bold"
              >
                {pId}
                <span className="ml-1 text-[9px] opacity-70">
                  {pId === "P001" ? "Cardio" : pId === "P002" ? "Resp" : "Diabetes"}
                </span>
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-1.5">
            <LiveDot color={overallStatus === "critical" ? "red" : overallStatus === "warning" ? "yellow" : "green"} />
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
              {overallStatus === "critical" ? t("criticalSync") : overallStatus === "warning" ? t("warningSync") : t("liveStream")}
            </span>
          </div>
        </div>
      </div>

      {/* Mode Selector & Transport Controls Banner */}
      <div className="rounded-xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Mode Switch Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">Data Mode:</span>
            <Button
              variant={activeMode === "original" ? "default" : "outline"}
              size="sm"
              onClick={() => setModeMutation.mutate({ patientId, mode: "original" })}
              disabled={setModeMutation.isPending}
              className="h-8 gap-2 text-xs font-semibold"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" />
              Mode A: Original Data
            </Button>
            <Button
              variant={activeMode === "playback" ? "default" : "outline"}
              size="sm"
              onClick={() => setModeMutation.mutate({ patientId, mode: "playback" })}
              disabled={setModeMutation.isPending}
              className="h-8 gap-2 text-xs font-semibold"
            >
              <Radio className="h-3.5 w-3.5 text-amber-400" />
              Mode B: Dataset Playback
            </Button>
            <Button
              variant={activeMode === "simulated" ? "default" : "outline"}
              size="sm"
              onClick={() => setModeMutation.mutate({ patientId, mode: "simulated" })}
              disabled={setModeMutation.isPending}
              className="h-8 gap-2 text-xs font-semibold"
            >
              <Gauge className="h-3.5 w-3.5 text-purple-400" />
              Mode C: Simulated Live Data
            </Button>
          </div>

          {/* Mode-Specific Transport Controls */}
          {activeMode === "playback" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">VitalDB Transport:</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  controlPlaybackMutation.mutate({
                    patientId,
                    action: playbackState?.isPlaying ? "pause" : "resume",
                  })
                }
                className="h-7 px-2 text-xs"
              >
                {playbackState?.isPlaying ? <Pause className="h-3.5 w-3.5 mr-1 text-amber-400" /> : <Play className="h-3.5 w-3.5 mr-1 text-green-400" />}
                {playbackState?.isPlaying ? "Pause" : "Play"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => controlPlaybackMutation.mutate({ patientId, action: "restart" })}
                className="h-7 px-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Restart
              </Button>
              <div className="flex items-center gap-1 border-l border-border pl-2">
                <span className="text-[9px] font-bold text-muted-foreground uppercase">Speed:</span>
                {([1, 2, 5, 10] as const).map(spd => (
                  <Button
                    key={spd}
                    variant={playbackState?.speed === spd ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => controlPlaybackMutation.mutate({ patientId, action: "resume", speed: spd })}
                    className="h-6 px-1.5 text-[10px] font-bold"
                  >
                    {spd}x
                  </Button>
                ))}
              </div>
            </div>
          )}

          {activeMode === "simulated" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-purple-500/20 bg-purple-500/5 px-3 py-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-purple-400">Drift Controls:</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  controlSimulationMutation.mutate({
                    patientId,
                    action: simulationState?.isRunning ? "pause" : "resume",
                  })
                }
                className="h-7 px-2 text-xs"
              >
                {simulationState?.isRunning ? <Pause className="h-3.5 w-3.5 mr-1 text-purple-400" /> : <Play className="h-3.5 w-3.5 mr-1 text-green-400" />}
                {simulationState?.isRunning ? "Pause" : "Resume"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => controlSimulationMutation.mutate({ patientId, action: "reset" })}
                className="h-7 px-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Reset Baseline
              </Button>
            </div>
          )}

          {activeMode === "original" && (
            <div className="flex items-center gap-2 text-xs text-sky-400/90 font-mono">
              <Info className="h-4 w-4 shrink-0 text-sky-400" />
              <span>Static clinical admission record · Missing sensors marked "Not available"</span>
            </div>
          )}
        </div>

        {/* Mode Explanation Footnote */}
        <div className="mt-3 border-t border-border/40 pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
          {activeMode === "original" && (
            <p>
              <span className="font-semibold text-foreground">MODE A: ORIGINAL PATIENT DATA:</span> Reading genuine clinical records from research benchmarks. Values and timestamps represent authenticated medical documentation. Variables not monitored in the original study are honestly marked "Not available" to prevent clinical misinformation.
            </p>
          )}
          {activeMode === "playback" && (
            <p>
              <span className="font-semibold text-foreground">MODE B: DATASET PLAYBACK:</span> Chronological sequential playback of high-frequency arterial line and physiological telemetry from VitalDB (Case 1069). Step {playbackState?.currentIndex ?? 0} of {playbackState?.totalRecords ?? 120} at {playbackState?.speed ?? 1}x speed.
            </p>
          )}
          {activeMode === "simulated" && (
            <p>
              <span className="font-semibold text-foreground">MODE C: SIMULATED LIVE TELEMETRY:</span> Deterministic physiological drift model with persistent mathematical state per patient. Generated test measurements are labeled test scenarios for algorithm validation and research evaluation.
            </p>
          )}
        </div>
      </div>

      {/* Applied Drug Effect Notification (Preserved for Contract Assertion) */}
      {activeEffect && (
        <div
          className={`rounded-xl border px-4 py-3 shadow-sm ${
            activeEffect.classification === "appropriate" ? "border-emerald-200 bg-emerald-50 dark:border-emerald-950 dark:bg-emerald-950/40" : "border-red-200 bg-red-50 dark:border-red-950 dark:bg-red-950/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div
                className={`text-[10px] font-black uppercase tracking-[0.18em] ${
                  activeEffect.classification === "appropriate" ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"
                }`}
              >
                {activeEffect.classification === "appropriate" ? t("activeTherapeuticResponse") : t("activeAdverseResponse")}
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {activeEffect.drugName} {activeEffect.dose}{activeEffect.doseUnit} {t("appliedTo")} {patientId}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {t("telemetryBlending")} {activeEffect.classification === "appropriate" ? t("therapeutic") : t("adverse")} {t("response")}.
              </p>
            </div>
            <div
              className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                activeEffect.classification === "appropriate" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
              }`}
            >
              {activeEffect.riskLevel} {t("risk")}
            </div>
          </div>
        </div>
      )}

      {/* Seven Live Vitals Cards */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {vitalCards.map(card => {
          // Check measurement from mode-aware telemetry engine first, then fall back to snapshot
          const m = telemetry?.measurements?.[card.key];
          const rawValue = m !== undefined ? m.value : snapshot?.vitals?.[card.key];
          const isAvailable = rawValue !== null && rawValue !== undefined && !isNaN(rawValue);

          // Evaluate true clinical status: never default to "normal" when absent
          const status = isAvailable ? m?.status ?? "normal" : "unavailable";

          const displayValue = isAvailable
            ? card.decimals !== undefined
              ? rawValue.toFixed(card.decimals)
              : Math.round(rawValue).toString()
            : "Not available";

          const statusColors = {
            normal: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
            warning: "text-amber-400 border-amber-500/30 bg-amber-500/10",
            critical: "text-rose-400 border-rose-500/30 bg-rose-500/10",
            unavailable: "text-slate-400 border-slate-500/30 bg-slate-500/10",
          };

          const timestampStr = m?.timestamp
            ? new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
            : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

          const dataSourceLabel = m?.dataSource ?? (activeMode === "original" ? "Original Medical Record" : "AEGIS Telemetry");
          const isSelected = selectedVitalChart === card.key;
          const targetVal = activeEffect?.target?.[card.key];
          const isTargetModulated = targetVal !== undefined && targetVal !== null;

          return (
            <div
              key={card.key}
              onClick={() => setSelectedVitalChart(card.key)}
              className={`group cursor-pointer rounded-lg transition-all duration-200 ${
                isSelected
                  ? "ring-2 ring-primary border-primary shadow-[0_0_20px_rgba(212,175,55,0.3)] bg-primary/5"
                  : "hover:ring-1 hover:ring-primary/40 hover:shadow-md"
              }`}
            >
              <HudPanel
                title={t(card.labelKey) || card.fallbackLabel}
                subtitle={card.unit}
                className={`overflow-hidden border transition-colors ${isSelected ? "border-primary/80 bg-card/95" : ""}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm transition-colors ${
                        isSelected ? "bg-primary text-primary-foreground shadow-sm" : "bg-primary/10 text-primary"
                      }`}
                    >
                      {card.icon}
                    </div>
                    <div>
                      {isAvailable ? (
                        <span className="font-display text-4xl font-black tabular-nums tracking-tighter text-foreground">
                          {displayValue}
                        </span>
                      ) : (
                        <div>
                          <span className="font-display text-lg font-bold text-muted-foreground/80 tracking-tight">
                            Not available
                          </span>
                          <p className="text-[10px] text-muted-foreground/60 leading-tight">
                            Unmeasured in protocol
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      variant="outline"
                      className={`border-2 text-[9px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 ${statusColors[status]}`}
                    >
                      {status === "unavailable" ? "Unavailable" : t(status)}
                    </Badge>
                    {isSelected && (
                      <span className="text-[9px] font-mono font-bold text-primary flex items-center gap-1 uppercase tracking-wider">
                        ● Focused
                      </span>
                    )}
                  </div>
                </div>

                {/* Active Drug Modulation Badge */}
                {isTargetModulated && (
                  <div className="mt-2.5 flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-400">
                    <Target className="h-3 w-3 shrink-0" />
                    <span className="truncate">
                      Target: {targetVal} {card.unit} ({activeEffect?.drugName})
                    </span>
                  </div>
                )}

                {/* Minichart Sparkline */}
                <div className="mt-4 h-24 -mx-4 -mb-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id={`grad-${card.key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={card.chartColor} stopOpacity={0.3} />
                          <stop offset="100%" stopColor={card.chartColor} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(52,115,78,0.12)" vertical={false} />
                      <XAxis dataKey="t" hide />
                      <YAxis hide domain={["auto", "auto"]} />
                      <ReferenceLine y={card.low} stroke="rgba(52,115,78,0.2)" strokeDasharray="3 3" />
                      <ReferenceLine y={card.high} stroke="rgba(52,115,78,0.2)" strokeDasharray="3 3" />
                      {isTargetModulated && (
                        <ReferenceLine y={targetVal} stroke="#D4AF37" strokeDasharray="3 3" strokeWidth={1.5} />
                      )}
                      <Area
                        type="monotone"
                        dataKey={card.key}
                        stroke={card.chartColor}
                        strokeWidth={2}
                        fill={`url(#grad-${card.key})`}
                        isAnimationActive={false}
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Provenance & Reference Footer */}
                <div className="mt-4 space-y-1.5 border-t border-border/40 pt-2.5 text-[9px] font-mono text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground/75">
                      {t("reference")}: {card.low}–{card.high} {card.unit}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className={statusColors[status].split(" ")[0]}>
                        {status === "unavailable" ? "NO DATA" : t(status)}
                      </span>
                      <LiveDot color={dotColor[status]} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[8.5px] text-muted-foreground/70">
                    <span className="truncate max-w-[170px]" title={dataSourceLabel}>
                      Src: {dataSourceLabel}
                    </span>
                    <span>{timestampStr}</span>
                  </div>

                  {m?.notes && (
                    <p className="text-[8.5px] italic text-muted-foreground/60 leading-tight truncate" title={m.notes}>
                      {m.notes}
                    </p>
                  )}
                </div>
              </HudPanel>
            </div>
          );
        })}
      </div>

      {/* Real-Time Trend Charts Section with Configurable Window */}
      <div className="space-y-4">
        {/* Navigation & Selector Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-border/60 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                Live High-Precision Telemetry Waveforms (Continuous Time-Series)
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Continuous live ICU data stream ticking every 3s · Click any vital card or tab below to focus full waveform
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* History Window Limit */}
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-card p-1">
              <Clock className="h-3.5 w-3.5 text-muted-foreground ml-1.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground pr-1">Window:</span>
              {([30, 60, 120] as const).map(limit => (
                <Button
                  key={limit}
                  variant={historyLimit === limit ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setHistoryLimit(limit)}
                  className="h-6 px-2 text-xs font-semibold"
                >
                  {limit} pts (~{limit * 3}s)
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Channel Selection Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={selectedVitalChart === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedVitalChart("all")}
            className="h-8 text-xs font-bold gap-1.5"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            All Channels Overview
          </Button>

          {vitalCards.map(c => {
            const m = telemetry?.measurements?.[c.key];
            const isSel = selectedVitalChart === c.key;
            const val = m?.value;
            const disp =
              val !== null && val !== undefined
                ? c.decimals !== undefined
                  ? val.toFixed(c.decimals)
                  : Math.round(val).toString()
                : "—";

            return (
              <Button
                key={c.key}
                variant={isSel ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedVitalChart(c.key)}
                className={`h-8 text-xs font-medium gap-1.5 transition-all ${
                  isSel
                    ? "font-bold shadow-md shadow-primary/20 border-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {c.icon}
                <span>{c.fallbackLabel}</span>
                <span className="font-mono font-bold text-foreground text-[11px] ml-0.5">
                  {disp} {c.unit}
                </span>
                {m?.status && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      m.status === "critical"
                        ? "bg-rose-500 animate-ping"
                        : m.status === "warning"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                  />
                )}
              </Button>
            );
          })}
        </div>

        {/* Focused Full-Width High-Resolution Waveform View */}
        {selectedVitalChart !== "all" && (() => {
          const focusCard = vitalCards.find(c => c.key === selectedVitalChart) || vitalCards[0];
          const focusM = telemetry?.measurements?.[focusCard.key];
          const focusRawValue = focusM !== undefined ? focusM.value : snapshot?.vitals?.[focusCard.key];
          const isFocusAvailable = focusRawValue !== null && focusRawValue !== undefined && !isNaN(focusRawValue);
          const focusStatus = isFocusAvailable ? focusM?.status ?? "normal" : "unavailable";

          const focusValues = chartData
            .map(d => d[focusCard.key])
            .filter(v => v !== null && v !== undefined && !isNaN(v as number)) as number[];
          const minVal = focusValues.length > 0 ? Math.min(...focusValues) : null;
          const maxVal = focusValues.length > 0 ? Math.max(...focusValues) : null;
          const avgVal =
            focusValues.length > 0
              ? (focusValues.reduce((a, b) => a + b, 0) / focusValues.length).toFixed(focusCard.decimals ?? 0)
              : null;
          const delta = focusValues.length >= 2 ? focusValues[focusValues.length - 1] - focusValues[0] : 0;
          const formattedDelta =
            focusCard.decimals !== undefined ? delta.toFixed(focusCard.decimals) : Math.round(delta).toString();
          const targetVal = activeEffect?.target?.[focusCard.key];
          const isTargetModulated = targetVal !== undefined && targetVal !== null;

          return (
            <div className="space-y-4 rounded-xl border border-primary/30 bg-card/60 p-5 shadow-xl backdrop-blur-sm">
              {/* Vital Headline with Live Status & Metric Strip */}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-border/40 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/30 shadow-inner">
                    {focusCard.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-xl font-bold tracking-tight text-foreground">
                        {focusCard.fallbackLabel} Live Waveform
                      </h3>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${
                          focusStatus === "critical"
                            ? "border-rose-500/40 bg-rose-500/10 text-rose-400"
                            : focusStatus === "warning"
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                        }`}
                      >
                        {focusStatus.toUpperCase()}
                      </Badge>
                      <LiveDot color={dotColor[focusStatus]} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Units: <span className="font-mono text-foreground font-semibold">{focusCard.unit}</span> · Reference:{" "}
                      <span className="font-mono text-foreground">
                        {focusCard.low} – {focusCard.high} {focusCard.unit}
                      </span>{" "}
                      · Critical: &lt;{focusCard.critLow} or &gt;{focusCard.critHigh}
                    </p>
                  </div>
                </div>

                {/* Instantaneous Value & Drug Target Pill */}
                <div className="flex flex-wrap items-center gap-4">
                  {isTargetModulated && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5">
                      <Target className="h-4 w-4 text-amber-400 animate-pulse" />
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-wider text-amber-400">
                          {activeEffect?.classification === "appropriate" ? "Therapeutic Target" : "Adverse Target"}
                        </div>
                        <div className="font-mono text-sm font-bold text-amber-300">
                          {targetVal} {focusCard.unit} ({activeEffect?.drugName} {activeEffect?.dose}
                          {activeEffect?.doseUnit})
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Current Live:
                    </span>
                    <span className="font-display text-3xl font-black text-foreground tabular-nums tracking-tight">
                      {isFocusAvailable
                        ? focusCard.decimals !== undefined
                          ? focusRawValue.toFixed(focusCard.decimals)
                          : Math.round(focusRawValue)
                        : "—"}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">{focusCard.unit}</span>
                  </div>
                </div>
              </div>

              {/* High-Resolution Live Chart with Time X-Axis */}
              <div className="h-80 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 15, right: 25, left: -10, bottom: 20 }}>
                    <defs>
                      <linearGradient id={`focus-grad-${focusCard.key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={focusCard.chartColor} stopOpacity={0.45} />
                        <stop offset="100%" stopColor={focusCard.chartColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={true} />
                    <XAxis
                      dataKey="t"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      interval="preserveStartEnd"
                      minTickGap={35}
                      label={{
                        value: "Live Synchronized Wall Clock Time (HH:MM:SS)",
                        position: "insideBottom",
                        offset: -12,
                        fill: "#64748b",
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      domain={["auto", "auto"]}
                      unit={
                        focusCard.unit === "bpm"
                          ? " bpm"
                          : focusCard.unit === "%"
                          ? "%"
                          : focusCard.unit === "°C"
                          ? "°C"
                          : ` ${focusCard.unit}`
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090B0D",
                        borderColor: "#D4AF37",
                        borderWidth: 1,
                        fontSize: "12px",
                        borderRadius: "8px",
                        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.7)",
                      }}
                      labelStyle={{ color: "#D4AF37", fontWeight: "bold" }}
                      formatter={(val: any) => [`${val} ${focusCard.unit}`, `${focusCard.fallbackLabel}`]}
                    />
                    <ReferenceLine
                      y={focusCard.low}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{
                        value: `Normal Min (${focusCard.low})`,
                        fill: "#10b981",
                        fontSize: 10,
                        position: "insideBottomLeft",
                      }}
                    />
                    <ReferenceLine
                      y={focusCard.high}
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{
                        value: `Normal Max (${focusCard.high})`,
                        fill: "#f59e0b",
                        fontSize: 10,
                        position: "insideTopLeft",
                      }}
                    />
                    {isTargetModulated && (
                      <ReferenceLine
                        y={targetVal}
                        stroke="#D4AF37"
                        strokeDasharray="6 3"
                        strokeWidth={2}
                        label={{
                          value: `🎯 ${activeEffect?.drugName} Target (${targetVal} ${focusCard.unit})`,
                          fill: "#D4AF37",
                          fontSize: 11,
                          fontWeight: "bold",
                          position: "top",
                        }}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey={focusCard.key}
                      name={focusCard.fallbackLabel}
                      stroke={focusCard.chartColor}
                      strokeWidth={3}
                      fill={`url(#focus-grad-${focusCard.key})`}
                      isAnimationActive={false}
                      dot={{ r: 2.5, fill: focusCard.chartColor }}
                      activeDot={{ r: 6, stroke: "#ffffff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Live Telemetry Window Statistics Bar */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-border/40 pt-3">
                <div className="rounded-lg border border-border/60 bg-card/40 p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Session Min</div>
                  <div className="font-mono text-base font-bold text-foreground mt-0.5">
                    {minVal !== null ? `${minVal} ${focusCard.unit}` : "—"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card/40 p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Session Max</div>
                  <div className="font-mono text-base font-bold text-foreground mt-0.5">
                    {maxVal !== null ? `${maxVal} ${focusCard.unit}` : "—"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card/40 p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Rolling Mean</div>
                  <div className="font-mono text-base font-bold text-foreground mt-0.5">
                    {avgVal !== null ? `${avgVal} ${focusCard.unit}` : "—"}
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card/40 p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Rate of Change (Δ)
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-base font-bold mt-0.5">
                    {delta > 0 ? (
                      <>
                        <TrendingUp className="h-4 w-4 text-rose-400" />
                        <span className="text-rose-400">
                          +{formattedDelta} {focusCard.unit}
                        </span>
                      </>
                    ) : delta < 0 ? (
                      <>
                        <TrendingDown className="h-4 w-4 text-sky-400" />
                        <span className="text-sky-400">
                          {formattedDelta} {focusCard.unit}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">0.0 {focusCard.unit}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 7 Dedicated Trend Charts Grid (Rendered in "All Channels Overview" mode or as comprehensive survey) */}
        {selectedVitalChart === "all" && (
          <div className="grid gap-6 md:grid-cols-2">
            {vitalCards.map(card => {
              const m = telemetry?.measurements?.[card.key];
              const isAvailable = m?.value !== null && m?.value !== undefined;
              const targetVal = activeEffect?.target?.[card.key];
              const isTargetModulated = targetVal !== undefined && targetVal !== null;

              return (
                <div
                  key={`trend-${card.key}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedVitalChart(card.key)}
                >
                  <HudPanel
                    title={`${card.fallbackLabel} Trend`}
                    subtitle={`${card.unit} · Target: ${card.low}–${card.high}`}
                    className="overflow-hidden hover:border-primary/50 transition-colors"
                  >
                    <div className="h-44 w-full pt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id={`trend-grad-${card.key}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={card.chartColor} stopOpacity={0.35} />
                              <stop offset="100%" stopColor={card.chartColor} stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                          <XAxis
                            dataKey="t"
                            tick={{ fontSize: 9, fill: "#888" }}
                            interval="preserveStartEnd"
                            minTickGap={25}
                          />
                          <YAxis
                            tick={{ fontSize: 9, fill: "#888" }}
                            domain={["auto", "auto"]}
                            unit={card.unit === "bpm" ? "" : card.unit === "%" ? "%" : ""}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0b0f17",
                              borderColor: "#1e293b",
                              fontSize: "11px",
                              borderRadius: "6px",
                            }}
                            labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                          />
                          <ReferenceLine
                            y={card.low}
                            stroke="#10b981"
                            strokeDasharray="3 3"
                            label={{ value: `Low ${card.low}`, fill: "#10b981", fontSize: 9 }}
                          />
                          <ReferenceLine
                            y={card.high}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                            label={{ value: `High ${card.high}`, fill: "#f59e0b", fontSize: 9 }}
                          />
                          {isTargetModulated && (
                            <ReferenceLine
                              y={targetVal}
                              stroke="#D4AF37"
                              strokeDasharray="4 4"
                              strokeWidth={1.5}
                              label={{ value: `Target ${targetVal}`, fill: "#D4AF37", fontSize: 9 }}
                            />
                          )}
                          <Area
                            type="monotone"
                            dataKey={card.key}
                            name={card.fallbackLabel}
                            stroke={card.chartColor}
                            strokeWidth={2}
                            fill={`url(#trend-grad-${card.key})`}
                            isAnimationActive={false}
                            dot={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-muted-foreground border-t border-border/40 pt-2">
                      <span>
                        Status:{" "}
                        <strong
                          className={
                            m?.status === "critical"
                              ? "text-rose-400"
                              : m?.status === "warning"
                              ? "text-amber-400"
                              : "text-emerald-400"
                          }
                        >
                          {m?.status ? m.status.toUpperCase() : isAvailable ? "NORMAL" : "UNAVAILABLE IN DATASET"}
                        </strong>
                      </span>
                      <span className="text-primary/80 font-bold hover:underline">Click to expand waveform →</span>
                    </div>
                  </HudPanel>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Synchronization Protocol Stream Log */}
      <HudPanel title={t("digitalTwinSyncProtocol")} subtitle={t("liveDataStream")} className="relative">
        <TwinLog />
      </HudPanel>
    </div>
  );
}

function TwinLog() {
  const { patientId, snapshot } = useTwinStream(2000);
  const { t } = useLocale();
  const { data: history } = trpc.twin.history.useQuery({ patientId, limit: 30 }, { refetchInterval: 3000 });

  return (
    <div className="max-h-52 overflow-y-auto font-mono text-[10px] leading-6 text-muted-foreground pr-2 custom-scrollbar">
      {(history ?? []).slice().reverse().map(r => (
        <div key={r.id} className="flex gap-4 border-b border-border/20 py-1 hover:bg-primary/5 transition-colors">
          <span className="text-primary/60 font-bold shrink-0">
            [{new Date(r.recordedAt).toLocaleTimeString()}]
          </span>
          <span className="flex-1">
            SYNC_EVENT → <span className="text-foreground/70">HR</span> {r.heartRate !== null ? Math.round(r.heartRate) : "—"} ·{" "}
            <span className="text-foreground/70">BP</span> {r.systolic !== null ? Math.round(r.systolic) : "—"}/
            {r.diastolic !== null ? Math.round(r.diastolic) : "—"} ·{" "}
            <span className="text-foreground/70">SpO₂</span> {r.spo2 !== null ? `${r.spo2}%` : "—"} ·{" "}
            <span className="text-foreground/70">T</span> {r.temperature !== null ? `${r.temperature}°C` : "—"} ·{" "}
            <span className="text-foreground/70">RR</span> {r.respRate !== null ? r.respRate : "—"} ·{" "}
            <span className="text-foreground/70">GLU</span> {r.glucose !== null ? Math.round(r.glucose) : "—"}
          </span>
          <span className="text-[9px] font-bold text-green-500/60 uppercase">{t("validated")}</span>
        </div>
      ))}
      {snapshot ? (
        <div className="flex gap-4 py-1 text-primary animate-pulse">
          <span className="font-bold shrink-0">[{new Date().toLocaleTimeString()}]</span>
          <span className="flex-1 font-bold uppercase tracking-widest">
            {t("liveLinkEstablished")} — {t("twinState")}: {snapshot.status}
          </span>
          <span className="text-[9px] font-bold uppercase">{t("realTime")}</span>
        </div>
      ) : null}
    </div>
  );
}
