import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchTelemetryHistory,
  fetchTelemetryStatus,
  getTelemetryWsUrl,
  sendTelemetryControl,
} from "../lib/api";
import { TelemetryWebSocketClient } from "../lib/websocket";
import type {
  TelemetryAlert,
  TelemetryControlAction,
  TelemetryEvent,
  TelemetryEventCategory,
  TelemetryEventLevel,
  TelemetryFrame,
  TelemetryStreamStatus,
  WsConnectionState,
} from "../types/api";

const MAX_FRONTEND_FRAMES = 120;
const MAX_EVENT_LOG = 80;

export interface ChartDataPoint {
  sequence: number;
  time: string;
  timestamp: string;
  plasma_temperature?: number;
  chamber_pressure?: number;
  magnetic_field?: number;
  plasma_density?: number;
  energy_input?: number;
  stability_indicator?: number;
}

export interface UseTelemetryResult {
  wsState: WsConnectionState;
  reconnectAttempt: number;
  isLoading: boolean;
  isStale: boolean;
  error: string | null;
  controlError: string | null;
  pendingAction: TelemetryControlAction | null;
  status: TelemetryStreamStatus | null;
  frames: TelemetryFrame[];
  chartData: ChartDataPoint[];
  latestFrame: TelemetryFrame | null;
  activeAlerts: TelemetryAlert[];
  lastUpdateAt: string | null;
  events: TelemetryEvent[];
  maxFrames: number;
  runControl: (action: TelemetryControlAction) => Promise<void>;
  refresh: () => Promise<void>;
}

function toChartPoint(frame: TelemetryFrame): ChartDataPoint {
  const point: ChartDataPoint = {
    sequence: frame.sequence,
    time: frame.timestamp.slice(11, 19),
    timestamp: frame.timestamp,
  };
  for (const sample of frame.samples) {
    point[sample.channel] = sample.value;
  }
  return point;
}

