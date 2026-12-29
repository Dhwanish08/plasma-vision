import {
  AlertTriangle,
  Camera,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { StatusBadge, type BadgeTone } from "../../components/StatusBadge";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import { CHANNEL_META, formatChannelValue } from "../../lib/channels";
import type { TelemetryChannelId } from "../../types/api";
import type {
  CameraPresetId,
  ChamberChannelReading,
  ChamberVisualState,
} from "./chamberTelemetry";

interface ChamberOverlayProps {
  telemetry: UseTelemetryResult;
  visualState: ChamberVisualState;
  activePreset: CameraPresetId;
  onSelectPreset: (preset: CameraPresetId) => void;
}

const CAMERA_OPTIONS: { id: CameraPresetId; label: string }[] = [
  { id: "iso", label: "ISO" },
  { id: "top", label: "TOP" },
  { id: "side", label: "SIDE" },
  { id: "core", label: "CORE" },
];

function getModeBadge(state: ChamberVisualState): { label: string; tone: BadgeTone; pulse: boolean } {
  switch (state.mode) {
    case "critical":
      return { label: "CRITICAL", tone: "critical", pulse: true };
    case "warning":
      return { label: "WARNING", tone: "warn", pulse: true };
    case "nominal":
      return { label: "NOMINAL", tone: "cyan", pulse: true };
    case "paused":
      return { label: "PAUSED", tone: "warn", pulse: false };
    case "stale":
      return { label: "STALE", tone: "warn", pulse: false };
    case "disconnected":
      return { label: "OFFLINE", tone: "critical", pulse: false };
    case "idle":
    default:
      return { label: "IDLE", tone: "neutral", pulse: false };
  }
}

function getValueColorClass(reading: ChamberChannelReading, isConnected: boolean): string {
  if (!isConnected || reading.value === undefined) return "text-pv-ink-dim";
  if (reading.status === "critical") return "text-pv-error";
  if (reading.status === "warning") return "text-pv-warn";
  return "text-pv-ink";
}

function getBarColorClass(reading: ChamberChannelReading, isConnected: boolean): string {
  if (!isConnected || reading.value === undefined) return "bg-pv-border-strong";
  if (reading.status === "critical") return "bg-pv-error";
  if (reading.status === "warning") return "bg-pv-warn";
  return "bg-pv-accent";
}

interface MetricItemProps {
  channel: TelemetryChannelId;
  reading: ChamberChannelReading;
  isConnected: boolean;
}

function TelemetryReadout({ channel, reading, isConnected }: MetricItemProps) {
  const meta = CHANNEL_META[channel];
  const pct = Math.round(reading.norm * 100);

  return (
    <div className="min-w-[116px] flex-1 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-pv-ink-dim">
          {meta.shortLabel}
        </span>
        <span className="font-mono text-[9px] text-pv-ink-dim">{meta.unit}</span>
      </div>
      <div
        className={`mt-0.5 font-mono text-sm font-semibold leading-none tabular-nums ${getValueColorClass(reading, isConnected)}`}
      >
        {formatChannelValue(reading.value, meta.decimals)}
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-pv-border">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-300 ${getBarColorClass(reading, isConnected)}`}
          style={{ width: `${reading.value !== undefined ? Math.max(4, pct) : 0}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Compact scientific instrument overlay floating above the 3D chamber viewport.
 * Separated cleanly from the Three.js scene and consumes only the shared telemetry state.
 */
export function ChamberOverlay({
  telemetry,
  visualState,
  activePreset,
  onSelectPreset,
}: ChamberOverlayProps) {
  const modeBadge = getModeBadge(visualState);
  const { wsState, pendingAction, status, runControl, reconnectAttempt } = telemetry;
  const isBusy = pendingAction !== null;
  const isStreaming = status?.status === "streaming";

  const showHonestyBanner =
    wsState !== "connected" || visualState.isStale;

  const bannerMessage =
    wsState === "disconnected"
      ? "Backend telemetry stream is disconnected. Displaying dormant chamber state with no synthetic fallback."
      : wsState === "reconnecting"
        ? `Stream interrupted (retry #${reconnectAttempt}). Chamber readings may be outdated until reconnected.`
        : wsState === "connecting"
          ? "Connecting to /api/ws/telemetry..."
          : "Telemetry stream appears stale — no recent frames received from backend simulator.";

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
      {/* Top row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Chamber status cluster */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-pv-border/90 bg-pv-surface/85 px-3 py-2 backdrop-blur-sm">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
                CHM-02 · Simulated Torus
              </div>
              <div className="mt-1 flex items-center gap-2">
                <StatusBadge
                  label={modeBadge.label}
                  tone={modeBadge.tone}
                  pulse={modeBadge.pulse}
                />
                <span className="flex items-center gap-1 font-mono text-[10px] text-pv-ink-muted">
                  {wsState === "connected" ? (
                    <Wifi className="h-3 w-3 text-pv-accent" />
                  ) : (
                    <WifiOff className="h-3 w-3 text-pv-warn" />
                  )}
                  <span className="uppercase">{wsState}</span>
                </span>
                {visualState.sequence !== null && (
                  <span className="font-mono text-[10px] text-pv-ink-dim tabular-nums">
                    #{visualState.sequence}
                  </span>
                )}
              </div>
            </div>
          </div>

          {showHonestyBanner && (
            <div className="flex max-w-md items-start gap-2 rounded border border-pv-warn/40 bg-pv-canvas/90 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-pv-warn backdrop-blur-sm">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{bannerMessage}</span>
            </div>
          )}

          {visualState.activeAlertCount > 0 && visualState.isConnected && !visualState.isStale && (
            <div
              className={`flex items-center gap-2 rounded border px-2.5 py-1 font-mono text-[10px] backdrop-blur-sm ${
                visualState.criticalAlertCount > 0
                  ? "border-pv-error/45 bg-pv-error/10 text-pv-error"
                  : "border-pv-warn/40 bg-pv-warn/10 text-pv-warn"
              }`}
            >
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>
                {visualState.activeAlertCount} active threshold alert
                {visualState.activeAlertCount === 1 ? "" : "s"}
              </span>
            </div>
          )}
        </div>

        {/* Controls cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Camera presets */}
          <div className="flex items-center gap-1 rounded-md border border-pv-border/90 bg-pv-surface/85 p-1 backdrop-blur-sm">
            <span className="flex items-center px-1.5 text-pv-ink-dim" aria-hidden="true">
              <Camera className="h-3.5 w-3.5" />
            </span>
            {CAMERA_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectPreset(opt.id)}
                className={`rounded px-2 py-1 font-mono text-[10px] font-medium tracking-wider transition-colors ${
                  activePreset === opt.id
                    ? "bg-pv-accent-soft text-pv-accent"
                    : "text-pv-ink-muted hover:bg-pv-surface-elevated hover:text-pv-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Simulation controls */}
          <div className="flex items-center gap-1 rounded-md border border-pv-border/90 bg-pv-surface/85 p-1 backdrop-blur-sm">
            <button
              type="button"
              disabled={isBusy || isStreaming || wsState !== "connected"}
              onClick={() => void runControl("start")}
              aria-label="Start simulation"
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-medium text-pv-ok transition-colors hover:bg-pv-ok/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pendingAction === "start" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">Start</span>
            </button>
            <button
              type="button"
              disabled={isBusy || !isStreaming || wsState !== "connected"}
              onClick={() => void runControl("pause")}
              aria-label="Pause simulation"
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-medium text-pv-warn transition-colors hover:bg-pv-warn/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pendingAction === "pause" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">Pause</span>
            </button>
            <button
              type="button"
              disabled={isBusy || wsState !== "connected"}
              onClick={() => void runControl("reset")}
              aria-label="Reset simulation"
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-medium text-pv-ink-muted transition-colors hover:bg-pv-error/15 hover:text-pv-error disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pendingAction === "reset" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RotateCcw className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
        {/* Compact 4-channel telemetry strip */}
        <div className="pointer-events-auto flex flex-wrap divide-x divide-pv-border/80 overflow-hidden rounded-md border border-pv-border/90 bg-pv-surface/85 backdrop-blur-sm">
          <TelemetryReadout
            channel="plasma_temperature"
            reading={visualState.temperature}
            isConnected={visualState.isConnected}
          />
          <TelemetryReadout
            channel="plasma_density"
            reading={visualState.density}
            isConnected={visualState.isConnected}
          />
          <TelemetryReadout
            channel="magnetic_field"
            reading={visualState.magneticField}
            isConnected={visualState.isConnected}
          />
          <TelemetryReadout
            channel="stability_indicator"
            reading={visualState.stability}
            isConnected={visualState.isConnected}
          />
        </div>

        {/* Scientific honesty disclaimer & interaction hint */}
        <div className="pointer-events-auto flex flex-col items-start gap-1 lg:items-end">
          <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-pv-ink-dim">
            Drag to orbit · Scroll to zoom
          </div>
          <div className="rounded border border-pv-border/80 bg-pv-canvas/85 px-2.5 py-1 font-mono text-[9px] text-pv-ink-dim backdrop-blur-sm">
            Simulated chamber · Not a physically validated model · No hardware link
          </div>
        </div>
      </div>
    </div>
  );
}
