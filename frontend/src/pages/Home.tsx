import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { Button } from "@/components/ui/button";
import { Activity, ArrowRight, ArrowUpRight, BrainCircuit, ChevronDown, CircleCheck, FlaskConical, Globe2, LockKeyhole, Menu, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";

const heroImage = "/manus-storage/aegis-biomedical-network-hero_99144f1d.png";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050b14] text-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.28em] text-white/55">
          <span className="h-2 w-2 rounded-full bg-[#74e0d2] animate-pulse" />
          Preparing clinical workspace
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <PublicLanding />;
  }

  return (
    <div className="min-h-screen bg-[#050b14] text-white flex items-center justify-center px-6">
      <div className="w-full max-w-3xl border border-white/12 bg-white/[0.04] p-8 sm:p-12">
        <p className="text-xs uppercase tracking-[0.28em] text-[#74e0d2]">Workspace online</p>
        <h1 className="mt-5 text-4xl sm:text-6xl font-semibold tracking-[-0.06em]">Welcome back, {user.name?.split(" ")[0] || "clinician"}.</h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-white/55">Your patient monitoring network is synchronized and ready for clinical review.</p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Link href="/vitals"><Button className="h-12 rounded-none bg-white px-6 text-black hover:bg-[#74e0d2]"><Activity className="mr-2 h-4 w-4" />Open live vitals</Button></Link>
          <Link href="/twin"><Button variant="outline" className="h-12 rounded-none border-white/20 bg-transparent px-6 text-white hover:bg-white/10">View digital twin <ArrowUpRight className="ml-2 h-4 w-4" /></Button></Link>
        </div>
      </div>
    </div>
  );
}

