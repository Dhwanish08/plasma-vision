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
    <div className="rounded-sm border border-pv-border-strong bg-pv-surface px-3 py-2 font-mono text-[11px] shadow-sm">
      <div className="mb-1 border-b border-pv-border pb-1 text-[10px] text-pv-ink-dim">
        {label} UTC
      </div>
      <div className="space-y-1">
        {payload.map((entry) => {
          const id = entry.dataKey as TelemetryChannelId | undefined;
          const meta = id ? CHANNEL_META[id] : undefined;
          if (!meta || entry.value === undefined) return null;
          return (
            <div key={meta.id} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-pv-ink-muted">
                <span
                  className="inline-block h-[2px] w-2.5"
                  style={{ backgroundColor: entry.color ?? meta.color }}
                />
                {meta.shortLabel}
              </span>
              <span className="font-medium tabular-nums text-pv-ink">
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
    <section className="flex flex-col border-t border-pv-border pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold tracking-tight text-pv-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-[11px] text-pv-ink-dim">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-pv-ink-muted">
          {series.map(({ channel }) => {
            const meta = CHANNEL_META[channel];
            return (
              <span key={channel} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-[2px] w-3"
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

      <div className="relative mt-4" style={{ height }}>
        {!hasData ? (
          <div className="flex h-full items-center justify-center rounded-sm border border-dashed border-pv-border bg-pv-surface/60 px-4 text-center font-mono text-[11px] text-pv-ink-dim">
            {emptyMessage}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 10, right: 34, left: -4, bottom: 2 }}
            >
              <CartesianGrid
                stroke="#dfdcd5"
                strokeDasharray="2 3"
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke="#9ca3ab"
                tick={{
                  fill: "#6f7882",
                  fontSize: 10,
                  fontFamily: "JetBrains Mono, ui-monospace, monospace",
                }}
                tickLine={{ stroke: "#c9c5bc" }}
                axisLine={{ stroke: "#c9c5bc" }}
                minTickGap={36}
              />
              <YAxis
                domain={yDomain}
                stroke="#9ca3ab"
                tick={{
                  fill: "#6f7882",
                  fontSize: 10,
                  fontFamily: "JetBrains Mono, ui-monospace, monospace",
                }}
                tickLine={{ stroke: "#c9c5bc" }}
                axisLine={{ stroke: "#c9c5bc" }}
                width={44}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "#b4b0a5", strokeDasharray: "2 2" }}
              />

              {primaryThresholdMeta?.warningHigh !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.warningHigh}
                  stroke="#a66308"
                  strokeDasharray="4 3"
                  strokeOpacity={0.75}
                  label={{
                    value: `W ${primaryThresholdMeta.warningHigh}`,
                    position: "right",
                    fill: "#a66308",
                    fontSize: 9,
                    fontFamily: "JetBrains Mono, ui-monospace, monospace",
                  }}
                />
              )}
              {primaryThresholdMeta?.criticalHigh !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.criticalHigh}
                  stroke="#a62f29"
                  strokeDasharray="4 3"
                  strokeOpacity={0.85}
                  label={{
                    value: `C ${primaryThresholdMeta.criticalHigh}`,
                    position: "right",
                    fill: "#a62f29",
                    fontSize: 9,
                    fontFamily: "JetBrains Mono, ui-monospace, monospace",
                  }}
                />
              )}
              {primaryThresholdMeta?.warningLow !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.warningLow}
                  stroke="#a66308"
                  strokeDasharray="4 3"
                  strokeOpacity={0.75}
                  label={{
                    value: `W ${primaryThresholdMeta.warningLow}`,
                    position: "right",
                    fill: "#a66308",
                    fontSize: 9,
                    fontFamily: "JetBrains Mono, ui-monospace, monospace",
                  }}
                />
              )}
              {primaryThresholdMeta?.criticalLow !== undefined && (
                <ReferenceLine
                  y={primaryThresholdMeta.criticalLow}
                  stroke="#a62f29"
                  strokeDasharray="4 3"
                  strokeOpacity={0.85}
                  label={{
                    value: `C ${primaryThresholdMeta.criticalLow}`,
                    position: "right",
                    fill: "#a62f29",
                    fontSize: 9,
                    fontFamily: "JetBrains Mono, ui-monospace, monospace",
                  }}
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
                    activeDot={{ r: 3, strokeWidth: 1, stroke: "#fafaf8", fill: meta.color }}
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
