import { useEffect, useState } from "react";
import { fetchHealth } from "../lib/api";
import type { HealthResponse } from "../types/api";

export type BackendConnectionState = "checking" | "connected" | "unreachable";

interface UseBackendHealthResult {
  state: BackendConnectionState;
  health: HealthResponse | null;
}

const POLL_INTERVAL_MS = 15_000;

export function useBackendHealth(): UseBackendHealthResult {
  const [state, setState] = useState<BackendConnectionState>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeController: AbortController | null = null;

    const check = async () => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      try {
        const result = await fetchHealth(controller.signal);
        if (!cancelled) {
          setHealth(result);
          setState("connected");
        }
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setHealth(null);
          setState("unreachable");
        }
      }
    };

    void check();
    const intervalId = window.setInterval(() => {
      void check();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      activeController?.abort();
      window.clearInterval(intervalId);
    };
  }, []);

  return { state, health };
}
