import { useEffect, useState } from "react";
import {
  Check,
  Globe2,
  Monitor,
  Moon,
  Palette,
  Sun,
  UserRound,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Save,
  LogOut,
  Sliders,
  CheckCircle2,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocale, LANGUAGES } from "@/contexts/LocaleContext";
import { useTheme } from "@/contexts/ThemeContext";
import { toast } from "sonner";

const CLINICAL_PRESETS = [
  {
    name: "Dr. Eleanor Vance (Clinical Lead)",
    email: "clinician@aegis.local",
    role: "Lead Clinical Investigator (P001 Cardio)",
  },
  {
    name: "Dr. Marcus Chen (Critical Care)",
    email: "m.chen@aegis-research.org",
    role: "Pulmonary Telemetry Specialist (P002)",
  },
  {
    name: "Dr. Sarah Al-Mansoor (Endocrine)",
    email: "s.almansoor@aegis-research.org",
    role: "Metabolic Simulation Lead (P003)",
  },
];

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLocale();
  const { theme, themePreference, setThemePreference } = useTheme();
  const [saved, setSaved] = useState(false);
  const [compact, setCompact] = useState(() => localStorage.getItem("aegis-compact-mode") === "true");

  const [displayName, setDisplayName] = useState(user?.name ?? "Dr. Eleanor Vance (Clinical Lead)");
  const [activePresetIndex, setActivePresetIndex] = useState(0);

  useEffect(() => {
    localStorage.setItem("aegis-compact-mode", String(compact));
    document.documentElement.dataset.compact = String(compact);
  }, [compact]);

  const save = () => {
    localStorage.setItem("aegis-settings-saved", new Date().toISOString());
    localStorage.setItem("aegis-display-name", displayName);

    // Save in user info cache if available
    try {
      const existing = localStorage.getItem("manus-runtime-user-info");
      const parsed = existing ? JSON.parse(existing) : {};
      localStorage.setItem(
        "manus-runtime-user-info",
        JSON.stringify({ ...parsed, name: displayName })
      );
    } catch {}

    setSaved(true);
    toast.success("Workspace preferences saved successfully!");
    window.setTimeout(() => setSaved(false), 2200);
  };

  const handleSelectPreset = (preset: typeof CLINICAL_PRESETS[0], idx: number) => {
    setActivePresetIndex(idx);
    setDisplayName(preset.name);
    try {
      localStorage.setItem(
        "manus-runtime-user-info",
        JSON.stringify({
          id: idx + 1,
          openId: `clinician-00${idx + 1}`,
          name: preset.name,
          email: preset.email,
          role: "admin",
        })
      );
    } catch {}
    toast.success(`Active clinician persona switched to ${preset.name.split(" ")[1]}`);
  };

  const handleResetDefaults = () => {
    setLanguage("en" as typeof language);
    setCompact(false);
    setThemePreference("dark");
    setDisplayName("Dr. Eleanor Vance (Clinical Lead)");
    localStorage.removeItem("aegis-settings-saved");
    toast.info("Workspace settings restored to calibrated enterprise defaults.");
  };

  return (
    <div className="min-h-full bg-[#090B0D] px-4 py-6 text-[#F5F5F0] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Top Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#D4AF37]/20 pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#D4AF37]">
                AEGIS / Workspace
              </span>
              <span className="text-[10px] font-mono text-[#A88B42]">CONFIDENTIAL CONSOLE</span>
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F5F5F0]">
              {t("settings")}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#A7ADB4]">
              Manage your clinical workspace profile, display preferences, and Indian-language experience.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetDefaults}
              className="h-11 rounded-lg border-[#D4AF37]/30 bg-[#171B20] px-4 text-xs font-semibold uppercase tracking-wider text-[#A7ADB4] hover:bg-[#20252B] hover:text-[#F5F5F0]"
            >
              <RotateCcw className="mr-2 h-3.5 w-3.5 text-[#D4AF37]" />
              Reset Defaults
            </Button>

            <Button
              type="button"
              onClick={save}
              className="h-11 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#E6C875] px-6 text-xs font-bold uppercase tracking-wider text-[#090B0D] hover:opacity-95 shadow-[0_0_15px_rgba(212,175,55,0.25)] transition-all"
            >
              {saved ? (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  {t("saved")}
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save preferences
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Account & Clinician Persona Column */}
          <Card className="rounded-xl border border-[#D4AF37]/25 bg-[#171B20] text-[#F5F5F0] shadow-xl">
            <CardHeader className="border-b border-[#D4AF37]/15 pb-4">
              <CardTitle className="flex items-center gap-3 text-base text-[#D4AF37]">
                <UserRound className="h-5 w-5 text-[#D4AF37]" />
                {t("account")}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              {/* User Profile Overview */}
              <div className="flex items-center gap-4 rounded-lg border border-[#D4AF37]/20 bg-[#111418] p-4">
                <div className="grid h-13 w-13 place-items-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-lg font-bold text-[#E6C875] shadow-[0_0_12px_rgba(212,175,55,0.2)]">
                  {displayName?.charAt(0) ?? "D"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#F5F5F0] truncate">{displayName}</p>
                  <p className="mt-0.5 text-xs text-[#A88B42] truncate font-mono">
                    {user?.email ?? "clinician@aegis.local"}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#E6C875]">
                    <ShieldCheck className="h-3 w-3" />
                    Verified Lead Investigator
                  </span>
                </div>
              </div>

              {/* Quick Persona Selector */}
              <div>
                <Label className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A88B42]">
                  Switch Clinician Persona
                </Label>
                <div className="mt-2 space-y-2">
                  {CLINICAL_PRESETS.map((p, idx) => {
                    const isSelected = activePresetIndex === idx || displayName.includes(p.name.split(" ")[1]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectPreset(p, idx)}
                        className={`flex w-full items-start justify-between rounded-lg border p-2.5 text-left transition-all ${
                          isSelected
                            ? "border-[#D4AF37] bg-[#20252B] shadow-[0_0_12px_rgba(212,175,55,0.12)]"
                            : "border-[#D4AF37]/15 bg-[#111418] hover:border-[#D4AF37]/40 hover:bg-[#171B20]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-bold ${isSelected ? "text-[#D4AF37]" : "text-[#F5F5F0]"}`}>
                            {p.name}
                          </p>
                          <p className="text-[10px] text-[#A7ADB4]">{p.role}</p>
                        </div>
                        {isSelected && (
                          <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[8px] font-bold text-[#E6C875] shrink-0 ml-2">
                            ACTIVE
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editable Fields */}
              <div className="space-y-4 pt-1">
                <div>
                  <Label htmlFor="display-name" className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#A88B42]">
                    Display name
                  </Label>
                  <div className="mt-2 flex gap-2">
                    <Input
                      id="display-name"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      className="border-[#D4AF37]/30 bg-[#111418] text-sm text-[#F5F5F0] focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
                    />
                    <Button
                      type="button"
                      onClick={save}
                      className="shrink-0 bg-[#20252B] border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B0D] text-xs font-semibold px-3"
                    >
                      Update
                    </Button>
                  </div>
                </div>

                <div>
                  <Label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#A88B42]">
                    Identity provider
                  </Label>
                  <p className="mt-2 rounded-lg border border-[#D4AF37]/20 bg-[#111418] px-4 py-2.5 text-xs text-[#A7ADB4] font-mono">
                    Manus secure OAuth · Encrypted Session Active
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Preferences Column: Language, Theme, Accessibility, Session */}
          <div className="space-y-6">
            {/* Language Selector */}
            <Card className="rounded-xl border border-[#D4AF37]/25 bg-[#171B20] text-[#F5F5F0] shadow-xl">
              <CardHeader className="border-b border-[#D4AF37]/15 pb-4">
                <CardTitle className="flex items-center gap-3 text-base text-[#D4AF37]">
                  <Globe2 className="h-5 w-5 text-[#D4AF37]" />
                  {t("language")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <Label htmlFor="language" className="text-xs text-[#A7ADB4]">
                  Choose the language for supported AEGIS interface modules.
                </Label>
                <Select
                  value={language}
                  onValueChange={value => {
                    setLanguage(value as typeof language);
                    toast.success(`Language set to ${value.toUpperCase()}`);
                  }}
                >
                  <SelectTrigger
                    id="language"
                    className="mt-3 h-11 rounded-lg border-[#D4AF37]/30 bg-[#111418] text-sm text-[#F5F5F0] focus:ring-1 focus:ring-[#D4AF37]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-[#D4AF37]/30 bg-[#171B20] text-[#F5F5F0]">
                    {LANGUAGES.map(item => (
                      <SelectItem
                        key={item.code}
                        value={item.code}
                        className="focus:bg-[#20252B] focus:text-[#D4AF37]"
                      >
                        <span className="font-semibold">{item.native}</span>
                        <span className="ml-2 text-xs text-[#A88B42]">({item.label})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-2.5 text-[11px] text-[#737C85]">
                  Preference is saved in this browser and applies across routes immediately.
                </p>
              </CardContent>
            </Card>

            {/* Theme Selector */}
            <Card className="rounded-xl border border-[#D4AF37]/25 bg-[#171B20] text-[#F5F5F0] shadow-xl">
              <CardHeader className="border-b border-[#D4AF37]/15 pb-4">
                <CardTitle className="flex items-center gap-3 text-base text-[#D4AF37]">
                  <Palette className="h-5 w-5 text-[#D4AF37]" />
                  {t("theme")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setThemePreference("dark");
                      toast.success("Dark Mode active");
                    }}
                    className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-all ${
                      themePreference === "dark"
                        ? "border-primary bg-accent text-primary ring-1 ring-primary"
                        : "border-border bg-muted text-muted-foreground hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Moon className="h-4 w-4" />
                      <div>
                        <span className="text-xs font-bold block">Dark Mode</span>
                        <span className="text-[10px] opacity-80">Obsidian Gold</span>
                      </div>
                    </div>
                    {themePreference === "dark" && (
                      <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold">
                        ACTIVE
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemePreference("light");
                      toast.success("Light Mode active");
                    }}
                    className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-all ${
                      themePreference === "light"
                        ? "border-primary bg-accent text-primary ring-1 ring-primary"
                        : "border-border bg-muted text-muted-foreground hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Sun className="h-4 w-4" />
                      <div>
                        <span className="text-xs font-bold block">Light Mode</span>
                        <span className="text-[10px] opacity-80">Clinical Daylight</span>
                      </div>
                    </div>
                    {themePreference === "light" && (
                      <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold">
                        ACTIVE
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemePreference("system");
                      toast.info(`System Default (${theme} resolved)`);
                    }}
                    className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-all ${
                      themePreference === "system"
                        ? "border-primary bg-accent text-primary ring-1 ring-primary"
                        : "border-border bg-muted text-muted-foreground hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Monitor className="h-4 w-4" />
                      <div>
                        <span className="text-xs font-bold block">System Default</span>
                        <span className="text-[10px] opacity-80">Follows OS ({theme})</span>
                      </div>
                    </div>
                    {themePreference === "system" && (
                      <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold">
                        ACTIVE
                      </span>
                    )}
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* Accessibility / Clinical Density */}
            <Card className="rounded-xl border border-[#D4AF37]/25 bg-[#171B20] text-[#F5F5F0] shadow-xl">
              <CardHeader className="border-b border-[#D4AF37]/15 pb-4">
                <CardTitle className="flex items-center gap-3 text-base text-[#D4AF37]">
                  <Sliders className="h-5 w-5 text-[#D4AF37]" />
                  {t("accessibility")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#F5F5F0]">Compact clinical density</p>
                    <p className="mt-0.5 text-xs text-[#A7ADB4]">
                      Reduce spacing in data-heavy panels for high-density multi-organ telemetry displays.
                    </p>
                  </div>
                  <Switch
                    checked={compact}
                    onCheckedChange={val => {
                      setCompact(val);
                      toast.info(`Clinical density set to ${val ? "Compact" : "Standard"}`);
                    }}
                    className="data-[state=checked]:bg-[#D4AF37]"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Session Management / Sign Out */}
            <Card className="rounded-xl border border-red-500/30 bg-[#171B20] text-[#F5F5F0] shadow-xl">
              <CardHeader className="border-b border-red-500/20 pb-4">
                <CardTitle className="text-base text-red-400 flex items-center gap-2">
                  <LogOut className="h-4 w-4" />
                  Session
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#F5F5F0]">End this clinical session</p>
                    <p className="mt-0.5 text-xs text-[#A7ADB4]">
                      Sign out from the current Manus OAuth workspace on this device.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={logout}
                    className="rounded-lg border-red-500/50 bg-[#111418] text-red-400 hover:bg-red-500 hover:text-white transition-colors text-xs font-bold uppercase tracking-wider shrink-0"
                  >
                    {t("signOut")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
