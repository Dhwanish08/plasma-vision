import {
  Activity,
  Box,
  LayoutDashboard,
  ListChecks,
  Menu,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { BackendConnectionState } from "../hooks/useBackendHealth";
import type {
  HealthResponse,
  TelemetryStreamStatus,
  WsConnectionState,
} from "../types/api";
import type { NavigationItem, SectionId } from "../types/navigation";

interface AppShellProps {
  items: NavigationItem[];
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  backendState: BackendConnectionState;
  health: HealthResponse | null;
  wsState: WsConnectionState;
  telemetryStatus: TelemetryStreamStatus | null;
  activeAlertCount: number;
  children: ReactNode;
}

const SECTION_ICONS: Record<SectionId, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  chamber: Box,
  telemetry: Activity,
  events: ListChecks,
};

const API_META: Record<
  BackendConnectionState,
  { label: string; dotClass: string; textClass: string }
> = {
  checking: {
    label: "Checking",
    dotClass: "bg-pv-warn",
    textClass: "text-pv-warn",
  },
  connected: {
    label: "Online",
    dotClass: "bg-pv-ok",
    textClass: "text-pv-ok",
  },
  unreachable: {
    label: "Offline",
    dotClass: "bg-pv-error",
    textClass: "text-pv-error",
  },
};

const WS_TEXT: Record<WsConnectionState, { label: string; className: string }> = {
  connected: { label: "Connected", className: "text-pv-accent" },
  connecting: { label: "Connecting", className: "text-pv-warn" },
  reconnecting: { label: "Retrying", className: "text-pv-warn" },
  disconnected: { label: "Offline", className: "text-pv-error" },
};

function formatUtcClock(date: Date): string {
  return date.toISOString().slice(11, 19) + " UTC";
}

export function AppShell({
  items,
  activeSection,
  onSelectSection,
  backendState,
  health,
  wsState,
  telemetryStatus,
  activeAlertCount,
  children,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock] = useState(() => formatUtcClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatUtcClock(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentItem = items.find((item) => item.id === activeSection) ?? items[0];
  const apiMeta = API_META[backendState];
  const wsMeta = WS_TEXT[wsState];

  const handleNavigate = (section: SectionId) => {
    onSelectSection(section);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-pv-canvas text-pv-ink lg:grid lg:grid-cols-[232px_1fr]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-pv-ink/25 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col border-r border-pv-border bg-pv-sidebar transition-transform duration-150 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-pv-border px-5">
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-[0.02em] text-pv-ink">
              PlasmaVision
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Instrumentation Console
            </div>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="rounded-sm p-1 text-pv-ink-muted hover:bg-pv-surface-elevated hover:text-pv-ink lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5" aria-label="Primary navigation">
          <div className="mb-2.5 px-2.5 font-mono text-[9px] uppercase tracking-[0.18em] text-pv-ink-dim">
            Workspace
          </div>
          <ul className="space-y-0.5">
            {items.map((item) => {
              const Icon = SECTION_ICONS[item.id];
              const isActive = item.id === activeSection;
              const showAlertCount = item.id === "events" && activeAlertCount > 0;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[13px] transition-colors ${
                      isActive
                        ? "bg-pv-surface font-medium text-pv-ink"
                        : "text-pv-ink-muted hover:bg-pv-surface-elevated/70 hover:text-pv-ink"
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-[2px] bg-pv-accent"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? "text-pv-accent" : "text-pv-ink-dim"
                      }`}
                      strokeWidth={1.6}
                    />
                    <span className="flex-1">{item.label}</span>
                    {showAlertCount ? (
                      <span className="font-mono text-[10px] font-semibold text-pv-warn tabular-nums">
                        {activeAlertCount}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-pv-ink-dim tabular-nums">
                        {item.code}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-pv-border px-5 py-4 font-mono text-[10px] leading-relaxed text-pv-ink-dim">
          <div className="mb-2 text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
            System Link
          </div>
          <div className="flex items-center justify-between">
            <span>REST API</span>
            <span className={apiMeta.textClass}>{apiMeta.label}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>WebSocket</span>
            <span className={wsMeta.className}>{wsMeta.label}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Simulator</span>
            <span className="capitalize text-pv-ink-muted">
              {telemetryStatus?.status ?? "unknown"}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Build</span>
            <span className="tabular-nums text-pv-ink-muted">
              {health ? `v${health.version}` : "—"}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-pv-border bg-pv-canvas/95 px-4 backdrop-blur-xs lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              className="rounded-sm border border-pv-border p-1.5 text-pv-ink-muted hover:bg-pv-surface hover:text-pv-ink lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <h1 className="truncate text-sm font-semibold tracking-tight text-pv-ink">
                  {currentItem?.label ?? "PlasmaVision"}
                </h1>
                <span className="hidden font-mono text-[10px] text-pv-ink-dim sm:inline">
                  {currentItem?.code}
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-pv-ink-dim sm:block">
                {currentItem?.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${apiMeta.dotClass}`}
                aria-hidden="true"
              />
              <span className="text-pv-ink-muted">API {apiMeta.label}</span>
            </div>
            <div className="hidden h-3.5 w-px bg-pv-border sm:block" />
            <div className="hidden tabular-nums text-pv-ink-dim sm:block">
              {clock}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
