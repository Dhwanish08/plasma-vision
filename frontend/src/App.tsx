import { Suspense, lazy, useState } from "react";
import { AppShell } from "./components/AppShell";
import { ChamberLoadingFallback } from "./features/chamber/ChamberLoadingFallback";
import { EventsView } from "./features/events/EventsView";
import { OverviewView } from "./features/overview/OverviewView";
import { TelemetryView } from "./features/telemetry/TelemetryView";
import { useBackendHealth } from "./hooks/useBackendHealth";
import { useTelemetry } from "./hooks/useTelemetry";
import type { NavigationItem, SectionId } from "./types/navigation";

const ChamberView = lazy(() =>
  import("./features/chamber/ChamberView").then((module) => ({
    default: module.ChamberView,
  }))
);

const NAV_ITEMS: NavigationItem[] = [
  {
    id: "overview",
    label: "Overview",
    code: "01",
    description: "Six-channel command center, controls, alerts, and live plots",
  },
  {
    id: "chamber",
    label: "Chamber",
    code: "02",
    description: "Interactive 3D simulated toroidal chamber driven by live telemetry",
  },
  {
    id: "telemetry",
    label: "Telemetry",
    code: "03",
    description: "Per-channel diagnostic charts and raw frame inspector",
  },
  {
    id: "events",
    label: "Events",
    code: "04",
    description: "Active threshold alerts and session event log",
  },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const { state: backendState, health } = useBackendHealth();
  const telemetry = useTelemetry();

  const renderContent = () => {
    switch (activeSection) {
      case "overview":
        return <OverviewView telemetry={telemetry} />;
      case "chamber":
        return (
          <Suspense fallback={<ChamberLoadingFallback />}>
            <ChamberView telemetry={telemetry} />
          </Suspense>
        );
      case "telemetry":
        return <TelemetryView telemetry={telemetry} />;
      case "events":
        return <EventsView telemetry={telemetry} />;
    }
  };

  return (
    <AppShell
      items={NAV_ITEMS}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      backendState={backendState}
      health={health}
      wsState={telemetry.wsState}
      telemetryStatus={telemetry.status}
      activeAlertCount={telemetry.activeAlerts.length}
    >
      {renderContent()}
    </AppShell>
  );
}
