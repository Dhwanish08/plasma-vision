import {
  Activity,
  Box,
  LayoutDashboard,
  ListChecks,
  Menu,
  Radio,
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
    label: "API Checking",
    dotClass: "bg-pv-warn",
    textClass: "text-pv-warn",
  },
  connected: {
    label: "API Online",
    dotClass: "bg-pv-ok",
    textClass: "text-pv-ok",
  },
  unreachable: {
    label: "API Offline",
    dotClass: "bg-pv-error",
    textClass: "text-pv-error",
  },
};

const WS_TEXT: Record<WsConnectionState, { label: string; className: string }> = {
  connected: { label: "CONNECTED", className: "text-pv-accent" },
  connecting: { label: "CONNECTING", className: "text-pv-warn" },
  reconnecting: { label: "RETRYING", className: "text-pv-warn" },
  disconnected: { label: "OFFLINE", className: "text-pv-error" },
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
    <div className="min-h-screen bg-pv-canvas text-pv-ink lg:grid lg:grid-cols-[248px_1fr]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-pv-border bg-pv-surface transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-pv-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-pv-accent/40 bg-pv-accent-soft text-pv-accent">
              <Radio className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-pv-ink">
                PlasmaVision
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
                Chamber Monitor
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="rounded p-1 text-pv-ink-muted hover:bg-pv-surface-elevated hover:text-pv-ink lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4" aria-label="Primary navigation">
          <div className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-pv-ink-dim">
            Command Deck
          </div>
          <ul className="space-y-1">
            {items.map((item) => {
              const Icon = SECTION_ICONS[item.id];
              const isActive = item.id === activeSection;
              const showAlertBadge = item.id === "events" && activeAlertCount > 0;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded border px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? "border-pv-accent/35 bg-pv-accent-soft text-pv-ink"
                        : "border-transparent text-pv-ink-muted hover:border-pv-border hover:bg-pv-surface-elevated hover:text-pv-ink"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-pv-accent" : "text-pv-ink-dim"
                      }`}
                      strokeWidth={1.75}
                    />
                    <span className="flex-1 font-medium">{item.label}</span>
                    {showAlertBadge ? (
                      <span className="rounded bg-pv-warn/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-pv-warn tabular-nums">
                        {activeAlertCount}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] tracking-wider text-pv-ink-dim">
                        {item.code}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-pv-border px-4 py-3 font-mono text-[11px] text-pv-ink-dim">
          <div className="flex items-center justify-between">
            <span>REST API</span>
            <span className={apiMeta.textClass}>{apiMeta.label}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>WS Stream</span>
            <span className={wsMeta.className}>{wsMeta.label}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Simulator</span>
            <span className="uppercase text-pv-ink-muted">
              {telemetryStatus?.status ?? "UNKNOWN"}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Version</span>
            <span className="tabular-nums text-pv-ink-muted">
              {health ? `v${health.version}` : "—"}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-pv-border bg-pv-surface/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              className="rounded border border-pv-border p-1.5 text-pv-ink-muted hover:bg-pv-surface-elevated hover:text-pv-ink lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-pv-ink">
                {currentItem?.label ?? "PlasmaVision"}
              </h1>
              <p className="hidden truncate text-xs text-pv-ink-dim sm:block">
                {currentItem?.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${apiMeta.dotClass}`}
                aria-hidden="true"
              />
              <span className="text-pv-ink-muted">{apiMeta.label}</span>
            </div>
            <div className="hidden h-4 w-px bg-pv-border sm:block" />
            <div className="hidden tabular-nums text-pv-ink-dim sm:block">
              {clock}
            </div>
          </div>
        </header>

        <main className="pv-grid-bg flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
