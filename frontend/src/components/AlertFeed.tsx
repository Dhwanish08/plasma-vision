import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { CHANNEL_META } from "../lib/channels";
import type { TelemetryAlert } from "../types/api";
import { StatusBadge } from "./StatusBadge";

interface AlertFeedProps {
  alerts: TelemetryAlert[];
  hasFrame: boolean;
}

export function AlertFeed({ alerts, hasFrame }: AlertFeedProps) {
  return (
    <section className="rounded-md border border-pv-border bg-pv-surface/95 p-4">
      <div className="flex items-center justify-between border-b border-pv-border pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-pv-ink">
            Active Alerts
          </h3>
          <p className="mt-0.5 text-xs text-pv-ink-dim">
            Illustrative threshold excursions on the latest frame
          </p>
        </div>
        <StatusBadge
          label={`${alerts.length} active`}
          tone={
            alerts.some((a) => a.severity === "critical")
              ? "critical"
              : alerts.length > 0
                ? "warn"
                : "ok"
          }
        />
      </div>

      <div className="mt-3">
        {!hasFrame ? (
          <div className="rounded border border-dashed border-pv-border bg-pv-canvas/50 px-4 py-6 text-center font-mono text-xs text-pv-ink-dim">
            No telemetry frames received yet.
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded border border-pv-ok/25 bg-pv-ok/5 px-3 py-3 text-xs text-pv-ok">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>All six synthetic channels are within illustrative bounds.</span>
          </div>
        ) : (
          <ul className="space-y-2">
            {alerts.map((alert) => {
              const meta = CHANNEL_META[alert.channel];
              const isCritical = alert.severity === "critical";
              return (
                <li
                  key={alert.id}
                  className={`flex items-start gap-3 rounded border px-3 py-2.5 ${
                    isCritical
                      ? "border-pv-error/40 bg-pv-error/10"
                      : "border-pv-warn/35 bg-pv-warn/10"
                  }`}
                >
                  {isCritical ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-pv-error" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-pv-warn" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-pv-ink">
                        {meta.label}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-pv-ink-muted">
                        {alert.value.toFixed(meta.decimals)} {meta.unit} (thr{" "}
                        {alert.threshold})
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-pv-ink-muted">
                      {alert.message}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
