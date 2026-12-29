import { AlertCircle, Loader2 } from "lucide-react";
import { useMemo } from "react";
import { AlertFeed } from "../../components/AlertFeed";
import { ChannelCard } from "../../components/ChannelCard";
import { ControlBar } from "../../components/ControlBar";
import { EventLogPanel } from "../../components/EventLogPanel";
import { TelemetryChartPanel } from "../../components/TelemetryChartPanel";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import { CHANNEL_META } from "../../lib/channels";
import type { TelemetryChannelId, TelemetryChannelSample } from "../../types/api";

interface OverviewViewProps {
  telemetry: UseTelemetryResult;
}

const PRIMARY_CHANNELS: TelemetryChannelId[] = [
  "plasma_temperature",
  "magnetic_field",
  "stability_indicator",
];

const SECONDARY_CHANNELS: TelemetryChannelId[] = [
  "plasma_density",
  "chamber_pressure",
  "energy_input",
];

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
    <div className="mx-auto max-w-[1380px] space-y-10">
      <ControlBar
        title="Chamber Telemetry Overview"
        experimentId="PV-SYN-042"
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
          className="flex items-start gap-2.5 border-l-2 border-pv-error bg-pv-error/[0.05] px-4 py-3 text-xs text-pv-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-0.5">
            {telemetry.error && <p>{telemetry.error}</p>}
            {telemetry.controlError && <p>{telemetry.controlError}</p>}
          </div>
        </div>
      )}

      {telemetry.isLoading && telemetry.frames.length === 0 ? (
        <div className="flex items-center gap-2 py-16 font-mono text-xs text-pv-ink-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-pv-accent" />
          Loading backend telemetry snapshot…
        </div>
      ) : (
        <>
          {/* Primary & secondary measurement hierarchy separated by hairlines */}
          <section aria-label="Primary telemetry measurements" className="space-y-6">
            <div>
              <div className="mb-3 font-mono text-[9px] uppercase tracking-[0.18em] text-pv-ink-dim">
                Primary Measurements
              </div>
              <div className="grid gap-6 border-b border-pv-border pb-6 md:grid-cols-3 md:divide-x md:divide-pv-border">
                {PRIMARY_CHANNELS.map((channelId, idx) => {
                  const sample = sampleMap.get(channelId);
                  return (
                    <div key={channelId} className={idx > 0 ? "md:pl-6" : ""}>
                      <ChannelCard
                        meta={CHANNEL_META[channelId]}
                        value={sample?.value}
                        status={sample?.status}
                        isStale={telemetry.isStale}
                        variant="primary"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-3 font-mono text-[9px] uppercase tracking-[0.18em] text-pv-ink-dim">
                Secondary Measurements
              </div>
              <div className="grid gap-6 md:grid-cols-3 md:divide-x md:divide-pv-border">
                {SECONDARY_CHANNELS.map((channelId, idx) => {
                  const sample = sampleMap.get(channelId);
                  return (
                    <div key={channelId} className={idx > 0 ? "md:pl-6" : ""}>
                      <ChannelCard
                        meta={CHANNEL_META[channelId]}
                        value={sample?.value}
                        status={sample?.status}
                        isStale={telemetry.isStale}
                        variant="secondary"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Editorial time-series figures */}
          <section aria-label="Time-series plots" className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
            <TelemetryChartPanel
              title="Core Temperature"
              subtitle="plasma_temperature (MK) · illustrative warning and critical limits"
              data={telemetry.chartData}
              series={[{ channel: "plasma_temperature", showThresholds: true }]}
              yDomain={[40, 180]}
              height={235}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Connected. Press Start to begin synthetic telemetry streaming."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
            <TelemetryChartPanel
              title="Stability Indicator"
              subtitle="Derived illustrative stability index (0–100%)"
              data={telemetry.chartData}
              series={[{ channel: "stability_indicator", showThresholds: true }]}
              yDomain={[0, 100]}
              height={235}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Awaiting stability indicator frames."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
            <TelemetryChartPanel
              title="Energy Input"
              subtitle="energy_input (MW) · illustrative operating thresholds"
              data={telemetry.chartData}
              series={[{ channel: "energy_input", showThresholds: true }]}
              yDomain={[5, 65]}
              height={220}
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
              height={220}
              emptyMessage={
                telemetry.wsState === "connected"
                  ? "Awaiting chamber pressure and density frames."
                  : "WebSocket disconnected. No fabricated data shown."
              }
            />
          </section>

          {/* Alerts & recent activity */}
          <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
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
