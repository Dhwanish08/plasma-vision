import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CameraPresetId, ChamberVisualState } from "../chamberTelemetry";
import { ChamberParticles } from "./ChamberParticles";
import { MagneticFieldLines } from "./MagneticFieldLines";
import { PlasmaCore } from "./PlasmaCore";
import { ToroidalChamber } from "./ToroidalChamber";

export interface CameraRequest {
  preset: CameraPresetId;
  nonce: number;
}

interface ChamberSceneProps {
  stateRef: MutableRefObject<ChamberVisualState>;
  cameraRequest: CameraRequest;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  iso: { position: [6.2, 3.8, 7.0], target: [0, -0.18, 0] },
  top: { position: [0.01, 10.2, 0.01], target: [0, 0, 0] },
  side: { position: [9.4, 0.9, 0.0], target: [0, -0.1, 0] },
  core: { position: [4.0, 2.0, 4.4], target: [1.3, 0, 0.9] },
};

function DynamicPlasmaLights({
  stateRef,
}: {
  stateRef: MutableRefObject<ChamberVisualState>;
}) {
  const ringLightA = useRef<THREE.PointLight | null>(null);
  const ringLightB = useRef<THREE.PointLight | null>(null);
  const smoothColor = useRef(new THREE.Color("#22d3ee"));
  const targetColor = useRef(new THREE.Color("#22d3ee"));
  const smoothIntensity = useRef(2.0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = stateRef.current;

    targetColor.current.set(s.primaryColor);
    smoothColor.current.lerp(targetColor.current, 1 - Math.exp(-3.0 * dt));

    const targetIntensity = s.isConnected
      ? s.isAnimating
        ? 5.0 + s.energyScale * 8.0
        : 2.2
      : 0.9;

    smoothIntensity.current = THREE.MathUtils.damp(
      smoothIntensity.current,
      targetIntensity,
      3.0,
      dt
    );

    if (ringLightA.current) {
      ringLightA.current.color.copy(smoothColor.current);
      ringLightA.current.intensity = smoothIntensity.current;
    }
    if (ringLightB.current) {
      ringLightB.current.color.copy(smoothColor.current);
      ringLightB.current.intensity = smoothIntensity.current;
    }
  });

  return (
    <>
      <pointLight
        ref={ringLightA}
        position={[2.6, 0.2, 0]}
        intensity={4}
        distance={11}
        decay={2}
        color="#22d3ee"
      />
      <pointLight
        ref={ringLightB}
        position={[-2.6, 0.2, 0]}
        intensity={4}
        distance={11}
        decay={2}
        color="#22d3ee"
      />
    </>
  );
}

function CameraRig({ cameraRequest }: { cameraRequest: CameraRequest }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const animatingRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso.position));
  const goalTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso.target));
  const lastNonceRef = useRef(cameraRequest.nonce);

  useEffect(() => {
    if (cameraRequest.nonce === lastNonceRef.current) return;
    lastNonceRef.current = cameraRequest.nonce;
    const preset = CAMERA_PRESETS[cameraRequest.preset];
    goalPosRef.current.set(...preset.position);
    goalTargetRef.current.set(...preset.target);
    animatingRef.current = true;
  }, [cameraRequest]);

  useFrame((_, rawDelta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-5.0 * dt);

    camera.position.lerp(goalPosRef.current, alpha);
    controlsRef.current.target.lerp(goalTargetRef.current, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(goalPosRef.current) < 0.03 &&
      controlsRef.current.target.distanceTo(goalTargetRef.current) < 0.03
    ) {
      camera.position.copy(goalPosRef.current);
      controlsRef.current.target.copy(goalTargetRef.current);
      controlsRef.current.update();
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={3.6}
      maxDistance={16.5}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI * 0.56}
      onStart={() => {
        // Immediately yield camera control when user interacts
        animatingRef.current = false;
      }}
    />
  );
}

function LabFloorGrid() {
  return (
    <group position={[0, -2.18, 0]}>
      <gridHelper args={[24, 24, "#c8c4ba", "#dfdcd4"]} />
    </group>
  );
}

/**
 * Isolated R3F Canvas for the simulated plasma research chamber.
 * Receives telemetry via a MutableRefObject so animations stay decoupled from
 * React state updates.
 */
export function ChamberScene({ stateRef, cameraRequest }: ChamberSceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleContextLost = useCallback((event: Event) => {
    event.preventDefault();
    setContextLost(true);
  }, []);

  useEffect(() => {
    return () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.removeEventListener("webglcontextlost", handleContextLost);
      }
    };
  }, [handleContextLost]);

  if (contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-pv-canvas px-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-pv-warn">
          WebGL Context Lost
        </p>
        <p className="mt-2 max-w-md text-xs text-pv-ink-muted">
          The browser reclaimed the 3D graphics context. Reload the view or click below
          to attempt reinitialization.
        </p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-4 rounded border border-pv-accent/40 bg-pv-accent-soft px-3 py-1.5 font-mono text-xs text-pv-accent hover:bg-pv-accent/20"
        >
          Reinitialize Viewport
        </button>
      </div>
    );
  }

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{
        position: CAMERA_PRESETS.iso.position,
        fov: 40,
        near: 0.1,
        far: 80,
      }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        canvasRef.current = canvas;
        canvas.addEventListener("webglcontextlost", handleContextLost, false);
      }}
    >
      <color attach="background" args={["#f0eee9"]} />
      <fog attach="fog" args={["#f0eee9", 15, 34]} />

      {/* Bright studio lighting for crisp CAD-grade material read on light backdrop */}
      <ambientLight intensity={0.78} color="#f8f7f4" />
      <hemisphereLight args={["#ffffff", "#d4d0c8", 0.95]} />
      <directionalLight
        position={[7, 10, 6]}
        intensity={1.9}
        color="#ffffff"
      />
      <directionalLight
        position={[-8, 6, -6]}
        intensity={0.9}
        color="#dbeafe"
      />
      <directionalLight
        position={[0, -3, 8]}
        intensity={0.45}
        color="#e5e7eb"
      />

      <DynamicPlasmaLights stateRef={stateRef} />

      <ToroidalChamber />
      <PlasmaCore stateRef={stateRef} />
      <MagneticFieldLines stateRef={stateRef} />
      <ChamberParticles stateRef={stateRef} />
      <LabFloorGrid />

      <CameraRig cameraRequest={cameraRequest} />
    </Canvas>
  );
}
