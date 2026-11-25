import { HudPanel } from "@/components/aegis/primitives";
import { Shield, Activity, Cpu, Brain, FlaskConical, BellRing, Users } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";

const pillars = [
  {
    titleKey: "liveVitals", descKey: "aboutLiveVitals",
    icon: Activity,
    desc: "Six physiological indicators — Heart Rate, Blood Pressure, SpO₂, Temperature, Respiratory Rate, and Glucose — streamed continuously and rendered as animated high-fidelity charts.",
  },
  {
    titleKey: "digitalTwin", descKey: "aboutDigitalTwin",
    icon: Cpu,
    desc: "Every incoming vital reading is validated against physiological bounds and synchronized into a personalized virtual phenotype that reflects the patient's current state at all times.",
  },
  {
    titleKey: "aiRisk", descKey: "aboutAiRisk",
    icon: Brain,
    desc: "A Gradient-Boosted Tree ensemble model converts the twin state into a 0–100 risk index, providing predictive trajectory and identifying critical physiological drivers.",
  },
  {
    titleKey: "inSilicoSimulation", descKey: "aboutPharmacology",
    icon: FlaskConical,
    desc: "Clinicians run predictive simulations of drug interventions, projecting vital changes, per-organ toxicity, and clinical safety alerts before physical administration.",
  },
  {
    titleKey: "virtualPhenotype", descKey: "aboutVirtualPhenotype",
    icon: Users,
    desc: "An interactive procedural three-dimensional anatomical proxy renders the heart, lungs, brain, liver, kidneys, and vessels with live telemetry, reactive organ states, and clickable inspection controls. Patient-specific scan import requires a consented GLB/FBX asset.",
  },
  {
    titleKey: "clinicalDecisionSupport", descKey: "aboutDecisionSupport",
    icon: BellRing,
    desc: "AI predictions and simulation outputs are translated into actionable, severity-triaged alerts with specific recommendations for the clinical care team.",
  },
];

export default function AboutPage() {
  const { t } = useLocale();

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-sm bg-primary/10 border border-primary/30 flex items-center justify-center">
          <Shield className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-black tracking-tighter text-foreground uppercase">{t("aegisIntelligence")}</h1>
          <p className="text-[10px] font-bold text-primary mt-1 uppercase tracking-[0.4em]">
            {t("aegisSubtitle")}
          </p>
        </div>
      </div>

      <HudPanel title={t("missionProtocol")} accent="cyan">
        <div className="max-w-3xl">
          <p className="text-sm leading-relaxed text-foreground/80 font-medium">
            {t("missionDescription")}
          </p>
          <div className="mt-6 rounded-sm border-2 border-amber-500/30 bg-amber-500/5 p-4 flex gap-4 items-start">
            <Shield className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[10px] font-bold leading-relaxed text-amber-500/90 uppercase tracking-widest">
              {t("researchNotice")}
            </p>
          </div>
        </div>
      </HudPanel>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {pillars.map((p, i) => (
          <HudPanel key={p.titleKey} title={t(p.titleKey)} accent={i % 2 === 0 ? "cyan" : "pink"} className="group hover:border-primary/40 transition-colors">
            <div className="flex items-start gap-4 py-2">
              <div className="h-10 w-10 rounded-sm bg-primary/10 flex items-center justify-center shrink-0 border border-primary/20 group-hover:bg-primary/20 transition-colors">
                <p.icon className="h-5 w-5 text-primary" />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground font-medium">{t(p.descKey)}</p>
            </div>
          </HudPanel>
        ))}
      </div>

      <HudPanel title={t("systemArchitecture")} accent="cyan">
        <div className="grid md:grid-cols-2 gap-8">
          <div className="font-mono text-[10px] leading-7 text-muted-foreground uppercase tracking-widest">
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("iotTelemetryIngestion")}</div>
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("physiologicalValidationGate")}</div>
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("phenotypeSynchronization")}</div>
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("ensembleRiskClassifier")}</div>
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("inSilicoPharmaEngine")}</div>
            <div className="flex items-center gap-2"><div className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("procedural3dProxy")}</div>
          </div>
          <div className="flex flex-col justify-end">
            <div className="text-[9px] font-bold text-primary uppercase tracking-[0.3em] mb-2">{t("technicalCore")}</div>
            <div className="text-[10px] font-mono text-muted-foreground/60 leading-relaxed">
              React 19 · Tailwind 4 · tRPC 11 · Drizzle ORM · MySQL · Three.js (R3F) · Gradient Boosted Tree Ensemble · Physiological Simulation Engine
            </div>
          </div>
        </div>
      </HudPanel>

      <div className="grid gap-6 lg:grid-cols-2">
        <HudPanel title={t("dataLayer")} accent="cyan">
          <p className="text-sm leading-relaxed text-foreground/80">AEGIS uses the managed relational database configured through the server-side <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-primary">DATABASE_URL</code> environment variable. The browser never connects directly to the database; all reads and writes pass through typed tRPC procedures and the Drizzle ORM layer.</p>
          <div className="mt-5 grid gap-2 text-[10px] font-mono">
            {[['patients', 'selected patient profile and clinical context'], ['vitals', 'current synchronized physiological state'], ['vital_history', 'continuous telemetry history for charts'], ['simulations', 'drug inputs plus 30/60-minute projections'], ['organ_damage / damage_history', 'six-organ structural state and time history'], ['ml_predictions', 'risk score, feature payload, model readiness, timestamp']].map(([name, desc]) => <div key={name} className="flex items-start gap-3 rounded-lg border border-border/50 bg-card/40 px-3 py-2"><span className="min-w-36 font-bold text-primary">{name}</span><span className="text-muted-foreground">{desc}</span></div>)}
          </div>
        </HudPanel>
        <HudPanel title={t("advancedMl")} accent="cyan">
          <p className="text-sm leading-relaxed text-foreground/80">The risk engine is a custom Gradient Boosted Tree ensemble trained against a generated physiological dataset and evaluated in the server runtime. It consumes the patient’s current vital vector and clinical context, returns a calibrated score and risk level, and exposes deterministic feature contributions for clinical inspection.</p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-[10px]">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3"><div className="font-black uppercase tracking-widest text-emerald-700">Training</div><div className="mt-1 text-slate-600">Synthetic cohort generator · 2,500 samples</div></div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3"><div className="font-black uppercase tracking-widest text-emerald-700">Inference</div><div className="mt-1 text-slate-600">Gradient boosting · server-side prediction</div></div>
            <div className="rounded-lg border border-border/50 bg-card/40 p-3"><div className="font-black uppercase tracking-widest text-primary">Explainability</div><div className="mt-1 text-muted-foreground">Deterministic feature importance and contribution grid</div></div>
            <div className="rounded-lg border border-border/50 bg-card/40 p-3"><div className="font-black uppercase tracking-widest text-primary">Provenance</div><div className="mt-1 text-muted-foreground">Model version, training source, and latest prediction metadata are exposed</div></div>
          </div>
        </HudPanel>
      </div>

      <HudPanel title={t("operationalFlow")} accent="cyan">
        <div className="grid gap-3 md:grid-cols-4 text-[10px] font-bold uppercase tracking-[0.12em]">
          {['Patient context →', 'Vitals sync + validation →', 'ML risk + organ damage →', 'Simulation / Apply → Live Vitals'].map((step, index) => <div key={step} className="rounded-lg border border-border/50 bg-card/40 p-4 text-center text-primary"><span className="mb-2 block text-lg text-emerald-500">0{index + 1}</span>{step}</div>)}
        </div>
      </HudPanel>
    </div>
  );
}
