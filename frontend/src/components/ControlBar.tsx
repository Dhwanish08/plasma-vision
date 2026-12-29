import {
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { formatUtcTime } from "../lib/channels";
import type {
  TelemetryControlAction,
  TelemetryStreamStatus,
  WsConnectionState,
} from "../types/api";
import { StatusBadge, type BadgeTone } from "./StatusBadge";

interface ControlBarProps {
  wsState: WsConnectionState;
  reconnectAttempt: number;
  isStale: boolean;
  status: TelemetryStreamStatus | null;
  lastUpdateAt: string | null;
  pendingAction: TelemetryControlAction | null;
  onControl: (action: TelemetryControlAction) => void;
  onRefresh: () => void;
}

function getSimTone(status: TelemetryStreamStatus | null): BadgeTone {
  if (!status) return "neutral";
  if (status.system_state === "critical") return "critical";
  if (status.system_state === "warning") return "warn";
  if (status.status === "streaming") return "ok";
  if (status.status === "paused") return "warn";
  return "neutral";
}

function getWsTone(wsState: WsConnectionState): BadgeTone {
  switch (wsState) {
    case "connected":
      return "cyan";
    case "connecting":
    case "reconnecting":
      return "warn";
    case "disconnected":
      return "critical";
  }
}

export function ControlBar({
  wsState,
  reconnectAttempt,
  isStale,
  status,
  lastUpdateAt,
  pendingAction,
  onControl,
  onRefresh,
}: ControlBarProps) {
  const isBusy = pendingAction !== null;
  const isStreaming = status?.status === "streaming";
  const isPausedOrIdle = !status || status.status !== "streaming";

  const wsLabel =
    wsState === "reconnecting" && reconnectAttempt > 0
      ? `reconnecting #${reconnectAttempt}`
      : wsState;

  return (
    <section className="rounded-md border border-pv-border bg-pv-surface/95 p-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        {/* Status Indicators (strictly separating Simulation vs Connection state) */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
              Simulation State
            </div>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge
                label={status ? `${status.status} · ${status.system_state}` : "unknown"}
                tone={getSimTone(status)}
                pulse={Boolean(isStreaming && !isStale)}
              />
              {isStale && <StatusBadge label="stale" tone="warn" />}
            </div>
          </div>

          <div className="hidden h-8 w-px bg-pv-border sm:block" />

          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
              WS Connection
            </div>
            <div className="mt-1 flex items-center gap-2">
              {wsState === "connected" ? (
                <Wifi className="h-3.5 w-3.5 text-pv-accent" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-pv-warn" />
              )}
              <StatusBadge label={wsLabel} tone={getWsTone(wsState)} />
            </div>
          </div>

          <div className="hidden h-8 w-px bg-pv-border sm:block" />

          <div className="flex items-center gap-5 font-mono text-[11px]">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
                Sequence
              </div>
              <div className="mt-1 tabular-nums text-pv-ink">
                {status ? `#${status.sequence}` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
                Last Update
              </div>
              <div className="mt-1 tabular-nums text-pv-ink">
                {formatUtcTime(lastUpdateAt)}
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-[10px] uppercase tracking-[0.14em] text-pv-ink-dim">
                Rate
              </div>
              <div className="mt-1 tabular-nums text-pv-ink-muted">
                {status ? `${status.frequency_hz.toFixed(1)} Hz` : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Lifecycle Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || isStreaming}
            onClick={() => onControl("start")}
            className="inline-flex items-center gap-1.5 rounded border border-pv-ok/40 bg-pv-ok/10 px-3 py-1.5 font-mono text-xs font-medium text-pv-ok transition-colors hover:bg-pv-ok/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pendingAction === "start" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Start
          </button>

          <button
            type="button"
            disabled={isBusy || isPausedOrIdle}
            onClick={() => onControl("pause")}
            className="inline-flex items-center gap-1.5 rounded border border-pv-warn/40 bg-pv-warn/10 px-3 py-1.5 font-mono text-xs font-medium text-pv-warn transition-colors hover:bg-pv-warn/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pendingAction === "pause" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
            Pause
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onControl("reset")}
            className="inline-flex items-center gap-1.5 rounded border border-pv-border-strong bg-pv-surface-elevated px-3 py-1.5 font-mono text-xs font-medium text-pv-ink-muted transition-colors hover:border-pv-error/45 hover:text-pv-error disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pendingAction === "reset" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            Reset
          </button>

          <button
            type="button"
            aria-label="Refresh telemetry snapshot"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded border border-pv-border bg-pv-canvas px-2.5 py-1.5 font-mono text-xs text-pv-ink-muted transition-colors hover:border-pv-accent/40 hover:text-pv-ink"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-pv-border pt-2.5 font-mono text-[10px] text-pv-ink-dim">
        <span>
          Source: Illustrative synthetic simulator (non-physical model, no hardware link).
        </span>
        {status && (
          <span className="tabular-nums">
            Buffer {status.history_length}/{status.history_capacity} · Seed {status.seed} · Clients{" "}
            {status.active_connections}
          </span>
        )}
      </div>
    </section>
  );
}
