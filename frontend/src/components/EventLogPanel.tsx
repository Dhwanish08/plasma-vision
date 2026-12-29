import { formatUtcShort } from "../lib/channels";
import type { TelemetryEvent, TelemetryEventLevel } from "../types/api";

interface EventLogPanelProps {
  events: TelemetryEvent[];
  limit?: number;
  title?: string;
}

const LEVEL_COLOR: Record<TelemetryEventLevel, string> = {
  ok: "text-pv-ok",
  info: "text-pv-accent",
  warning: "text-pv-warn",
  critical: "text-pv-error",
};

const LEVEL_LABEL: Record<TelemetryEventLevel, string> = {
  ok: "OK",
  info: "INFO",
  warning: "WARN",
  critical: "CRIT",
};

export function EventLogPanel({
  events,
  limit = 12,
  title = "Recent Activity",
}: EventLogPanelProps) {
  const visible = events.slice(0, limit);

  return (
    <section className="border-t border-pv-border pt-4">
      <div className="flex items-baseline justify-between gap-2 pb-3">
        <div>
          <h3 className="text-[13px] font-semibold tracking-tight text-pv-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-[11px] text-pv-ink-dim">
            Connection, lifecycle, and threshold transition log
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-pv-ink-dim tabular-nums">
          {events.length} logged
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="border-t border-dashed border-pv-border py-6 font-mono text-[11px] text-pv-ink-dim">
          No session events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-pv-border">
          <table className="w-full border-collapse text-left text-xs">
            <tbody className="divide-y divide-pv-border">
              {visible.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="w-[74px] whitespace-nowrap py-2.5 pr-3 font-mono text-[10px] tabular-nums text-pv-ink-dim">
                    {formatUtcShort(event.timestamp)}
                  </td>
                  <td
                    className={`w-[44px] whitespace-nowrap py-2.5 pr-3 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] ${LEVEL_COLOR[event.level]}`}
                  >
                    {LEVEL_LABEL[event.level]}
                  </td>
                  <td className="py-2.5">
                    <div className="font-mono text-[11px] font-medium text-pv-ink">
                      {event.title}
                    </div>
                    <p className="mt-0.5 text-[11px] text-pv-ink-muted">
                      {event.detail}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
