import { memo } from "react";
import {
  formatChannelValue,
  formatThresholdSummary,
  type ChannelMeta,
} from "../lib/channels";
import type { ChannelStatus } from "../types/api";
import { StatusBadge, type BadgeTone } from "./StatusBadge";

interface ChannelCardProps {
  meta: ChannelMeta;
  value: number | undefined;
  status: ChannelStatus | undefined;
  isStale: boolean;
}

const STATUS_TO_TONE: Record<ChannelStatus, BadgeTone> = {
  nominal: "ok",
  warning: "warn",
  critical: "critical",
};

const STATUS_BORDER: Record<ChannelStatus, string> = {
  nominal: "border-pv-border hover:border-pv-border-strong",
  warning: "border-pv-warn/45",
  critical: "border-pv-error/55",
};

const BAR_FILL: Record<ChannelStatus, string> = {
  nominal: "bg-pv-accent",
  warning: "bg-pv-warn",
  critical: "bg-pv-error",
};

function toPercent(value: number, min: number, max: number): number {
  const span = max - min;
  if (span <= 0) return 0;
  return Math.max(0, Math.min(100, ((value - min) / span) * 100));
}

export const ChannelCard = memo(function ChannelCard({
  meta,
  value,
  status,
  isStale,
}: ChannelCardProps) {
  const hasValue = value !== undefined && Number.isFinite(value);
  const borderClass =
    hasValue && status ? STATUS_BORDER[status] : "border-pv-border";
  const fillPct = hasValue ? toPercent(value, meta.min, meta.max) : 0;

  return (
    <article
      className={`flex flex-col justify-between rounded-md border bg-pv-surface/95 p-4 transition-colors ${borderClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
            {meta.code}
          </div>
          <h3 className="mt-0.5 truncate text-xs font-medium text-pv-ink-muted">
            {meta.label}
          </h3>
        </div>
        {hasValue && status ? (
          <StatusBadge
            label={isStale ? "stale" : status}
            tone={isStale ? "warn" : STATUS_TO_TONE[status]}
          />
        ) : (
          <StatusBadge label="no data" tone="neutral" />
        )}
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span
          className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
            hasValue ? "text-pv-ink" : "text-pv-ink-dim"
          }`}
        >
          {formatChannelValue(value, meta.decimals)}
        </span>
        <span className="font-mono text-xs text-pv-ink-dim">{meta.unit}</span>
      </div>

      <div className="mt-4">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-pv-canvas">
          {hasValue && (
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                isStale
                  ? "bg-pv-ink-dim"
                  : status
                    ? BAR_FILL[status]
                    : "bg-pv-accent"
              }`}
              style={{ width: `${fillPct}%` }}
            />
          )}
          {meta.warningLow !== undefined && (
            <span
              title={`Warning low: ${meta.warningLow} ${meta.unit}`}
              className="absolute inset-y-0 w-px bg-pv-warn/80"
              style={{ left: `${toPercent(meta.warningLow, meta.min, meta.max)}%` }}
            />
          )}
          {meta.criticalLow !== undefined && (
            <span
              title={`Critical low: ${meta.criticalLow} ${meta.unit}`}
              className="absolute inset-y-0 w-px bg-pv-error/90"
              style={{ left: `${toPercent(meta.criticalLow, meta.min, meta.max)}%` }}
            />
          )}
          {meta.warningHigh !== undefined && (
            <span
              title={`Warning high: ${meta.warningHigh} ${meta.unit}`}
              className="absolute inset-y-0 w-px bg-pv-warn/80"
              style={{ left: `${toPercent(meta.warningHigh, meta.min, meta.max)}%` }}
            />
          )}
          {meta.criticalHigh !== undefined && (
            <span
              title={`Critical high: ${meta.criticalHigh} ${meta.unit}`}
              className="absolute inset-y-0 w-px bg-pv-error/90"
              style={{ left: `${toPercent(meta.criticalHigh, meta.min, meta.max)}%` }}
            />
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] text-pv-ink-dim tabular-nums">
          <span>
            {meta.min}–{meta.max} {meta.unit}
          </span>
          <span className="truncate text-right">
            {formatThresholdSummary(meta)}
          </span>
        </div>
      </div>
    </article>
  );
});
