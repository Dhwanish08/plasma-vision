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
    <div className="mx-auto max-w-5xl space-y-8">
      <AlertFeed
        alerts={telemetry.activeAlerts}
        hasFrame={telemetry.latestFrame !== null}
      />

      <div className="space-y-4">
        <div
          className="flex flex-wrap items-center gap-5 border-b border-pv-border"
          role="tablist"
          aria-label="Filter session events"
        >
          {FILTERS.map((item) => {
            const active = item.id === filter;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={`-mb-px border-b-2 pb-2.5 font-mono text-[11px] transition-colors ${
                  active
                    ? "border-pv-accent font-medium text-pv-ink"
                    : "border-transparent text-pv-ink-dim hover:text-pv-ink"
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
    </div>
  );
}
