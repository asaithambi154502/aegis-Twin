import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { trpc } from "@/lib/trpc";
import { AlertTriangle, Activity, Cpu, Brain, FlaskConical, BellRing, LayoutDashboard, LogOut, PanelLeft, Users, Shield, Settings, Languages, ClipboardList, RotateCcw, Sun, Moon } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { Button } from "./ui/button";
import { usePatientContext } from "@/contexts/PatientContext";
import { LANGUAGES, useLocale } from "@/contexts/LocaleContext";
import { useTheme } from "@/contexts/ThemeContext";

const menuItems = [
  { icon: Activity, key: "liveVitals", path: "/vitals" },
  { icon: Cpu, key: "digitalTwin", path: "/twin" },
  { icon: Brain, key: "aiRisk", path: "/risk" },
  { icon: FlaskConical, key: "drugSimulation", path: "/simulation" },
  { icon: ClipboardList, key: "clinicalReport", path: "/report" },
  { icon: BellRing, key: "clinicalAlerts", path: "/alerts" },
  { icon: Users, key: "patients", path: "/patients" },
  { icon: Shield, key: "aboutAegis", path: "/about" },
  { icon: Settings, key: "settings", path: "/settings" },
] as const;

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) return <DashboardLayoutSkeleton />;

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090B0D] px-6">
        <div className="flex w-full max-w-md flex-col items-center gap-8 rounded-2xl border border-[#D4AF37]/30 bg-[#171B20] p-8 text-[#F5F5F0] shadow-clinical">
          <div className="flex flex-col items-center gap-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30"><Shield className="h-7 w-7" /></div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F0]">Sign in to continue</h1>
              <p className="mt-2 max-w-sm text-sm text-[#A7ADB4]">Access to this dashboard requires authentication. Continue to launch the login flow.</p>
            </div>
          </div>
          <div className="w-full space-y-3">
            <Button onClick={() => setLocation("/twin")} size="lg" className="w-full bg-gradient-to-r from-[#D4AF37] to-[#E6C875] text-[#090B0D] font-bold tracking-wider hover:opacity-95 shadow-md">
              Enter Clinical Console (Instant Access)
            </Button>
            <Button onClick={() => startLogin()} size="lg" className="w-full shadow-sm border border-[#D4AF37]/30 bg-[#111418] text-[#F5F5F0] hover:bg-[#20252B]">
              Sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}>
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = { children: React.ReactNode; setSidebarWidth: (width: number) => void };

