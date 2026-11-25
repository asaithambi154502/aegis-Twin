import { HudPanel, LiveDot, RiskChip, useTwinStream } from "@/components/aegis/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { buildClinicalReport, formatReportValue, type ReportOrganKey, type ReportVitalKey } from "@shared/clinicalReport";
import { Activity, AlertTriangle, ClipboardList, Download, FileCheck2, Pill, ShieldCheck, Stethoscope, Clock, Database } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";
import { usePatientContext } from "@/contexts/PatientContext";

const vitalRows: Array<{ key: ReportVitalKey; labelKey: string; unit: string }> = [
  { key: "heartRate", labelKey: "heartRate", unit: "bpm" },
  { key: "systolic", labelKey: "systolicBp", unit: "mmHg" },
  { key: "diastolic", labelKey: "diastolicBp", unit: "mmHg" },
  { key: "spo2", labelKey: "spo2", unit: "%" },
  { key: "temperature", labelKey: "temperature", unit: "°C" },
  { key: "respRate", labelKey: "respiratoryRate", unit: "/min" },
  { key: "glucose", labelKey: "glucose", unit: "mg/dL" },
];

const organRows: Array<{ key: ReportOrganKey; label: string }> = [
  { key: "heart", label: "Heart" },
  { key: "lungs", label: "Lungs" },
  { key: "brain", label: "Brain" },
  { key: "liver", label: "Liver" },
  { key: "kidneys", label: "Kidneys" },
  { key: "vessels", label: "Vessels" },
];

