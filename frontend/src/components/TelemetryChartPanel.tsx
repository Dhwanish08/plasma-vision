import { memo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartDataPoint } from "../hooks/useTelemetry";
import { CHANNEL_META } from "../lib/channels";
import type { TelemetryChannelId } from "../types/api";

export interface ChartSeriesConfig {
  channel: TelemetryChannelId;
  showThresholds?: boolean;
}

interface TelemetryChartPanelProps {
  title: string;
  subtitle: string;
  data: ChartDataPoint[];
  series: ChartSeriesConfig[];
  height?: number;
  yDomain?: [number | "auto", number | "auto"];
  emptyMessage?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    color?: string;
  }>;
}

function ChartTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded border border-pv-border-strong bg-pv-canvas/95 px-3 py-2 font-mono text-[11px] shadow-lg backdrop-blur-xs">
      <div className="mb-1 text-pv-ink-dim">{label} UTC</div>
      <div className="space-y-1">
        {payload.map((entry) => {
          const id = entry.dataKey as TelemetryChannelId | undefined;
          const meta = id ? CHANNEL_META[id] : undefined;
          if (!meta || entry.value === undefined) return null;
          return (
            <div key={meta.id} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-pv-ink-muted">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color ?? meta.color }}
                />
                {meta.shortLabel}
              </span>
              <span className="tabular-nums text-pv-ink">
                {entry.value.toFixed(meta.decimals)} {meta.unit}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const TelemetryChartPanel = memo(function TelemetryChartPanel({
  title,
  subtitle,
  data,
  series,
  height = 240,
  yDomain = ["auto", "auto"],
  emptyMessage = "Awaiting telemetry frames from backend simulator.",
}: TelemetryChartPanelProps) {
  const hasData = data.length > 0;
  const primaryThresholdMeta = (() => {
    const thresholdSeries = series.find((s) => s.showThresholds);
    return thresholdSeries ? CHANNEL_META[thresholdSeries.channel] : undefined;
  })();

  return (
    <section className="rounded-md border border-pv-border bg-pv-surface/95 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-pv-border pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-pv-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-pv-ink-dim">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-pv-ink-muted">
          {series.map(({ channel }) => {
            const meta = CHANNEL_META[channel];
            return (
              <span key={channel} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span>
                  {meta.shortLabel} ({meta.unit})
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative mt-3" style={{ height }}>
        {!hasData ? (
          <div className="flex h-full items-center justify-center rounded border border-dashed border-pv-border bg-pv-canvas/50 px-4 text-center font-mono text-xs text-pv-ink-dim">
            {emptyMessage}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
            >
              <CartesianGrid
                stroke="#1e2937"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke="#5c6c82"
                tick={{ fill: "#5c6c82", fontSize: 10, fontFamily: "ui-monospace, monospace" }}
                tickLine={false}
                axisLine={{ stroke: "#1e2937" }}
                minTickGap={32}
              />
              <YAxis
                domain={yDomain}
                stroke="#5c6c82"
                tick={{ fill: "#5c6c82", fontSize: 10, fontFamily: "ui-monospace, monospace" }}
                tickLine={false}
                axisLine={{ stroke: "#1e2937" }}
                width={48}
              />
              <Tooltip content={<ChartTooltip />} />

              {primaryThresholdMeta?.warningHigh !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.warningHigh}
                  stroke="#fbbf24"
                  strokeDasharray="4 4"
                  strokeOpacity={0.6}
                />
              )}
              {primaryThresholdMeta?.criticalHigh !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.criticalHigh}
                  stroke="#f87171"
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                />
              )}
              {primaryThresholdMeta?.warningLow !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.warningLow}
                  stroke="#fbbf24"
                  strokeDasharray="4 4"
                  strokeOpacity={0.6}
                />
              )}
              {primaryThresholdMeta?.criticalLow !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.criticalLow}
                  stroke="#f87171"
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                />
              )}

              {series.map(({ channel }) => {
                const meta = CHANNEL_META[channel];
                return (
                  <Line
                    key={channel}
                    type="monotone"
                    dataKey={channel}
                    stroke={meta.color}
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                    activeDot={{ r: 3.5, strokeWidth: 0, fill: meta.color }}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
});
