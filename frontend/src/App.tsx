import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import DashboardLayout from "./components/DashboardLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { PatientProvider } from "./contexts/PatientContext";
import { LocaleProvider } from "./contexts/LocaleContext";
import AboutPage from "./pages/AboutPage";
import AlertsPage from "./pages/AlertsPage";
import Home from "./pages/Home";
import PatientsPage from "./pages/PatientsPage";
import RiskPage from "./pages/RiskPage";
import SimulationPage from "./pages/SimulationPage";
import TwinPage from "./pages/TwinPage";
import VitalsPage from "./pages/VitalsPage";
import LoginPage from "./pages/LoginPage";
import SettingsPage from "./pages/SettingsPage";
import ReportPage from "./pages/ReportPage";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/login"} component={LoginPage} />
      <Route path={"/dashboard"} component={Home} />
      {/* Doctor dashboard — all five named sections + patients + about */}
      <Route path={"/vitals"}>
        {() => (
          <DashboardLayout>
            <VitalsPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/twin"}>
        {() => (
          <DashboardLayout>
            <TwinPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/risk"}>
        {() => (
          <DashboardLayout>
            <RiskPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/simulation"}>
        {() => (
          <DashboardLayout>
            <SimulationPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/report"}>
        {() => (
          <DashboardLayout>
            <ReportPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/alerts"}>
        {() => (
          <DashboardLayout>
            <AlertsPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/patients"}>
        {() => (
          <DashboardLayout>
            <PatientsPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/settings"}>
        {() => (
          <DashboardLayout>
            <SettingsPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/about"}>
        {() => (
          <DashboardLayout>
            <AboutPage />
          </DashboardLayout>
        )}
      </Route>
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" switchable>
        <TooltipProvider>
          <Toaster position="top-right" theme="dark" />
          <LocaleProvider>
            <PatientProvider>
              <Router />
            </PatientProvider>
          </LocaleProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
