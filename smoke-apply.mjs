// Smoke test: run a drug simulation, apply it, then poll live vitals to confirm blending.
const BASE = "http://localhost:3000/api/trpc";
const enc = o => `{"json":${JSON.stringify(o)}}`;

async function query(path, input) {
  const r = await fetch(`${BASE}/${path}?input=${encodeURIComponent(enc(input))}`);
  const j = await r.json();
  return j.result?.data?.json;
}
async function mutate(path, input) {
  const r = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ json: input }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.json?.message ?? "mutation failed");
  return j.result.data.json;
}

const patientId = "PAT-001";
const snapshot = await query("twin.byId", { patientId });
console.log("baseline HR:", snapshot.vitals.heartRate);

const run = await mutate("drugs.run", { patientId, drugName: "Metoprolol", dose: 50 });
console.log("simulationId:", run.simulationId, "predicted HR after:", run.afterState.heartRate);

const applied = await mutate("drugs.runApply", { patientId, simulationId: run.simulationId });
console.log("applied:", applied);

// Wait ~20s so the 15s onset completes (sync loop ticks every 3s)
for (let i = 0; i < 7; i++) { await new Promise(r => setTimeout(r, 3000)); }
const live = await query("twin.byId", { patientId });
console.log("live HR after apply:", Math.round(live.vitals.heartRate * 10) / 10, "(baseline ~77, predicted ~" + Math.round(run.afterState.heartRate) + " — expect drift below baseline)");
console.log("active effect:", await query("drugs.hasActiveEffect", { patientId }));
