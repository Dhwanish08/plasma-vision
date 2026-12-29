export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export type TelemetryChannelId =
  | "plasma_temperature"
  | "chamber_pressure"
  | "magnetic_field"
  | "plasma_density"
  | "energy_input"
  | "stability_indicator";

export type ChannelStatus = "nominal" | "warning" | "critical";
export type SystemState = "idle" | "nominal" | "warning" | "critical" | "paused";
export type AlertSeverity = "warning" | "critical";
export type StreamState = "idle" | "streaming" | "paused";

export interface TelemetryChannelSample {
  channel: TelemetryChannelId;
  value: number;
  unit: string;
  status: ChannelStatus;
}

export interface TelemetryAlert {
  id: string;
  channel: TelemetryChannelId;
  severity: AlertSeverity;
  message: string;
  value: number;
  threshold: number;
  active: boolean;
}

export interface TelemetryFrame {
  sequence: number;
  timestamp: string;
  source: "simulator" | "playback";
  system_state: SystemState;
  samples: TelemetryChannelSample[];
  alerts: TelemetryAlert[];
}

export interface TelemetryStreamStatus {
  status: StreamState;
  system_state: SystemState;
  active_connections: number;
  sequence: number;
  frequency_hz: number;
  history_length: number;
  history_capacity: number;
  simulation_time_s: number;
  seed: number;
  active_alert_count: number;
  message: string;
}

export interface TelemetryHistoryResponse {
  count: number;
  capacity: number;
  frames: TelemetryFrame[];
}

export type TelemetryControlAction = "start" | "pause" | "reset";

export interface TelemetryControlResponse {
  action: TelemetryControlAction;
  changed: boolean;
  status: TelemetryStreamStatus;
}

export interface TelemetryWsConnectionStatusMessage {
  type: "connection_status";
  status: TelemetryStreamStatus;
  frame: null;
}

export interface TelemetryWsFrameMessage {
  type: "frame";
  status: null;
  frame: TelemetryFrame;
}

export type TelemetryWsMessage =
  | TelemetryWsConnectionStatusMessage
  | TelemetryWsFrameMessage;

export type WsConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export type TelemetryEventCategory = "alert" | "lifecycle" | "connection";
export type TelemetryEventLevel = "info" | "warning" | "critical" | "ok";

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  category: TelemetryEventCategory;
  level: TelemetryEventLevel;
  title: string;
  detail: string;
}
