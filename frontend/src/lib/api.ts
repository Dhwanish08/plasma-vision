import type {
  HealthResponse,
  TelemetryControlAction,
  TelemetryControlResponse,
  TelemetryHistoryResponse,
  TelemetryStreamStatus,
} from "../types/api";

function stripTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL =
  RAW_API_BASE_URL && RAW_API_BASE_URL.trim().length > 0
    ? stripTrailingSlash(RAW_API_BASE_URL)
    : "/api";

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getTelemetryWsUrl(): string {
  const explicit = import.meta.env.VITE_WS_URL?.trim();
  if (explicit) return stripTrailingSlash(explicit);

  if (API_BASE_URL.startsWith("https://")) {
    return `${API_BASE_URL.replace(/^https:\/\//, "wss://")}/ws/telemetry`;
  }
  if (API_BASE_URL.startsWith("http://")) {
    return `${API_BASE_URL.replace(/^http:\/\//, "ws://")}/ws/telemetry`;
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const normalizedPath = API_BASE_URL.startsWith("/")
    ? API_BASE_URL
    : `/${API_BASE_URL}`;
  return `${protocol}//${window.location.host}${normalizedPath}/ws/telemetry`;
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} failed (${response.status})`);
  }

  return (await response.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health", {
    method: "GET",
    ...(signal ? { signal } : {}),
  });
}

export function fetchTelemetryStatus(
  signal?: AbortSignal
): Promise<TelemetryStreamStatus> {
  return requestJson<TelemetryStreamStatus>("/telemetry/status", {
    method: "GET",
    ...(signal ? { signal } : {}),
  });
}

export function fetchTelemetryHistory(
  limit?: number,
  signal?: AbortSignal
): Promise<TelemetryHistoryResponse> {
  const query = limit !== undefined ? `?limit=${encodeURIComponent(limit)}` : "";
  return requestJson<TelemetryHistoryResponse>(`/telemetry/history${query}`, {
    method: "GET",
    ...(signal ? { signal } : {}),
  });
}

export function sendTelemetryControl(
  action: TelemetryControlAction,
  signal?: AbortSignal
): Promise<TelemetryControlResponse> {
  return requestJson<TelemetryControlResponse>(`/telemetry/${action}`, {
    method: "POST",
    ...(signal ? { signal } : {}),
  });
}
