import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { CHAMBER_GEOMETRY, type ChamberVisualState } from "../chamberTelemetry";

interface ChamberParticlesProps {
  stateRef: MutableRefObject<ChamberVisualState>;
}

const PLASMA_PARTICLE_COUNT = 260;
const AMBIENT_PARTICLE_COUNT = 120;

const VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  uniform float uPixelRatio;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (10.0 / max(1.0, -mvPosition.z));
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float alpha = smoothstep(0.5, 0.05, dist) * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

interface ParticleState {
  phi: Float32Array;
  theta: Float32Array;
  radialOffset: Float32Array;
  speedPhi: Float32Array;
  speedTheta: Float32Array;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Subtle charged-particle drift inside the plasma ring plus ambient
 * laboratory dust specks. Updates typed arrays directly inside useFrame
 * with zero React re-renders or per-frame allocations.
 */
export function ChamberParticles({ stateRef }: ChamberParticlesProps) {
  const plasmaPointsRef = useRef<THREE.Points | null>(null);
  const ambientPointsRef = useRef<THREE.Points | null>(null);

  const smoothRef = useRef({
    opacity: 0.35,
    color: new THREE.Color("#7dd3fc"),
  });
  const targetColorRef = useRef(new THREE.Color("#7dd3fc"));

  const { plasmaGeo, plasmaMat, plasmaUniforms, particleState, ambientGeo, ambientMat } =
    useMemo(() => {
      const rand = seededRandom(4242);
      const { majorRadius, plasmaTubeRadius } = CHAMBER_GEOMETRY;

      const positions = new Float32Array(PLASMA_PARTICLE_COUNT * 3);
      const sizes = new Float32Array(PLASMA_PARTICLE_COUNT);
      const phi = new Float32Array(PLASMA_PARTICLE_COUNT);
      const theta = new Float32Array(PLASMA_PARTICLE_COUNT);
      const radialOffset = new Float32Array(PLASMA_PARTICLE_COUNT);
      const speedPhi = new Float32Array(PLASMA_PARTICLE_COUNT);
      const speedTheta = new Float32Array(PLASMA_PARTICLE_COUNT);

      for (let i = 0; i < PLASMA_PARTICLE_COUNT; i++) {
        const p = rand() * Math.PI * 2;
        const t = rand() * Math.PI * 2;
        const ro = plasmaTubeRadius * (0.28 + rand() * 0.92);
        phi[i] = p;
        theta[i] = t;
        radialOffset[i] = ro;
        speedPhi[i] = 0.55 + rand() * 0.95;
        speedTheta[i] = (1.6 + rand() * 2.2) * (rand() > 0.5 ? 1 : -1);
        sizes[i] = 1.6 + rand() * 2.8;

        const r = majorRadius + ro * Math.cos(t);
        positions[i * 3] = r * Math.cos(p);
        positions[i * 3 + 1] = ro * Math.sin(t);
        positions[i * 3 + 2] = r * Math.sin(p);
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      pGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

      const uOpacity = { value: 0.35 };
      const uColor = { value: new THREE.Color("#7dd3fc") };
      const pMat = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uColor,
          uOpacity,
        },
      });

      // Ambient sparse dust specks
      const aPositions = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
      const aSizes = new Float32Array(AMBIENT_PARTICLE_COUNT);
      for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
        const radius = 5.2 + rand() * 5.8;
        const angle = rand() * Math.PI * 2;
        aPositions[i * 3] = Math.cos(angle) * radius;
        aPositions[i * 3 + 1] = -1.6 + rand() * 5.2;
        aPositions[i * 3 + 2] = Math.sin(angle) * radius;
        aSizes[i] = 1.1 + rand() * 1.6;
      }

      const aGeo = new THREE.BufferGeometry();
      aGeo.setAttribute("position", new THREE.BufferAttribute(aPositions, 3));
      aGeo.setAttribute("aSize", new THREE.BufferAttribute(aSizes, 1));

      const aMat = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uColor: { value: new THREE.Color("#64748b") },
          uOpacity: { value: 0.22 },
        },
      });

      const state: ParticleState = {
        phi,
        theta,
        radialOffset,
        speedPhi,
        speedTheta,
      };

      return {
        plasmaGeo: pGeo,
        plasmaMat: pMat,
        plasmaUniforms: { uOpacity, uColor },
        particleState: state,
        ambientGeo: aGeo,
        ambientMat: aMat,
      };
    }, []);

  useEffect(() => {
    return () => {
      plasmaGeo.dispose();
      plasmaMat.dispose();
      ambientGeo.dispose();
      ambientMat.dispose();
    };
  }, [plasmaGeo, plasmaMat, ambientGeo, ambientMat]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = stateRef.current;
    const smooth = smoothRef.current;

    const density = s.hasTelemetry ? s.density.norm : 0.25;
    const bNorm = s.hasTelemetry ? s.magneticField.norm : 0.3;
    const motionScale = s.isAnimating ? 0.55 + bNorm * 0.95 : 0.0;

    if (motionScale > 0) {
      const posAttr = plasmaGeo.getAttribute("position") as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const { majorRadius } = CHAMBER_GEOMETRY;
      const { phi, theta, radialOffset, speedPhi, speedTheta } = particleState;

      for (let i = 0; i < PLASMA_PARTICLE_COUNT; i++) {
        const nextPhi = (phi[i] ?? 0) + dt * (speedPhi[i] ?? 0) * motionScale;
        const nextTheta = (theta[i] ?? 0) + dt * (speedTheta[i] ?? 0) * motionScale * 0.45;
        const ro = radialOffset[i] ?? 0;
        phi[i] = nextPhi;
        theta[i] = nextTheta;
        const r = majorRadius + ro * Math.cos(nextTheta);
        arr[i * 3] = r * Math.cos(nextPhi);
        arr[i * 3 + 1] = ro * Math.sin(nextTheta);
        arr[i * 3 + 2] = r * Math.sin(nextPhi);
      }
      posAttr.needsUpdate = true;
    }

    if (ambientPointsRef.current) {
      ambientPointsRef.current.rotation.y += dt * 0.015;
    }

    const targetOpacity = s.isConnected
      ? s.isAnimating
        ? 0.28 + density * 0.52
        : 0.2
      : 0.1;

    smooth.opacity = THREE.MathUtils.damp(smooth.opacity, targetOpacity, 3.0, dt);
    targetColorRef.current.set(s.coreColor);
    smooth.color.lerp(targetColorRef.current, 1 - Math.exp(-3.5 * dt));

    plasmaUniforms.uOpacity.value = smooth.opacity;
    plasmaUniforms.uColor.value.copy(smooth.color);
  });

  return (
    <group name="chamber-particles">
      <points
        ref={plasmaPointsRef}
        geometry={plasmaGeo}
        material={plasmaMat}
        renderOrder={2}
      />
      <points
        ref={ambientPointsRef}
        geometry={ambientGeo}
        material={ambientMat}
      />
    </group>
  );
}