function makeEvent(
  category: TelemetryEventCategory,
  level: TelemetryEventLevel,
  title: string,
  detail: string,
  timestamp = new Date().toISOString()
): TelemetryEvent {
  return {
    id: `${category}-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp,
    category,
    level,
    title,
    detail,
  };
}

export function useTelemetry(): UseTelemetryResult {
  const [wsState, setWsState] = useState<WsConnectionState>("connecting");
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [controlError, setControlError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] =
    useState<TelemetryControlAction | null>(null);
  const [status, setStatus] = useState<TelemetryStreamStatus | null>(null);
  const [frames, setFrames] = useState<TelemetryFrame[]>([]);
  const [lastUpdateMs, setLastUpdateMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [events, setEvents] = useState<TelemetryEvent[]>([]);

  const prevAlertIdsRef = useRef<Map<string, TelemetryAlert>>(new Map());
  const prevWsStateRef = useRef<WsConnectionState>("connecting");
  const pendingActionRef = useRef<TelemetryControlAction | null>(null);

  const appendEvents = useCallback((incoming: TelemetryEvent[]) => {
    if (incoming.length === 0) return;
    setEvents((prev) => [...incoming, ...prev].slice(0, MAX_EVENT_LOG));
  }, []);

  const syncAlertTransitions = useCallback(
    (frame: TelemetryFrame) => {
      const nextMap = new Map<string, TelemetryAlert>();
      const newEvents: TelemetryEvent[] = [];

      for (const alert of frame.alerts) {
        nextMap.set(alert.id, alert);
        if (!prevAlertIdsRef.current.has(alert.id)) {
          newEvents.push(
            makeEvent(
              "alert",
              alert.severity === "critical" ? "critical" : "warning",
              `${alert.severity.toUpperCase()} · ${alert.channel}`,
              alert.message,
              frame.timestamp
            )
          );
        }
      }

      for (const [id, prevAlert] of prevAlertIdsRef.current.entries()) {
        if (!nextMap.has(id)) {
          newEvents.push(
            makeEvent(
              "alert",
              "ok",
              `CLEARED · ${prevAlert.channel}`,
              `Alert ${prevAlert.id} returned within illustrative bounds.`,
              frame.timestamp
            )
          );
        }
      }

      prevAlertIdsRef.current = nextMap;
      appendEvents(newEvents);
    },
    [appendEvents]
  );

  const loadSnapshot = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const [statusRes, historyRes] = await Promise.all([
          fetchTelemetryStatus(signal),
          fetchTelemetryHistory(MAX_FRONTEND_FRAMES, signal),
        ]);

        if (signal?.aborted) return;

        setStatus(statusRes);
        const bounded = historyRes.frames.slice(-MAX_FRONTEND_FRAMES);
        setFrames(bounded);

        const lastFrame = bounded[bounded.length - 1];
        if (lastFrame) {
          setLastUpdateMs(Date.now());
          const alertMap = new Map<string, TelemetryAlert>();
          for (const alert of lastFrame.alerts) {
            alertMap.set(alert.id, alert);
          }
          prevAlertIdsRef.current = alertMap;
        }
      } catch (err) {
        if (signal?.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to fetch backend telemetry snapshot.";
        setError(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  // Initial REST snapshot fetch
  useEffect(() => {
    const controller = new AbortController();
    void loadSnapshot(controller.signal);
    return () => controller.abort();
  }, [loadSnapshot]);

  // Live WebSocket stream subscription
  useEffect(() => {
    const client = new TelemetryWebSocketClient(getTelemetryWsUrl(), {
      onStateChange: (nextState, attempt) => {
        setWsState(nextState);
        setReconnectAttempt(attempt);

        const prevState = prevWsStateRef.current;
        if (prevState !== nextState) {
          prevWsStateRef.current = nextState;
          if (nextState === "connected") {
            appendEvents([
              makeEvent(
                "connection",
                "ok",
                "WebSocket connected",
                "Subscribed to /api/ws/telemetry."
              ),
            ]);
            setError(null);
          } else if (nextState === "reconnecting" && prevState === "connected") {
            appendEvents([
              makeEvent(
                "connection",
                "warning",
                "WebSocket interrupted",
                "Connection lost. Retrying with exponential backoff."
              ),
            ]);
          }
        }
      },
      onMessage: (message) => {
        if (message.type === "connection_status") {
          setStatus(message.status);
          return;
        }

        const frame = message.frame;
        setLastUpdateMs(Date.now());
        setFrames((prev) => {
          const last = prev[prev.length - 1];
          if (last && frame.sequence <= last.sequence) {
            return prev;
          }
          return [...prev, frame].slice(-MAX_FRONTEND_FRAMES);
        });
        setStatus((prev) =>
          prev
            ? {
                ...prev,
                status: "streaming",
                system_state: frame.system_state,
                sequence: frame.sequence,
                active_alert_count: frame.alerts.length,
                history_length: Math.min(
                  prev.history_length + 1,
                  prev.history_capacity
                ),
              }
            : prev
        );
        syncAlertTransitions(frame);
      },
      onError: (detail) => {
        setError(detail);
      },
    });

    client.connect();
    return () => client.dispose();
  }, [appendEvents, syncAlertTransitions]);

  // Periodic clock tick for honest stale-stream detection
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const runControl = useCallback(
    async (action: TelemetryControlAction) => {
      if (pendingActionRef.current !== null) return;
      pendingActionRef.current = action;
      setPendingAction(action);
      setControlError(null);

      try {
        const result = await sendTelemetryControl(action);
        setStatus(result.status);

        if (action === "reset") {
          setFrames([]);
          setLastUpdateMs(null);
          prevAlertIdsRef.current.clear();
          appendEvents([
            makeEvent(
              "lifecycle",
              "info",
              "Simulation reset",
              "History buffer cleared; sequence and seed reset on backend."
            ),
          ]);
        } else if (action === "start") {
          appendEvents([
            makeEvent(
              "lifecycle",
              result.changed ? "ok" : "info",
              result.changed ? "Simulation started" : "Simulation already running",
              result.status.message
            ),
          ]);
        } else if (action === "pause") {
          appendEvents([
            makeEvent(
              "lifecycle",
              result.changed ? "info" : "info",
              result.changed ? "Simulation paused" : "Simulation already paused",
              result.status.message
            ),
          ]);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : `Failed to execute telemetry ${action} request.`;
        setControlError(message);
        appendEvents([
          makeEvent("lifecycle", "critical", `Control error (${action})`, message),
        ]);
      } finally {
        pendingActionRef.current = null;
        setPendingAction(null);
      }
    },
    [appendEvents]
  );

  const latestFrame = frames[frames.length - 1] ?? null;

  const chartData = useMemo(() => frames.map(toChartPoint), [frames]);

  const activeAlerts = useMemo(
    () => latestFrame?.alerts ?? [],
    [latestFrame]
  );

  const isStale = useMemo(() => {
    if (wsState !== "connected") return frames.length > 0;
    if (status?.status !== "streaming") return false;
    if (lastUpdateMs === null) return false;
    const expectedMs = 1000 / (status.frequency_hz || 2);
    const staleThresholdMs = Math.max(4000, expectedMs * 4);
    return nowMs - lastUpdateMs > staleThresholdMs;
  }, [wsState, frames.length, status, lastUpdateMs, nowMs]);

  return {
    wsState,
    reconnectAttempt,
    isLoading,
    isStale,
    error,
    controlError,
    pendingAction,
    status,
    frames,
    chartData,
    latestFrame,
    activeAlerts,
    lastUpdateAt: latestFrame?.timestamp ?? null,
    events,
    maxFrames: MAX_FRONTEND_FRAMES,
    runControl,
    refresh: () => loadSnapshot(),
  };
}
