import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { simulateDrug } from "./engine/drugs";

const simulationPage = readFileSync(new URL("../frontend/src/pages/SimulationPage.tsx", import.meta.url), "utf8");
const vitalsPage = readFileSync(new URL("../frontend/src/pages/VitalsPage.tsx", import.meta.url), "utf8");
const twinPage = readFileSync(new URL("../frontend/src/pages/TwinPage.tsx", import.meta.url), "utf8");
const twinModel = readFileSync(new URL("../frontend/src/components/aegis/VirtualPatient3D.tsx", import.meta.url), "utf8");
const aboutPage = readFileSync(new URL("../frontend/src/pages/AboutPage.tsx", import.meta.url), "utf8");
const riskPage = readFileSync(new URL("../frontend/src/pages/RiskPage.tsx", import.meta.url), "utf8");
const settingsPopover = readFileSync(new URL("../frontend/src/components/aegis/SettingsPopover.tsx", import.meta.url), "utf8");
const homePage = readFileSync(new URL("../frontend/src/pages/Home.tsx", import.meta.url), "utf8");
const reportPage = readFileSync(new URL("../frontend/src/pages/ReportPage.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../frontend/src/App.tsx", import.meta.url), "utf8");

describe("clinical UI flow contract", () => {
  it("keeps Apply-to-Patient refresh and Live Vitals destination wiring intact", () => {
    expect(simulationPage).toContain("refetchTwin()");
    expect(simulationPage).toContain("getPostApplyRoute(true)");
    expect(simulationPage).toContain("navigate(destination)");
    expect(simulationPage).toContain('t("liveNow")');
    expect(simulationPage).toContain("t + 30m");
    expect(simulationPage).toContain('t("adverseChangeWarning")');
    expect(simulationPage).toContain('t("propagateAdverse")');
    expect(vitalsPage).toContain("trpc.drugs.activeEffect.useQuery");
    expect(vitalsPage).toContain('t("activeTherapeuticResponse")');
    expect(vitalsPage).toContain('t("activeAdverseResponse")');
  });

  it("executes a wrong-drug scenario and protects its adverse comparison/warning presentation", () => {
    const result = simulateDrug("PAT-001", "Insulin", 8, {
      heartRate: 110,
      systolic: 168,
      diastolic: 98,
      spo2: 87,
      temperature: 38.3,
      respRate: 31,
      glucose: 105,
    }, {
      age: 42,
      sex: "Male",
      weight: 70,
      diseases: "Hypertension",
      currentMedications: "Lisinopril",
    });

    expect(result.classification).toBe("adverse");
    expect(result.afterState.glucose).toBeLessThan(105);
    expect(result.alerts.some(alert => alert.title.includes("Potentially inappropriate therapy"))).toBe(true);
    expect(simulationPage).toContain('t("comparisonCopy")');
    expect(simulationPage).toContain('t("propagateAdverse")');
  });

  it("protects the public editorial landing page and secure entry points", () => {
    expect(homePage).toContain("Biomedical intelligence, reimagined");
    expect(homePage).toContain("See the patient.");
    expect(homePage).toContain("Enter the clinical console");
    expect(homePage).toContain("Sign up");
    expect(homePage).toContain("Log in");
    expect(homePage).toContain("aria-label=\"Primary navigation\"");
    expect(homePage).toContain("heroImage");
  });

  it("keeps the reactive twin and technical transparency surfaces wired", () => {
    expect(twinPage).toContain("onOrganSelect");
    expect(twinPage).toContain('t("twinSettings")');
    expect(twinModel).toContain("PulsingHeart");
    expect(twinModel).toContain("onClick");
    expect(twinModel).toContain("vitals?.heartRate");
    expect(twinPage).toContain("Keyboard organ inspection controls");
    expect(twinPage).toContain("focus-visible:ring-2");
    expect(twinPage).toContain('t("inspectByKeyboard")');
    expect(aboutPage).toContain("DATABASE_URL");
    expect(aboutPage).toContain("Gradient Boosted Tree");
    expect(aboutPage).toContain("ml_predictions");
    expect(riskPage).toContain("mlStatus?.version");
    expect(riskPage).toContain('t("modelProvenance")');
    expect(riskPage).toContain('t("trainingCohort")');
    expect(riskPage).toContain('t("trainingSource")');
    expect(riskPage).toContain('t("predictionSource")');
    expect(riskPage).toContain('t("lastTrained")');
    expect(riskPage).toContain("mlStatus?.trainedAt");
    expect(riskPage).toContain('t("latestPrediction")');
    expect(riskPage).toContain("mlLatest?.updatedAt");
    expect(riskPage).toContain("featureImportances");
    expect(riskPage).toContain("mlStatus?.ready");
    expect(settingsPopover).toContain('role="dialog"');
    expect(settingsPopover).toContain("aria-haspopup=\"dialog\"");
    expect(settingsPopover).toContain("focus-visible:ring-2");
  });

  it("keeps the consolidated clinical report connected to every clinical pipeline", () => {
    expect(app).toContain('path={"/report"}');
    expect(reportPage).toContain("useTwinStream(3000)");
    expect(reportPage).toContain("trpc.ml.latest");
    expect(reportPage).toContain("trpc.drugs.history");
    expect(reportPage).toContain("trpc.drugs.activeEffect");
    expect(reportPage).toContain("trpc.alerts.list");
    expect(reportPage).toContain("buildClinicalReport");
    expect(reportPage).toContain("download = `${report.patient.patientId}-clinical-report.json`");
    expect(twinModel).toContain("HumanShell stress={averageStress} vitals={vitals}");
    expect(twinModel).toContain("capsuleGeometry");
    expect(twinModel).toContain("PulsingHeart");
  });
});
