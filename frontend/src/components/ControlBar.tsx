import {
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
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
  /** Optional editorial header context for the Overview page */
  title?: string;
  experimentId?: string;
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
  title,
  experimentId = "PV-SYN-042",
}: ControlBarProps) {
  const isBusy = pendingAction !== null;
  const isStreaming = status?.status === "streaming";
  const isPausedOrIdle = !status || status.status !== "streaming";

  const wsLabel =
    wsState === "reconnecting" && reconnectAttempt > 0
      ? `retrying #${reconnectAttempt}`
      : wsState;

  return (
    <section className="border-b border-pv-border pb-5">
      {title && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Experiment {experimentId} · Synthetic Reference Run
            </div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-pv-ink">
              {title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy || isStreaming}
              onClick={() => onControl("start")}
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-accent bg-pv-accent px-3 py-1.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-pv-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-border-strong bg-pv-surface px-3 py-1.5 font-mono text-[11px] font-medium text-pv-ink transition-colors hover:bg-pv-surface-elevated disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-border bg-pv-surface px-3 py-1.5 font-mono text-[11px] font-medium text-pv-ink-muted transition-colors hover:border-pv-error/40 hover:text-pv-error disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center rounded-sm border border-pv-border bg-pv-surface p-1.5 text-pv-ink-muted transition-colors hover:border-pv-border-strong hover:text-pv-ink"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <dl className="flex flex-wrap items-center gap-x-7 gap-y-3 font-mono text-[11px]">
          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Simulation Status
            </dt>
            <dd className="mt-1 flex items-center gap-1.5">
              <StatusBadge
                label={status ? `${status.status} · ${status.system_state}` : "unknown"}
                tone={getSimTone(status)}
                pulse={Boolean(isStreaming && !isStale)}
              />
              {isStale && <StatusBadge label="stale" tone="warn" />}
            </dd>
          </div>

          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Stream Link
            </dt>
            <dd className="mt-1">
              <StatusBadge label={wsLabel} tone={getWsTone(wsState)} />
            </dd>
          </div>

          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Data Source
            </dt>
            <dd className="mt-1 text-pv-ink-muted">
              Synthetic Simulator (Non-physical)
            </dd>
          </div>

          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Sampling Rate
            </dt>
            <dd className="mt-1 tabular-nums text-pv-ink">
              {status ? `${status.frequency_hz.toFixed(1)} Hz` : "—"}
            </dd>
          </div>

          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Frame Seq
            </dt>
            <dd className="mt-1 tabular-nums text-pv-ink">
              {status ? `#${status.sequence}` : "—"}
            </dd>
          </div>

          <div>
            <dt className="text-[9px] uppercase tracking-[0.16em] text-pv-ink-dim">
              Last Sample
            </dt>
            <dd className="mt-1 tabular-nums text-pv-ink-muted">
              {formatUtcTime(lastUpdateAt)}
            </dd>
          </div>
        </dl>

        {!title && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy || isStreaming}
              onClick={() => onControl("start")}
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-accent bg-pv-accent px-3 py-1.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-pv-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-border-strong bg-pv-surface px-3 py-1.5 font-mono text-[11px] font-medium text-pv-ink transition-colors hover:bg-pv-surface-elevated disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center gap-1.5 rounded-sm border border-pv-border bg-pv-surface px-3 py-1.5 font-mono text-[11px] font-medium text-pv-ink-muted transition-colors hover:border-pv-error/40 hover:text-pv-error disabled:cursor-not-allowed disabled:opacity-40"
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
              className="inline-flex items-center rounded-sm border border-pv-border bg-pv-surface p-1.5 text-pv-ink-muted transition-colors hover:border-pv-border-strong hover:text-pv-ink"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
