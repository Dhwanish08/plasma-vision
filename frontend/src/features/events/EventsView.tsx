import { useMemo, useState } from "react";
import { AlertFeed } from "../../components/AlertFeed";
import { EventLogPanel } from "../../components/EventLogPanel";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import type { TelemetryEventCategory } from "../../types/api";

interface EventsViewProps {
  telemetry: UseTelemetryResult;
}

type EventFilter = "all" | TelemetryEventCategory;

const FILTERS: Array<{ id: EventFilter; label: string }> = [
  { id: "all", label: "All Events" },
  { id: "alert", label: "Alerts" },
  { id: "lifecycle", label: "Lifecycle" },
  { id: "connection", label: "Connection" },
];

export function EventsView({ telemetry }: EventsViewProps) {
  const [filter, setFilter] = useState<EventFilter>("all");

  const filteredEvents = useMemo(() => {
    if (filter === "all") return telemetry.events;
    return telemetry.events.filter((event) => event.category === filter);
  }, [telemetry.events, filter]);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <AlertFeed
        alerts={telemetry.activeAlerts}
        hasFrame={telemetry.latestFrame !== null}
      />

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const active = item.id === filter;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded border px-3 py-1 font-mono text-xs transition-colors ${
                active
                  ? "border-pv-accent/40 bg-pv-accent-soft text-pv-accent"
                  : "border-pv-border bg-pv-surface text-pv-ink-muted hover:border-pv-border-strong hover:text-pv-ink"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <EventLogPanel
        events={filteredEvents}
        limit={80}
        title="Session Event Log"
      />
    </div>
  );
}
