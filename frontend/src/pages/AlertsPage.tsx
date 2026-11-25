import { HudPanel, LiveDot, useTwinStream } from "@/components/aegis/primitives";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { AlertTriangle, BellOff, CheckCircle2, RefreshCw, ShieldAlert, Clock, Info } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/contexts/LocaleContext";

export default function AlertsPage() {
  const { patientId, snapshot } = useTwinStream(2000);
  const { t } = useLocale();
  const utils = trpc.useUtils();
  const { data: alerts, isLoading } = trpc.alerts.list.useQuery({ patientId }, { refetchInterval: 3000 });
  const resolveMutation = trpc.alerts.resolve.useMutation({
    onSuccess: () => utils.alerts.list.invalidate({ patientId }),
  });
  const refreshMutation = trpc.alerts.refresh.useMutation({
    onSuccess: () => {
      utils.alerts.list.invalidate({ patientId });
      toast.success(t("alertRefreshed"));
    },
  });

  const open = alerts?.filter(a => a.resolved !== "yes") ?? [];
  const resolved = alerts?.filter(a => a.resolved === "yes") ?? [];

  const counts = {
    critical: open.filter(a => a.severity === "critical").length,
    warning: open.filter(a => a.severity === "warning").length,
    info: open.filter(a => a.severity === "info").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("clinicalAlertsEngine")}</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {t("anomaliesAndRisks")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 rounded-md border border-primary/20 bg-primary/5 px-4 py-2">
            <LiveDot color={counts.critical > 0 ? "red" : counts.warning > 0 ? "yellow" : "green"} />
            <span className="text-[10px] font-bold tracking-widest uppercase text-primary">
              {open.length} {t("active")} · {counts.critical} {t("critical")}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refreshMutation.mutate({ patientId })}
            disabled={refreshMutation.isPending}
            className="font-bold uppercase tracking-widest text-[9px] border-primary/30 text-primary hover:bg-primary/10 px-4 py-5"
          >
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${refreshMutation.isPending ? "animate-spin" : ""}`} />
            {t("sync")}
          </Button>
        </div>
      </div>

      <HudPanel title={t("decisionSupportTriage")} accent="cyan">
        {snapshot ? (
          <div className="grid gap-4 md:grid-cols-3 mt-2">
            <BriefStat label={t("criticalAlerts")} value={counts.critical} severity="red" icon={<AlertTriangle className="h-4 w-4" />} />
            <BriefStat label={t("clinicalWarnings")} value={counts.warning} severity="yellow" icon={<ShieldAlert className="h-4 w-4" />} />
            <BriefStat label={t("informational")} value={counts.info} severity="green" icon={<Info className="h-4 w-4" />} />
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-muted-foreground uppercase tracking-widest">
            {t("awaitingTelemetry")}
          </div>
        )}
      </HudPanel>

      <div className="grid gap-6 lg:grid-cols-5">
        <HudPanel title={`${t("activeAlertFeed")} — ${open.length}`} accent="pink" className="lg:col-span-3">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-muted-foreground uppercase tracking-widest animate-pulse">{t("scanningRegistry")}</div>
          ) : open.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-16 text-muted-foreground">
              <div className="h-12 w-12 rounded-sm border-2 border-green-500/20 flex items-center justify-center bg-green-500/5">
                <BellOff className="h-6 w-6 text-green-400 opacity-60" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em]">{t("registryClear")}</p>
            </div>
          ) : (
            <div className="max-h-[500px] space-y-3 overflow-y-auto pr-2 custom-scrollbar">
              {open.map(a => (
                <Alert key={a.id} className={`border-l-4 rounded-sm bg-card/40 transition-all hover:bg-card/60 ${a.severity === "critical" ? "border-l-red-500 border-red-500/20" : a.severity === "warning" ? "border-l-amber-500 border-amber-500/20" : "border-l-green-500 border-green-500/20"}`}>
                  <AlertTriangle className={`h-4 w-4 ${a.severity === "critical" ? "text-red-400" : a.severity === "warning" ? "text-amber-400" : "text-green-400"}`} />
                  <AlertTitle className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.15em] mb-2">
                    <span>{a.title}</span>
                    <Badge variant="outline" className={`border-2 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 ${a.severity === "critical" ? "text-red-400 border-red-500/30 bg-red-500/10" : a.severity === "warning" ? "text-amber-400 border-amber-500/30 bg-amber-500/10" : "text-green-400 border-green-500/30 bg-green-500/10"}`}>
                      {a.severity}
                    </Badge>
                  </AlertTitle>
                  <AlertDescription className="text-xs leading-relaxed text-foreground/80">
                    {a.detail}
                    <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-primary uppercase tracking-wider">
                      <span>{t("recommendation")}</span>
                      <span className="text-foreground">{a.recommendation}</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-border/20 pt-3">
                      <div className="flex items-center gap-3 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        <span className="text-primary/60">{a.source}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(a.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => resolveMutation.mutate({ alertId: a.id })}
                        disabled={resolveMutation.isPending}
                        className="h-7 border-green-500/40 text-green-400 hover:bg-green-500/10 text-[9px] font-black uppercase tracking-widest px-4"
                      >
                        <CheckCircle2 className="mr-2 h-3 w-3" /> {t("acknowledge")}
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          )}
        </HudPanel>

        <HudPanel title={`${t("archive")} — ${resolved.length}`} accent="cyan" className="lg:col-span-2">
          {resolved.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground uppercase tracking-widest opacity-40 italic">{t("emptyArchive")}</div>
          ) : (
            <ul className="max-h-[500px] space-y-2 overflow-y-auto pr-2 custom-scrollbar">
              {resolved.map(a => (
                <li key={a.id} className="rounded-sm border border-border/20 bg-muted/5 p-3 text-xs opacity-60 hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-[0.1em] text-foreground mb-1">
                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                    {a.title}
                  </div>
                  <p className="text-[9px] font-medium text-muted-foreground leading-relaxed">
                    {t("resolved")} {a.recommendation}
                  </p>
                  <div className="mt-2 text-[8px] font-mono text-primary/50 uppercase tracking-tighter">
                    {new Date(a.createdAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </HudPanel>
      </div>
    </div>
  );
}

function BriefStat({ label, value, severity, icon }: { label: string; value: number; severity: "red" | "yellow" | "green"; icon: React.ReactNode }) {
  const colors = {
    red: "text-red-400 border-red-500/20 bg-red-500/5",
    yellow: "text-amber-400 border-amber-500/20 bg-amber-500/5",
    green: "text-green-400 border-green-500/20 bg-green-500/5",
  };
  
  return (
    <div className={`flex items-center justify-between rounded-sm border p-4 ${colors[severity]}`}>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 opacity-60">
          {icon}
          <span className="text-[9px] font-bold uppercase tracking-[0.2em]">{label}</span>
        </div>
        <span className="font-display text-3xl font-black tabular-nums tracking-tighter">{value}</span>
      </div>
      <div className="h-10 w-1 bg-current opacity-20 rounded-full" />
    </div>
  );
}
