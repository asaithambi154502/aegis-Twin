# AEGIS Frontend Architecture

The **AEGIS Biomedical Digital Twin** frontend is an interactive, medical-grade cockpit built with **React 19**, **Three.js / React Three Fiber**, **TailwindCSS**, and **HTML5 Canvas 2D**.

---

## Directory Organization

```
frontend/
├── src/
│   ├── components/            # Reusable UI components (Radix UI, Tailwind, cards, badges)
│   ├── contexts/              # Patient selection, telemetry mode, and active simulation state
│   ├── hooks/                 # Custom React hooks (real-time query hooks, interval timers)
│   ├── lib/                   # Utility functions, tRPC client, styling helpers
│   ├── pages/                 # Full-screen clinical console views
│   │   ├── LiveTelemetry.tsx  # Continuous 3.5s multi-vital monitor & 60 FPS Canvas sweeps
│   │   ├── VirtualPatient3D.tsx # 3D WebGL anatomical twin with dynamic shader color sync
│   │   ├── DrugSimulation.tsx # In-silico pharmacological scenario tester & safety alerts
│   │   ├── ClinicalReport.tsx # Automated EHR clinical report generator
│   │   ├── ModelValidation.tsx # Real-time ML calibration and feature odds ratio explorer
│   │   ├── Settings.tsx       # System preferences, display density, and localization
│   │   └── Login.tsx          # Workspace authentication screen
│   ├── App.tsx                # Client routing & TanStack Query v5 provider setup
│   └── main.tsx               # Application entry point
├── public/                    # Static assets, 3D anatomical models, and icons
├── index.html                 # HTML5 template root
└── vite.config.ts             # Vite build & bundler configuration
```

---

## Key Frontend Features
1. **Interactive 3D WebGL Digital Twin:** Full 360-degree rotation and zoom with real-time organ color transitions reflecting the 8-Organ Stress Matrix (Cyan $\to$ Gold $\to$ Crimson).
2. **60 FPS Procedural Biosignal Sweeps:** Continuous canvas rendering of multi-Gaussian Lead II ECG, photoplethysmogram (PPG) with dicrotic notch, and respiratory plethysmogram.
3. **High-Contrast Dark Theme:** Optimized for clinical viewing ergonomics in intensive-care units.
