# 16. Playwright Browser E2E Test Report

**Configuration:** [playwright.config.ts](file:///c:/Users/msasa/OneDrive/Desktop/aegis-digital-twin%20(2)/playwright.config.ts) | **Test Suite:** [e2e/aegis.spec.ts](file:///c:/Users/msasa/OneDrive/Desktop/aegis-digital-twin%20(2)/e2e/aegis.spec.ts)  
**Browser:** Chromium `160.0.8195.19` (`@playwright/test 1.66.0`) against live Express + Vite production server (`pnpm run start` on `http://127.0.0.1:3000`).

---

## 1. Test Cases & Outcomes (**7/7 PASSED**, `39.5s`)

| # | Test Case | Status | Verified Behavior |
|---|---|---|---|
| 1 | `backend health and unauthenticated REST API protection` | **PASS** | `GET /api/health` -> `200 { status: "ok" }`; `GET /api/patients/P001/digital-twin` -> `401` |
| 2 | `all primary routes render without uncaught page errors` | **PASS** | `/`, `/login`, `/vitals`, `/twin`, `/risk`, `/simulation`, `/patients`, `/alerts`, `/settings`, `/about` all render cleanly with `pageErrors = []` |
| 3 | `3D Digital Twin renders canvas and toggles anatomy layers without R3F errors` | **PASS** | WebGL `<canvas>` present on `/twin`; `SKELETON`, `MUSCLES`, `LABELS` toggle with zero R3F/`data-loc` crashes |
| 4 | `ML Risk Intelligence page displays P001, P002, P003 cohorts` | **PASS** | All three cohort cards render on `/risk` |
| 5 | `Drug Simulation page displays catalog and controls` | **PASS** | Simulation catalog & controls render on `/simulation` |
| 6 | `Settings page switches Light, Dark, and System theme immediately` | **PASS** | Clicking `Light Mode` -> `html.light`; clicking `Dark Mode` -> `html.dark` |
| 7 | `responsive mobile viewport renders cleanly without horizontal overflow` | **PASS** | `390x844` mobile viewport renders `/vitals` cleanly |

- **Server Log Observation:** `serveStatic` logged `URIError: Failed to decode param '/%VITE_ANALYTICS_ENDPOINT%/umami'` because `%VITE_ANALYTICS_ENDPOINT%` is unconfigured in `index.html` (non-blocking 404 on optional Umami script; zero `pageerror` exceptions).
