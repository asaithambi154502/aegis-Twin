/**
 * Periodic heartbeat job — drives the continuous digital twin synchronization.
 *
 * Runs every 3 seconds while the server is up: for each active patient,
 * simulates an incoming IoT vital reading and synchronizes it into the
 * digital twin state (vitals → validation → twin state → organ model →
 * AI risk → alerts → historical record).
 */
import { syncOnePatient } from "./engine/sync";
import * as db from "./db";

const SYNC_INTERVAL_MS = 3000;

let timer: ReturnType<typeof setInterval> | null = null;
let running = false;

export async function startTwinSyncLoop() {
  if (timer) return;
  // Warm up snapshots immediately
  try {
    const all = await db.listPatients();
    for (const p of all) {
      await syncOnePatient(p.patientId, p.age, p.diseases ?? "");
    }
  } catch (e) {
    console.error("[TwinSync] Initial sync failed:", e);
  }

  timer = setInterval(async () => {
    if (running) return; // prevent overlapping ticks
    running = true;
    try {
      const all = await db.listPatients();
      const active = all.filter(p => p.active === "active");
      for (const p of active) {
        await syncOnePatient(p.patientId, p.age, p.diseases ?? "");
      }
    } catch (e) {
      console.error("[TwinSync] Sync tick failed:", e);
    } finally {
      running = false;
    }
  }, SYNC_INTERVAL_MS);
  console.log(`[TwinSync] Continuous synchronization loop started (interval ${SYNC_INTERVAL_MS}ms)`);
}
