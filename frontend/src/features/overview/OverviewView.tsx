import { AlertCircle, Loader2 } from "lucide-react";
import { useMemo } from "react";
import { AlertFeed } from "../../components/AlertFeed";
import { ChannelCard } from "../../components/ChannelCard";
import { ControlBar } from "../../components/ControlBar";
import { EventLogPanel } from "../../components/EventLogPanel";
import { TelemetryChartPanel } from "../../components/TelemetryChartPanel";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import { CHANNEL_META, CHANNEL_ORDER } from "../../lib/channels";
import type { TelemetryChannelId, TelemetryChannelSample } from "../../types/api";

interface OverviewViewProps {
  telemetry: UseTelemetryResult;
}

export function OverviewView({ telemetry }: OverviewViewProps) {
  const sampleMap = useMemo(() => {
    const map = new Map<TelemetryChannelId, TelemetryChannelSample>();
    if (telemetry.latestFrame) {
      for (const sample of telemetry.latestFrame.samples) {
        map.set(sample.channel, sample);
      }
    }
    return map;
  }, [telemetry.latestFrame]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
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

      {(telemetry.error || telemetry.controlError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-pv-error/40 bg-pv-error/10 px-4 py-3 text-xs text-pv-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-0.5">
            {telemetry.error && <p>{telemetry.error}</p>}
            {telemetry.controlError && <p>{telemetry.controlError}</p>}
          </div>
        </div>
      )}

      {telemetry.isLoading && telemetry.frames.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-md border border-pv-border bg-pv-surface/90 py-14 font-mono text-xs text-pv-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-pv-accent" />
          Loading backend telemetry snapshot…
        </div>
      ) : (
        <>
          {/* All six actual telemetry channels */}
          <section aria-label="Telemetry channels">
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {CHANNEL_ORDER.map((channelId) => {
                const sample = sampleMap.get(channelId);
                return (
                  <ChannelCard
                    key={channelId}
                    meta={CHANNEL_META[channelId]}
                    value={sample?.value}
                    status={sample?.status}
                    isStale={telemetry.isStale}
                  />
                );
              })}
            </div>
          </section>

          {/* Live Recharts Telemetry Panels */}
          <div className="grid gap-4 xl:grid-cols-2">
            <TelemetryChartPanel
              title="Core Temperature"
              subtitle="plasma_temperature (MK) with illustrative warning/critical thresholds"
              data={telemetry.chartData}
              series={[{ channel: "plasma_temperature", showThresholds: true }]}
              yDomain={[40, 180]}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Connected. Press Start to begin synthetic telemetry streaming."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
            <TelemetryChartPanel
              title="Energy Input"
              subtitle="energy_input (MW) with illustrative warning/critical thresholds"
              data={telemetry.chartData}
              series={[{ channel: "energy_input", showThresholds: true }]}
              yDomain={[5, 65]}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Connected. Press Start to begin synthetic telemetry streaming."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
            <TelemetryChartPanel
              title="Chamber Pressure & Plasma Density"
              subtitle="chamber_pressure (Pa) and plasma_density (10^19/m³)"
              data={telemetry.chartData}
              series={[
                { channel: "chamber_pressure" },
                { channel: "plasma_density" },
              ]}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Awaiting chamber pressure and density frames."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
            <TelemetryChartPanel
              title="Stability Indicator"
              subtitle="Derived illustrative stability percentage (0–100%)"
              data={telemetry.chartData}
              series={[{ channel: "stability_indicator", showThresholds: true }]}
              yDomain={[0, 100]}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Awaiting stability indicator frames."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
          </div>

          {/* Alerts & Recent Activity */}
          <div className="grid gap-4 xl:grid-cols-2">
            <AlertFeed
              alerts={telemetry.activeAlerts}
              hasFrame={telemetry.latestFrame !== null}
            />
            <EventLogPanel events={telemetry.events} limit={8} />
          </div>
        </>
      )}
    </div>
  );
}
