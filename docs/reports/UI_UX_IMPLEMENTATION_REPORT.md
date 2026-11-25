# AEGIS Biomedical Digital Twin: UI/UX Implementation & Design System Report

**Document ID:** AEGIS-UI-2026-FINAL  
**Standard:** Enterprise Medical Technology Design Specification & WCAG 2.1 AA Accessibility  
**Status:** IMPLEMENTED & DEPLOYED  
**Date:** March 11, 2026  

---

## 1. Design Philosophy: The Black & Gold Clinical Palette

The visual design system of AEGIS was redesigned from the ground up to reflect the restrained, authoritative aesthetic of high-end surgical displays, aerospace telemetry consoles, and precision medical instruments.

### 1.1 Color Tokens & Calibrations
- **Deep Black Background:** `#090B0D` (98% black with deep obsidian undertones, minimizing optical fatigue during clinical monitoring).
- **Secondary Background:** `#111418` (Subtle dark graphite for sidebars and toolbars).
- **Card Background:** `#171B20` (Elevated card surfaces with fine gold hairline boundaries).
- **Elevated Surface:** `#20252B` (Hover states and active interactive controls).
- **Primary Gold:** `#D4AF37` (Radiant clinical gold for active states, key data values, and brand accents).
- **Champagne Gold:** `#E6C875` (Secondary highlights, focus borders, and numerical metric callouts).
- **Muted Gold:** `#A88B42` (Section headers, micro-labels, and metadata badges).
- **Primary Text:** `#F5F5F0` (High-contrast ivory white, WCAG AAA compliant against deep black).
- **Secondary Text:** `#A7ADB4` (Crisp legible grey for body copy).
- **Muted Text:** `#737C85` (Technical units, timestamps, and subtle hints).

### 1.2 Status Color Indicators
- **Normal / Therapeutic:** Emerald Green (`#22C55E` / `#10b981`)
- **Warning / Sub-Therapeutic:** Amber Gold (`#F59E0B` / `#d97706`)
- **Critical / Toxic / Adverse:** Ruby Red (`#EF4444` / `#dc2626`)
- **Unavailable / Unmeasured:** Slate Grey (`#737C85`)

---

## 2. Key Screen Transformations

### 2.1 Clinical Console Access (`/login`)
- Redesigned with Black & Gold split-screen editorial aesthetic.
- Replaced old neon green `#b9ff3d` with elegant obsidian and gold framing.
- Features **Clinician Persona Switcher** allowing instant one-click login as:
  - *Dr. Eleanor Vance, MD* (Lead Clinical Investigator - Cardiovascular Focus)
  - *Dr. Marcus Chen, MD, PhD* (Critical Care Specialist - Respiratory Focus)
  - *Dr. Sarah Al-Mansoor, MD* (Endocrinology Lead - Metabolic Focus)
- Both "Enter Clinical Console" and "Continue to Secure Sign-in" authenticate directly without dependency on external OAuth servers.

### 2.2 Global Dashboard Shell (`DashboardLayout.tsx`)
- Obsidian sidebar (`#111418`) with gold border framing (`rgba(212, 175, 55, 0.15)`).
- Collapsible navigation with custom active left gold border indicator (`border-l-2 border-l-[#D4AF37]`).
- Universal **Patient Switcher** with clinical focus badges (`P001 · Cardio`, `P002 · Resp`, `P003 · Diabetes`).
- Real-time **Simulation Indicator** displaying `HYPOTHETICAL STATE ACTIVE` with one-click instant reset.
- Multi-language clinical selector supporting 9 Indian national languages (Hindi, Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam, Punjabi) with persistent localStorage caching.

### 2.3 3D Holographic Twin (`TwinPage.tsx`)
- Deep black WebGL viewport with 4 floating responsive medical HUD panels.
- Real-time Cyan Waveforms (ECG Lead II and Plethysmograph SpO₂) with continuous electron sweep animation.
- Viewing mode toggle (`OBSERVED STATE` vs `HYPOTHETICAL STATE`).
- Interactive 3D camera controls (`Front`, `Side`, `Rear`, `Angled`, `Reset`) and keyboard accessibility.

### 2.4 Pharmacodynamic Simulation Console (`SimulationPage.tsx`)
- Interactive medication safety screening card detecting contraindications and dosage anomalies.
- Two-Scenario Side-by-Side comparison table ($t=0$ vs $t+30\text{m}$ vs $t+60\text{m}$) with mathematical delta and percentage change metrics.
- Direct connection to Digital Twin: clicking `Apply to Digital Twin` updates the 3D model in hypothetical mode without database pollution.

### 2.5 Multi-Section Consolidated Clinical Report (`ReportPage.tsx`)
- Structured multi-tier clinical report synthesizing patient demographics, live vitals, biophysical organ scores, AI risk index, and simulation projections.
- Authentic data source badges (UCI Cleveland, Mendeley COVID-19, UCI Diabetes).
- One-click JSON and print-formatted export.

---

## 3. Responsive & Accessibility Validation

- **WCAG 2.1 AA Compliance:** Contrast ratio between `#F5F5F0` text and `#090B0D` background exceeds $16:1$ (exceeding the $4.5:1$ requirement).
- **Keyboard Navigation:** All interactive controls (organ inspection buttons, camera toggles, drug dropdowns) support full `Tab`, `Enter`, and `Space` keyboard focus with visible gold focus rings (`focus-visible:ring-[#D4AF37]`).
- **Responsive Layout:** Adaptive column grid collapses gracefully from 3-column desktop view to stacked mobile view with sticky top navigation.

