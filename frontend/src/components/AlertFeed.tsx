import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { CHANNEL_META } from "../lib/channels";
import type { TelemetryAlert } from "../types/api";

interface AlertFeedProps {
  alerts: TelemetryAlert[];
  hasFrame: boolean;
}

export function AlertFeed({ alerts, hasFrame }: AlertFeedProps) {
  const criticalCount = alerts.filter((a) => a.severity === "critical").length;

  return (
    <section className="border-t border-pv-border pt-4">
      <div className="flex items-baseline justify-between gap-2 pb-3">
        <div>
          <h3 className="text-[13px] font-semibold tracking-tight text-pv-ink">
            Active Alerts
          </h3>
          <p className="mt-0.5 text-[11px] text-pv-ink-dim">
            Threshold excursions on the latest telemetry frame
          </p>
        </div>
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.12em] tabular-nums ${
            criticalCount > 0
              ? "font-semibold text-pv-error"
              : alerts.length > 0
                ? "font-semibold text-pv-warn"
                : "text-pv-ok"
          }`}
        >
          {alerts.length} active
        </span>
      </div>

      {!hasFrame ? (
        <div className="border-t border-dashed border-pv-border py-6 font-mono text-[11px] text-pv-ink-dim">
          No telemetry frames received yet.
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex items-center gap-2 border-t border-pv-border py-4 text-xs text-pv-ok">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>All six synthetic channels are within illustrative bounds.</span>
        </div>
      ) : (
        <ul className="divide-y divide-pv-border border-t border-pv-border">
          {alerts.map((alert) => {
            const meta = CHANNEL_META[alert.channel];
            const isCritical = alert.severity === "critical";
            return (
              <li
                key={alert.id}
                className={`flex items-start gap-3 border-l-2 py-3 pl-3 ${
                  isCritical ? "border-l-pv-error bg-pv-error/[0.04]" : "border-l-pv-warn bg-pv-warn/[0.04]"
                }`}
              >
                {isCritical ? (
                  <ShieldAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pv-error"
                    strokeWidth={1.75}
                  />
                ) : (
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pv-warn"
                    strokeWidth={1.75}
                  />
                )}
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[9px] font-semibold uppercase tracking-[0.12em] ${
                          isCritical ? "text-pv-error" : "text-pv-warn"
                        }`}
                      >
                        {alert.severity}
                      </span>
                      <span className="text-xs font-medium text-pv-ink">
                        {meta.label}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-pv-ink-muted">
                      {alert.value.toFixed(meta.decimals)} {meta.unit}
                      <span className="text-pv-ink-dim"> · limit {alert.threshold}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-pv-ink-muted">
                    {alert.message}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
