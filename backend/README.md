# AEGIS Backend Architecture

The **AEGIS Biomedical Digital Twin** backend is an asynchronous, high-throughput service constructed using **Node.js v20**, **Express.js**, **TypeScript**, and **SQLite (Write-Ahead Logging)** with a **Python IPC Bridge**.

---

## Directory Organization

```
backend/
├── _core/                     # Server bootstrapping, port resolution, Vite dev server, auth
│   ├── index.ts               # Main server entrypoint (starts HTTP listener & sync loop)
│   ├── vite.ts                # Vite dev server middleware & static production file serving
│   ├── context.ts             # Request context & authentication token resolution
│   ├── oauth.ts               # OAuth2 identity provider routes
│   └── storageProxy.ts        # Secure S3 / blob storage gateway
├── engine/                    # Core physiological, hemodynamic & simulation engines
│   ├── telemetryEngine.ts     # 3.5s clock tick generator, Modes A/B/C, deterministic drift
│   ├── dataModes.ts           # Benchmark dataset ingestion & sequential playback engine
│   ├── effect.ts              # Tri-phasic pharmacodynamic progression functions
│   ├── drugs.ts               # 12 clinical drug scenario definitions & contraindication rules
│   ├── organStress.ts         # 8-Organ Stress Matrix normalization & weighting algorithms
│   ├── hemodynamic.ts         # MAP, Shock Index, Pulse Pressure, Cardiac Output derivations
│   ├── mlBridge.ts            # Subprocess IPC bridge to Python ML inference engine
│   └── agentTools.ts          # Structured clinical decision support agent query handlers
├── routers/                   # tRPC API endpoints for telemetry, simulation, patients, and ML
├── db.ts                      # SQLite relational database connector (WAL mode enabled)
└── schema.ts                  # Relational schema (patients, vitals_stream, simulation_events)
```

---

## Core Backend Capabilities
1. **Deterministic 3.5s Telemetry Engine:** Emits continuous vital signs with zero clock drift across Mode A (Original), Mode B (Playback), and Mode C (Simulated Live Data).
2. **Real-Time Hemodynamic Computing:** Computes MAP, Shock Index, and Pulse Pressure with zero-division boundary protection.
3. **State-Isolated In-Silico Pharmacology:** Simulates drug progression within a sandboxed runtime overlay while maintaining immutable SQLite patient baselines.
4. **Sub-25ms Python ML Inference Bridge:** Spawns lightweight Python subprocesses to execute validated scikit-learn / XGBoost pipelines with calibrated probabilities.
