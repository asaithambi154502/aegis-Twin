import { trpc } from "@/lib/trpc";
import { usePatientContext } from "@/contexts/PatientContext";
import { useEffect, useRef, useState } from "react";

/** HUD-framed panel with corner brackets and a clean title bar. */
export function HudPanel({
  title,
  subtitle,
  accent = "gold",
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  accent?: "cyan" | "pink" | "gold";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`hud rounded-sm p-4 ${className}`}>
      <header className="flex items-baseline justify-between mb-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary">
          {title}
        </h3>
        {subtitle ? (
          <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** Live status dot with pulse. */
export function LiveDot({ color = "green" }: { color?: "green" | "yellow" | "orange" | "red" }) {
  const map = {
    green: "bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)]",
    yellow: "bg-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.8)]",
    orange: "bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]",
    red: "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]",
  } as const;
  return <span className={`live-dot inline-block h-2 w-2 rounded-full ${map[color]}`} />;
}

/** Risk level chip using exactly Low / Medium / High. */
export function RiskChip({ level, className = "" }: { level: "Low" | "Medium" | "High"; className?: string }) {
  const map = {
    Low: "text-green-400 border-green-500/30 bg-green-500/10",
    Medium: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10",
    High: "text-red-400 border-red-500/30 bg-red-500/10",
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] ${map[level]} ${className}`}
    >
      {level}
    </span>
  );
}

/** Organ color label (green / yellow / orange / red). */
export function OrganBadge({ score }: { score: number }) {
  const color =
    score >= 75 ? { label: "Nominal", cls: "text-green-400 border-green-500/30 bg-green-500/10" }
    : score >= 55 ? { label: "Stressed", cls: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" }
    : score >= 35 ? { label: "Compromised", cls: "text-orange-400 border-orange-500/30 bg-orange-500/10" }
    : { label: "Critical", cls: "text-red-400 border-red-500/30 bg-red-500/10" };
  return (
    <span className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.15em] ${color.cls}`}>
      {color.label} · {score.toFixed(0)}
    </span>
  );
}

/** Hook: auto-refreshing twin snapshot stream (WebSocket-like continuous updates). */
export function useTwinStream(intervalMs = 2000) {
  const { patientId } = usePatientContext();
  const { data: snapshot, refetch } = trpc.twin.byId.useQuery(
    { patientId },
    { refetchInterval: intervalMs, retry: 2 }
  );
  return { patientId, snapshot, refetch };
}

/** In-memory sliding buffer hook for sparkline history. */
export function useTrail<T>(getData: () => T | undefined, max = 60, intervalMs = 1000) {
  const [trail, setTrail] = useState<T[]>([]);
  const lastRef = useRef<string | null>(null);

  useEffect(() => {
    const iv = setInterval(() => {
      const v = getData();
      if (v === undefined) return;
      const key = JSON.stringify(v);
      if (key === lastRef.current) return;
      lastRef.current = key;
      setTrail(prev => [...prev.slice(-(max - 1)), v]);
    }, intervalMs);
    return () => clearInterval(iv);
  }, [getData, max, intervalMs]);

  return trail;
}

export { trpc };
