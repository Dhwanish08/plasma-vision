import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { CHAMBER_GEOMETRY, type ChamberVisualState } from "../chamberTelemetry";

interface MagneticFieldLinesProps {
  stateRef: MutableRefObject<ChamberVisualState>;
}

const LINE_COUNT = 5;
const CURVE_POINTS = 220;
const TOROIDAL_TURNS = 1;
const POLOIDAL_TWISTS = 4;

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uPhase;

  varying vec2 vUv;

  void main() {
    // Traveling glowing pulses along the helical field line
    float stream = fract(vUv.x * 6.0 - uTime * 0.55 + uPhase);
    float head = smoothstep(0.0, 0.08, stream) * (1.0 - smoothstep(0.18, 0.52, stream));
    float trail = 0.22 + 0.78 * head;

    gl_FragColor = vec4(uColor * (0.9 + 0.8 * head), uOpacity * trail);
  }
`;

/**
 * Animated helical magnetic field-line representations around the plasma ring.
 * Flow speed and luminous opacity respond smoothly to magnetic_field and state.
 */
export function MagneticFieldLines({ stateRef }: MagneticFieldLinesProps) {
  const smoothRef = useRef({
    time: 0,
    opacity: 0.25,
    color: new THREE.Color("#38bdf8"),
  });
  const targetColorRef = useRef(new THREE.Color("#38bdf8"));

  const lines = useMemo(() => {
    const { majorRadius, fieldTubeRadius } = CHAMBER_GEOMETRY;

    return Array.from({ length: LINE_COUNT }, (_, idx) => {
      const phaseOffset = (idx / LINE_COUNT) * Math.PI * 2;
      const radiusJitter = fieldTubeRadius + (idx % 2 === 0 ? -0.05 : 0.06);
      const pts: THREE.Vector3[] = [];

      for (let i = 0; i <= CURVE_POINTS; i++) {
        const t = i / CURVE_POINTS;
        const phi = t * Math.PI * 2 * TOROIDAL_TURNS;
        const theta = phi * POLOIDAL_TWISTS + phaseOffset;

        const r = majorRadius + radiusJitter * Math.cos(theta);
        const x = r * Math.cos(phi);
        const y = radiusJitter * Math.sin(theta);
        const z = r * Math.sin(phi);
        pts.push(new THREE.Vector3(x, y, z));
      }

      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geometry = new THREE.TubeGeometry(curve, 240, 0.014, 6, true);
      const uTime = { value: 0 };
      const uOpacity = { value: 0.3 };
      const uColor = { value: new THREE.Color("#38bdf8") };
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime,
          uOpacity,
          uColor,
          uPhase: { value: idx / LINE_COUNT },
        },
      });

      return { id: `field-line-${idx}`, geometry, material, uniforms: { uTime, uOpacity, uColor } };
    });
  }, []);

  useEffect(() => {
    return () => {
      lines.forEach((line) => {
        line.geometry.dispose();
        line.material.dispose();
      });
    };
  }, [lines]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = stateRef.current;
    const smooth = smoothRef.current;

    const bNorm = s.hasTelemetry ? s.magneticField.norm : 0.3;
    const speed = s.isAnimating ? 0.35 + bNorm * 1.15 : 0.0;
    const targetOpacity = s.isConnected
      ? s.isAnimating
        ? 0.28 + bNorm * 0.42
        : s.mode === "paused"
          ? 0.22
          : 0.14
      : 0.09;

    smooth.time += dt * speed;
    smooth.opacity = THREE.MathUtils.damp(smooth.opacity, targetOpacity, 3.0, dt);
    targetColorRef.current.set(s.fieldLineColor);
    smooth.color.lerp(targetColorRef.current, 1 - Math.exp(-3.5 * dt));

    for (const line of lines) {
      line.uniforms.uTime.value = smooth.time;
      line.uniforms.uOpacity.value = smooth.opacity;
      line.uniforms.uColor.value.copy(smooth.color);
    }
  });

  return (
    <group name="magnetic-field-lines">
      {lines.map((line) => (
        <mesh
          key={line.id}
          geometry={line.geometry}
          material={line.material}
          renderOrder={2}
        />
      ))}
    </group>
  );
}