export default function ReportPage() {
  const { patientId, snapshot } = useTwinStream(3000);
  const { t } = useLocale();
  const { currentPatient } = usePatientContext();

  const { data: patient } = trpc.patients.get.useQuery({ patientId });
  const { data: latestRisk } = trpc.ml.latest.useQuery({ patientId }, { refetchInterval: 5000 });
  const { data: mlStatus } = trpc.ml.status.useQuery();
  const { data: simulations } = trpc.drugs.history.useQuery({ patientId });
  const { data: activeEffect } = trpc.drugs.activeEffect.useQuery({ patientId }, { refetchInterval: 3000 });
  const { data: alerts } = trpc.alerts.list.useQuery({ patientId }, { refetchInterval: 5000 });
  const { data: organs } = trpc.twin.organs.useQuery({ patientId }, { refetchInterval: 5000 });

  const report =
    patient && snapshot
      ? buildClinicalReport({
          patient: {
            patientId: patient.patientId,
            name: patient.name,
            age: patient.age,
            sex: patient.sex,
            weight: patient.weight,
            height: patient.height,
            diseases: patient.diseases,
            currentMedications: patient.currentMedications,
          },
          vitals: snapshot.vitals,
          organScores: organs ?? snapshot.damage,
          risk: latestRisk
            ? {
                score: latestRisk.score,
                level: latestRisk.score >= 70 ? "High" : latestRisk.score >= 40 ? "Medium" : "Low",
                updatedAt: latestRisk.updatedAt,
                features: [],
              }
            : null,
          simulations: simulations as never,
          activeTherapy: activeEffect
            ? {
                drugName: activeEffect.drugName,
                dose: activeEffect.dose,
                doseUnit: activeEffect.doseUnit,
                classification: activeEffect.classification,
              }
            : null,
          alerts: alerts ?? [],
        })
      : null;

  const exportReport = () => {
    if (!report) return;
    const payload = JSON.stringify({ ...report, generatedAt: report.generatedAt.toISOString() }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${report.patient.patientId}-clinical-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Report Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#D4AF37]/20 pb-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            <FileCheck2 className="h-4 w-4" /> {t("clinicalReport")}
          </div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F0]">
              {t("consolidatedClinicalReport")}
            </h1>
            <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C875]">
              {patientId} · {currentPatient.clinicalFocus}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#A7ADB4]">{t("reportSubtitle")}</p>
        </div>

        <Button
          onClick={exportReport}
          disabled={!report}
          className="w-fit bg-gradient-to-r from-[#D4AF37] to-[#E6C875] text-[#090B0D] font-bold uppercase tracking-wider text-[10px] py-4 px-4 shadow-sm hover:opacity-95"
        >
          <Download className="mr-2 h-3.5 w-3.5" /> {t("exportReport")}
        </Button>
      </div>

      {!report ? (
        <HudPanel title={t("reportLoading")} accent="gold">
          <div className="py-12 text-center text-xs uppercase tracking-widest text-[#A88B42] animate-pulse">
            {t("establishingTelemetry")}
          </div>
        </HudPanel>
      ) : (
        <>
          {/* Top 3 Profile & Integrity Cards */}
          <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr_1fr]">
            <HudPanel title={t("subjectProfile")} accent="gold">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#F5F5F0]">{report.patient.name}</h2>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                    {report.patient.patientId} · {currentPatient.focusLabel}
                  </p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <ReportMeta label={t("demographics")} value={`${report.patient.age}y · ${report.patient.sex}`} />
                <ReportMeta label={t("physical")} value={`${report.patient.weight ?? "—"} kg · ${report.patient.height ?? "—"} cm`} />
                <ReportMeta label={t("clinicalStatus")} value={report.patient.diseases || t("healthy")} />
                <ReportMeta label={t("activeMeds")} value={report.patient.currentMedications || t("none")} />
              </div>
            </HudPanel>

            <HudPanel title={t("clinicalRiskIndex")} accent="gold">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-5xl font-black tabular-nums text-[#F5F5F0] font-mono">
                    {Math.round(report.risk.score)}
                  </div>
                  <div className="mt-1 text-[9px] font-bold uppercase tracking-widest text-[#A88B42]">
                    {t("score")} / 100
                  </div>
                </div>
                <RiskChip level={report.risk.level} />
              </div>
              <div className="mt-6 h-2 overflow-hidden rounded-full bg-[#111418] border border-[#D4AF37]/20">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#E6C875] transition-all"
                  style={{ width: `${Math.min(100, report.risk.score)}%` }}
                />
              </div>
              <p className="mt-4 text-[10px] leading-relaxed text-[#A7ADB4]">{t("reportRiskCopy")}</p>
            </HudPanel>

            <HudPanel title={t("reportIntegrity")} accent="gold">
              <div className="space-y-3">
                <StatusRow label={t("twinSynchronized")} value={snapshot?.status ?? "stable"} good />
                <StatusRow
                  label={t("clinicalAlerts")}
                  value={`${report.alertCount} (${report.criticalAlertCount} critical)`}
                  good={report.criticalAlertCount === 0}
                />
                <StatusRow
                  label={t("activeTherapy")}
                  value={
                    report.activeTherapy
                      ? `${report.activeTherapy.drugName} · ${report.activeTherapy.classification}`
                      : t("none")
                  }
                  good={Boolean(!report.activeTherapy || report.activeTherapy.classification === "appropriate")}
                />
              </div>
              <div className="mt-5 flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-[#D4AF37]">
                <LiveDot
                  color={
                    snapshot?.status === "critical"
                      ? "red"
                      : snapshot?.status === "warning"
                      ? "yellow"
                      : "green"
                  }
                />
                {t("reportGenerated")} {report.generatedAt.toLocaleTimeString()}
              </div>
            </HudPanel>
          </div>

          {/* Vitals Telemetry & Organ Health Grid */}
          <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
            <HudPanel title={t("sensorTelemetry")} subtitle={t("liveNow")} accent="gold">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {vitalRows.map(row => (
                  <div key={row.key} className="rounded-xl border border-[#D4AF37]/20 bg-[#111418] p-3">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-[#A88B42]">
                      {t(row.labelKey)}
                    </div>
                    <div className="mt-2 text-xl font-bold font-mono tabular-nums text-[#F5F5F0]">
                      {formatReportValue(row.key, report.vitals[row.key])}
                      <span className="ml-1 text-[9px] font-bold uppercase text-[#737C85]">{row.unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            </HudPanel>

            <HudPanel title={t("organHealthSummary")} subtitle={t("damageIndex")} accent="gold">
              <div className="space-y-3">
                {organRows.map(row => {
                  const score = report.organScores[row.key];
                  const tone =
                    score >= 75 ? "bg-emerald-400" : score >= 50 ? "bg-amber-400" : score >= 25 ? "bg-orange-400" : "bg-red-400";
                  return (
                    <div key={row.key}>
                      <div className="mb-1 flex justify-between text-[10px] font-bold uppercase tracking-widest text-[#A7ADB4]">
                        <span>{row.label}</span>
                        <span className="font-mono text-[#E6C875]">{score.toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#111418] border border-[#D4AF37]/15">
                        <div className={`h-full ${tone}`} style={{ width: `${Math.max(3, score)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </HudPanel>
          </div>

          {/* Simulation Projection & Model Provenance */}
          <div className="grid gap-6 lg:grid-cols-2">
            <HudPanel title={t("simulationProjection")} accent="gold">
              <div className="flex items-start gap-3">
                <Pill className="mt-0.5 h-4 w-4 text-[#D4AF37]" />
                <div className="min-w-0 flex-1">
                  {report.latestSimulation ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#F5F5F0]">{report.latestSimulation.drugName}</span>
                        <Badge
                          variant="outline"
                          className={
                            report.latestSimulation.classification === "appropriate"
                              ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                              : "border-red-500/40 text-red-400 bg-red-500/10"
                          }
                        >
                          {report.latestSimulation.classification}
                        </Badge>
                      </div>
                      <p className="mt-2 text-[10px] text-[#A88B42]">
                        {report.latestSimulation.dose}
                        {report.latestSimulation.doseUnit} · {t("projection60")}
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-2 text-[10px]">
                        {(["beforeState", "state30m", "state60m"] as const).map(stateKey => (
                          <div key={stateKey} className="rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-2">
                            <div className="font-bold uppercase tracking-widest text-[#A88B42]">
                              {stateKey === "beforeState" ? t("liveNow") : stateKey === "state30m" ? "t + 30m" : "t + 60m"}
                            </div>
                            <div className="mt-2 font-mono text-[#F5F5F0]">
                              HR {Math.round(Number(report.latestSimulation?.[stateKey]?.heartRate ?? report.vitals.heartRate))}
                            </div>
                            <div className="font-mono text-[#E6C875]">
                              SpO₂ {Number(report.latestSimulation?.[stateKey]?.spo2 ?? report.vitals.spo2).toFixed(1)}%
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#737C85]">{t("noSimulationYet")}</p>
                  )}
                </div>
              </div>
            </HudPanel>

            <HudPanel title={t("modelProvenance")} accent="gold">
              <div className="grid grid-cols-2 gap-3">
                <ReportMeta label={t("modelVersion")} value={mlStatus?.version ?? "Multi-Pipeline Ensemble (ET/RF/LR)"} />
                <ReportMeta label={t("trainingCohort")} value={currentPatient.dataSource} />
                <ReportMeta label={t("predictionSource")} value={mlStatus?.predictionSource ?? "Live twin snapshot"} />
                <ReportMeta
                  label={t("latestPrediction")}
                  value={latestRisk?.updatedAt ? new Date(latestRisk.updatedAt).toLocaleString() : t("awaitingInference")}
                />
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-3 text-[10px] leading-relaxed text-[#A7ADB4]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                <span>{t("reportSafetyCopy")}</span>
              </div>
            </HudPanel>
          </div>

          {/* Clinical Alerts List */}
          <HudPanel title={t("clinicalAlerts")} accent="gold">
            <div className="space-y-2">
              {alerts?.slice(0, 5).map(alert => (
                <div key={alert.id} className="flex items-start gap-3 rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-3">
                  <AlertTriangle
                    className={`mt-0.5 h-4 w-4 ${
                      alert.severity === "critical"
                        ? "text-red-400"
                        : alert.severity === "warning"
                        ? "text-amber-400"
                        : "text-[#D4AF37]"
                    }`}
                  />
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#F5F5F0]">
                      {alert.title}
                    </div>
                    <p className="mt-1 text-[10px] text-[#A7ADB4]">{alert.detail}</p>
                  </div>
                </div>
              )) ?? <p className="text-xs text-[#737C85]">{t("registryClear")}</p>}
            </div>
          </HudPanel>
        </>
      )}
    </div>
  );
}

function ReportMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-3">
      <div className="text-[9px] font-bold uppercase tracking-widest text-[#A88B42]">{label}</div>
      <div className="mt-1 break-words text-xs font-semibold text-[#F5F5F0]">{value}</div>
    </div>
  );
}

function StatusRow({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/15 pb-2 text-[10px]">
      <span className="font-bold uppercase tracking-widest text-[#A7ADB4]">{label}</span>
      <span className={`flex items-center gap-1.5 font-semibold ${good ? "text-emerald-400" : "text-red-400"}`}>
        <Activity className="h-3 w-3" />
        {value}
      </span>
    </div>
  );
}