function DashboardLayoutContent({ children, setSidebarWidth }: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const { t, language, setLanguage } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();
  const { patientId, setPatientId, currentPatient, availablePatients, viewingMode, resetToObserved } = usePatientContext();

  useEffect(() => {
    if (isCollapsed) setIsResizing(false);
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" className="border-r border-[#D4AF37]/15 bg-[#111418]" disableTransition={isResizing}>
          <SidebarHeader className="h-16 justify-center border-b border-[#D4AF37]/15 bg-[#111418]">
            <div className="flex w-full items-center gap-3 px-2">
              <button
                onClick={toggleSidebar}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/20 text-[#A7ADB4] transition-colors hover:border-[#D4AF37]/50 hover:bg-[#171B20] hover:text-[#D4AF37] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                aria-label={t("toggleNavigation")}
              >
                <PanelLeft className="h-4 w-4" />
              </button>
              {!isCollapsed ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.2)]">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="truncate font-display text-sm font-bold tracking-[0.22em] text-[#D4AF37]">
                      AEGIS
                    </span>
                    <p className="text-[9px] font-mono uppercase tracking-widest text-[#A88B42]">Digital Twin</p>
                  </div>
                </div>
              ) : (
                <Shield className="h-5 w-5 text-[#D4AF37]" />
              )}
            </div>
          </SidebarHeader>

          {!isCollapsed && (
            <div className="border-b border-[#D4AF37]/15 bg-[#171B20]/60 px-4 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A88B42]">
                  {t("activePatient")}
                </label>
                <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-1.5 py-0.5 text-[9px] font-mono font-bold text-[#E6C875]">
                  {currentPatient.clinicalFocus}
                </span>
              </div>
              <Select value={patientId} onValueChange={setPatientId}>
                <SelectTrigger className="h-10 w-full border-[#D4AF37]/20 bg-[#111418] text-sm font-semibold text-[#F5F5F0] shadow-none hover:border-[#D4AF37]/40 focus:ring-1 focus:ring-[#D4AF37]">
                  <SelectValue placeholder={t("selectPatient")} />
                </SelectTrigger>
                <SelectContent className="border-[#D4AF37]/30 bg-[#171B20] text-[#F5F5F0]">
                  {availablePatients.map(p => (
                    <SelectItem key={p.patientId} value={p.patientId} className="focus:bg-[#20252B] focus:text-[#D4AF37]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#D4AF37]">{p.patientId}</span>
                        <span>{p.name}</span>
                        <span className="text-[10px] text-[#A7ADB4]">({p.clinicalFocus})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Simulation Mode Indicator */}
              {viewingMode === "hypothetical" && (
                <div className="mt-2.5 flex items-center justify-between rounded border border-amber-500/40 bg-amber-500/10 p-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Hypothetical State
                    </span>
                  </div>
                  <button
                    onClick={resetToObserved}
                    className="flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200 hover:bg-amber-500/30"
                    title="Return to observed baseline data"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Reset
                  </button>
                </div>
              )}
            </div>
          )}

          <SidebarContent className="gap-0 bg-[#111418]">
            <SidebarMenu className="space-y-1 px-3 py-4">
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={t(item.key)}
                      className={`h-11 rounded-lg font-semibold transition-all ${
                        isActive
                          ? "border-l-2 border-l-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] shadow-[inset_0_0_12px_rgba(212,175,55,0.1)]"
                          : "text-[#A7ADB4] hover:bg-[#171B20] hover:text-[#F5F5F0]"
                      }`}
                    >
                      <item.icon className={`h-4 w-4 ${isActive ? "text-[#D4AF37]" : "text-[#A7ADB4]"}`} />
                      <span>{t(item.key)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="gap-2 border-t border-[#D4AF37]/15 bg-[#111418] p-3">
            {!isCollapsed && <LanguageSelect language={language} setLanguage={setLanguage} t={t} />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="group flex w-full items-center gap-3 rounded-lg border border-[#D4AF37]/20 bg-[#171B20]/60 px-2 py-1.5 text-left transition-colors hover:border-[#D4AF37]/40 hover:bg-[#20252B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] group-data-[collapsible=icon]:justify-center">
                  <Avatar className="h-9 w-9 shrink-0 border border-[#D4AF37]/30">
                    <AvatarFallback className="bg-[#D4AF37]/20 text-xs font-bold text-[#D4AF37]">
                      {user?.name?.charAt(0).toUpperCase() || "E"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm font-semibold leading-none tracking-wide text-[#F5F5F0]">
                      {user?.name || t("doctor")}
                    </p>
                    <p className="mt-1.5 truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
                      {t("clinicalConsole")}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 border-[#D4AF37]/30 bg-[#171B20] text-[#F5F5F0]">
                <div className="px-2 py-1.5 text-xs text-[#A7ADB4] border-b border-[#D4AF37]/15">
                  <p className="font-semibold text-[#F5F5F0]">{user?.name}</p>
                  <p className="text-[10px] text-[#A88B42] truncate">{user?.email}</p>
                </div>
                <DropdownMenuItem onClick={() => setLocation("/settings")} className="cursor-pointer hover:bg-[#20252B] focus:bg-[#20252B]">
                  <Settings className="mr-2 h-4 w-4 text-[#D4AF37]" />
                  <span>{t("settings")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={logout} className="cursor-pointer text-red-400 hover:bg-[#20252B] focus:bg-[#20252B] focus:text-red-400">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>{t("signOut")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute right-0 top-0 h-full w-1 cursor-col-resize transition-colors hover:bg-[#D4AF37]/30 ${
            isCollapsed ? "hidden" : ""
          }`}
          onMouseDown={() => {
            if (!isCollapsed) setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset className="bg-background">
        {/* Top Navigation Bar with Quick Theme Toggle (Desktop & Mobile) */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur">
          <div className="flex items-center gap-2.5">
            {isMobile && (
              <SidebarTrigger className="h-9 w-9 rounded-lg border border-border bg-card text-primary" />
            )}
            <span className="font-display text-sm font-semibold tracking-tight text-foreground">
              {activeMenuItem ? t(activeMenuItem.key) : t("menu")}
            </span>
            <span className="hidden sm:inline-flex items-center rounded border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
              {currentPatient.patientId} · {currentPatient.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isMobile && <LanguageSelect language={language} setLanguage={setLanguage} t={t} compact />}
            <button
              type="button"
              onClick={() => toggleTheme?.()}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-primary transition-colors hover:bg-accent"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="min-w-0 flex-1 bg-background p-4 sm:p-6 lg:p-8 text-foreground">
          {children}
        </main>
      </SidebarInset>
    </>
  );
}

function LanguageSelect({
  language,
  setLanguage,
  t,
  compact = false,
}: {
  language: string;
  setLanguage: (language: any) => void;
  t: (key: string) => string;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 ${compact ? "mr-1" : ""}`}>
      <Languages className="h-3.5 w-3.5 text-[#D4AF37]" />
      <Select value={language} onValueChange={setLanguage}>
        <SelectTrigger
          aria-label={t("language")}
          className={
            compact
              ? "h-8 w-[96px] border-[#D4AF37]/20 bg-[#171B20] text-[10px] text-[#F5F5F0]"
              : "h-9 w-full border-[#D4AF37]/20 bg-[#171B20] text-xs text-[#F5F5F0]"
          }
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="border-[#D4AF37]/30 bg-[#171B20] text-[#F5F5F0]">
          {LANGUAGES.map(item => (
            <SelectItem key={item.code} value={item.code} className="focus:bg-[#20252B] focus:text-[#D4AF37]">
              {item.native} · {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
