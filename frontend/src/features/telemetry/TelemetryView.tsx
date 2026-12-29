import { ControlBar } from "../../components/ControlBar";
import { TelemetryChartPanel } from "../../components/TelemetryChartPanel";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import { CHANNEL_META, CHANNEL_ORDER } from "../../lib/channels";

interface TelemetryViewProps {
  telemetry: UseTelemetryResult;
}

export function TelemetryView({ telemetry }: TelemetryViewProps) {
  return (
    <div className="mx-auto max-w-[1380px] space-y-10">
      <ControlBar
        wsState={telemetry.wsState}
        reconnectAttempt={telemetry.reconnectAttempt}
        isStale={telemetry.isStale}
        status={telemetry.status}
        lastUpdateAt={telemetry.lastUpdateAt}
        pendingAction={telemetry.pendingAction}
        onControl={(action) => void telemetry.runControl(action)}
        onRefresh={() => void telemetry.refresh()}
      />

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
        {CHANNEL_ORDER.map((channelId) => {
          const meta = CHANNEL_META[channelId];
          return (
            <TelemetryChartPanel
              key={channelId}
              title={`${meta.code} · ${meta.label}`}
              subtitle={`Channel: ${meta.id} · Range ${meta.min}–${meta.max} ${meta.unit}`}
              data={telemetry.chartData}
              series={[{ channel: channelId, showThresholds: true }]}
              yDomain={[meta.min, meta.max]}
              height={220}
            />
          );
        })}
      </div>

      {/* Latest Raw Frame Inspector */}
      <section className="border-t border-pv-border pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
          <div>
            <h3 className="text-[13px] font-semibold tracking-tight text-pv-ink">
              Latest Telemetry Frame (JSON)
            </h3>
            <p className="mt-0.5 text-[11px] text-pv-ink-dim">
              Exact payload received from WS /api/ws/telemetry or REST history
            </p>
          </div>
          <span className="font-mono text-[10px] text-pv-ink-dim tabular-nums">
            Buffer window: {telemetry.frames.length}/{telemetry.maxFrames} frames
          </span>
        </div>

        <pre className="max-h-72 overflow-auto rounded-sm border border-pv-border bg-pv-surface p-4 font-mono text-[11px] leading-relaxed text-pv-ink-muted">
          {telemetry.latestFrame
            ? JSON.stringify(telemetry.latestFrame, null, 2)
            : "No telemetry frame received yet."}
        </pre>
      </section>
    </div>
  );
}
