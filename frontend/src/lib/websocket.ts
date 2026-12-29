import type { TelemetryWsMessage, WsConnectionState } from "../types/api";

const BASE_RETRY_MS = 1000;
const MAX_RETRY_MS = 15_000;
const BACKOFF_FACTOR = 1.8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseTelemetryWsMessage(raw: string): TelemetryWsMessage | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || typeof parsed.type !== "string") return null;

    if (parsed.type === "connection_status" && isRecord(parsed.status)) {
      return parsed as unknown as TelemetryWsMessage;
    }
    if (parsed.type === "frame" && isRecord(parsed.frame)) {
      return parsed as unknown as TelemetryWsMessage;
    }
    return null;
  } catch {
    return null;
  }
}

export interface TelemetryWebSocketCallbacks {
  onStateChange: (state: WsConnectionState, attempt: number) => void;
  onMessage: (message: TelemetryWsMessage) => void;
  onError: (detail: string) => void;
}

/**
 * Resilient WebSocket client for WS /api/ws/telemetry with bounded
 * exponential backoff reconnection and clean disposal.
 */
export class TelemetryWebSocketClient {
  private readonly url: string;
  private readonly callbacks: TelemetryWebSocketCallbacks;
  private socket: WebSocket | null = null;
  private retryTimer: number | null = null;
  private attempt = 0;
  private disposed = false;

  constructor(url: string, callbacks: TelemetryWebSocketCallbacks) {
    this.url = url;
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.disposed) return;
    this.clearRetryTimer();

    const isRetry = this.attempt > 0;
    this.callbacks.onStateChange(
      isRetry ? "reconnecting" : "connecting",
      this.attempt
    );

    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.callbacks.onError("Failed to construct WebSocket connection.");
      this.scheduleReconnect();
      return;
    }

    this.socket = ws;

    ws.onopen = () => {
      if (this.disposed || this.socket !== ws) return;
      this.attempt = 0;
      this.callbacks.onStateChange("connected", 0);
    };

    ws.onmessage = (event: MessageEvent) => {
      if (this.disposed || this.socket !== ws) return;
      if (typeof event.data !== "string") return;
      const message = parseTelemetryWsMessage(event.data);
      if (message) {
        this.callbacks.onMessage(message);
      }
    };

    ws.onerror = () => {
      if (this.disposed || this.socket !== ws) return;
      this.callbacks.onError("Telemetry WebSocket error.");
    };

    ws.onclose = () => {
      if (this.disposed || this.socket !== ws) return;
      this.socket = null;
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;
    this.attempt += 1;
    const rawDelay = BASE_RETRY_MS * BACKOFF_FACTOR ** (this.attempt - 1);
    const delay = Math.min(Math.round(rawDelay), MAX_RETRY_MS);
    this.callbacks.onStateChange("reconnecting", this.attempt);
    this.retryTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearRetryTimer();
    const ws = this.socket;
    this.socket = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }
    }
    this.callbacks.onStateChange("disconnected", this.attempt);
  }
}
