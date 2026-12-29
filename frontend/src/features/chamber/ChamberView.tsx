import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { UseTelemetryResult } from "../../hooks/useTelemetry";
import { ChamberOverlay } from "./ChamberOverlay";
import {
  deriveChamberVisualState,
  type CameraPresetId,
} from "./chamberTelemetry";
import { ChamberScene, type CameraRequest } from "./scene/ChamberScene";

interface ChamberViewProps {
  telemetry: UseTelemetryResult;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ChamberErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected rendering error in 3D viewport.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-pv-canvas px-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-pv-error">
            3D Viewport Unavailable
          </p>
          <p className="mt-2 max-w-md text-xs text-pv-ink-muted">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-4 rounded border border-pv-accent/40 bg-pv-accent-soft px-3 py-1.5 font-mono text-xs text-pv-accent hover:bg-pv-accent/20"
          >
            Retry Viewport
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ChamberView({ telemetry }: ChamberViewProps) {
  const visualState = useMemo(
    () => deriveChamberVisualState(telemetry),
    [telemetry]
  );

  // Keep a mutable ref updated for zero-re-render reads inside R3F useFrame loops
  const stateRef = useRef(visualState);
  useEffect(() => {
    stateRef.current = visualState;
  }, [visualState]);

  const [cameraRequest, setCameraRequest] = useState<CameraRequest>({
    preset: "iso",
    nonce: 0,
  });

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setCameraRequest((prev) => ({ preset, nonce: prev.nonce + 1 }));
  }, []);

  return (
    <section className="mx-auto flex h-[calc(100vh-8.5rem)] min-h-[520px] max-w-[1600px] flex-col">
      <div className="relative flex-1 overflow-hidden rounded-sm border border-pv-border-strong bg-pv-viewport">
        <ChamberErrorBoundary>
          <ChamberScene stateRef={stateRef} cameraRequest={cameraRequest} />
        </ChamberErrorBoundary>

        <ChamberOverlay
          telemetry={telemetry}
          visualState={visualState}
          activePreset={cameraRequest.preset}
          onSelectPreset={handleSelectPreset}
        />
      </div>
    </section>
  );
}
