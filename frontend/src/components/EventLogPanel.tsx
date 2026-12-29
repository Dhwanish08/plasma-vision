import { formatUtcShort } from "../lib/channels";
import type { TelemetryEvent, TelemetryEventLevel } from "../types/api";

interface EventLogPanelProps {
  events: TelemetryEvent[];
  limit?: number;
  title?: string;
}

const LEVEL_DOT: Record<TelemetryEventLevel, string> = {
  ok: "bg-pv-ok",
  info: "bg-pv-accent",
  warning: "bg-pv-warn",
  critical: "bg-pv-error",
};

export function EventLogPanel({
  events,
  limit = 12,
  title = "Recent Activity",
}: EventLogPanelProps) {
  const visible = events.slice(0, limit);

  return (
    <section className="rounded-md border border-pv-border bg-pv-surface/95 p-4">
      <div className="flex items-center justify-between border-b border-pv-border pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-pv-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-pv-ink-dim">
            Connection, lifecycle, and threshold transition events
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim tabular-nums">
          {events.length} logged
        </span>
      </div>

      <div className="mt-3">
        {visible.length === 0 ? (
          <div className="rounded border border-dashed border-pv-border bg-pv-canvas/50 px-4 py-6 text-center font-mono text-xs text-pv-ink-dim">
            No session events recorded yet.
          </div>
        ) : (
          <ul className="divide-y divide-pv-border">
            {visible.map((event) => (
              <li
                key={event.id}
                className="flex items-start gap-3 py-2.5 text-xs"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${LEVEL_DOT[event.level]}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-pv-ink">
                      {event.title}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-pv-ink-dim">
                      {formatUtcShort(event.timestamp)} UTC
                    </span>
                  </div>
                  <p className="mt-0.5 text-pv-ink-muted">{event.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