function PublicLanding() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <main className="min-h-screen overflow-hidden bg-[#050b14] text-white selection:bg-[#74e0d2] selection:text-[#05121b]">
      <div className="border-b border-white/10 bg-[#071420] px-5 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-white/65 sm:text-xs">
        Early clinical access · Built for continuous patient intelligence
      </div>

      <header className="relative z-30 mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-10 lg:px-14">
        <Link href="/" className="flex items-center gap-3" aria-label="AEGIS home">
          <span className="grid h-9 w-9 place-items-center border border-[#74e0d2]/60 bg-[#74e0d2] text-[#06131c]"><ShieldCheck className="h-5 w-5" /></span>
          <span className="text-lg font-semibold tracking-[0.24em]">AEGIS</span>
        </Link>

        <nav className="hidden items-center gap-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60 lg:flex" aria-label="Primary navigation">
          <a href="#platform" className="transition-colors hover:text-white">Platform <ChevronDown className="ml-1 inline h-3 w-3" /></a>
          <a href="#intelligence" className="transition-colors hover:text-white">Intelligence <ChevronDown className="ml-1 inline h-3 w-3" /></a>
          <a href="#about" className="transition-colors hover:text-white">About</a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/login" className="hidden h-10 items-center px-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-white/75 transition-colors hover:text-white sm:flex">Log in</Link>
          <button type="button" onClick={() => startLogin()} title="Open Google and email sign-in options" aria-label="Continue with Google through the secure sign-in portal" className="hidden h-10 items-center gap-2 border border-[#74e0d2]/45 bg-[#74e0d2]/10 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#b6fff5] transition-colors hover:border-[#74e0d2] hover:bg-[#74e0d2]/20 sm:flex">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-bold text-[#4285f4]">G</span>
            <span className="hidden md:inline">Google sign-in</span>
            <span className="md:hidden">Google</span>
          </button>
          <button type="button" onClick={() => startLogin()} title="Create an account through the secure identity portal" aria-label="Sign up through the secure identity portal" className="hidden h-10 items-center bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#06131c] transition-colors hover:bg-[#74e0d2] sm:flex">Sign up</button>
          <button type="button" aria-label={mobileOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileOpen} onClick={() => setMobileOpen(value => !value)} className="grid h-10 w-10 place-items-center border border-white/15 text-white sm:hidden"><Menu className="h-4 w-4" /></button>
        </div>
      </header>

      {mobileOpen ? <nav className="relative z-20 border-y border-white/10 bg-[#071420] px-5 py-5 sm:hidden" aria-label="Mobile navigation"><div className="flex flex-col gap-5 text-xs font-semibold uppercase tracking-[0.16em] text-white/65"><a href="#platform" onClick={() => setMobileOpen(false)}>Platform</a><a href="#intelligence" onClick={() => setMobileOpen(false)}>Intelligence</a><a href="#about" onClick={() => setMobileOpen(false)}>About</a><Link href="/login" onClick={() => setMobileOpen(false)} className="text-[#b6fff5]">Log in</Link><button type="button" onClick={() => startLogin()} className="flex items-center gap-2 text-left text-[#74e0d2]"><span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-bold text-[#4285f4]">G</span> Continue with Google</button><button type="button" onClick={() => startLogin()} className="text-left text-white/80">Sign up securely</button></div></nav> : null}

      <section id="platform" className="relative mx-auto flex min-h-[calc(100vh-108px)] max-w-[1440px] flex-col justify-center overflow-hidden px-5 pb-20 pt-10 sm:px-10 lg:px-14 lg:pt-4">
        <img src={heroImage} alt="Abstract connected biomedical network" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#050b14_0%,#050b14_32%,rgba(5,11,20,0.92)_50%,rgba(5,11,20,0.45)_78%,rgba(5,11,20,0.7)_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_74%_42%,rgba(83,220,212,0.15),transparent_32%)]" />

        <div className="relative z-10 grid items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
          <div className="max-w-3xl">
            <p className="mb-7 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#74e0d2]"><span className="h-2 w-2 rounded-full bg-[#74e0d2] shadow-[0_0_16px_#74e0d2]" />Biomedical intelligence, reimagined</p>
            <h1 className="max-w-4xl text-[clamp(3.5rem,8.4vw,8.3rem)] font-semibold leading-[0.88] tracking-[-0.085em]">See the patient.<br /><span className="text-white/45">Before the risk.</span></h1>
            <p className="mt-9 max-w-xl text-base leading-7 text-white/60 sm:text-lg">AEGIS brings live physiology, digital-twin context, explainable risk, and in-silico therapy response into one clinical intelligence layer.</p>
            <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <Link href="/login" className="group flex h-14 items-center bg-white px-7 py-5 text-xs font-bold uppercase tracking-[0.16em] text-[#06131c] transition-colors hover:bg-[#74e0d2]">Enter the clinical console <ArrowRight className="ml-7 h-4 w-4 transition-transform group-hover:translate-x-1" /></Link>
              <a href="#intelligence" className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60 underline decoration-white/20 underline-offset-8 hover:text-white">Explore the platform</a>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45"><span className="flex items-center gap-2"><LockKeyhole className="h-3.5 w-3.5 text-[#74e0d2]" />Secure workspace</span><span className="flex items-center gap-2"><Globe2 className="h-3.5 w-3.5 text-[#74e0d2]" />Multi-language ready</span><span className="basis-full text-[9px] normal-case tracking-[0.08em] text-white/35 sm:basis-auto">Passwords are handled only by the secure identity portal.</span></div>
          </div>

          <div className="relative min-h-[360px] overflow-hidden border border-[#74e0d2]/25 bg-[#0b1a27]/65 shadow-[0_24px_80px_rgba(0,0,0,0.32)] backdrop-blur-[2px] sm:min-h-[490px]">
            <div className="absolute inset-0 bg-gradient-to-t from-[#050b14] via-transparent to-[#050b14]/20" />
            <div className="absolute left-5 top-5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/65"><span className="h-2 w-2 rounded-full bg-[#74e0d2] shadow-[0_0_12px_#74e0d2]" /> Network online</div>
            <div className="absolute right-5 top-5 border border-[#74e0d2]/25 bg-[#06131c]/70 px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#b6fff5]">Clinical AI / 01</div>
            <div className="absolute bottom-5 left-5 right-5 border border-white/15 bg-[#050b14]/75 p-5 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/10 pb-4"><span className="text-[10px] uppercase tracking-[0.2em] text-white/50">Signal overview</span><Activity className="h-4 w-4 text-[#74e0d2]" /></div>
              <div className="mt-4 grid grid-cols-3 gap-3"><Metric label="Telemetry" value="LIVE" /><Metric label="Risk model" value="GBM" /><Metric label="Response" value="30/60m" /></div>
            </div>
          </div>
        </div>

        <div id="intelligence" className="relative z-10 mt-20 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-3">
          <Feature icon={<Activity className="h-5 w-5" />} title="Continuous signal" text="A live view of patient physiology, trends, and active interventions." />
          <Feature icon={<BrainCircuit className="h-5 w-5" />} title="Modelled risk" text="Transparent machine-learning signals that support clinical review." />
          <Feature icon={<FlaskConical className="h-5 w-5" />} title="In-silico response" text="Compare therapy outcomes before they reach the live twin." />
        </div>

        <section id="about" className="relative z-10 mt-7 grid gap-6 border-t border-white/10 pt-8 md:grid-cols-[1.1fr_0.9fr] md:items-end"><blockquote className="max-w-2xl text-2xl font-medium leading-tight tracking-[-0.04em] text-white/85 sm:text-3xl">“When biology becomes legible, care can become more deliberate.”<footer className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#74e0d2]">AEGIS editorial · medical intelligence</footer></blockquote><p className="max-w-sm text-xs leading-6 text-white/45">Medicine is measured in signals; technology makes them actionable. AEGIS connects both for clinical evaluation.</p></section><div className="relative z-10 mt-7 flex flex-col justify-between gap-4 border-t border-white/10 pt-6 text-[10px] uppercase tracking-[0.18em] text-white/40 sm:flex-row"><span>AEGIS / Biomedical Digital Twin</span><span>Research prototype · For clinical evaluation</span></div>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[9px] uppercase tracking-[0.18em] text-white/45">{label}</p><p className="mt-1 text-sm font-semibold tracking-[0.12em] text-[#74e0d2]">{value}</p></div>;
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <article className="bg-[#071420]/80 p-6 sm:p-7"><div className="text-[#74e0d2]">{icon}</div><h2 className="mt-6 text-sm font-semibold uppercase tracking-[0.14em]">{title}</h2><p className="mt-3 max-w-xs text-sm leading-6 text-white/50">{text}</p><CircleCheck className="mt-7 h-4 w-4 text-white/25" /></article>;
}
