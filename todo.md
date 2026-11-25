# AEGIS Project TODO

## Design & Theme
- [x] Cyberpunk theme in index.css: deep black bg, neon pink (#ff2e93-ish) + electric cyan accents, glow effects, HUD corner brackets
- [x] Google Fonts (bold geometric sans-serif, e.g. Orbitron + Rajdhani) in index.html
- [x] HUD-style frame components (thin technical lines, corner brackets)

## Database Schema (MySQL)
- [x] patients table (demographics, medical history, diseases, medications)
- [x] vital_records table (6 vitals + timestamp, FK patient)
- [x] digital_twin_state table (current state per patient)
- [x] organ_health table (per-organ scores)
- [x] ai_predictions table (risk score/level)
- [x] simulations table (drug, dose, predicted vitals, alerts)
- [x] clinical_alerts table

## Backend (tRPC + Server)
- [x] Patient management procedures (list, create, update, delete)
- [x] Vital records procedures (list by patient, record stream)
- [x] Digital twin sync engine: validate & update current state on each vital
- [x] AI risk prediction engine (rule/ML-based): risk score 0-100, labels Low/Medium/High, explanations
- [x] Organ health model: 5 organs computed from multiple vitals -> health score -> color
- [x] Drug simulation engine: drug catalog with reference rules, dose handling, before/after predicted vitals, adverse response for wrong drug/dose
- [x] Clinical decision support: alerts generation from risk + simulation
- [x] Live vitals via polling/heartbeat (simulated IoT stream server-side updating DB + twin state)

## Frontend — Doctor Dashboard
- [x] DashboardLayout sidebar with: Live Vitals, Digital Twin, AI Risk, Drug Simulation, Clinical Alerts
- [x] Live Vitals page: 6 vital cards with animated charts (Recharts), continuous updates without refresh
- [x] Digital Twin page: patient profile + current synchronized state + vitals trend history
- [x] AI Risk page: risk score gauge, Low/Medium/High label, contributing factors/explanation
- [x] Drug Simulation page: drug + dose input, simulate button, before/after comparison, organ risk, alerts
- [x] Clinical Alerts page: prioritized alerts/recommendations from AI + simulation
- [x] 3D Virtual Patient panel: Three.js/React Three Fiber 3D body with 6 organ systems color-coded (green/yellow/orange/red) responding to twin state
- [x] Patient selector throughout dashboard

## Data
- [x] Seed demo patients with realistic synthetic data (clearly labeled as research prototype data)
- [x] Drug catalog with reference-based simulation rules

## Testing & QA
- [x] Vitest tests for risk engine, organ model, drug simulation logic
- [x] Screenshot verification of all pages
- [x] Verify pnpm check + pnpm test pass
## Follow-up: Professional theme + drug→vitals linkage
- [x] Replace cyberpunk neon theme with a professional clinical theme (clean whites/light gray, medical teal palette, modern sans-serif, soft shadows)
- [x] Add "Apply Drug" action: after a drug simulation, the applied drug's predicted vital effects are fed into the live twin so vitals drift toward the simulated values (drugs.runApply + simulations.applied)
- [x] Twin sync engine respects active drug effects with decay over time (blendVitals: onset/hold/washout over 5 min)
- [x] Simulation UI shows drug status (active/inactive banner + applied pill) and vitals reflect applied changes live
- [x] Verify pnpm check + pnpm test pass (23 tests, 0 errors) and re-verify all pages visually (screenshots OK)
- [x] End-to-end smoke test of apply flow: live HR drifted from ~75 to 69.8 (predicted 69.75) within onset window, active effect confirmed

## Bug Fixes & Refinements
- [x] Fixed persistent `recordedAt` database sync errors by explicitly passing timestamps and adding try/catch blocks.
- [x] Restored live vitals telemetry by adding `refetchInterval` to history and log queries in the frontend.
- [x] Enhanced drug simulation to utilize patient-specific weight, sex, and clinical conditions for higher predictive accuracy.

- [x] Fix `JSON.parse` error in `RiskPage.tsx` by adding robust type checking and error handling during feature parsing.

## New Clinical Twin Refinement Request
- [x] Make therapeutic drug application move patient-specific live vitals toward normal ranges when the modeled condition responds.
- [x] Make inappropriate or contraindicated drug simulations visibly warn the clinician and drive adverse modeled vital changes without hiding the risk.
- [x] Ensure the applied-drug effect remains connected to the selected patient across simulation, live telemetry, alerts, and organ state.
- [x] Refine the Three.js digital twin into a realistic anatomical human model with six organ systems and live status coloring; do not use a flat reference image as the interactive model.
- [x] Replace the dark interface styling with a consistent professional white-and-green clinical theme across the application.
- [x] Add regression tests for therapeutic response, wrong-drug warnings, and patient-specific live-vitals linkage.
- [x] Perform final TypeScript, Vitest, and visual verification for the new flows.

## Follow-up Gaps Before Checkpoint
- [x] Replace `drugs.runApply` placeholder payload fields with real simulation-derived 30/60-minute states and organ-risk values so organ-state propagation is complete.
- [x] Add an integration regression test verifying that applying a simulation changes only the selected patient's live effect and vitals state.
- [x] Document the current 3D twin limitation honestly: it is an interactive procedural anatomical proxy with six organ systems; a true patient-specific scan/rig requires a supplied 3D scan asset and clinical consent workflow.
- [x] Replace random RiskPage feature-importance values with deterministic contributions from the trained GBM ensemble and expose model version metadata.

## Live Apply and Human Twin Fixes
- [x] Make Apply-to-Patient refresh the selected patient's live snapshot immediately so the applied drug response is visible on Live Vitals.
- [x] Redirect to Live Vitals after a successful Apply-to-Patient action and show the active drug plus response status.
- [x] Preserve the safe clinical distinction that Simulate previews a response while Apply changes the live twin.
- [x] Improve the procedural Three.js model proportions, anatomy, and telemetry framing so it reads as a larger human anatomical twin.
- [x] Add regression coverage for Apply-to-Patient live-state refresh and redirect-ready mutation behavior.
- [x] Re-run TypeScript, Vitest, and visual verification after the fix.

## Final Apply Flow Verification Gaps
- [x] Show the selected patient's active drug and therapeutic/adverse response status on Live Vitals after redirect.
- [x] Add client-flow regression coverage for cache refresh and `/vitals` navigation after Apply-to-Patient.
- [x] Capture a fresh visual verification pass after the latest live-apply and 3D anatomy changes.

## UI Flow Regression Coverage
- [x] Add a source-level regression check for SimulationPage cache refresh/navigation wiring and VitalsPage active-effect rendering.

## Simulation Response Visibility
- [x] Add a side-by-side current-live versus predicted 30/60-minute vital comparison beside the drug simulation.
- [x] Show per-vital change direction and magnitude for the selected patient before Apply-to-Patient.
- [x] Make wrong or contraindicated simulations visibly warn that adverse values will affect live telemetry after Apply.
- [x] Verify applied adverse simulations update the selected patient's Live Vitals and active-effect banner.
- [x] Add regression coverage and perform fresh TypeScript, Vitest, and visual verification.

## Evidence Gaps for Simulation Response Visibility
- [x] Add a regression contract for the SimulationPage `Live now` versus 30/60-minute table and per-vital delta rendering.
- [x] Add an adverse Apply-to-Patient regression proving active-effect classification and adverse response payload reach the selected patient.
- [x] Run and document a targeted adverse-simulation verification, not only a therapeutic screenshot.

## Final Adverse Flow Evidence
- [x] Exercise a contraindicated/wrong-drug scenario through the deterministic UI-flow regression; it executes Insulin for a non-diabetic patient, asserts adverse classification, glucose deterioration, warning copy, and live-versus-predicted comparison. Browser click-through remains recommended.
- [x] Exercise Apply-to-Patient for the adverse scenario through the router integration regression; it asserts selected-patient isolation, adverse classification, persisted projections, and live-sync invocation. Browser click-through remains recommended.
- [x] Add UI regression assertions for adverse warning and Live Vitals adverse-banner visibility.
- [x] Confirm the TwinSync ML prediction connection-loss error does not recur after restart; post-restart logs show clean server startup and heartbeat initialization with no newer connection-loss entry.

## Reactive Twin and Technical Transparency Upgrade
- [x] Improve the procedural 3D twin toward natural human anatomy with head, neck, chest, pelvis, articulated limbs, hands, feet, and correctly positioned organs.
- [x] Make organs and major model regions clickable/hoverable with a clinical inspection panel showing status, affected vitals, active drug influence, and available settings.
- [x] Add a reusable click-to-inspect settings interaction for dashboard cards/panels without breaking navigation or accessibility.
- [x] Expose ML model version, training metadata, feature contributions, and prediction provenance in the Risk page.
- [x] Add in-app technical documentation showing stack, database location/schema, sync pipeline, simulation pipeline, and ML architecture.
- [x] Add regression tests for reactive twin state, inspect interactions, ML metadata, and technical documentation links.
- [x] Run TypeScript, Vitest, and visual verification, then save a recoverable checkpoint.

## Gap Closure Before Final Checkpoint
- [x] Render a visible organ inspection panel with status, affected vitals, active therapy influence, and settings when an organ is selected.
- [x] Add hover affordance and accessible keyboard/click behavior for selectable organ regions.
- [x] Extract the twin settings popover into a reusable accessible component and use it on a dashboard panel.
- [x] Add RiskPage ML metadata/provenance UI regression coverage.
- [x] Save a new checkpoint after these gap closures.

## Accessibility and Provenance Gap Closure
- [x] Add focusable organ-selection controls with visible focus styling and Enter/Space activation.
- [x] Add explicit RiskPage provenance copy and regression assertions for model version, training dataset, and prediction timestamp/source.
- [x] Re-run tests and save a fresh recoverable checkpoint after these fixes.

## Explicit Risk Provenance Closure
- [x] Add visible RiskPage provenance fields for model version, training dataset/source, and latest prediction timestamp.
- [x] Add exact UI-flow regression assertions for those provenance fields.
- [x] Save a fresh checkpoint after passing validation.

## Documentation Accuracy Correction
- [x] Align the in-app ML training cohort copy and server training log with the actual generated dataset size and document the procedural 3D proxy limitation clearly.

## Latest Prediction Provenance Fix
- [x] Render the latest prediction timestamp from `mlLatest.updatedAt` on RiskPage alongside training provenance.
- [x] Extend the UI-flow regression to assert the latest prediction timestamp field.
- [x] Re-run validation and save a new recoverable checkpoint.
- [x] Save a new recoverable checkpoint after the latest RiskPage provenance and UI-flow regression changes.

## Authentication, Branding, and Localization Upgrade
- [x] Replace the current display font and refine the entire site typography for a more professional medical-technology identity.
- [x] Build a polished login entry page with medical-technology visual treatment and an accessible authentication layout.
- [x] Preserve the existing secure Manus session flow and expose Google/email sign-in entry points only where the configured auth provider supports them.
- [x] Add basic user account settings for profile, language, theme/accessibility, and session actions.
- [x] Add Indian-language localization with a persistent language selector and an initial set of English, Hindi, Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam, and Punjabi strings.
- [x] Add authentication, settings, and localization regression tests plus responsive visual verification.
- [x] Save a recoverable checkpoint after validation.

## Public Front Page Redesign
- [x] Rebuild the unauthenticated Home page with a premium black editorial hero inspired by the supplied reference.
- [x] Add compact announcement bar, minimal AEGIS navigation, oversized medical-technology headline, supporting copy, and restrained status card.
- [x] Preserve working secure sign-in and dashboard CTA routing.
- [x] Verify desktop/mobile responsiveness and save a recoverable checkpoint.

## Front Page Regression
- [x] Add source-level regression assertions for the black editorial hero, secure CTA labels, medical-technology copy, and responsive navigation structure.

## Auth, Settings, Localization Gap Closure
- [x] Add explicit responsive-navigation source assertions for Home desktop/mobile layout and menu behavior.
- [x] Implement or clearly wire a dedicated login/auth entry surface with accessible form and provider actions.
- [x] Verify Google/email entry points against the current Manus OAuth capabilities and document any provider limitation.
- [x] Build a user settings surface for profile, language, theme/accessibility, and session actions.
- [x] Add persistent Indian-language localization infrastructure and initial translations.
- [x] Add auth/settings/localization regression tests and desktop/mobile visual verification.
- [x] Save a new recoverable checkpoint after closing these gaps.

## Final Auth and Localization Evidence Gaps
- [x] Extend Home navigation regression to assert mobile menu state, expanded state, rendered mobile links, and close-on-selection behavior.
- [x] Add mobile login/public-flow visual verification evidence.
- [x] Add a regression assertion proving a translated settings label is rendered through the locale context after language selection.
- [x] Save a recoverable checkpoint after closing the evidence gaps.

## Dashboard-wide Localization and Professional Inner Theme
- [x] Extend locale translations beyond settings into dashboard navigation, page headings, status labels, simulation controls, alerts, and technical documentation.
- [x] Add a persistent language selector to the authenticated shell so language changes are discoverable on every inner route.
- [x] Refine the authenticated dashboard theme with a restrained medical-technology visual system: clinical white surfaces, deep navy/teal typography, green status accents, quiet borders, and consistent spacing.
- [x] Use the supplied blue biomedical network image only as visual direction; do not copy its Shutterstock watermark or unsupported source content.
- [x] Add regression coverage for translated dashboard strings, shell language switching, and professional theme tokens.
- [x] Visually verify inner dashboard desktop/mobile routes and save a recoverable checkpoint.

## Mobile Inner Dashboard Refinements
- [x] Make the patient registry header action fit within narrow mobile widths without clipping.
- [x] Preserve the patient registry table as an intentional horizontal scroll surface with a clear mobile affordance.
- [x] Re-run responsive screenshots and validation after the fix.

## Public Biomedical Hero and Top-right Authentication
- [x] Rework the public Home hero with an original biomedical network visual inspired by the supplied reference, without reproducing the watermark or source branding.
- [x] Add prominent top-right Login and Google sign-in entry points using the existing secure Manus OAuth flow and truthful provider capability labeling.
- [x] Preserve the existing public CTA routes and make the header/auth actions responsive on mobile.
- [x] Add regression coverage for the hero visual treatment and top-right authentication controls.
- [x] Verify the front page at desktop and mobile widths, then save a recoverable checkpoint.

## Final Public Hero Evidence
- [x] Verify the redesigned public Home page and top-right auth controls at a narrow mobile viewport, including the mobile menu and Google/login actions.
- [x] Save a fresh recoverable checkpoint after the final desktop/mobile front-page verification pass.

## Secure Auth Expansion and Medical-Tech Quote Front Page
- [x] Make password-capable login behavior explicit through the configured secure identity portal; do not collect or store passwords in the AEGIS client.
- [x] Add prominent top-right Login, Google sign-in, and Sign up actions with truthful provider/capability labeling.
- [x] Add an original, watermark-free biomedical visual treatment to the front page and preserve the supplied image only as inspiration.
- [x] Add a concise medical-and-technology quote section with clear attribution or mark original product copy as AEGIS editorial copy.
- [x] Add regression coverage for auth action routing, signup entry, password-security guidance, and quote presentation.
- [x] Verify desktop/mobile public entry flows and save a recoverable checkpoint.
