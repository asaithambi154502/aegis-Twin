import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { translate } from "../frontend/src/contexts/LocaleContext";

const root = path.resolve(process.cwd());
const read = (file: string) => fs.readFileSync(path.join(root, file.replace(/^client\//, "frontend/")), "utf8");

describe("AEGIS authentication, settings, and localization contracts", () => {
  it("registers a dedicated login and settings route", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path={"/login"} component={LoginPage}');
    expect(app).toContain('path={"/settings"}');
    expect(app).toContain("<LocaleProvider>");
  });

  it("keeps authentication inside the secure Manus OAuth helper", () => {
    const login = read("client/src/pages/LoginPage.tsx");
    expect(login).toContain('import { startLogin } from "@/const"');
    expect(login).toContain('onClick={() => startLogin()}');
    expect(login).toContain("Google option");
    expect(login).toContain("Email option");
    expect(login).toContain("configured Manus OAuth portal");
  });

  it("exposes profile, preference persistence, and session controls", () => {
    const settings = read("client/src/pages/SettingsPage.tsx");
    expect(settings).toContain("localStorage.getItem(\"aegis-compact-mode\")");
    expect(settings).toContain("setLanguage(value as typeof language)");
    expect(settings).toContain("setThemePreference");
    expect(settings).toContain("Dark Mode");
    expect(settings).toContain("Light Mode");
    expect(settings).toContain("System Default");
    expect(settings).toContain("onClick={logout}");
    expect(settings).toContain("End this clinical session");
    expect(settings).toContain("{t(\"settings\")}");
  });

  it("changes a rendered settings label when the selected locale changes", () => {
    expect(translate("en", "settings")).toBe("Settings");
    expect(translate("hi", "settings")).toBe("सेटिंग्स");
    expect(translate("hi", "settings")).not.toBe(translate("en", "settings"));
  });

  it("ships Indian language modules and persistent locale storage", () => {
    const locale = read("client/src/contexts/LocaleContext.tsx");
    for (const code of ["hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa"]) {
      expect(locale).toContain(`code: "${code}"`);
    }
    expect(locale).toContain('localStorage.getItem("aegis-language")');
    expect(locale).toContain('localStorage.setItem("aegis-language", next)');
  });

  it("covers the authenticated shell language selector and professional clinical tokens", () => {
    const shell = read("client/src/components/DashboardLayout.tsx");
    const css = read("client/src/index.css");
    expect(shell).toContain("useLocale");
    expect(shell).toContain("setLanguage");
    expect(shell).toContain("LANGUAGES.map");
    expect(shell).toContain("toggleTheme?.()");
    expect(css).toContain("--background:");
    expect(css).toContain("--primary:");
    expect(css).toContain("html.light");
    expect(css).toContain("--shadow-clinical-value");
    expect(css).toContain(".hud");
  });

  it("provides translated clinical vocabulary across every supported Indian language", () => {
    const languages = ["hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa"] as const;
    for (const code of languages) {
      expect(translate(code, "clinicalRegistry")).not.toBe(translate("en", "clinicalRegistry"));
      expect(translate(code, "liveVitals")).not.toBe(translate("en", "liveVitals"));
      expect(translate(code, "swipeForMore")).not.toBe("swipeForMore");
    }
  });

  it("adds the original biomedical hero and top-right Google entry point", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("/manus-storage/aegis-biomedical-network-hero_99144f1d.png");
    expect(home).toContain("Continue with Google through the secure sign-in portal");
    expect(home).toContain('onClick={() => startLogin()}');
    expect(home).toContain("Google sign-in");
    expect(home).toContain("Sign up");
    expect(home).toContain("secure identity portal");
    expect(home).toContain("Passwords are handled only by the secure identity portal.");
    expect(home).toContain("AEGIS editorial · medical intelligence");
    expect(home).toContain("When biology becomes legible");
    expect(home.toLowerCase()).not.toContain("shutterstock");
    expect(home).not.toContain("2636735975");
  });

  it("preserves responsive public navigation and CTA routing", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain('href="/login"');
    expect(home).toContain("sm:hidden");
    expect(home).toContain("lg:flex");
    expect(home).toContain('aria-label={mobileOpen ? "Close navigation" : "Open navigation"}');
    expect(home).toContain("aria-expanded={mobileOpen}");
    expect(home).toContain("const [mobileOpen, setMobileOpen] = useState(false)");
    expect(home).toContain('aria-label="Mobile navigation"');
    expect(home).toContain("onClick={() => setMobileOpen(false)}");
  });
});
