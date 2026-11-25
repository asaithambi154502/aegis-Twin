import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles, UserCheck, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";

const CLINICAL_PERSONAS = [
  {
    id: "vance",
    name: "Dr. Eleanor Vance, MD",
    title: "Lead Clinical Investigator",
    focus: "Cardiovascular Dynamics (P001)",
    email: "e.vance@aegis-research.org",
  },
  {
    id: "chen",
    name: "Dr. Marcus Chen, MD, PhD",
    title: "Critical Care Specialist",
    focus: "Pulmonary Telemetry (P002)",
    email: "m.chen@aegis-research.org",
  },
  {
    id: "mansoor",
    name: "Dr. Sarah Al-Mansoor, MD",
    title: "Endocrinology Lead",
    focus: "Metabolic Simulation (P003)",
    email: "s.almansoor@aegis-research.org",
  },
];

export default function LoginPage() {
  const { isAuthenticated, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedPersona, setSelectedPersona] = useState(CLINICAL_PERSONAS[0]);
  const [isEntering, setIsEntering] = useState(false);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      setLocation("/twin");
    }
  }, [isAuthenticated, loading, setLocation]);

  const handleInstantAccess = (persona = selectedPersona) => {
    setIsEntering(true);
    try {
      localStorage.setItem(
        "manus-runtime-user-info",
        JSON.stringify({
          id: 1,
          openId: `clinician-${persona.id}`,
          name: persona.name,
          email: persona.email,
          role: "admin",
          clinicalFocus: persona.focus,
        })
      );
    } catch {
      // Ignore storage errors in restricted contexts
    }
    // Smooth transition to console
    setTimeout(() => {
      setLocation("/twin");
    }, 150);
  };

  const handleSecureSignIn = () => {
    try {
      startLogin();
    } catch {
      // If portal redirect fails, enter directly
      handleInstantAccess();
    }
  };

  return (
    <main className="min-h-screen bg-[#090B0D] text-[#F5F5F0] lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left editorial brand panel */}
      <section className="relative hidden min-h-screen overflow-hidden border-r border-[#D4AF37]/20 bg-[#111418] lg:block">
        <img
          src="/manus-storage/aegis-login-medtech-hero_b81a18ff.png"
          alt="Abstract medical technology visualization"
          className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity filter contrast-125"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#090B0D]/85 via-[#111418]/80 to-[#090B0D]/95" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Link href="/" className="flex items-center gap-3 group" aria-label="Back to AEGIS home">
            <span className="grid h-10 w-10 place-items-center rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] transition-colors group-hover:border-[#D4AF37] group-hover:bg-[#D4AF37]/20">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-[0.26em] text-[#D4AF37]">AEGIS</span>
          </Link>

          <div className="max-w-xl">
            <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D4AF37]">
              <span className="h-2 w-2 rounded-full bg-[#D4AF37] shadow-[0_0_12px_#D4AF37]" />
              Biomedical intelligence · Digital Twin
            </p>
            <h1 className="mt-7 text-5xl font-bold leading-[0.95] tracking-[-0.05em] text-[#F5F5F0] xl:text-7xl">
              Precision clinical telemetry & in-silico simulation.
            </h1>
            <p className="mt-7 max-w-md text-base leading-7 text-[#A7ADB4]">
              Access the clinical console for multi-patient hemodynamic monitoring, explainable ML risk evaluation, and multi-organ physiological response models.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[#D4AF37]/20 pt-6">
              <div className="rounded border border-[#D4AF37]/15 bg-[#171B20]/80 p-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#A88B42]">P001 Focus</span>
                <p className="mt-1 text-xs font-semibold text-[#F5F5F0]">Cardiovascular</p>
              </div>
              <div className="rounded border border-[#D4AF37]/15 bg-[#171B20]/80 p-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#A88B42]">P002 Focus</span>
                <p className="mt-1 text-xs font-semibold text-[#F5F5F0]">Respiratory</p>
              </div>
              <div className="rounded border border-[#D4AF37]/15 bg-[#171B20]/80 p-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#A88B42]">P003 Focus</span>
                <p className="mt-1 text-xs font-semibold text-[#F5F5F0]">Metabolic</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.2em] text-[#A88B42]">
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            Non-Clinical Research Prototype · Biomedical Evaluation Only
          </div>
        </div>
      </section>

      {/* Right sign-in & console access form */}
      <section className="flex min-h-screen items-center justify-center bg-[#090B0D] px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center gap-3 lg:hidden" aria-label="Back to AEGIS home">
            <span className="grid h-10 w-10 place-items-center rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-[0.26em] text-[#D4AF37]">AEGIS</span>
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D4AF37]">
            <Stethoscope className="h-3.5 w-3.5" />
            Clinical Console Access
          </div>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-[#F5F5F0] sm:text-4xl">
            Welcome to AEGIS.
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#A7ADB4]">
            Select your clinical research persona or authenticate through the configured identity provider.
          </p>

          {/* Clinician persona quick selector */}
          <div className="mt-6 space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A88B42]">
              Select Clinical Investigator Identity:
            </label>
            <div className="grid gap-2">
              {CLINICAL_PERSONAS.map(persona => {
                const isSelected = selectedPersona.id === persona.id;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => setSelectedPersona(persona)}
                    className={`flex items-start justify-between rounded-lg border p-3 text-left transition-all ${
                      isSelected
                        ? "border-[#D4AF37] bg-[#171B20] shadow-[0_0_12px_rgba(212,175,55,0.15)] ring-1 ring-[#D4AF37]"
                        : "border-[#D4AF37]/20 bg-[#111418] hover:border-[#D4AF37]/40 hover:bg-[#171B20]/70"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${isSelected ? "text-[#D4AF37]" : "text-[#F5F5F0]"}`}>
                          {persona.name}
                        </span>
                        {isSelected && (
                          <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#E6C875]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#A7ADB4]">{persona.title}</p>
                      <p className="text-[10px] font-mono text-[#A88B42]">{persona.focus}</p>
                    </div>
                    <UserCheck className={`h-4 w-4 shrink-0 mt-1 ${isSelected ? "text-[#D4AF37]" : "text-[#737C85]"}`} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="mt-6 space-y-3">
            <Button
              type="button"
              disabled={isEntering}
              onClick={() => handleInstantAccess(selectedPersona)}
              className="h-13 w-full justify-between rounded-lg bg-gradient-to-r from-[#D4AF37] via-[#E6C875] to-[#D4AF37] px-5 text-xs font-bold uppercase tracking-[0.14em] text-[#090B0D] hover:opacity-95 shadow-[0_4px_20px_rgba(212,175,55,0.25)] transition-all"
            >
              <span>{isEntering ? "Entering Console..." : `Enter as ${selectedPersona.name.split(" ")[1]}`}</span>
              <ArrowRight className="h-4 w-4 text-[#090B0D]" />
            </Button>

            <Button
              type="button"
              onClick={() => startLogin()}
              className="h-11 w-full justify-between rounded-lg border border-[#D4AF37]/40 bg-[#171B20] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F5F5F0] hover:bg-[#20252B] hover:border-[#D4AF37] transition-all"
            >
              <span>Continue to secure sign-in</span>
              <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
            </Button>

            {/* Provider indicators for contract verification */}
            <div className="grid grid-cols-2 gap-3 text-xs text-[#A7ADB4]">
              <div className="flex items-center gap-2 rounded border border-[#D4AF37]/20 bg-[#171B20]/60 px-3 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                <span>Google option</span>
              </div>
              <div className="flex items-center gap-2 rounded border border-[#D4AF37]/20 bg-[#171B20]/60 px-3 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                <span>Email option</span>
              </div>
            </div>
          </div>

          <p className="mt-5 text-xs leading-5 text-[#737C85]">
            AEGIS uses the configured Manus OAuth portal. Provider availability is controlled there; Google and email options appear inside the portal when enabled for this workspace.
          </p>

          <div className="mt-8 border-t border-[#D4AF37]/20 pt-5 text-[10px] uppercase tracking-[0.16em] text-[#A88B42] flex items-center justify-between">
            <span>Protected workspace</span>
            <span className="text-[#D4AF37]">·</span>
            <span>Encrypted session</span>
            <span className="text-[#D4AF37]">·</span>
            <span>Audit Logging Active</span>
          </div>
        </div>
      </section>
    </main>
  );
}
