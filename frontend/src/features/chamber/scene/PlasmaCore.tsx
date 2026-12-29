import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { CHAMBER_GEOMETRY, type ChamberVisualState } from "../chamberTelemetry";

interface PlasmaCoreProps {
  stateRef: MutableRefObject<ChamberVisualState>;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uInstability;
  uniform float uDensity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDisplacement;

  void main() {
    vUv = uv;
    float toroidal = uv.x * 6.28318530718;
    float poloidal = uv.y * 6.28318530718;

    float wave1 = sin(toroidal * 5.0 - uTime * 2.4 + poloidal * 2.0);
    float wave2 = cos(toroidal * 9.0 + uTime * 3.1 - poloidal * 3.0);
    float wave3 = sin(toroidal * 3.0 + uTime * 1.3);

    float disp = (wave1 * 0.55 + wave2 * 0.3 + wave3 * 0.15) * uInstability * 0.095;
    vDisplacement = disp;

    vec3 displaced = position + normal * disp;
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uDensity;
  uniform float uInstability;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uCoreColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDisplacement;

  void main() {
    float toroidal = vUv.x * 6.28318530718;
    float poloidal = vUv.y * 6.28318530718;

    // Helical streaming energy bands
    float bandA = 0.5 + 0.5 * sin(toroidal * 6.0 - poloidal * 3.0 - uTime * 3.4);
    float bandB = 0.5 + 0.5 * sin(toroidal * 11.0 + poloidal * 4.0 - uTime * 5.2);
    float bandC = 0.5 + 0.5 * cos(toroidal * 3.0 - uTime * 1.8);

    float plasmaPattern = bandA * 0.5 + bandB * 0.3 + bandC * 0.2;
    plasmaPattern = smoothstep(0.18, 0.92, plasmaPattern);

    vec3 viewDir = normalize(vViewPosition);
    float ndotv = abs(dot(normalize(vNormal), viewDir));
    float fresnel = pow(1.0 - ndotv, 2.2);
    float core = pow(ndotv, 1.35);

    vec3 baseCol = mix(uSecondaryColor, uPrimaryColor, plasmaPattern * (0.55 + 0.45 * uDensity));
    vec3 finalCol = mix(baseCol, uCoreColor, core * plasmaPattern * 0.65);
    finalCol += uPrimaryColor * fresnel * (0.65 + 0.4 * uInstability);
    finalCol += uCoreColor * max(0.0, vDisplacement * 3.0) * 0.35;

    float alpha = clamp((0.28 + 0.42 * core + 0.38 * fresnel) * (0.45 + 0.55 * uDensity) * clamp(uIntensity, 0.15, 1.25), 0.06, 0.92);

    gl_FragColor = vec4(finalCol * (0.55 + 0.9 * uIntensity), alpha);
  }
`;

/**
 * Glowing toroidal plasma ring with custom GLSL shader, inner hot filament,
 * and restrained outer volumetric halo. Updates entirely via refs in useFrame
 * so React never re-renders per frame.
 */
export function PlasmaCore({ stateRef }: PlasmaCoreProps) {
  const plasmaMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const filamentMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  const smoothRef = useRef({
    time: 0,
    intensity: 0.25,
    density: 0.35,
    instability: 0.05,
    primary: new THREE.Color("#0ea5e9"),
    secondary: new THREE.Color("#0f172a"),
    core: new THREE.Color("#7dd3fc"),
  });

  const targetColorsRef = useRef({
    primary: new THREE.Color("#0ea5e9"),
    secondary: new THREE.Color("#0f172a"),
    core: new THREE.Color("#7dd3fc"),
  });

  const { majorRadius, plasmaTubeRadius } = CHAMBER_GEOMETRY;

  const geometries = useMemo(() => {
    const main = new THREE.TorusGeometry(majorRadius, plasmaTubeRadius, 48, 128);
    main.rotateX(Math.PI / 2);

    const halo = new THREE.TorusGeometry(majorRadius, plasmaTubeRadius * 1.38, 32, 96);
    halo.rotateX(Math.PI / 2);

    const filament = new THREE.TorusGeometry(majorRadius, plasmaTubeRadius * 0.28, 24, 96);
    filament.rotateX(Math.PI / 2);

    return { main, halo, filament };
  }, [majorRadius, plasmaTubeRadius]);

  const { shaderMaterial, uniforms } = useMemo(() => {
    const u = {
      uTime: { value: 0 },
      uIntensity: { value: 0.25 },
      uDensity: { value: 0.35 },
      uInstability: { value: 0.05 },
      uPrimaryColor: { value: new THREE.Color("#0ea5e9") },
      uSecondaryColor: { value: new THREE.Color("#0f172a") },
      uCoreColor: { value: new THREE.Color("#7dd3fc") },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: u,
    });
    return { shaderMaterial: mat, uniforms: u };
  }, []);

  useEffect(() => {
    plasmaMatRef.current = shaderMaterial;
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      shaderMaterial.dispose();
    };
  }, [geometries, shaderMaterial]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = stateRef.current;
    const smooth = smoothRef.current;

    const targetTemp = s.hasTelemetry ? s.temperature.norm : 0.15;
    const targetDensity = s.hasTelemetry ? s.density.norm : 0.2;
    const targetInstability = s.isAnimating
      ? Math.max(0.06, (1 - (s.hasTelemetry ? s.stability.norm : 0.85)) * 1.4)
      : 0.02;
    const targetIntensity = s.energyScale * (0.65 + 0.35 * targetTemp);

    const speed = s.isAnimating
      ? 0.55 + targetTemp * 0.9 + targetInstability * 1.1
      : s.mode === "paused"
        ? 0.03
        : 0.12;

    smooth.time += dt * speed;
    smooth.intensity = THREE.MathUtils.damp(smooth.intensity, targetIntensity, 3.2, dt);
    smooth.density = THREE.MathUtils.damp(smooth.density, targetDensity, 2.8, dt);
    smooth.instability = THREE.MathUtils.damp(
      smooth.instability,
      targetInstability,
      3.5,
      dt
    );

    const targets = targetColorsRef.current;
    targets.primary.set(s.primaryColor);
    targets.secondary.set(s.secondaryColor);
    targets.core.set(s.coreColor);

    smooth.primary.lerp(targets.primary, 1 - Math.exp(-3.5 * dt));
    smooth.secondary.lerp(targets.secondary, 1 - Math.exp(-3.5 * dt));
    smooth.core.lerp(targets.core, 1 - Math.exp(-3.5 * dt));

    if (plasmaMatRef.current) {
      uniforms.uTime.value = smooth.time;
      uniforms.uIntensity.value = smooth.intensity;
      uniforms.uDensity.value = smooth.density;
      uniforms.uInstability.value = smooth.instability;
      uniforms.uPrimaryColor.value.copy(smooth.primary);
      uniforms.uSecondaryColor.value.copy(smooth.secondary);
      uniforms.uCoreColor.value.copy(smooth.core);
    }

    if (haloMatRef.current) {
      haloMatRef.current.color.copy(smooth.primary);
      haloMatRef.current.opacity =
        THREE.MathUtils.clamp(smooth.intensity * 0.14 * (0.6 + 0.5 * smooth.density), 0.02, 0.22);
    }

    if (filamentMatRef.current) {
      filamentMatRef.current.color.copy(smooth.core);
      filamentMatRef.current.opacity =
        THREE.MathUtils.clamp(smooth.intensity * 0.42, 0.04, 0.58);
    }

    if (groupRef.current) {
      const pulse = 1 + Math.sin(smooth.time * 2.2) * (0.008 + smooth.instability * 0.015);
      groupRef.current.scale.set(1, pulse, 1);
    }
  });

  return (
    <group ref={groupRef} name="plasma-core">
      {/* Inner high-energy core filament */}
      <mesh geometry={geometries.filament} renderOrder={1}>
        <meshBasicMaterial
          ref={filamentMatRef}
          color="#cffafe"
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Main custom-shader plasma torus */}
      <mesh geometry={geometries.main} material={shaderMaterial} renderOrder={1} />

      {/* Restrained outer volumetric halo */}
      <mesh geometry={geometries.halo} renderOrder={1}>
        <meshBasicMaterial
          ref={haloMatRef}
          color="#22d3ee"
          transparent
          opacity={0.08}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}
