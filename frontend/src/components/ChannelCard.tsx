import { memo } from "react";
import {
  formatChannelValue,
  formatThresholdSummary,
  type ChannelMeta,
} from "../lib/channels";
import type { ChannelStatus } from "../types/api";

interface ChannelCardProps {
  meta: ChannelMeta;
  value: number | undefined;
  status: ChannelStatus | undefined;
  isStale: boolean;
  variant?: "primary" | "secondary";
}

const STATUS_LABEL_CLASS: Record<ChannelStatus, string> = {
  nominal: "text-pv-ok",
  warning: "text-pv-warn",
  critical: "text-pv-error",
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
  variant = "primary",
}: ChannelCardProps) {
  const hasValue = value !== undefined && Number.isFinite(value);
  const fillPct = hasValue ? toPercent(value, meta.min, meta.max) : 0;
  const isPrimary = variant === "primary";

  const statusText = hasValue && status ? (isStale ? "stale" : status) : "no data";
  const statusClass =
    hasValue && status
      ? isStale
        ? "text-pv-warn"
        : STATUS_LABEL_CLASS[status]
      : "text-pv-ink-dim";

  return (
    <article
      className={`flex flex-col justify-between ${
        isPrimary ? "py-1 pr-2" : "py-1 pr-2"
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <span className="font-mono text-[10px] tracking-[0.08em] text-pv-ink-dim">
            {meta.code}
          </span>
          <h3
            className={`mt-0.5 truncate ${
              isPrimary
                ? "text-xs font-semibold text-pv-ink"
                : "text-xs font-medium text-pv-ink-muted"
            }`}
          >
            {meta.label}
          </h3>
        </div>
        <span
          className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] ${statusClass}`}
        >
          {statusText}
        </span>
      </div>

      <div className={`flex items-baseline gap-1.5 ${isPrimary ? "mt-3" : "mt-2"}`}>
        <span
          className={`font-mono font-semibold tracking-tight tabular-nums ${
            isPrimary ? "text-[32px] leading-none" : "text-xl leading-none"
          } ${
            hasValue
              ? status === "critical" && !isStale
                ? "text-pv-error"
                : status === "warning" && !isStale
                  ? "text-pv-warn"
                  : "text-pv-ink"
              : "text-pv-ink-dim"
          }`}
        >
          {formatChannelValue(value, meta.decimals)}
        </span>
        <span className="font-mono text-[11px] text-pv-ink-dim">{meta.unit}</span>
      </div>

      <div className={isPrimary ? "mt-3.5" : "mt-2.5"}>
        <div className="relative h-[3px] w-full bg-pv-surface-elevated">
          {hasValue && (
            <div
              className={`h-full transition-[width] duration-300 ${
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
              className="absolute -inset-y-[2px] w-[1px] bg-pv-warn"
              style={{ left: `${toPercent(meta.warningLow, meta.min, meta.max)}%` }}
            />
          )}
          {meta.criticalLow !== undefined && (
            <span
              title={`Critical low: ${meta.criticalLow} ${meta.unit}`}
              className="absolute -inset-y-[2px] w-[1.5px] bg-pv-error"
              style={{ left: `${toPercent(meta.criticalLow, meta.min, meta.max)}%` }}
            />
          )}
          {meta.warningHigh !== undefined && (
            <span
              title={`Warning high: ${meta.warningHigh} ${meta.unit}`}
              className="absolute -inset-y-[2px] w-[1px] bg-pv-warn"
              style={{ left: `${toPercent(meta.warningHigh, meta.min, meta.max)}%` }}
            />
          )}
          {meta.criticalHigh !== undefined && (
            <span
              title={`Critical high: ${meta.criticalHigh} ${meta.unit}`}
              className="absolute -inset-y-[2px] w-[1.5px] bg-pv-error"
              style={{ left: `${toPercent(meta.criticalHigh, meta.min, meta.max)}%` }}
            />
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-pv-ink-dim tabular-nums">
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
