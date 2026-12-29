import { CHANNEL_META } from "../../lib/channels";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import type {
  ChannelStatus,
  StreamState,
  SystemState,
  TelemetryChannelId,
  WsConnectionState,
} from "../../types/api";

export type ChamberVisualMode =
  | "idle"
  | "paused"
  | "disconnected"
  | "stale"
  | "nominal"
  | "warning"
  | "critical";

export type CameraPresetId = "iso" | "top" | "side" | "core";

export interface ChamberChannelReading {
  value: number | undefined;
  norm: number; // 0..1 within illustrative bounds
  status: ChannelStatus | "unknown";
}

export interface ChamberVisualState {
  mode: ChamberVisualMode;
  systemState: SystemState;
  streamStatus: StreamState | "unknown";
  wsState: WsConnectionState;
  isConnected: boolean;
  isStale: boolean;
  hasTelemetry: boolean;
  sequence: number | null;
  activeAlertCount: number;
  criticalAlertCount: number;
  warningAlertCount: number;
  temperature: ChamberChannelReading;
  density: ChamberChannelReading;
  magneticField: ChamberChannelReading;
  stability: ChamberChannelReading;
  /** Target plasma colors for shader interpolation */
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  fieldLineColor: string;
  /** 0..1 overall animation energy scalar */
  energyScale: number;
  /** Whether plasma motion is actively advancing */
  isAnimating: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function normalize(value: number | undefined, channel: TelemetryChannelId): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  const meta = CHANNEL_META[channel];
  const span = meta.max - meta.min;
  if (span <= 0) return 0;
  return clamp01((value - meta.min) / span);
}

function readChannel(
  telemetry: UseTelemetryResult,
  channel: TelemetryChannelId
): ChamberChannelReading {
  const sample = telemetry.latestFrame?.samples.find((s) => s.channel === channel);
  const value = sample?.value;
  return {
    value,
    norm: normalize(value, channel),
    status: sample?.status ?? "unknown",
  };
}

export function deriveChamberVisualState(
  telemetry: UseTelemetryResult
): ChamberVisualState {
  const { wsState, isStale, status, latestFrame, activeAlerts } = telemetry;
  const isConnected = wsState === "connected";
  const hasTelemetry = latestFrame !== null;
  const streamStatus: StreamState | "unknown" = status?.status ?? "unknown";
  const systemState: SystemState = latestFrame?.system_state ?? status?.system_state ?? "idle";

  const warningAlertCount = activeAlerts.filter((a) => a.severity === "warning").length;
  const criticalAlertCount = activeAlerts.filter((a) => a.severity === "critical").length;

  let mode: ChamberVisualMode;
  if (!isConnected) {
    mode = "disconnected";
  } else if (isStale) {
    mode = "stale";
  } else if (streamStatus === "paused" || systemState === "paused") {
    mode = "paused";
  } else if (streamStatus === "idle" && !hasTelemetry) {
    mode = "idle";
  } else if (systemState === "critical" || criticalAlertCount > 0) {
    mode = "critical";
  } else if (systemState === "warning" || warningAlertCount > 0) {
    mode = "warning";
  } else if (hasTelemetry) {
    mode = "nominal";
  } else {
    mode = "idle";
  }

  const temperature = readChannel(telemetry, "plasma_temperature");
  const density = readChannel(telemetry, "plasma_density");
  const magneticField = readChannel(telemetry, "magnetic_field");
  const stability = readChannel(telemetry, "stability_indicator");

  let primaryColor = "#38bdf8";
  let secondaryColor = "#0284c7";
  let coreColor = "#e0f2fe";
  let fieldLineColor = "#38bdf8";
  let energyScale = 0.25;
  let isAnimating = false;

  switch (mode) {
    case "nominal":
      primaryColor = "#22d3ee";
      secondaryColor = "#0369a1";
      coreColor = "#cffafe";
      fieldLineColor = "#38bdf8";
      energyScale = 0.6 + 0.4 * temperature.norm;
      isAnimating = true;
      break;
    case "warning":
      primaryColor = "#f59e0b";
      secondaryColor = "#b45309";
      coreColor = "#fef3c7";
      fieldLineColor = "#fbbf24";
      energyScale = 0.8 + 0.25 * temperature.norm;
      isAnimating = true;
      break;
    case "critical":
      primaryColor = "#ef4444";
      secondaryColor = "#991b1b";
      coreColor = "#fee2e2";
      fieldLineColor = "#f87171";
      energyScale = 1.0 + 0.25 * temperature.norm;
      isAnimating = true;
      break;
    case "paused":
      primaryColor = "#38bdf8";
      secondaryColor = "#1e3a5f";
      coreColor = "#bae6fd";
      fieldLineColor = "#60a5fa";
      energyScale = 0.35;
      isAnimating = false;
      break;
    case "stale":
      primaryColor = "#d97706";
      secondaryColor = "#334155";
      coreColor = "#94a3b8";
      fieldLineColor = "#94a3b8";
      energyScale = 0.2;
      isAnimating = false;
      break;
    case "disconnected":
      primaryColor = "#475569";
      secondaryColor = "#1e293b";
      coreColor = "#64748b";
      fieldLineColor = "#475569";
      energyScale = 0.12;
      isAnimating = false;
      break;
    case "idle":
    default:
      primaryColor = "#0ea5e9";
      secondaryColor = "#0f172a";
      coreColor = "#7dd3fc";
      fieldLineColor = "#38bdf8";
      energyScale = 0.22;
      isAnimating = false;
      break;
  }

  return {
    mode,
    systemState,
    streamStatus,
    wsState,
    isConnected,
    isStale,
    hasTelemetry,
    sequence: latestFrame?.sequence ?? status?.sequence ?? null,
    activeAlertCount: activeAlerts.length,
    criticalAlertCount,
    warningAlertCount,
    temperature,
    density,
    magneticField,
    stability,
    primaryColor,
    secondaryColor,
    coreColor,
    fieldLineColor,
    energyScale,
    isAnimating,
  };
}

export const CHAMBER_GEOMETRY = {
  majorRadius: 2.6,
  plasmaTubeRadius: 0.52,
  fieldTubeRadius: 0.86,
  vesselTubeRadius: 1.06,
  coilMajorRadius: 2.6,
  coilTubeRadius: 1.24,
  tfCoilCount: 12,
  portCount: 4,
} as const;
